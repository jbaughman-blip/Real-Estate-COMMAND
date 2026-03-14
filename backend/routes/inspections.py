"""Inspection routes with AI-powered report generation"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone
from typing import List, Optional, Dict, Any
import os
import logging
import uuid

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/inspections", tags=["inspections"])

# Will be set by main server
db = None

def set_db(database):
    global db
    db = database


class PhotoData(BaseModel):
    id: str
    src: str
    category: str
    caption: Optional[str] = ""
    voiceNote: Optional[str] = ""
    hasMarkup: Optional[bool] = False


class InspectionData(BaseModel):
    customerName: str
    address: str
    date: str
    inspector: str
    notes: Optional[str] = ""
    photos: List[PhotoData] = []


class InspectionReport(BaseModel):
    id: str
    customerName: str
    address: str
    date: str
    inspector: str
    notes: str
    photos: List[Dict[str, Any]]
    ai_summary: Optional[str] = None
    recommendations: Optional[List[str]] = None
    generatedAt: str


class SendReportRequest(BaseModel):
    report_id: str
    recipient_phone: Optional[str] = None
    recipient_email: Optional[str] = None
    send_method: str = "email"  # "email", "sms", or "both"


@router.post("/generate-report")
async def generate_inspection_report(data: InspectionData):
    """Generate an AI-powered inspection report from inspection data"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Build context from photos and notes
        photo_descriptions = []
        for photo in data.photos:
            desc = f"- {photo.category}: {photo.caption or 'No description'}"
            if photo.voiceNote and photo.voiceNote != photo.caption:
                desc += f" (Voice note: {photo.voiceNote})"
            photo_descriptions.append(desc)
        
        photo_context = "\n".join(photo_descriptions) if photo_descriptions else "No photos documented."
        
        # Generate AI summary using Anthropic Claude
        ai_summary = None
        recommendations = []
        
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        if api_key:
            try:
                from emergentintegrations.llm.chat import LlmChat, UserMessage
                
                system_message = """You are an expert roofing inspector for Firestone Roofing. 
Generate a professional inspection summary based on the provided notes and photo descriptions.
Be concise but thorough. Focus on:
1. Overall roof condition assessment
2. Specific damage or concerns identified
3. Recommended next steps
4. Urgency level (routine maintenance, needs attention, urgent repair needed)

Keep the summary professional and homeowner-friendly."""

                chat = LlmChat(
                    api_key=api_key,
                    session_id=f"inspection-{uuid.uuid4().hex[:8]}",
                    system_message=system_message
                ).with_model("anthropic", "claude-sonnet-4-5-20250929")
                
                prompt = f"""Generate an inspection summary for:

Customer: {data.customerName}
Address: {data.address}
Date: {data.date}
Inspector: {data.inspector}

Inspector's Notes:
{data.notes or 'No notes provided.'}

Photo Documentation:
{photo_context}

Please provide:
1. A 2-3 paragraph professional summary of findings
2. 3-5 specific recommendations as a JSON array

Format your response as:
SUMMARY:
[Your summary here]

RECOMMENDATIONS:
["recommendation 1", "recommendation 2", ...]"""

                response = await chat.send_message(UserMessage(text=prompt))
                
                # Parse the response
                if "SUMMARY:" in response and "RECOMMENDATIONS:" in response:
                    parts = response.split("RECOMMENDATIONS:")
                    summary_part = parts[0].replace("SUMMARY:", "").strip()
                    recommendations_part = parts[1].strip() if len(parts) > 1 else "[]"
                    
                    ai_summary = summary_part
                    
                    # Extract recommendations
                    import json
                    try:
                        # Find JSON array in the response
                        start_idx = recommendations_part.find("[")
                        end_idx = recommendations_part.rfind("]") + 1
                        if start_idx != -1 and end_idx > start_idx:
                            recommendations = json.loads(recommendations_part[start_idx:end_idx])
                    except (json.JSONDecodeError, ValueError):
                        # Fallback: split by newlines
                        recommendations = [
                            line.strip().lstrip("-").strip()
                            for line in recommendations_part.split("\n")
                            if line.strip() and not line.strip().startswith("[")
                        ][:5]
                else:
                    ai_summary = response
                    recommendations = [
                        "Schedule a follow-up consultation to discuss findings",
                        "Obtain detailed repair/replacement estimate if needed",
                        "Document any changes in roof condition over time"
                    ]
                    
            except Exception as e:
                logger.error(f"AI generation error: {e}")
                ai_summary = None
        
        # If AI failed, use default summary
        if not ai_summary:
            ai_summary = f"""Roof inspection completed for the property at {data.address}.

The inspection covered {len(data.photos)} documented areas including {', '.join(set(p.category.replace('-', ' ') for p in data.photos[:3]))}{'...' if len(data.photos) > 3 else ''}.

{data.notes if data.notes else 'Additional notes were not provided during this inspection.'}

Please review the attached photo documentation for detailed visual evidence of the current roof condition."""
            
            recommendations = [
                "Schedule a follow-up consultation to discuss findings",
                "Obtain detailed repair/replacement estimate",
                "Consider filing insurance claim if storm damage is present",
                "Annual roof maintenance recommended to extend roof life"
            ]
        
        # Create report
        report_id = str(uuid.uuid4())
        report = {
            "id": report_id,
            "customerName": data.customerName,
            "address": data.address,
            "date": data.date,
            "inspector": data.inspector,
            "notes": data.notes or "",
            "photos": [p.model_dump() for p in data.photos],
            "ai_summary": ai_summary,
            "recommendations": recommendations,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "sent_via": [],
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        # Save to database
        await db.inspection_reports.insert_one(report)
        
        # Return without _id
        return {k: v for k, v in report.items() if k != "_id"}
        
    except Exception as e:
        logger.error(f"Error generating report: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate report: {str(e)}")


@router.post("/send-report")
async def send_inspection_report(request: SendReportRequest):
    """Send inspection report via SMS and/or email"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get the report
    report = await db.inspection_reports.find_one({"id": request.report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    results = {"sms": None, "email": None}
    
    # Send via SMS if requested
    if request.send_method in ["sms", "both"] and request.recipient_phone:
        try:
            account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
            auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
            twilio_phone = os.environ.get('TWILIO_PHONE_NUMBER')
            
            if account_sid and auth_token and twilio_phone:
                from twilio.rest import Client
                client = Client(account_sid, auth_token)
                
                # Compose SMS message
                sms_body = f"""FIRESTONE ROOFING - Inspection Report

Property: {report['address']}
Date: {report['date']}
Inspector: {report['inspector']}

{report.get('ai_summary', report.get('notes', ''))[:300]}...

For the full report with photos, please check your email or contact us.

Thank you for choosing Firestone Roofing!"""
                
                message = client.messages.create(
                    body=sms_body,
                    from_=twilio_phone,
                    to=request.recipient_phone
                )
                
                results["sms"] = {
                    "success": True,
                    "message_sid": message.sid,
                    "to": request.recipient_phone
                }
                
                # Log SMS
                await db.sms_logs.insert_one({
                    "id": str(uuid.uuid4()),
                    "to_phone": request.recipient_phone,
                    "message": sms_body,
                    "report_id": request.report_id,
                    "status": "sent",
                    "twilio_sid": message.sid,
                    "created_at": datetime.now(timezone.utc).isoformat()
                })
            else:
                # Mock mode
                results["sms"] = {
                    "success": True,
                    "mocked": True,
                    "message": f"SMS would be sent to {request.recipient_phone} (Twilio not configured)"
                }
                
                await db.sms_logs.insert_one({
                    "id": str(uuid.uuid4()),
                    "to_phone": request.recipient_phone,
                    "message": "Inspection report summary",
                    "report_id": request.report_id,
                    "status": "mocked",
                    "created_at": datetime.now(timezone.utc).isoformat()
                })
                
        except Exception as e:
            logger.error(f"SMS send error: {e}")
            results["sms"] = {"success": False, "error": str(e)}
    
    # Send via Email if requested
    if request.send_method in ["email", "both"] and request.recipient_email:
        try:
            # Build email content            
            email_body = f"""
Dear {report['customerName']},

Thank you for allowing Firestone Roofing to inspect your property. Please find your inspection report summary below.

INSPECTION DETAILS:
Property: {report['address']}
Date: {report['date']}
Inspector: {report['inspector']}

FINDINGS SUMMARY:
{report.get('ai_summary', report.get('notes', 'Please see attached photos for details.'))}

RECOMMENDATIONS:
{chr(10).join(['- ' + rec for rec in report.get('recommendations', [])])}

Photos Documented: {len(report.get('photos', []))}

For any questions or to schedule a follow-up consultation, please don't hesitate to contact us.

Best regards,
{report['inspector']}
Firestone Roofing
NE Ohio Sales Team
"""
            
            # Try to send via Gmail integration
            api_key = os.environ.get("EMERGENT_LLM_KEY")
            if api_key:
                # For now, log the email (actual Gmail integration would go here)
                results["email"] = {
                    "success": True,
                    "mocked": True,
                    "to": request.recipient_email,
                    "message": "Email logged (Gmail integration pending)"
                }
                
                await db.email_logs.insert_one({
                    "id": str(uuid.uuid4()),
                    "to_email": request.recipient_email,
                    "subject": f"Roof Inspection Report - {report['address']}",
                    "body": email_body,
                    "report_id": request.report_id,
                    "status": "logged",
                    "created_at": datetime.now(timezone.utc).isoformat()
                })
            else:
                results["email"] = {
                    "success": False,
                    "error": "Email service not configured"
                }
                
        except Exception as e:
            logger.error(f"Email send error: {e}")
            results["email"] = {"success": False, "error": str(e)}
    
    # Update report with send status
    await db.inspection_reports.update_one(
        {"id": request.report_id},
        {"$push": {"sent_via": {
            "method": request.send_method,
            "phone": request.recipient_phone,
            "email": request.recipient_email,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "results": results
        }}}
    )
    
    return {
        "success": True,
        "results": results
    }


@router.get("/reports")
async def get_inspection_reports(inspector: Optional[str] = None, limit: int = 50):
    """Get inspection reports"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    query = {}
    if inspector:
        query["inspector"] = inspector
    
    reports = await db.inspection_reports.find(query, {"_id": 0, "photos": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return reports


@router.get("/reports/{report_id}")
async def get_inspection_report(report_id: str):
    """Get a specific inspection report"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    report = await db.inspection_reports.find_one({"id": report_id}, {"_id": 0})
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    
    return report
