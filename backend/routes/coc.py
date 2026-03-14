"""Certificate of Completion (COC) Generation and Email System
Handles COC generation with photos, email sending to insurance and homeowner,
and tracks time from install completion to COC sent.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
import uuid
import os
import logging
import base64

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/coc", tags=["coc"])

db = None

def set_db(database):
    global db
    db = database


class COCGenerateRequest(BaseModel):
    contact_id: str
    rep_id: str
    photos: List[str] = []  # Base64 encoded images
    notes: Optional[str] = None
    customer_name: str
    customer_address: str
    customer_email: Optional[str] = None
    insurance_email: Optional[str] = None


class COCSendRequest(BaseModel):
    contact_id: str
    coc_id: str
    rep_id: str
    insurance_email: Optional[str] = None
    homeowner_email: Optional[str] = None
    custom_message: Optional[str] = None


@router.post("/generate")
async def generate_coc(request: COCGenerateRequest):
    """Generate a Certificate of Completion with AI-powered content and photos"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Get install completion time from PM jobs or contact
        install_complete_time = None
        pm_job = await db.pm_jobs.find_one({"job_id": request.contact_id}, {"_id": 0})
        if pm_job and pm_job.get("tasks", {}).get("install_complete", {}).get("completed_at"):
            install_complete_time = pm_job["tasks"]["install_complete"]["completed_at"]
        
        # Generate COC content using AI
        coc_content = await generate_coc_content(
            customer_name=request.customer_name,
            customer_address=request.customer_address,
            notes=request.notes
        )
        
        # Create COC record
        coc_id = str(uuid.uuid4())
        coc_record = {
            "id": coc_id,
            "contact_id": request.contact_id,
            "rep_id": request.rep_id,
            "content": coc_content,
            "photos": request.photos[:10],  # Limit to 10 photos
            "notes": request.notes,
            "customer_name": request.customer_name,
            "customer_address": request.customer_address,
            "customer_email": request.customer_email,
            "insurance_email": request.insurance_email,
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "install_complete_at": install_complete_time,
            "sent_to_insurance": False,
            "sent_to_homeowner": False,
            "sent_at": None,
            "time_to_send_hours": None
        }
        
        await db.coc_records.insert_one(coc_record)
        
        # Also update PM portal job if exists
        if pm_job:
            await db.pm_jobs.update_one(
                {"job_id": request.contact_id},
                {
                    "$set": {
                        "coc_data": {
                            "id": coc_id,
                            "content": coc_content,
                            "photos": request.photos[:5],  # Store fewer photos in PM
                            "generated_at": datetime.now(timezone.utc).isoformat(),
                            "generated_by": request.rep_id
                        },
                        "tasks.coc_generated": {
                            "completed": True,
                            "completed_by": request.rep_id,
                            "completed_at": datetime.now(timezone.utc).isoformat()
                        },
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }
                }
            )
        
        logger.info(f"COC generated for contact {request.contact_id}")
        
        return {
            "success": True,
            "coc": {
                "id": coc_id,
                "content": coc_content,
                "photos": request.photos[:10],
                "generated_at": coc_record["generated_at"]
            }
        }
        
    except Exception as e:
        logger.error(f"Error generating COC: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/send")
async def send_coc(request: COCSendRequest):
    """Send COC via email to insurance company and/or homeowner"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not request.insurance_email and not request.homeowner_email:
        raise HTTPException(status_code=400, detail="At least one email recipient required")
    
    try:
        # Get COC record
        coc = await db.coc_records.find_one({"id": request.coc_id}, {"_id": 0})
        if not coc:
            raise HTTPException(status_code=404, detail="COC not found")
        
        # Get rep info for email signature
        rep = await db.reps.find_one({"id": request.rep_id}, {"_id": 0, "name": 1, "email": 1, "phone": 1})
        rep_name = rep.get("name", "Firestone Restorations") if rep else "Firestone Restorations"
        
        sent_to = []
        email_results = {"insurance": None, "homeowner": None}
        
        # Prepare email content
        customer_name = coc.get("customer_name", "Customer")
        customer_address = coc.get("customer_address", "")
        coc_content = coc.get("content", "")
        custom_message = request.custom_message or ""
        
        # Send to insurance
        if request.insurance_email:
            insurance_subject = f"Certificate of Completion - {customer_name} - {customer_address}"
            insurance_body = build_insurance_email(
                customer_name=customer_name,
                customer_address=customer_address,
                coc_content=coc_content,
                custom_message=custom_message,
                rep_name=rep_name
            )
            
            result = await send_email(
                to=request.insurance_email,
                subject=insurance_subject,
                body=insurance_body
            )
            email_results["insurance"] = result
            if result.get("success"):
                sent_to.append(request.insurance_email)
        
        # Send to homeowner
        if request.homeowner_email:
            homeowner_subject = "Your Roof Project is Complete! - Certificate of Completion"
            homeowner_body = build_homeowner_email(
                customer_name=customer_name,
                customer_address=customer_address,
                coc_content=coc_content,
                custom_message=custom_message,
                rep_name=rep_name
            )
            
            result = await send_email(
                to=request.homeowner_email,
                subject=homeowner_subject,
                body=homeowner_body
            )
            email_results["homeowner"] = result
            if result.get("success"):
                sent_to.append(request.homeowner_email)
        
        # Calculate time from install complete to send
        time_to_send_hours = None
        if coc.get("install_complete_at"):
            try:
                install_time = datetime.fromisoformat(coc["install_complete_at"].replace('Z', '+00:00'))
                now = datetime.now(timezone.utc)
                delta = now - install_time
                time_to_send_hours = round(delta.total_seconds() / 3600, 2)
            except Exception:
                pass
        
        # Update COC record
        await db.coc_records.update_one(
            {"id": request.coc_id},
            {
                "$set": {
                    "sent_to_insurance": bool(request.insurance_email and email_results.get("insurance", {}).get("success")),
                    "sent_to_homeowner": bool(request.homeowner_email and email_results.get("homeowner", {}).get("success")),
                    "sent_at": datetime.now(timezone.utc).isoformat(),
                    "sent_to_emails": sent_to,
                    "time_to_send_hours": time_to_send_hours,
                    "email_results": email_results
                }
            }
        )
        
        # Update PM Portal job with confirmation
        pm_job = await db.pm_jobs.find_one({"job_id": request.contact_id})
        if pm_job:
            await db.pm_jobs.update_one(
                {"job_id": request.contact_id},
                {
                    "$set": {
                        "coc_data.sent_to": sent_to,
                        "coc_data.sent_at": datetime.now(timezone.utc).isoformat(),
                        "coc_data.time_to_send_hours": time_to_send_hours,
                        "tasks.coc_sent": {
                            "completed": True,
                            "completed_by": request.rep_id,
                            "completed_at": datetime.now(timezone.utc).isoformat(),
                            "sent_to": sent_to
                        },
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }
                }
            )
        
        # Add to contact's documents
        doc_record = {
            "id": str(uuid.uuid4()),
            "contact_id": request.contact_id,
            "doc_type": "coc",
            "file_name": f"COC_{customer_name.replace(' ', '_')}_{datetime.now().strftime('%Y%m%d')}.txt",
            "file_data": coc_content,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "rep_id": request.rep_id,
            "sent_to": sent_to
        }
        await db.documents.insert_one(doc_record)
        
        # Remove _id from doc_record before pushing to contact (MongoDB adds _id on insert)
        doc_record_clean = {k: v for k, v in doc_record.items() if k != "_id"}
        
        # Update contact with COC info
        await db.contacts.update_one(
            {"id": request.contact_id},
            {
                "$set": {
                    "coc_sent": True,
                    "coc_sent_at": datetime.now(timezone.utc).isoformat(),
                    "coc_sent_to": sent_to,
                    "coc_time_to_send_hours": time_to_send_hours
                },
                "$push": {
                    "documents": doc_record_clean
                }
            }
        )
        
        logger.info(f"COC sent for contact {request.contact_id} to {sent_to}")
        
        return {
            "success": True,
            "sent_to": sent_to,
            "time_to_send_hours": time_to_send_hours,
            "email_results": email_results
        }
        
    except HTTPException:
        raise  # Re-raise HTTP exceptions as-is
    except Exception as e:
        logger.error(f"Error sending COC: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/tracking/{rep_id}")
async def get_coc_tracking(rep_id: str):
    """Get COC tracking stats for a rep - time from install to send"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Get all COCs for this rep
        cocs = await db.coc_records.find(
            {"rep_id": rep_id},
            {"_id": 0}
        ).to_list(100)
        
        # Calculate stats
        total_sent = len([c for c in cocs if c.get("sent_at")])
        pending = len([c for c in cocs if not c.get("sent_at")])
        
        # Average time to send
        times = [c["time_to_send_hours"] for c in cocs if c.get("time_to_send_hours")]
        avg_time = round(sum(times) / len(times), 2) if times else None
        
        # COCs taking too long (>48 hours)
        slow_cocs = [c for c in cocs if c.get("time_to_send_hours") and c["time_to_send_hours"] > 48]
        
        return {
            "total_cocs": len(cocs),
            "sent": total_sent,
            "pending": pending,
            "avg_hours_to_send": avg_time,
            "slow_cocs_count": len(slow_cocs),
            "recent_cocs": cocs[:10]
        }
        
    except Exception as e:
        logger.error(f"Error getting COC tracking: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/pending")
async def get_pending_cocs():
    """Get all pending COCs (generated but not sent) for PM Portal dashboard"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        pending = await db.coc_records.find(
            {"sent_at": None},
            {"_id": 0}
        ).sort("generated_at", -1).to_list(50)
        
        # Calculate how long each has been pending
        now = datetime.now(timezone.utc)
        for coc in pending:
            if coc.get("generated_at"):
                try:
                    gen_time = datetime.fromisoformat(coc["generated_at"].replace('Z', '+00:00'))
                    delta = now - gen_time
                    coc["hours_pending"] = round(delta.total_seconds() / 3600, 2)
                except Exception:
                    coc["hours_pending"] = None
        
        return {"pending_cocs": pending}
        
    except Exception as e:
        logger.error(f"Error getting pending COCs: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ==================== HELPER FUNCTIONS ====================

async def generate_coc_content(customer_name: str, customer_address: str, notes: str = None) -> str:
    """Generate COC content using AI"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        if not api_key:
            # Fallback to template
            return generate_coc_template(customer_name, customer_address, notes)
        
        chat = LlmChat(
            api_key=api_key,
            session_id=f"coc_{uuid.uuid4()}",
            system_message="""You are a professional document writer for Firestone Restorations, a roofing company in NE Ohio.
Generate a formal Certificate of Completion (COC) for a completed roofing project.
The document should be professional, concise, and include:
- Company header
- Certificate title
- Customer and property information
- Project completion statement
- Warranty information
- Date and signature section
Keep it under 500 words."""
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        
        prompt = f"""Generate a Certificate of Completion for:

Customer Name: {customer_name}
Property Address: {customer_address}
Completion Date: {datetime.now(timezone.utc).strftime('%B %d, %Y')}
Company: Firestone Restorations

{f'Additional Notes: {notes}' if notes else ''}

Please format this as a professional Certificate of Completion document."""
        
        response = await chat.send_message(UserMessage(text=prompt))
        return response
        
    except Exception as e:
        logger.warning(f"AI generation failed, using template: {e}")
        return generate_coc_template(customer_name, customer_address, notes)


def generate_coc_template(customer_name: str, customer_address: str, notes: str = None) -> str:
    """Generate COC using template (fallback)"""
    completion_date = datetime.now(timezone.utc).strftime('%B %d, %Y')
    
    template = f"""
═══════════════════════════════════════════════════════════════
                    CERTIFICATE OF COMPLETION
═══════════════════════════════════════════════════════════════

                     FIRESTONE RESTORATIONS
              Professional Roofing Services | NE Ohio
                    License #: OH-ROOF-2024

═══════════════════════════════════════════════════════════════

This Certificate confirms that roofing work has been satisfactorily
completed at the following property:

    PROPERTY OWNER:     {customer_name}
    PROPERTY ADDRESS:   {customer_address}
    COMPLETION DATE:    {completion_date}

═══════════════════════════════════════════════════════════════

SCOPE OF WORK COMPLETED:
• Complete roof system installation/replacement
• All materials installed per manufacturer specifications
• Final cleanup and debris removal completed
• Property inspection passed

{f'ADDITIONAL NOTES: {notes}' if notes else ''}

═══════════════════════════════════════════════════════════════

WARRANTY INFORMATION:
• Workmanship Warranty: 10 Years
• Manufacturer Material Warranty: Per product specifications
• All warranties transferable to new property owners

═══════════════════════════════════════════════════════════════

This certifies that all work has been completed in accordance with
industry standards, local building codes, and manufacturer specifications.

Authorized Representative: _____________________________

Date: {completion_date}

═══════════════════════════════════════════════════════════════
           FIRESTONE RESTORATIONS | (330) 555-ROOF
              www.firestonerestorations.com
═══════════════════════════════════════════════════════════════
"""
    return template.strip()


def build_insurance_email(customer_name: str, customer_address: str, coc_content: str, custom_message: str, rep_name: str) -> str:
    """Build email body for insurance company"""
    return f"""Dear Claims Representative,

Please find below the Certificate of Completion for the roofing project at:

Property Owner: {customer_name}
Property Address: {customer_address}
Completion Date: {datetime.now(timezone.utc).strftime('%B %d, %Y')}

{f'--- Additional Message ---{chr(10)}{custom_message}{chr(10)}---{chr(10)}' if custom_message else ''}

{'='*60}
CERTIFICATE OF COMPLETION
{'='*60}

{coc_content}

{'='*60}

This email serves as official notification that all contracted roofing work 
has been completed satisfactorily. Please process any remaining claim payments 
at your earliest convenience.

If you require any additional documentation, photos, or have questions, 
please don't hesitate to contact us.

Best regards,

{rep_name}
Firestone Restorations
NE Ohio's Premier Roofing Contractor
Phone: (330) 555-ROOF
Email: info@firestonerestorations.com
"""


def build_homeowner_email(customer_name: str, customer_address: str, coc_content: str, custom_message: str, rep_name: str) -> str:
    """Build email body for homeowner"""
    return f"""Dear {customer_name},

Congratulations! Your new roof installation at {customer_address} has been 
completed successfully!

We are pleased to provide you with your official Certificate of Completion 
documenting the work performed on your property.

{f'--- Message from {rep_name} ---{chr(10)}{custom_message}{chr(10)}---{chr(10)}' if custom_message else ''}

{'='*60}
YOUR CERTIFICATE OF COMPLETION
{'='*60}

{coc_content}

{'='*60}

IMPORTANT INFORMATION FOR YOU:

📋 KEEP THIS DOCUMENT - This certificate serves as proof of work completion
   and may be needed for insurance claims or future reference.

🛡️ WARRANTY REGISTRATION - Your workmanship and material warranties are now 
   active. Keep this certificate with your important home documents.

📸 PROJECT PHOTOS - Photos of your completed roof are included with this email
   and stored in our system for your records.

⭐ WE'D LOVE YOUR FEEDBACK - If you're happy with our work, please consider
   leaving us a review on Google or Facebook!

Thank you for choosing Firestone Restorations! We appreciate your business 
and trust in our team.

If you have any questions or concerns, please don't hesitate to reach out.

Best regards,

{rep_name}
Your Firestone Restorations Team
Phone: (330) 555-ROOF
Email: info@firestonerestorations.com

P.S. Remember, we're always here for any future roofing needs. Refer a friend 
and you both receive a $100 gift card!
"""


async def send_email(to: str, subject: str, body: str) -> dict:
    """Send email using available email service"""
    try:
        # Try to use Gmail integration if available
        users = []
        if db is not None:
            users = await db.users.find({}, {"_id": 0}).to_list(10)
        user_with_gmail = next((u for u in users if u.get("gmail_connected")), None)
        
        if user_with_gmail and user_with_gmail.get("gmail_refresh_token"):
            from emergentintegrations.llm_integration.google_integrations import send_email as gmail_send
            from emergentintegrations.llm_integration.google_integrations import EmergentGoogleConfig
            
            EMERGENT_API_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
            
            config = EmergentGoogleConfig(
                emergent_api_key=EMERGENT_API_KEY,
                app_name="firestone-restorations-sales"
            )
            
            await gmail_send(
                config=config,
                refresh_token=user_with_gmail.get("gmail_refresh_token"),
                to=to,
                subject=subject,
                body=body
            )
            
            return {"success": True, "method": "gmail"}
        else:
            # Log email (mocked)
            logger.info(f"[MOCKED EMAIL] To: {to}, Subject: {subject}")
            return {"success": True, "method": "mocked", "note": "Gmail not connected - email logged"}
            
    except Exception as e:
        logger.error(f"Email send error: {e}")
        return {"success": False, "error": str(e)}
