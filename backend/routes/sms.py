"""Twilio SMS integration routes (PLACEHOLDER - requires Twilio credentials)"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone
from typing import Optional
import os
import logging
import uuid

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/sms", tags=["sms"])

# Will be set by main server
db = None

def set_db(database):
    global db
    db = database


class SMSRequest(BaseModel):
    to_phone: str
    message: str
    contact_id: Optional[str] = None
    schedule_id: Optional[str] = None


class SMSTemplate(BaseModel):
    name: str
    body: str


# Default SMS templates
SMS_TEMPLATES = {
    "appointment_reminder": {
        "name": "Appointment Reminder",
        "body": "Hi {name}, this is a reminder about your appointment with Firestone Restorations tomorrow at {time}. Location: {address}. Reply CONFIRM to confirm or call us to reschedule."
    },
    "inspection_scheduled": {
        "name": "Inspection Scheduled",
        "body": "Hi {name}, your roof inspection with Firestone Restorations is scheduled for {date} at {time}. Our team will arrive at {address}. See you soon!"
    },
    "job_complete": {
        "name": "Job Complete",
        "body": "Hi {name}, great news! Your roofing project at {address} has been completed. Thank you for choosing Firestone Restorations. We'd love your feedback!"
    },
    "follow_up": {
        "name": "Follow Up",
        "body": "Hi {name}, this is {rep_name} from Firestone Restorations. Just following up on our recent conversation. Let me know if you have any questions!"
    }
}


def get_twilio_client():
    """Get Twilio client - returns None if not configured"""
    account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
    auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
    
    if not account_sid or not auth_token:
        return None
    
    try:
        from twilio.rest import Client
        return Client(account_sid, auth_token)
    except ImportError:
        logger.warning("Twilio library not installed")
        return None


@router.get("/status")
async def get_sms_status():
    """Check if Twilio SMS is configured"""
    client = get_twilio_client()
    twilio_phone = os.environ.get('TWILIO_PHONE_NUMBER')
    
    return {
        "configured": client is not None and twilio_phone is not None,
        "phone_number": twilio_phone if twilio_phone else None,
        "message": "Twilio SMS is ready" if client and twilio_phone else "Twilio credentials not configured. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER to .env"
    }


@router.post("/send")
async def send_sms(request: SMSRequest):
    """Send an SMS message"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    client = get_twilio_client()
    twilio_phone = os.environ.get('TWILIO_PHONE_NUMBER')
    
    # Log the SMS attempt
    sms_log = {
        "id": str(uuid.uuid4()),
        "to_phone": request.to_phone,
        "message": request.message,
        "contact_id": request.contact_id,
        "schedule_id": request.schedule_id,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    if not client or not twilio_phone:
        # MOCK MODE - log but don't actually send
        sms_log["status"] = "mocked"
        sms_log["note"] = "Twilio not configured - SMS logged but not sent"
        await db.sms_logs.insert_one(sms_log)
        
        return {
            "success": True,
            "mocked": True,
            "message": "SMS logged (Twilio not configured - would have sent to " + request.to_phone + ")",
            "log_id": sms_log["id"]
        }
    
    try:
        # Actually send via Twilio
        message = client.messages.create(
            body=request.message,
            from_=twilio_phone,
            to=request.to_phone
        )
        
        sms_log["status"] = "sent"
        sms_log["twilio_sid"] = message.sid
        await db.sms_logs.insert_one(sms_log)
        
        return {
            "success": True,
            "mocked": False,
            "message_sid": message.sid,
            "log_id": sms_log["id"]
        }
        
    except Exception as e:
        logger.error(f"Error sending SMS: {e}")
        sms_log["status"] = "failed"
        sms_log["error"] = str(e)
        await db.sms_logs.insert_one(sms_log)
        
        raise HTTPException(status_code=500, detail=f"Failed to send SMS: {str(e)}")


@router.post("/send-reminder/{schedule_id}")
async def send_schedule_reminder_sms(schedule_id: str):
    """Send SMS reminder for a scheduled appointment"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    item = await db.schedule.find_one({"id": schedule_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")
    
    phone = item.get("contact_phone")
    if not phone:
        raise HTTPException(status_code=400, detail="No phone number for this contact")
    
    # Build the reminder message
    template = SMS_TEMPLATES["appointment_reminder"]["body"]
    message = template.format(
        name=item.get("contact_name", "there"),
        time=item.get("scheduled_time", "TBD"),
        address=item.get("address", "your location")
    )
    
    result = await send_sms(SMSRequest(
        to_phone=phone,
        message=message,
        schedule_id=schedule_id
    ))
    
    # Mark SMS reminder as sent
    await db.schedule.update_one(
        {"id": schedule_id},
        {"$set": {"sms_reminder_sent": True}}
    )
    
    return result


@router.get("/templates")
async def get_sms_templates():
    """Get available SMS templates"""
    return SMS_TEMPLATES


@router.get("/logs")
async def get_sms_logs(contact_id: Optional[str] = None, limit: int = 50):
    """Get SMS logs"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    query = {}
    if contact_id:
        query["contact_id"] = contact_id
    
    logs = await db.sms_logs.find(query, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return logs
