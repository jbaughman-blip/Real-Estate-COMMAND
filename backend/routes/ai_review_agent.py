"""
AI Review Request Agent
Automated review request system for completed jobs using Claude AI
"""

import os
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from bson import ObjectId
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ai-review", tags=["AI Review Agent"])

# Database connection
def get_db():
    from server import db
    return db

# ==================== MODELS ====================

class ReviewAgentConfig(BaseModel):
    enabled: bool = True
    auto_request_enabled: bool = True
    delay_days: int = 2  # Days after job completion to send request
    follow_up_days: int = 3  # Days to wait before follow-up
    max_requests_per_job: int = 3
    send_via_sms: bool = True
    send_via_email: bool = True
    google_review_url: str = ""  # Google Business Profile review URL
    company_name: str = "Firestone Roofing and Restoration"

class ReviewRequest(BaseModel):
    contact_id: str
    channel: str = "both"  # "sms", "email", or "both"
    custom_message: Optional[str] = None

class ReviewStats(BaseModel):
    total_requests_sent: int = 0
    reviews_received: int = 0
    pending_followups: int = 0
    response_rate: float = 0.0

# ==================== AI MESSAGE GENERATION ====================

async def generate_review_request_message(contact: dict, job_info: dict, channel: str = "sms") -> str:
    """Generate personalized review request using Claude AI"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            logger.warning("EMERGENT_LLM_KEY not configured")
            return get_fallback_message(contact, channel)
        
        contact_name = contact.get('name', 'Valued Customer')
        first_name = contact_name.split()[0] if contact_name else 'there'
        address = contact.get('address', '')
        job_type = job_info.get('job_type', 'roofing project')
        completion_date = job_info.get('completion_date', '')
        
        # Different prompts for SMS vs Email
        if channel == "sms":
            max_chars = "160 characters"
            format_instruction = "Keep it under 160 characters. No greeting needed."
        else:
            max_chars = "2-3 short paragraphs"
            format_instruction = "Keep it professional but warm. Include a greeting and sign-off."
        
        system_message = f"""You are a friendly customer success representative for {os.environ.get('COMPANY_NAME', 'Firestone Roofing and Restoration')}, a roofing company.
Your job is to write personalized review requests that feel genuine and not spammy.

Key Guidelines:
- Be warm and appreciative
- Reference specifics about their project when available
- Make it easy for them to leave a review
- Don't be pushy or use excessive punctuation
- {format_instruction}"""

        session_id = f"review-{contact.get('id', 'unknown')}-{channel}"
        
        chat = LlmChat(
            api_key=api_key,
            session_id=session_id,
            system_message=system_message
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        
        prompt = f"""Write a review request {'SMS' if channel == 'sms' else 'email'} for:

Customer: {first_name}
Address: {address}
Project: {job_type}
Completed: {completion_date if completion_date else 'recently'}

The message should thank them for choosing us, mention we'd appreciate their feedback on Google, and keep it within {max_chars}."""

        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        if response:
            response = response.strip()
            # Remove quotes if AI wrapped the message
            if response.startswith('"') and response.endswith('"'):
                response = response[1:-1]
            if response.startswith("'") and response.endswith("'"):
                response = response[1:-1]
        
        return response or get_fallback_message(contact, channel)
        
    except Exception as e:
        logger.error(f"AI review message generation failed: {e}")
        return get_fallback_message(contact, channel)

def get_fallback_message(contact: dict, channel: str) -> str:
    """Fallback message if AI generation fails"""
    first_name = contact.get('name', 'there').split()[0]
    
    if channel == "sms":
        return f"Hi {first_name}! Thank you for choosing Firestone Roofing. We'd love to hear about your experience. Would you mind leaving us a quick Google review?"
    else:
        return f"""Dear {first_name},

Thank you for trusting Firestone Roofing and Restoration with your roofing project. We hope you're enjoying your new roof!

If you have a moment, we would greatly appreciate it if you could share your experience with a Google review. Your feedback helps us improve and helps other homeowners find quality roofing services.

Thank you again for your business!

Best regards,
The Firestone Roofing Team"""

async def send_review_sms(phone: str, message: str, review_url: str) -> dict:
    """Send review request via SMS"""
    try:
        account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
        auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
        from_phone = os.environ.get('TWILIO_PHONE_NUMBER')
        
        if not all([account_sid, auth_token, from_phone]):
            logger.warning("Twilio not configured")
            return {"success": False, "error": "Twilio not configured", "mock": True}
        
        from twilio.rest import Client
        client = Client(account_sid, auth_token)
        
        # Normalize phone number
        phone_clean = phone.replace("-", "").replace(" ", "").replace("(", "").replace(")", "")
        if not phone_clean.startswith("+"):
            phone_clean = "+1" + phone_clean if not phone_clean.startswith("1") else "+" + phone_clean
        
        # Append review link
        full_message = f"{message}\n\n{review_url}" if review_url else message
        
        sms = client.messages.create(
            body=full_message,
            from_=from_phone,
            to=phone_clean
        )
        
        return {"success": True, "sid": sms.sid, "status": sms.status}
        
    except Exception as e:
        logger.error(f"Twilio send failed: {e}")
        return {"success": False, "error": str(e)}

async def send_review_email(email: str, subject: str, body: str, review_url: str) -> dict:
    """Send review request via email - placeholder for email integration"""
    # This would integrate with SendGrid/Gmail when available
    logger.info(f"Email would be sent to {email}: {subject}")
    return {"success": False, "error": "Email service not configured", "mock": True}

# ==================== API ENDPOINTS ====================

@router.get("/status")
async def get_agent_status():
    """Get AI Review Agent status and configuration"""
    db = get_db()
    
    # Get config
    config = await db.ai_review_config.find_one({"type": "global"})
    if not config:
        config = ReviewAgentConfig().dict()
    else:
        config.pop("_id", None)
    
    # Get stats
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    this_month = today.replace(day=1)
    
    # Count requests
    requests_this_month = await db.review_requests.count_documents({
        "created_at": {"$gte": this_month.isoformat()}
    })
    
    # Count reviews received (tracked via webhook or manual entry)
    reviews_received = await db.review_requests.count_documents({
        "status": "reviewed",
        "created_at": {"$gte": this_month.isoformat()}
    })
    
    # Pending follow-ups
    pending_followups = await db.review_requests.count_documents({
        "status": "pending",
        "follow_up_due": {"$lte": datetime.now(timezone.utc).isoformat()}
    })
    
    # Jobs eligible for review (completed in last 30 days, no review sent)
    thirty_days_ago = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    contacted_job_ids = await db.review_requests.distinct("contact_id")
    
    eligible_count = await db.contacts.count_documents({
        "status": {"$in": ["completed", "complete", "closed"]},
        "completed_date": {"$gte": thirty_days_ago},
        "id": {"$nin": contacted_job_ids}
    })
    
    # Response rate
    total_requests = await db.review_requests.count_documents({})
    total_reviews = await db.review_requests.count_documents({"status": "reviewed"})
    response_rate = (total_reviews / total_requests * 100) if total_requests > 0 else 0
    
    stats = {
        "requests_this_month": requests_this_month,
        "reviews_received": reviews_received,
        "pending_followups": pending_followups,
        "eligible_jobs": eligible_count,
        "response_rate": round(response_rate, 1),
        "total_requests": total_requests
    }
    
    # Check service status
    twilio_configured = all([
        os.environ.get('TWILIO_ACCOUNT_SID'),
        os.environ.get('TWILIO_AUTH_TOKEN'),
        os.environ.get('TWILIO_PHONE_NUMBER')
    ])
    ai_configured = bool(os.environ.get('EMERGENT_LLM_KEY'))
    
    return {
        "config": config,
        "stats": stats,
        "twilio_configured": twilio_configured,
        "ai_configured": ai_configured,
        "ready": ai_configured and (twilio_configured or config.get("send_via_email"))
    }

@router.post("/config")
async def update_config(config: ReviewAgentConfig):
    """Update AI Review Agent configuration"""
    db = get_db()
    
    await db.ai_review_config.update_one(
        {"type": "global"},
        {"$set": {**config.dict(), "type": "global", "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    
    return {"success": True, "config": config.dict()}

@router.get("/eligible-jobs")
async def get_eligible_jobs(limit: int = 50):
    """Get jobs eligible for review requests"""
    db = get_db()
    
    # Get config for delay
    config = await db.ai_review_config.find_one({"type": "global"})
    delay_days = config.get("delay_days", 2) if config else 2
    
    # Calculate cutoff date (jobs completed at least delay_days ago)
    cutoff_date = (datetime.now(timezone.utc) - timedelta(days=delay_days)).isoformat()
    
    # Get contacts who already received review requests
    contacted_ids = await db.review_requests.distinct("contact_id")
    
    # Find eligible jobs
    eligible = await db.contacts.find({
        "status": {"$in": ["completed", "complete", "closed", "approved"]},
        "id": {"$nin": contacted_ids}
    }).sort("updated_at", -1).limit(limit).to_list(limit)
    
    # Clean up ObjectIds
    for job in eligible:
        job.pop("_id", None)
    
    return {"jobs": eligible, "total": len(eligible)}

@router.post("/send")
async def send_review_request(request: ReviewRequest):
    """Send a review request to a contact"""
    db = get_db()
    
    # Get contact
    contact = await db.contacts.find_one({"id": request.contact_id})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Get config
    config = await db.ai_review_config.find_one({"type": "global"})
    if not config:
        config = ReviewAgentConfig().dict()
    
    # Check if already requested
    existing = await db.review_requests.find_one({"contact_id": request.contact_id})
    if existing:
        request_count = existing.get("request_count", 1)
        if request_count >= config.get("max_requests_per_job", 3):
            raise HTTPException(status_code=400, detail="Maximum review requests reached for this job")
    
    results = {"sms": None, "email": None}
    
    # Prepare job info for AI
    job_info = {
        "job_type": contact.get("job_type", "roofing project"),
        "completion_date": contact.get("completed_date") or contact.get("updated_at", "")
    }
    
    # Send SMS
    if request.channel in ["sms", "both"] and config.get("send_via_sms", True):
        phone = contact.get("phone")
        if phone:
            message = request.custom_message or await generate_review_request_message(contact, job_info, "sms")
            review_url = config.get("google_review_url", "")
            results["sms"] = await send_review_sms(phone, message, review_url)
    
    # Send Email
    if request.channel in ["email", "both"] and config.get("send_via_email", True):
        email = contact.get("email")
        if email:
            message = request.custom_message or await generate_review_request_message(contact, job_info, "email")
            review_url = config.get("google_review_url", "")
            results["email"] = await send_review_email(
                email, 
                "We'd love your feedback!", 
                message, 
                review_url
            )
    
    # Log the request
    follow_up_date = datetime.now(timezone.utc) + timedelta(days=config.get("follow_up_days", 3))
    
    request_doc = {
        "contact_id": request.contact_id,
        "contact_name": contact.get("name"),
        "phone": contact.get("phone"),
        "email": contact.get("email"),
        "channel": request.channel,
        "status": "pending",
        "results": results,
        "follow_up_due": follow_up_date.isoformat(),
        "request_count": (existing.get("request_count", 0) + 1) if existing else 1,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    if existing:
        await db.review_requests.update_one(
            {"contact_id": request.contact_id},
            {"$set": request_doc}
        )
    else:
        await db.review_requests.insert_one(request_doc)
    
    return {
        "success": True,
        "results": results,
        "message": "Review request sent successfully"
    }

@router.post("/send-bulk")
async def send_bulk_review_requests(contact_ids: List[str]):
    """Send review requests to multiple contacts"""
    db = get_db()
    results = []
    
    for contact_id in contact_ids[:20]:  # Limit to 20 at a time
        try:
            result = await send_review_request(ReviewRequest(contact_id=contact_id))
            results.append({"contact_id": contact_id, "success": True, "result": result})
        except Exception as e:
            results.append({"contact_id": contact_id, "success": False, "error": str(e)})
    
    return {"results": results, "total_sent": len([r for r in results if r["success"]])}

@router.get("/requests")
async def get_review_requests(status: str = None, limit: int = 50):
    """Get all review requests"""
    db = get_db()
    
    query = {}
    if status:
        query["status"] = status
    
    requests = await db.review_requests.find(query).sort("created_at", -1).limit(limit).to_list(limit)
    
    for req in requests:
        req.pop("_id", None)
    
    return {"requests": requests}

@router.post("/requests/{contact_id}/mark-reviewed")
async def mark_as_reviewed(contact_id: str):
    """Mark a contact as having left a review"""
    db = get_db()
    
    result = await db.review_requests.update_one(
        {"contact_id": contact_id},
        {
            "$set": {
                "status": "reviewed",
                "reviewed_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Review request not found")
    
    return {"success": True, "status": "reviewed"}

@router.post("/requests/{contact_id}/follow-up")
async def send_follow_up(contact_id: str):
    """Send a follow-up review request"""
    db = get_db()
    
    # Get existing request
    existing = await db.review_requests.find_one({"contact_id": contact_id})
    if not existing:
        raise HTTPException(status_code=404, detail="No previous request found for this contact")
    
    # Send follow-up
    return await send_review_request(ReviewRequest(contact_id=contact_id))

@router.get("/analytics")
async def get_analytics(days: int = 30):
    """Get review request analytics"""
    db = get_db()
    
    start_date = datetime.now(timezone.utc) - timedelta(days=days)
    
    # Requests sent
    requests_sent = await db.review_requests.count_documents({
        "created_at": {"$gte": start_date.isoformat()}
    })
    
    # Reviews received
    reviews_received = await db.review_requests.count_documents({
        "status": "reviewed",
        "created_at": {"$gte": start_date.isoformat()}
    })
    
    # By channel
    sms_requests = await db.review_requests.count_documents({
        "channel": {"$in": ["sms", "both"]},
        "created_at": {"$gte": start_date.isoformat()}
    })
    
    email_requests = await db.review_requests.count_documents({
        "channel": {"$in": ["email", "both"]},
        "created_at": {"$gte": start_date.isoformat()}
    })
    
    # Response rate
    response_rate = (reviews_received / requests_sent * 100) if requests_sent > 0 else 0
    
    return {
        "period_days": days,
        "requests_sent": requests_sent,
        "reviews_received": reviews_received,
        "response_rate": round(response_rate, 1),
        "sms_requests": sms_requests,
        "email_requests": email_requests,
        "pending": await db.review_requests.count_documents({
            "status": "pending",
            "created_at": {"$gte": start_date.isoformat()}
        })
    }

@router.post("/trigger/job-complete")
async def trigger_job_complete_review(contact_id: str):
    """Trigger review request when a job is marked complete (called by automation)"""
    db = get_db()
    
    # Check config
    config = await db.ai_review_config.find_one({"type": "global"})
    if not config or not config.get("auto_request_enabled", True):
        return {"success": False, "reason": "Auto review requests disabled"}
    
    # Check if already requested
    existing = await db.review_requests.find_one({"contact_id": contact_id})
    if existing:
        return {"success": False, "reason": "Already requested"}
    
    # Schedule the request (instead of sending immediately)
    delay_days = config.get("delay_days", 2)
    send_date = datetime.now(timezone.utc) + timedelta(days=delay_days)
    
    scheduled_doc = {
        "contact_id": contact_id,
        "scheduled_for": send_date.isoformat(),
        "status": "scheduled",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.review_request_queue.insert_one(scheduled_doc)
    
    return {"success": True, "scheduled_for": send_date.isoformat()}

@router.get("/preview-message")
async def preview_review_message(contact_id: str, channel: str = "sms"):
    """Preview the AI-generated review message for a contact"""
    db = get_db()
    
    contact = await db.contacts.find_one({"id": contact_id})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    job_info = {
        "job_type": contact.get("job_type", "roofing project"),
        "completion_date": contact.get("completed_date") or contact.get("updated_at", "")
    }
    
    message = await generate_review_request_message(contact, job_info, channel)
    
    return {
        "channel": channel,
        "message": message,
        "contact_name": contact.get("name"),
        "contact_id": contact_id
    }
