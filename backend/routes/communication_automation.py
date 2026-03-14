"""
Communication Automation Module
Handles automated communication sequences for new leads.

Sequence:
1. Immediately — Welcome text/email
2. 30 minutes — Rep reminder notification (if no contact)
3. 2 hours — Second email to lead (if no contact)
4. 24 hours — Escalation to manager (if no contact)
5. 3 days — Value content email
6. 7 days — Final follow-up with calendar link
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
import uuid
import asyncio
import logging

router = APIRouter(prefix="/api/communication-automation", tags=["Communication Automation"])

# Module-level database reference
db = None

def set_db(database):
    global db
    db = database

logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class AutomationStep(BaseModel):
    step_number: int
    name: str
    delay_minutes: int  # Minutes after lead creation
    message_type: str  # "email", "sms", "notification", "escalation"
    recipient: str  # "lead", "rep", "manager"
    template_key: str
    is_active: bool = True

class AutomationTemplate(BaseModel):
    key: str
    name: str
    subject: Optional[str] = None  # For emails
    body: str
    variables: List[str] = []  # Available merge fields

class AutomationSequence(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    trigger: str  # "new_lead", "lost_lead", etc.
    steps: List[AutomationStep]
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class LeadAutomationStatus(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    lead_id: str
    contact_id: str
    sequence_id: str
    current_step: int = 0
    status: str = "active"  # "active", "completed", "stopped", "paused"
    started_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    stopped_at: Optional[datetime] = None
    stop_reason: Optional[str] = None
    next_action_at: Optional[datetime] = None
    completed_steps: List[int] = []

class CommunicationLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    lead_id: str
    contact_id: str
    automation_status_id: Optional[str] = None
    step_number: Optional[int] = None
    type: str  # "email", "sms", "notification", "escalation"
    recipient: str
    subject: Optional[str] = None
    body: str
    status: str = "sent"  # "sent", "delivered", "failed", "pending"
    sent_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    metadata: Dict[str, Any] = {}

# ==================== DEFAULT TEMPLATES ====================

DEFAULT_TEMPLATES = {
    "welcome_sms": {
        "key": "welcome_sms",
        "name": "Welcome SMS",
        "body": "Thanks for reaching out to Firestone Restorations! One of our roofing specialists will contact you shortly. Questions? Reply to this text!",
        "variables": ["lead_name", "rep_name", "company_phone"]
    },
    "welcome_email": {
        "key": "welcome_email",
        "name": "Welcome Email",
        "subject": "Thanks for contacting Firestone Restorations!",
        "body": """Hi {lead_name},

Thank you for reaching out to Firestone Restorations! We're excited to help you with your roofing needs.

One of our roofing specialists, {rep_name}, will be contacting you shortly to discuss your project and answer any questions.

In the meantime, feel free to reply to this email or call us at (330) 555-ROOF.

Best regards,
The Firestone Restorations Team""",
        "variables": ["lead_name", "rep_name", "company_phone"]
    },
    "rep_reminder": {
        "key": "rep_reminder",
        "name": "Rep Reminder Notification",
        "subject": "Reminder: Contact new lead",
        "body": "You have a new lead ({lead_name}) waiting for contact. They submitted an inquiry {time_ago}. Please reach out ASAP!",
        "variables": ["lead_name", "lead_phone", "lead_email", "time_ago"]
    },
    "followup_2hr": {
        "key": "followup_2hr",
        "name": "2-Hour Follow-up Email",
        "subject": "We haven't forgotten about you!",
        "body": """Hi {lead_name},

We haven't forgotten about you! {rep_name} will be reaching out today to discuss your roofing project.

If you'd prefer to schedule a specific time, you can book directly here: {calendar_link}

Thanks for your patience!

Best regards,
The Firestone Restorations Team""",
        "variables": ["lead_name", "rep_name", "calendar_link"]
    },
    "manager_escalation": {
        "key": "manager_escalation",
        "name": "Manager Escalation Alert",
        "subject": "URGENT: Lead not contacted in 24 hours",
        "body": "Lead {lead_name} has not been contacted in 24 hours. Assigned rep: {rep_name}. Please follow up immediately or reassign.",
        "variables": ["lead_name", "rep_name", "lead_phone", "lead_email"]
    },
    "value_content": {
        "key": "value_content",
        "name": "Value Content Email (Day 3)",
        "subject": "5 Signs Your Roof Needs Attention",
        "body": """Hi {lead_name},

While you're considering your roofing options, here are 5 warning signs that your roof may need attention:

1. Missing or damaged shingles
2. Water stains on ceilings or walls
3. Daylight visible through roof boards
4. Sagging roof deck
5. Granules in gutters

Not sure what you're dealing with? Our team offers FREE roof inspections with no obligation.

Ready to schedule? Click here: {calendar_link}

Best regards,
{rep_name}
Firestone Restorations""",
        "variables": ["lead_name", "rep_name", "calendar_link"]
    },
    "final_followup": {
        "key": "final_followup",
        "name": "Final Follow-up Email (Day 7)",
        "subject": "Still interested in your free roof inspection?",
        "body": """Hi {lead_name},

It's been a week since you reached out about your roofing project. We wanted to check in one more time.

If you're still interested, we'd love to schedule your FREE roof inspection at a time that works for you: {calendar_link}

If your plans have changed, no worries at all! We're here whenever you need us.

Best regards,
{rep_name}
Firestone Restorations
(330) 555-ROOF""",
        "variables": ["lead_name", "rep_name", "calendar_link"]
    }
}

DEFAULT_SEQUENCE = {
    "name": "New Lead Automation",
    "trigger": "new_lead",
    "steps": [
        {
            "step_number": 1,
            "name": "Welcome Message",
            "delay_minutes": 0,
            "message_type": "email",
            "recipient": "lead",
            "template_key": "welcome_email",
            "is_active": True
        },
        {
            "step_number": 2,
            "name": "Rep Reminder (30 min)",
            "delay_minutes": 30,
            "message_type": "notification",
            "recipient": "rep",
            "template_key": "rep_reminder",
            "is_active": True
        },
        {
            "step_number": 3,
            "name": "Follow-up Email (2 hr)",
            "delay_minutes": 120,
            "message_type": "email",
            "recipient": "lead",
            "template_key": "followup_2hr",
            "is_active": True
        },
        {
            "step_number": 4,
            "name": "Manager Escalation (24 hr)",
            "delay_minutes": 1440,
            "message_type": "escalation",
            "recipient": "manager",
            "template_key": "manager_escalation",
            "is_active": True
        },
        {
            "step_number": 5,
            "name": "Value Content (3 days)",
            "delay_minutes": 4320,
            "message_type": "email",
            "recipient": "lead",
            "template_key": "value_content",
            "is_active": True
        },
        {
            "step_number": 6,
            "name": "Final Follow-up (7 days)",
            "delay_minutes": 10080,
            "message_type": "email",
            "recipient": "lead",
            "template_key": "final_followup",
            "is_active": True
        }
    ],
    "is_active": True
}

# ==================== HELPER FUNCTIONS ====================

def replace_variables(template: str, variables: Dict[str, str]) -> str:
    """Replace template variables with actual values"""
    result = template
    for key, value in variables.items():
        result = result.replace(f"{{{key}}}", str(value))
    return result

async def get_or_create_default_sequence():
    """Get or create the default new lead automation sequence"""
    sequence = await db.automation_sequences.find_one({"trigger": "new_lead"})
    if not sequence:
        sequence = {
            "id": str(uuid.uuid4()),
            **DEFAULT_SEQUENCE,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        await db.automation_sequences.insert_one(sequence)
    return sequence

async def get_or_create_templates():
    """Initialize default templates if they don't exist"""
    for key, template in DEFAULT_TEMPLATES.items():
        existing = await db.automation_templates.find_one({"key": key})
        if not existing:
            await db.automation_templates.insert_one({
                **template,
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc)
            })

# ==================== API ENDPOINTS ====================

# --- Sequence Management ---

@router.get("/sequences")
async def get_sequences():
    """Get all automation sequences"""
    await get_or_create_default_sequence()
    sequences = await db.automation_sequences.find({}, {"_id": 0}).to_list(100)
    return sequences

@router.get("/sequences/{sequence_id}")
async def get_sequence(sequence_id: str):
    """Get a specific automation sequence"""
    sequence = await db.automation_sequences.find_one({"id": sequence_id}, {"_id": 0})
    if not sequence:
        raise HTTPException(status_code=404, detail="Sequence not found")
    return sequence

@router.put("/sequences/{sequence_id}")
async def update_sequence(sequence_id: str, data: Dict[str, Any]):
    """Update an automation sequence"""
    sequence = await db.automation_sequences.find_one({"id": sequence_id})
    if not sequence:
        raise HTTPException(status_code=404, detail="Sequence not found")
    
    data["updated_at"] = datetime.now(timezone.utc)
    await db.automation_sequences.update_one(
        {"id": sequence_id},
        {"$set": data}
    )
    
    updated = await db.automation_sequences.find_one({"id": sequence_id}, {"_id": 0})
    return updated

@router.put("/sequences/{sequence_id}/toggle")
async def toggle_sequence(sequence_id: str):
    """Toggle a sequence on/off"""
    sequence = await db.automation_sequences.find_one({"id": sequence_id})
    if not sequence:
        raise HTTPException(status_code=404, detail="Sequence not found")
    
    new_status = not sequence.get("is_active", True)
    await db.automation_sequences.update_one(
        {"id": sequence_id},
        {"$set": {"is_active": new_status, "updated_at": datetime.now(timezone.utc)}}
    )
    
    return {"success": True, "is_active": new_status}

# --- Template Management ---

@router.get("/templates")
async def get_templates():
    """Get all communication templates"""
    await get_or_create_templates()
    templates = await db.automation_templates.find({}, {"_id": 0}).to_list(100)
    return templates

@router.get("/templates/{template_key}")
async def get_template(template_key: str):
    """Get a specific template"""
    template = await db.automation_templates.find_one({"key": template_key}, {"_id": 0})
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return template

@router.put("/templates/{template_key}")
async def update_template(template_key: str, data: Dict[str, Any]):
    """Update a template"""
    template = await db.automation_templates.find_one({"key": template_key})
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    # Don't allow changing the key
    if "key" in data:
        del data["key"]
    
    data["updated_at"] = datetime.now(timezone.utc)
    await db.automation_templates.update_one(
        {"key": template_key},
        {"$set": data}
    )
    
    updated = await db.automation_templates.find_one({"key": template_key}, {"_id": 0})
    return updated

# --- Automation Trigger & Control ---

@router.post("/trigger/new-lead")
async def trigger_new_lead_automation(data: Dict[str, Any]):
    """
    Trigger automation sequence for a new lead.
    Called when a lead is created from Instant Estimator, manual entry, or Lead Carousel.
    """
    lead_id = data.get("lead_id")
    contact_id = data.get("contact_id")
    
    if not lead_id or not contact_id:
        raise HTTPException(status_code=400, detail="lead_id and contact_id required")
    
    # Get the active sequence for new leads
    sequence = await db.automation_sequences.find_one({"trigger": "new_lead", "is_active": True})
    if not sequence:
        # Create default if none exists
        sequence = await get_or_create_default_sequence()
    
    # Check if automation already exists for this lead
    existing = await db.lead_automation_status.find_one({
        "lead_id": lead_id,
        "status": "active"
    })
    if existing:
        return {"success": True, "message": "Automation already active", "status_id": existing["id"]}
    
    # Create automation status
    now = datetime.now(timezone.utc)
    first_step = sequence["steps"][0] if sequence["steps"] else None
    
    status = {
        "id": str(uuid.uuid4()),
        "lead_id": lead_id,
        "contact_id": contact_id,
        "sequence_id": sequence["id"],
        "current_step": 1,
        "status": "active",
        "started_at": now,
        "next_action_at": now + timedelta(minutes=first_step["delay_minutes"]) if first_step else None,
        "completed_steps": []
    }
    
    await db.lead_automation_status.insert_one(status)
    
    # Execute immediate step (step 1 with delay_minutes = 0)
    if first_step and first_step["delay_minutes"] == 0:
        await execute_automation_step(status["id"], 1)
    
    return {"success": True, "status_id": status["id"], "message": "Automation started"}

@router.post("/stop/{lead_id}")
async def stop_automation(lead_id: str, data: Dict[str, Any] = {}):
    """
    Stop automation for a lead (e.g., when rep logs first contact).
    """
    reason = data.get("reason", "Manual stop")
    
    result = await db.lead_automation_status.update_many(
        {"lead_id": lead_id, "status": "active"},
        {"$set": {
            "status": "stopped",
            "stopped_at": datetime.now(timezone.utc),
            "stop_reason": reason
        }}
    )
    
    if result.modified_count == 0:
        return {"success": True, "message": "No active automation found"}
    
    # Log the stop event
    await db.communication_logs.insert_one({
        "id": str(uuid.uuid4()),
        "lead_id": lead_id,
        "contact_id": data.get("contact_id", ""),
        "type": "system",
        "recipient": "system",
        "body": f"Automation stopped: {reason}",
        "status": "logged",
        "sent_at": datetime.now(timezone.utc),
        "metadata": {"reason": reason}
    })
    
    return {"success": True, "message": f"Automation stopped for lead {lead_id}"}

@router.get("/status/{lead_id}")
async def get_automation_status(lead_id: str):
    """Get automation status for a lead"""
    statuses = await db.lead_automation_status.find(
        {"lead_id": lead_id},
        {"_id": 0}
    ).sort("started_at", -1).to_list(10)
    
    return statuses

# --- Communication Logs ---

@router.get("/logs/{contact_id}")
async def get_communication_logs(contact_id: str, limit: int = 50):
    """Get communication logs for a contact (for timeline display)"""
    logs = await db.communication_logs.find(
        {"contact_id": contact_id},
        {"_id": 0}
    ).sort("sent_at", -1).to_list(limit)
    
    return logs

@router.get("/logs/lead/{lead_id}")
async def get_lead_communication_logs(lead_id: str, limit: int = 50):
    """Get communication logs for a lead"""
    logs = await db.communication_logs.find(
        {"lead_id": lead_id},
        {"_id": 0}
    ).sort("sent_at", -1).to_list(limit)
    
    return logs

# --- Step Execution ---

async def execute_automation_step(status_id: str, step_number: int):
    """Execute a specific automation step"""
    status = await db.lead_automation_status.find_one({"id": status_id})
    if not status or status["status"] != "active":
        return False
    
    sequence = await db.automation_sequences.find_one({"id": status["sequence_id"]})
    if not sequence:
        return False
    
    # Find the step
    step = next((s for s in sequence["steps"] if s["step_number"] == step_number), None)
    if not step or not step.get("is_active", True):
        return False
    
    # Get template
    template = await db.automation_templates.find_one({"key": step["template_key"]})
    if not template:
        logger.error(f"Template not found: {step['template_key']}")
        return False
    
    # Get lead/contact info
    contact = await db.contacts.find_one({"id": status["contact_id"]})
    if not contact:
        logger.error(f"Contact not found: {status['contact_id']}")
        return False
    
    # Get rep info
    rep = None
    if contact.get("rep_id"):
        rep = await db.reps.find_one({"id": contact["rep_id"]})
    
    # Build variables
    variables = {
        "lead_name": contact.get("name", "there"),
        "lead_phone": contact.get("phone", ""),
        "lead_email": contact.get("email", ""),
        "rep_name": rep.get("name", "Your Firestone Rep") if rep else "Your Firestone Rep",
        "calendar_link": rep.get("calendar_link", "https://calendly.com/firestone") if rep else "https://calendly.com/firestone",
        "company_phone": "(330) 555-ROOF",
        "time_ago": get_time_ago(status["started_at"])
    }
    
    # Replace variables in template
    body = replace_variables(template.get("body", ""), variables)
    subject = replace_variables(template.get("subject", ""), variables) if template.get("subject") else None
    
    # Determine recipient
    recipient_email = ""
    recipient_name = ""
    if step["recipient"] == "lead":
        recipient_email = contact.get("email", "")
        recipient_name = contact.get("name", "")
    elif step["recipient"] == "rep" and rep:
        recipient_email = rep.get("email", "")
        recipient_name = rep.get("name", "")
    elif step["recipient"] == "manager":
        # Get manager (admin user)
        manager = await db.reps.find_one({"role": {"$in": ["admin", "manager", "owner"]}})
        if manager:
            recipient_email = manager.get("email", "")
            recipient_name = manager.get("name", "")
    
    # Log the communication (simulated send for now)
    log_entry = {
        "id": str(uuid.uuid4()),
        "lead_id": status["lead_id"],
        "contact_id": status["contact_id"],
        "automation_status_id": status_id,
        "step_number": step_number,
        "type": step["message_type"],
        "recipient": recipient_email or step["recipient"],
        "subject": subject,
        "body": body,
        "status": "sent",  # In production, this would be "pending" until actually sent
        "sent_at": datetime.now(timezone.utc),
        "metadata": {
            "step_name": step["name"],
            "template_key": step["template_key"],
            "recipient_name": recipient_name
        }
    }
    
    await db.communication_logs.insert_one(log_entry)
    
    # Update status
    completed_steps = status.get("completed_steps", [])
    completed_steps.append(step_number)
    
    # Calculate next step
    next_step = next((s for s in sequence["steps"] if s["step_number"] > step_number and s.get("is_active", True)), None)
    
    update_data = {
        "completed_steps": completed_steps,
        "current_step": next_step["step_number"] if next_step else step_number
    }
    
    if next_step:
        update_data["next_action_at"] = status["started_at"] + timedelta(minutes=next_step["delay_minutes"])
    else:
        update_data["status"] = "completed"
        update_data["next_action_at"] = None
    
    await db.lead_automation_status.update_one(
        {"id": status_id},
        {"$set": update_data}
    )
    
    logger.info(f"Executed step {step_number} for lead {status['lead_id']}: {step['name']}")
    return True

def get_time_ago(dt: datetime) -> str:
    """Get human-readable time ago string"""
    now = datetime.now(timezone.utc)
    diff = now - dt
    
    if diff.total_seconds() < 60:
        return "just now"
    elif diff.total_seconds() < 3600:
        minutes = int(diff.total_seconds() / 60)
        return f"{minutes} minute{'s' if minutes != 1 else ''} ago"
    elif diff.total_seconds() < 86400:
        hours = int(diff.total_seconds() / 3600)
        return f"{hours} hour{'s' if hours != 1 else ''} ago"
    else:
        days = int(diff.total_seconds() / 86400)
        return f"{days} day{'s' if days != 1 else ''} ago"

# --- Background Job Processing ---

@router.post("/process-pending")
async def process_pending_automations():
    """
    Process pending automation steps.
    This should be called periodically (e.g., every minute) by a scheduler.
    """
    now = datetime.now(timezone.utc)
    
    # Find all active automations with pending actions
    pending = await db.lead_automation_status.find({
        "status": "active",
        "next_action_at": {"$lte": now}
    }).to_list(100)
    
    processed = 0
    for status in pending:
        # Check if lead has been contacted (stop automation if so)
        contact = await db.contacts.find_one({"id": status["contact_id"]})
        if contact and contact.get("first_contact_at"):
            # Lead has been contacted, stop automation
            await stop_automation(status["lead_id"], {"reason": "First contact logged"})
            continue
        
        # Execute the current step
        success = await execute_automation_step(status["id"], status["current_step"])
        if success:
            processed += 1
    
    return {"success": True, "processed": processed, "timestamp": now.isoformat()}

# --- Dashboard Stats ---

@router.get("/stats")
async def get_automation_stats():
    """Get automation statistics for dashboard"""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=now.weekday())
    month_start = today_start.replace(day=1)
    
    # Count active automations
    active_count = await db.lead_automation_status.count_documents({"status": "active"})
    
    # Count completed this month
    completed_month = await db.lead_automation_status.count_documents({
        "status": "completed",
        "started_at": {"$gte": month_start}
    })
    
    # Count stopped (converted) this month
    stopped_month = await db.lead_automation_status.count_documents({
        "status": "stopped",
        "stop_reason": "First contact logged",
        "stopped_at": {"$gte": month_start}
    })
    
    # Communications sent today
    comms_today = await db.communication_logs.count_documents({
        "sent_at": {"$gte": today_start},
        "status": "sent"
    })
    
    # Communications sent this week
    comms_week = await db.communication_logs.count_documents({
        "sent_at": {"$gte": week_start},
        "status": "sent"
    })
    
    # Get step completion breakdown
    pipeline = [
        {"$match": {"sent_at": {"$gte": month_start}}},
        {"$group": {
            "_id": "$step_number",
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]
    step_breakdown = await db.communication_logs.aggregate(pipeline).to_list(10)
    
    return {
        "active_automations": active_count,
        "completed_this_month": completed_month,
        "leads_contacted_this_month": stopped_month,
        "communications_today": comms_today,
        "communications_this_week": comms_week,
        "step_breakdown": step_breakdown,
        "conversion_rate": round((stopped_month / max(completed_month + stopped_month, 1)) * 100, 1)
    }
