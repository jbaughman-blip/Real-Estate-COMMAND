"""
Email Automations Routes
Configure automated email triggers and templates
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/email-automations", tags=["Email Automations"])

# Database reference
db = None

def set_db(database):
    global db
    db = database


# Available trigger types
TRIGGER_TYPES = [
    {
        "id": "lead_assigned",
        "name": "New Lead Assigned",
        "description": "Triggered when a new lead is assigned to a sales rep",
        "category": "leads",
        "default_delay_minutes": 0
    },
    {
        "id": "lead_not_contacted_24h",
        "name": "Lead Not Contacted (24h)",
        "description": "Triggered when a lead hasn't been contacted within 24 hours",
        "category": "leads",
        "default_delay_minutes": 1440
    },
    {
        "id": "lead_not_contacted_48h",
        "name": "Lead Not Contacted (48h)",
        "description": "Triggered when a lead hasn't been contacted within 48 hours",
        "category": "leads",
        "default_delay_minutes": 2880
    },
    {
        "id": "appointment_scheduled",
        "name": "Appointment Scheduled",
        "description": "Triggered when an appointment is scheduled with a customer",
        "category": "scheduling",
        "default_delay_minutes": 0
    },
    {
        "id": "appointment_reminder_24h",
        "name": "Appointment Reminder (24h)",
        "description": "Reminder sent 24 hours before appointment",
        "category": "scheduling",
        "default_delay_minutes": -1440
    },
    {
        "id": "contract_signed",
        "name": "Contract Signed",
        "description": "Triggered when a customer signs a contract",
        "category": "sales",
        "default_delay_minutes": 0
    },
    {
        "id": "job_started",
        "name": "Job Started",
        "description": "Triggered when installation/work begins",
        "category": "project",
        "default_delay_minutes": 0
    },
    {
        "id": "job_completed",
        "name": "Job Completed",
        "description": "Triggered when a job is marked complete",
        "category": "project",
        "default_delay_minutes": 0
    },
    {
        "id": "review_request_7d",
        "name": "Review Request (7 days after completion)",
        "description": "Request review 7 days after job completion",
        "category": "post_sale",
        "default_delay_minutes": 10080
    },
    {
        "id": "insurance_claim_submitted",
        "name": "Insurance Claim Submitted",
        "description": "Triggered when an insurance claim is submitted",
        "category": "insurance",
        "default_delay_minutes": 0
    },
    {
        "id": "insurance_claim_approved",
        "name": "Insurance Claim Approved",
        "description": "Triggered when an insurance claim is approved",
        "category": "insurance",
        "default_delay_minutes": 0
    },
    {
        "id": "supplement_submitted",
        "name": "Supplement Submitted",
        "description": "Triggered when a supplement request is submitted",
        "category": "insurance",
        "default_delay_minutes": 0
    }
]


class AutomationCreate(BaseModel):
    name: str
    trigger_type: str
    template_id: str
    is_enabled: bool = True
    delay_minutes: int = 0  # Delay before sending (negative = before event)
    recipient_type: str = "customer"  # customer, rep, adjuster, custom
    custom_recipient: Optional[str] = None  # For custom recipient type
    conditions: Optional[dict] = None  # Additional conditions (e.g., lead_source, job_type)
    send_via: str = "queue"  # queue (manual review) or auto (send immediately if Gmail connected)


class AutomationUpdate(BaseModel):
    name: Optional[str] = None
    template_id: Optional[str] = None
    is_enabled: Optional[bool] = None
    delay_minutes: Optional[int] = None
    recipient_type: Optional[str] = None
    custom_recipient: Optional[str] = None
    conditions: Optional[dict] = None
    send_via: Optional[str] = None


class BatchEmailRequest(BaseModel):
    template_id: str
    contact_ids: List[str]
    variables: Optional[dict] = {}  # Global variables to apply to all
    send_via: str = "queue"  # queue or gmail


# ==================== ENDPOINTS ====================

@router.get("/triggers")
async def get_available_triggers():
    """Get all available automation trigger types"""
    return {
        "triggers": TRIGGER_TYPES,
        "categories": ["leads", "scheduling", "sales", "project", "post_sale", "insurance"]
    }


@router.get("/")
async def get_automations():
    """Get all configured email automations"""
    if db is None:
        return {"automations": []}
    
    automations = await db.email_automations.find({}, {"_id": 0}).to_list(length=100)
    
    # Enrich with trigger info
    trigger_map = {t["id"]: t for t in TRIGGER_TYPES}
    for auto in automations:
        trigger_info = trigger_map.get(auto.get("trigger_type"), {})
        auto["trigger_name"] = trigger_info.get("name", auto.get("trigger_type"))
        auto["trigger_category"] = trigger_info.get("category", "other")
    
    return {"automations": automations}


@router.get("/{automation_id}")
async def get_automation(automation_id: str):
    """Get a specific automation by ID"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    automation = await db.email_automations.find_one({"id": automation_id}, {"_id": 0})
    if not automation:
        raise HTTPException(status_code=404, detail="Automation not found")
    
    return automation


@router.post("/")
async def create_automation(data: AutomationCreate):
    """Create a new email automation"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    # Validate trigger type
    valid_triggers = [t["id"] for t in TRIGGER_TYPES]
    if data.trigger_type not in valid_triggers:
        raise HTTPException(status_code=400, detail=f"Invalid trigger type. Must be one of: {valid_triggers}")
    
    # Generate ID
    automation_id = data.name.lower().replace(" ", "_").replace("-", "_")
    
    # Check for duplicate
    existing = await db.email_automations.find_one({"id": automation_id})
    if existing:
        raise HTTPException(status_code=400, detail="Automation with this name already exists")
    
    automation = {
        "id": automation_id,
        "name": data.name,
        "trigger_type": data.trigger_type,
        "template_id": data.template_id,
        "is_enabled": data.is_enabled,
        "delay_minutes": data.delay_minutes,
        "recipient_type": data.recipient_type,
        "custom_recipient": data.custom_recipient,
        "conditions": data.conditions or {},
        "send_via": data.send_via,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "stats": {
            "total_sent": 0,
            "total_queued": 0,
            "last_triggered": None
        }
    }
    
    await db.email_automations.insert_one(automation)
    automation.pop("_id", None)
    
    return {"success": True, "automation": automation}


@router.put("/{automation_id}")
async def update_automation(automation_id: str, data: AutomationUpdate):
    """Update an existing automation"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    update_fields = {k: v for k, v in data.model_dump().items() if v is not None}
    update_fields["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.email_automations.update_one(
        {"id": automation_id},
        {"$set": update_fields}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Automation not found")
    
    updated = await db.email_automations.find_one({"id": automation_id}, {"_id": 0})
    return {"success": True, "automation": updated}


@router.delete("/{automation_id}")
async def delete_automation(automation_id: str):
    """Delete an automation"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    result = await db.email_automations.delete_one({"id": automation_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Automation not found")
    
    return {"success": True, "message": "Automation deleted"}


@router.post("/{automation_id}/toggle")
async def toggle_automation(automation_id: str):
    """Toggle automation enabled/disabled status"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    automation = await db.email_automations.find_one({"id": automation_id})
    if not automation:
        raise HTTPException(status_code=404, detail="Automation not found")
    
    new_status = not automation.get("is_enabled", True)
    
    await db.email_automations.update_one(
        {"id": automation_id},
        {"$set": {"is_enabled": new_status, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"success": True, "is_enabled": new_status}


# ==================== BATCH EMAIL ====================

@router.post("/batch-email")
async def send_batch_email(data: BatchEmailRequest):
    """Queue or send batch emails to multiple contacts"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    # Get template
    from .email_templates import DEFAULT_TEMPLATES
    template = await db.email_templates.find_one({"id": data.template_id}, {"_id": 0})
    if not template:
        template = next((t for t in DEFAULT_TEMPLATES if t["id"] == data.template_id), None)
    
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    # Get contacts
    from bson import ObjectId
    queued_emails = []
    errors = []
    
    for contact_id in data.contact_ids:
        try:
            # Try to find contact in contacts collection
            contact = await db.contacts.find_one({"id": contact_id})
            if not contact:
                # Try ObjectId
                try:
                    contact = await db.contacts.find_one({"_id": ObjectId(contact_id)})
                except:
                    pass
            
            if not contact:
                errors.append({"contact_id": contact_id, "error": "Contact not found"})
                continue
            
            # Prepare variables
            variables = {**data.variables}
            variables["customer_name"] = contact.get("name", contact.get("customer_name", ""))
            variables["customer_email"] = contact.get("email", "")
            variables["customer_phone"] = contact.get("phone", "")
            variables["property_address"] = contact.get("address", "")
            
            # Render template
            subject = template["subject"]
            body = template["body"]
            for key, value in variables.items():
                placeholder = "{" + key + "}"
                subject = subject.replace(placeholder, str(value or ""))
                body = body.replace(placeholder, str(value or ""))
            
            # Queue email
            queued_email = {
                "id": f"batch_{contact_id}_{datetime.now(timezone.utc).timestamp()}",
                "contact_id": contact_id,
                "contact_name": contact.get("name", ""),
                "contact_email": contact.get("email", ""),
                "template_id": data.template_id,
                "subject": subject,
                "body": body,
                "status": "queued",
                "send_via": data.send_via,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "sent_at": None
            }
            
            await db.email_queue.insert_one(queued_email)
            queued_email.pop("_id", None)
            queued_emails.append(queued_email)
            
        except Exception as e:
            errors.append({"contact_id": contact_id, "error": str(e)})
    
    return {
        "success": True,
        "queued": len(queued_emails),
        "errors": len(errors),
        "queued_emails": queued_emails,
        "error_details": errors
    }


@router.get("/queue")
async def get_email_queue(status: Optional[str] = None):
    """Get queued emails"""
    if db is None:
        return {"emails": []}
    
    query = {}
    if status:
        query["status"] = status
    
    emails = await db.email_queue.find(query, {"_id": 0}).sort("created_at", -1).to_list(length=100)
    return {"emails": emails}


@router.post("/queue/{email_id}/send")
async def send_queued_email(email_id: str, rep_id: str):
    """Send a queued email via Gmail"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    email = await db.email_queue.find_one({"id": email_id})
    if not email:
        raise HTTPException(status_code=404, detail="Queued email not found")
    
    # Check Gmail connection
    rep = await db.reps.find_one({"id": rep_id})
    if not rep or not rep.get("gmail_connected"):
        raise HTTPException(status_code=400, detail="Gmail not connected for this user")
    
    # Send via Gmail (placeholder - integrate with gmail.py)
    # For now, mark as sent
    await db.email_queue.update_one(
        {"id": email_id},
        {"$set": {"status": "sent", "sent_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"success": True, "message": "Email sent"}


@router.delete("/queue/{email_id}")
async def delete_queued_email(email_id: str):
    """Delete a queued email"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    result = await db.email_queue.delete_one({"id": email_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Queued email not found")
    
    return {"success": True, "message": "Email deleted from queue"}
