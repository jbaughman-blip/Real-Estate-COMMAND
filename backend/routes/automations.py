"""
CRM Automation Routes
Handles automated workflows for:
- Stale Lead Revival (3, 7, 14, 30 day sequences)
- Supplement Follow-ups (48hr auto-follow-up to adjusters)
- Invoice Aging (7, 14, 30, 60 day reminders)
- Job Progress Updates (crew arrival/departure, photo triggers)
- Financing Follow-ups (abandoned financing reminders)
- Weather-Triggered Outreach (storm alerts to affected zip codes)
- Claim Status Updates (insurance approval notifications)
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os
import json
import httpx

router = APIRouter(prefix="/api/automations", tags=["automations"])

# Get database from server.py
def get_db():
    from server import db
    return db

# Ohio Counties to monitor for weather
MONITORED_COUNTIES = ["Medina", "Summit", "Stark", "Wayne"]
MONITORED_STATE = "OH"

# ==================== MODELS ====================

class AutomationConfig(BaseModel):
    automation_type: str
    enabled: bool = True
    settings: Dict[str, Any] = {}

class LeadSequenceStep(BaseModel):
    day: int
    channel: str  # "sms", "email", "both"
    template_id: str
    subject: Optional[str] = None

# ==================== AUTOMATION SETTINGS ====================

# Default automation configurations
DEFAULT_AUTOMATIONS = {
    "stale_lead_revival": {
        "enabled": True,
        "sequence": [
            {"day": 3, "channel": "sms", "template": "stale_lead_3day"},
            {"day": 7, "channel": "email", "template": "stale_lead_7day"},
            {"day": 14, "channel": "both", "template": "stale_lead_14day"},
            {"day": 30, "channel": "email", "template": "stale_lead_30day_final"},
        ]
    },
    "supplement_followup": {
        "enabled": True,
        "hours_delay": 48,
        "max_followups": 3,
        "escalation_days": 5
    },
    "invoice_aging": {
        "enabled": True,
        "reminders": [
            {"days": 7, "channel": "email", "template": "invoice_reminder_7day"},
            {"days": 14, "channel": "both", "template": "invoice_reminder_14day"},
            {"days": 30, "channel": "both", "template": "invoice_reminder_30day"},
            {"days": 60, "channel": "email", "template": "invoice_final_notice"},
        ]
    },
    "job_progress_updates": {
        "enabled": True,
        "notify_on_arrival": True,
        "notify_on_departure": True,
        "notify_on_photo": True,
        "notify_on_completion": True,
        "request_review_on_completion": True
    },
    "financing_followup": {
        "enabled": True,
        "hours_delay": 24,
        "template": "financing_reminder"
    },
    "weather_outreach": {
        "enabled": True,
        "counties": MONITORED_COUNTIES,
        "state": MONITORED_STATE,
        "triggers": ["hail", "wind", "tornado", "severe_storm"],
        "campaign_template": "storm_damage_inspection"
    },
    "claim_status_updates": {
        "enabled": True,
        "notify_on_approval": True,
        "notify_on_denial": True,
        "auto_schedule_on_approval": True
    }
}

# ==================== MESSAGE TEMPLATES ====================

MESSAGE_TEMPLATES = {
    # Stale Lead Revival
    "stale_lead_3day": {
        "sms": "Hi {name}! This is {rep_name} from Firestone Restorations. Just following up on your roof inspection request. Do you have 5 mins to chat today? Reply STOP to opt out.",
        "email_subject": "Quick follow-up on your roof inspection",
        "email_body": """Hi {name},

I wanted to follow up on your recent inquiry about a roof inspection. I know life gets busy, so I wanted to make sure this didn't slip through the cracks.

We're still happy to provide a FREE, no-obligation inspection at your convenience. Most inspections take just 30-45 minutes.

Would any of these times work for you this week?
- Tomorrow morning (9am-12pm)
- Tomorrow afternoon (1pm-5pm)  
- This weekend

Just reply to this email or call me at {rep_phone}.

Best,
{rep_name}
Firestone Restorations"""
    },
    "stale_lead_7day": {
        "sms": "Hi {name}, still interested in that free roof inspection? We have openings this week. Text back a good time or call {rep_phone}. - {rep_name}, Firestone",
        "email_subject": "Your roof inspection - still available",
        "email_body": """Hi {name},

I reached out last week about scheduling your roof inspection and wanted to check in one more time.

With storm season approaching, it's a great time to make sure your roof is in good shape. Our inspection is completely free and comes with a detailed report.

If you're still interested, I have availability this week. Just let me know what works best for you.

Thanks,
{rep_name}
{rep_phone}"""
    },
    "stale_lead_14day": {
        "sms": "Hey {name}! Before I close out your file, wanted to check one more time - still need that roof inspection? Limited slots this month. - {rep_name}",
        "email_subject": "One more check-in before I close your file",
        "email_body": """Hi {name},

I've tried reaching out a couple times about your roof inspection request. I completely understand if the timing isn't right.

Before I close out your inquiry, I wanted to give you one more opportunity to schedule. We still have a few slots available this month.

If circumstances have changed or you went with another company, no worries at all - just let me know and I'll update our records.

Best,
{rep_name}
Firestone Restorations"""
    },
    "stale_lead_30day_final": {
        "sms": "Final notice: Your free roof inspection offer expires soon. Call {rep_phone} to schedule before {expiry_date}. - Firestone Restorations",
        "email_subject": "Final Notice: Your free inspection offer",
        "email_body": """Hi {name},

This is my final follow-up regarding your roof inspection inquiry from last month.

I understand timing may not have been right, but I wanted to let you know that our free inspection offer will expire on {expiry_date}.

If you'd like to take advantage of this before it expires, simply reply to this email or call {rep_phone}.

If not, no problem - we're here whenever you need us in the future.

Take care,
{rep_name}
Firestone Restorations"""
    },
    
    # Invoice Aging
    "invoice_reminder_7day": {
        "sms": "Hi {name}, friendly reminder: Invoice #{invoice_number} for ${amount} is due. Pay online at {payment_link} or call {office_phone}. Thanks! - Firestone",
        "email_subject": "Friendly Reminder: Invoice #{invoice_number} Due",
        "email_body": """Hi {name},

This is a friendly reminder that Invoice #{invoice_number} for ${amount} is now due.

You can pay online using this secure link: {payment_link}

Or mail a check to:
Firestone Restorations
123 Main Street
Cleveland, OH 44101

Questions? Call us at {office_phone}.

Thank you for your business!

Firestone Restorations"""
    },
    "invoice_reminder_14day": {
        "sms": "Invoice #{invoice_number} is 14 days overdue (${amount}). Please pay at {payment_link} or call {office_phone} to discuss payment options.",
        "email_subject": "Past Due Notice: Invoice #{invoice_number}",
        "email_body": """Hi {name},

Our records show that Invoice #{invoice_number} for ${amount} is now 14 days past due.

If you've already sent payment, please disregard this notice. If not, please remit payment as soon as possible.

Pay online: {payment_link}

If you're experiencing financial difficulties, please contact us at {office_phone} to discuss payment plan options.

Thank you,
Firestone Restorations"""
    },
    "invoice_reminder_30day": {
        "sms": "URGENT: Invoice #{invoice_number} is 30 days overdue. Please call {office_phone} immediately to avoid further action.",
        "email_subject": "URGENT: Invoice #{invoice_number} - 30 Days Past Due",
        "email_body": """Hi {name},

This is an urgent notice regarding Invoice #{invoice_number} for ${amount}, which is now 30 days past due.

To avoid additional late fees or collection action, please remit payment immediately or contact us to set up a payment arrangement.

Pay now: {payment_link}
Call us: {office_phone}

We value your business and want to resolve this matter quickly.

Sincerely,
Firestone Restorations
Accounts Receivable"""
    },
    "invoice_final_notice": {
        "sms": "FINAL NOTICE: Invoice #{invoice_number} (${amount}) will be sent to collections if not paid within 7 days. Call {office_phone} NOW.",
        "email_subject": "FINAL NOTICE: Invoice #{invoice_number} - Collection Warning",
        "email_body": """FINAL NOTICE

Dear {name},

Despite multiple attempts to contact you, Invoice #{invoice_number} for ${amount} remains unpaid after 60 days.

If payment is not received within 7 days, we will have no choice but to refer this account to our collection agency, which may negatively impact your credit.

To resolve this matter immediately:
- Pay online: {payment_link}
- Call: {office_phone}

This is your final opportunity to resolve this directly with us.

Firestone Restorations
Accounts Receivable Department"""
    },
    
    # Supplement Follow-up
    "supplement_followup_48hr": {
        "email_subject": "Follow-up: Supplement Request for Claim #{claim_number}",
        "email_body": """Dear Claims Adjuster,

I am following up on the supplement request submitted 48 hours ago for:

Claim #: {claim_number}
Insured: {insured_name}
Property: {property_address}
Date of Loss: {date_of_loss}

The supplement details additional damage found during our field inspection that was not included in the original scope. Key items include:

{supplement_summary}

Please review at your earliest convenience. I am available to discuss any questions or schedule a re-inspection if needed.

Thank you for your prompt attention to this matter.

Best regards,
{rep_name}
Firestone Restorations
{rep_phone}
{rep_email}"""
    },
    "supplement_escalation": {
        "email_subject": "ESCALATION: Supplement Request Pending - Claim #{claim_number}",
        "email_body": """Dear Claims Manager,

I am escalating a supplement request that has been pending for {days_pending} days without response:

Claim #: {claim_number}
Insured: {insured_name}  
Property: {property_address}
Original Submission: {submission_date}

We have sent {followup_count} follow-up communications without resolution. The homeowner is awaiting approval to proceed with necessary repairs.

Please advise on the status or assign an adjuster to review this supplement.

Respectfully,
{rep_name}
Firestone Restorations"""
    },
    
    # Job Progress Updates
    "crew_arrival": {
        "sms": "Good news! Our crew just arrived at your property to begin work on your roof. Estimated completion: {estimated_hours} hours. Questions? Call {office_phone}."
    },
    "crew_departure": {
        "sms": "Our crew has wrapped up for today at your property. {progress_note} We'll be back {next_visit}. Thanks for choosing Firestone!"
    },
    "photo_update": {
        "sms": "Here's a progress update on your roof! {photo_count} new photos added. View them here: {portal_link}"
    },
    "job_completion": {
        "sms": "Great news! Your roof project is COMPLETE! Please inspect when convenient. We'd love a review: {review_link}. Thank you for choosing Firestone!",
        "email_subject": "Your Roof Project is Complete!",
        "email_body": """Hi {name},

Wonderful news - your roof project has been completed!

Here's a summary of the work performed:
{work_summary}

Please take a moment to inspect the work at your convenience. If you have any questions or concerns, don't hesitate to contact us.

We'd also greatly appreciate if you could leave us a review:
⭐ Google: {google_review_link}
⭐ Facebook: {facebook_review_link}

Your feedback helps us serve our community better!

Thank you for choosing Firestone Restorations.

Best regards,
The Firestone Team"""
    },
    
    # Financing Follow-up
    "financing_reminder": {
        "sms": "Hi {name}! Noticed you were looking at financing options for your roof. With payments as low as ${monthly_payment}/mo, it's easier than you think! Questions? Call {rep_phone}",
        "email_subject": "Your Roof Financing Options - As Low As ${monthly_payment}/month",
        "email_body": """Hi {name},

I noticed you were exploring financing options for your roof project. I wanted to make sure you had all the information you need to make the best decision.

With our GoodLeap financing, you could get:
- Monthly payments as low as ${monthly_payment}
- 0% APR promotional options available
- Quick approval (most decisions in minutes)
- No prepayment penalties

Your estimated project cost: ${project_cost}
Potential monthly payment: ${monthly_payment}

Ready to move forward? Reply to this email or call me at {rep_phone}.

Best,
{rep_name}
Firestone Restorations"""
    },
    
    # Weather Outreach
    "storm_damage_inspection": {
        "sms": "⚠️ Storm Alert: {storm_type} reported in {county} County. FREE roof inspections available. Protect your home - call {office_phone} or reply YES for callback.",
        "email_subject": "Storm Damage Alert: Free Roof Inspection for {county} County Residents",
        "email_body": """Dear {county} County Homeowner,

A {storm_type} event was recently reported in your area. This type of weather can cause significant damage to roofs, often invisible to the untrained eye.

Firestone Restorations is offering FREE storm damage inspections to homeowners in {county} County.

Why get an inspection?
✓ Catch hidden damage before it becomes a major problem
✓ Document damage for insurance claims
✓ Expert assessment at no cost
✓ Same-week appointments available

Don't wait - roof damage can worsen quickly and void your insurance coverage window.

📞 Call Now: {office_phone}
📅 Schedule Online: {booking_link}

Stay safe,
Firestone Restorations
Your Local Roofing Experts"""
    },
    
    # Claim Status Updates
    "claim_approved": {
        "sms": "🎉 Great news {name}! Your insurance claim has been APPROVED! We'll call soon to schedule your roof installation. Questions? {office_phone}",
        "email_subject": "Your Insurance Claim Has Been Approved!",
        "email_body": """Hi {name},

Wonderful news - your insurance claim for the roof damage at {property_address} has been APPROVED!

Claim Details:
- Claim #: {claim_number}
- Approved Amount: ${approved_amount}
- Insurance Company: {insurance_company}

Next Steps:
1. We'll contact you within 24 hours to schedule your installation
2. Review and sign the final scope of work
3. Select your shingle color and style
4. We handle all paperwork with your insurance company

Questions? Call us at {office_phone} or reply to this email.

We're excited to get your new roof installed!

Best,
{rep_name}
Firestone Restorations"""
    },
    "claim_denied": {
        "sms": "Hi {name}, we received an update on your claim - please call {office_phone} to discuss next steps. We have options.",
        "email_subject": "Insurance Claim Update - Let's Discuss Options",
        "email_body": """Hi {name},

We received a response from your insurance company regarding your roof damage claim. Unfortunately, the initial claim was not approved.

Don't worry - this is not uncommon, and we have several options available:

1. **Appeal the Decision**: We can submit additional documentation and request a re-inspection
2. **Supplement Request**: If partial damage was approved, we can supplement for the remaining items  
3. **Financing Options**: If insurance isn't an option, we offer affordable payment plans

I'd like to schedule a quick call to review the denial letter and discuss the best path forward.

Please call me at {rep_phone} or reply with a good time to talk.

We're here to help,
{rep_name}
Firestone Restorations"""
    }
}

# ==================== UTILITY FUNCTIONS ====================

async def send_sms(to_phone: str, message: str):
    """Send SMS via Twilio"""
    # Get Twilio credentials
    account_sid = os.environ.get("TWILIO_ACCOUNT_SID")
    auth_token = os.environ.get("TWILIO_AUTH_TOKEN")
    from_phone = os.environ.get("TWILIO_PHONE_NUMBER")
    
    if not all([account_sid, auth_token, from_phone]):
        print(f"[SMS] Twilio not configured - would send to {to_phone}: {message[:50]}...")
        return {"success": False, "error": "Twilio not configured"}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{account_sid}/Messages.json",
                auth=(account_sid, auth_token),
                data={
                    "To": to_phone,
                    "From": from_phone,
                    "Body": message
                }
            )
            if response.status_code == 201:
                return {"success": True, "sid": response.json().get("sid")}
            else:
                return {"success": False, "error": response.text}
    except Exception as e:
        return {"success": False, "error": str(e)}

async def send_email(to_email: str, subject: str, body: str):
    """Send email via Gmail API or fallback"""
    # For now, log the email - Gmail integration requires OAuth
    print(f"[EMAIL] To: {to_email}, Subject: {subject}")
    db = get_db()
    
    # Log to database for tracking
    await db.automation_emails.insert_one({
        "to": to_email,
        "subject": subject,
        "body": body,
        "status": "queued",
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {"success": True, "status": "queued"}

def format_template(template: str, data: Dict[str, Any]) -> str:
    """Format a message template with data"""
    try:
        return template.format(**data)
    except KeyError as e:
        print(f"Missing template variable: {e}")
        return template

# ==================== API ENDPOINTS ====================

@router.get("/config")
async def get_automation_config():
    """Get current automation configuration"""
    db = get_db()
    
    config = await db.automation_config.find_one({"type": "global"})
    if config:
        config["id"] = str(config["_id"])
        del config["_id"]
        return config
    
    return {"automations": DEFAULT_AUTOMATIONS}

@router.put("/config")
async def update_automation_config(config: Dict[str, Any]):
    """Update automation configuration"""
    db = get_db()
    
    await db.automation_config.update_one(
        {"type": "global"},
        {"$set": {**config, "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    
    return {"success": True, "message": "Configuration updated"}

@router.post("/toggle/{automation_type}")
async def toggle_automation(automation_type: str, enabled: bool):
    """Enable or disable a specific automation"""
    db = get_db()
    
    await db.automation_config.update_one(
        {"type": "global"},
        {"$set": {f"automations.{automation_type}.enabled": enabled}},
        upsert=True
    )
    
    return {"success": True, "automation": automation_type, "enabled": enabled}

# ==================== STALE LEAD REVIVAL ====================

@router.post("/stale-leads/process")
async def process_stale_leads(background_tasks: BackgroundTasks):
    """Process stale leads and send appropriate follow-ups"""
    db = get_db()
    
    # Get config
    config = await db.automation_config.find_one({"type": "global"})
    settings = config.get("automations", DEFAULT_AUTOMATIONS).get("stale_lead_revival", DEFAULT_AUTOMATIONS["stale_lead_revival"]) if config else DEFAULT_AUTOMATIONS["stale_lead_revival"]
    
    if not settings.get("enabled", True):
        return {"success": False, "message": "Stale lead automation is disabled"}
    
    now = datetime.now(timezone.utc)
    processed = []
    
    # Find leads that need follow-up
    for step in settings.get("sequence", []):
        day = step["day"]
        cutoff = now - timedelta(days=day)
        cutoff_end = now - timedelta(days=day-1)
        
        # Find leads created around this day mark that haven't been contacted for this step
        leads = await db.contacts.find({
            "status": "lead",
            "created_at": {"$gte": cutoff.isoformat(), "$lt": cutoff_end.isoformat()},
            f"automation.stale_lead.day_{day}_sent": {"$ne": True}
        }).to_list(length=100)
        
        for lead in leads:
            template_key = step["template"]
            template = MESSAGE_TEMPLATES.get(template_key, {})
            
            # Prepare data for template
            data = {
                "name": lead.get("name", "there").split()[0],
                "rep_name": lead.get("assigned_rep", "Your Firestone Rep"),
                "rep_phone": "(555) 123-4567",  # TODO: Get from rep record
                "expiry_date": (now + timedelta(days=7)).strftime("%B %d, %Y")
            }
            
            # Send based on channel
            channel = step["channel"]
            
            if channel in ["sms", "both"] and lead.get("phone"):
                message = format_template(template.get("sms", ""), data)
                if message:
                    await send_sms(lead["phone"], message)
            
            if channel in ["email", "both"] and lead.get("email"):
                subject = format_template(template.get("email_subject", ""), data)
                body = format_template(template.get("email_body", ""), data)
                if subject and body:
                    await send_email(lead["email"], subject, body)
            
            # Mark as sent
            await db.contacts.update_one(
                {"_id": lead["_id"]},
                {"$set": {f"automation.stale_lead.day_{day}_sent": True, f"automation.stale_lead.day_{day}_sent_at": now.isoformat()}}
            )
            
            processed.append({"lead_id": str(lead["_id"]), "day": day, "channel": channel})
    
    # Log the run
    await db.automation_logs.insert_one({
        "type": "stale_lead_revival",
        "processed": len(processed),
        "details": processed,
        "run_at": now.isoformat()
    })
    
    return {"success": True, "processed": len(processed), "details": processed}

# ==================== SUPPLEMENT FOLLOW-UP ====================

@router.post("/supplements/process-followups")
async def process_supplement_followups(background_tasks: BackgroundTasks):
    """Process supplement follow-ups (48hr auto-follow-up to adjusters)"""
    db = get_db()
    
    config = await db.automation_config.find_one({"type": "global"})
    settings = config.get("automations", DEFAULT_AUTOMATIONS).get("supplement_followup", DEFAULT_AUTOMATIONS["supplement_followup"]) if config else DEFAULT_AUTOMATIONS["supplement_followup"]
    
    if not settings.get("enabled", True):
        return {"success": False, "message": "Supplement follow-up automation is disabled"}
    
    now = datetime.now(timezone.utc)
    hours_delay = settings.get("hours_delay", 48)
    max_followups = settings.get("max_followups", 3)
    escalation_days = settings.get("escalation_days", 5)
    
    processed = []
    
    # Find supplements needing follow-up
    cutoff = now - timedelta(hours=hours_delay)
    
    supplements = await db.supplements.find({
        "status": {"$in": ["submitted", "pending"]},
        "followup_count": {"$lt": max_followups},
        "$or": [
            {"last_followup_at": {"$lt": cutoff.isoformat()}},
            {"last_followup_at": {"$exists": False}, "submitted_at": {"$lt": cutoff.isoformat()}}
        ]
    }).to_list(length=50)
    
    for supp in supplements:
        # Get job data
        job = await db.contacts.find_one({"_id": ObjectId(supp["job_id"])}) if supp.get("job_id") else None
        
        followup_count = supp.get("followup_count", 0)
        days_pending = (now - datetime.fromisoformat(supp.get("submitted_at", now.isoformat()).replace("Z", "+00:00"))).days
        
        # Determine if escalation needed
        if days_pending >= escalation_days and followup_count >= 2:
            template = MESSAGE_TEMPLATES.get("supplement_escalation", {})
        else:
            template = MESSAGE_TEMPLATES.get("supplement_followup_48hr", {})
        
        data = {
            "claim_number": supp.get("claim_number", "N/A"),
            "insured_name": job.get("name", "Homeowner") if job else "Homeowner",
            "property_address": job.get("address", "Property Address") if job else "Property Address",
            "date_of_loss": supp.get("date_of_loss", "N/A"),
            "supplement_summary": supp.get("summary", "See attached documentation"),
            "days_pending": days_pending,
            "followup_count": followup_count,
            "submission_date": supp.get("submitted_at", "N/A")[:10] if supp.get("submitted_at") else "N/A",
            "rep_name": "Firestone Claims Team",
            "rep_phone": "(555) 123-4567",
            "rep_email": "claims@firestoneroofing.com"
        }
        
        # Send email to adjuster
        adjuster_email = supp.get("adjuster_email")
        if adjuster_email:
            subject = format_template(template.get("email_subject", ""), data)
            body = format_template(template.get("email_body", ""), data)
            await send_email(adjuster_email, subject, body)
        
        # Update supplement record
        await db.supplements.update_one(
            {"_id": supp["_id"]},
            {
                "$set": {"last_followup_at": now.isoformat()},
                "$inc": {"followup_count": 1}
            }
        )
        
        processed.append({
            "supplement_id": str(supp["_id"]),
            "claim_number": supp.get("claim_number"),
            "followup_number": followup_count + 1,
            "escalated": days_pending >= escalation_days
        })
    
    await db.automation_logs.insert_one({
        "type": "supplement_followup",
        "processed": len(processed),
        "details": processed,
        "run_at": now.isoformat()
    })
    
    return {"success": True, "processed": len(processed), "details": processed}

# ==================== INVOICE AGING ====================

@router.post("/invoices/process-aging")
async def process_invoice_aging(background_tasks: BackgroundTasks):
    """Process invoice aging reminders"""
    db = get_db()
    
    config = await db.automation_config.find_one({"type": "global"})
    settings = config.get("automations", DEFAULT_AUTOMATIONS).get("invoice_aging", DEFAULT_AUTOMATIONS["invoice_aging"]) if config else DEFAULT_AUTOMATIONS["invoice_aging"]
    
    if not settings.get("enabled", True):
        return {"success": False, "message": "Invoice aging automation is disabled"}
    
    now = datetime.now(timezone.utc)
    processed = []
    
    for reminder in settings.get("reminders", []):
        days = reminder["days"]
        channel = reminder["channel"]
        template_key = reminder["template"]
        
        # Find invoices at this aging mark
        cutoff_start = now - timedelta(days=days+1)
        cutoff_end = now - timedelta(days=days)
        
        invoices = await db.invoices.find({
            "status": {"$in": ["sent", "signed"]},  # Not paid or void
            "created_at": {"$gte": cutoff_start.isoformat(), "$lt": cutoff_end.isoformat()},
            f"automation.reminder_day_{days}_sent": {"$ne": True}
        }).to_list(length=100)
        
        for invoice in invoices:
            # Get job/customer data
            job = await db.contacts.find_one({"_id": ObjectId(invoice["job_id"])}) if invoice.get("job_id") else None
            
            template = MESSAGE_TEMPLATES.get(template_key, {})
            
            data = {
                "name": job.get("name", "Customer").split()[0] if job else "Customer",
                "invoice_number": invoice.get("invoice_number", "N/A"),
                "amount": f"{invoice.get('total_amount', 0):,.2f}",
                "payment_link": f"https://pay.firestoneroofing.com/{invoice.get('invoice_number', '')}",
                "office_phone": "(555) 123-4567"
            }
            
            # Send based on channel
            phone = job.get("phone") if job else None
            email = job.get("email") if job else None
            
            if channel in ["sms", "both"] and phone:
                message = format_template(template.get("sms", ""), data)
                if message:
                    await send_sms(phone, message)
            
            if channel in ["email", "both"] and email:
                subject = format_template(template.get("email_subject", ""), data)
                body = format_template(template.get("email_body", ""), data)
                if subject and body:
                    await send_email(email, subject, body)
            
            # Mark as sent
            await db.invoices.update_one(
                {"_id": invoice["_id"]},
                {"$set": {f"automation.reminder_day_{days}_sent": True, f"automation.reminder_day_{days}_sent_at": now.isoformat()}}
            )
            
            processed.append({
                "invoice_id": str(invoice["_id"]),
                "invoice_number": invoice.get("invoice_number"),
                "days_overdue": days,
                "channel": channel
            })
    
    await db.automation_logs.insert_one({
        "type": "invoice_aging",
        "processed": len(processed),
        "details": processed,
        "run_at": now.isoformat()
    })
    
    return {"success": True, "processed": len(processed), "details": processed}

# ==================== JOB PROGRESS UPDATES ====================

@router.post("/job-progress/crew-arrival")
async def notify_crew_arrival(job_id: str, estimated_hours: int = 8):
    """Send notification when crew arrives at job site"""
    db = get_db()
    
    job = await db.contacts.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    template = MESSAGE_TEMPLATES.get("crew_arrival", {})
    data = {
        "estimated_hours": estimated_hours,
        "office_phone": "(555) 123-4567"
    }
    
    if job.get("phone"):
        message = format_template(template.get("sms", ""), data)
        await send_sms(job["phone"], message)
    
    # Log event
    await db.job_events.insert_one({
        "job_id": job_id,
        "event_type": "crew_arrival",
        "notification_sent": True,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    return {"success": True, "message": "Crew arrival notification sent"}

@router.post("/job-progress/crew-departure")
async def notify_crew_departure(job_id: str, progress_note: str = "Good progress made today.", next_visit: str = "tomorrow morning"):
    """Send notification when crew departs job site"""
    db = get_db()
    
    job = await db.contacts.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    template = MESSAGE_TEMPLATES.get("crew_departure", {})
    data = {
        "progress_note": progress_note,
        "next_visit": next_visit
    }
    
    if job.get("phone"):
        message = format_template(template.get("sms", ""), data)
        await send_sms(job["phone"], message)
    
    await db.job_events.insert_one({
        "job_id": job_id,
        "event_type": "crew_departure",
        "progress_note": progress_note,
        "notification_sent": True,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    return {"success": True, "message": "Crew departure notification sent"}

@router.post("/job-progress/photo-update")
async def notify_photo_update(job_id: str, photo_count: int = 1):
    """Send notification when new photos are uploaded"""
    db = get_db()
    
    job = await db.contacts.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Check if notification for photos is enabled
    config = await db.automation_config.find_one({"type": "global"})
    settings = config.get("automations", DEFAULT_AUTOMATIONS).get("job_progress_updates", DEFAULT_AUTOMATIONS["job_progress_updates"]) if config else DEFAULT_AUTOMATIONS["job_progress_updates"]
    
    if not settings.get("notify_on_photo", True):
        return {"success": False, "message": "Photo notifications disabled"}
    
    template = MESSAGE_TEMPLATES.get("photo_update", {})
    data = {
        "photo_count": photo_count,
        "portal_link": f"https://portal.firestoneroofing.com/job/{job_id}"
    }
    
    if job.get("phone"):
        message = format_template(template.get("sms", ""), data)
        await send_sms(job["phone"], message)
    
    return {"success": True, "message": "Photo update notification sent"}

@router.post("/job-progress/completion")
async def notify_job_completion(job_id: str, work_summary: str = "Complete roof replacement"):
    """Send notification when job is completed"""
    db = get_db()
    
    job = await db.contacts.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    template = MESSAGE_TEMPLATES.get("job_completion", {})
    data = {
        "name": job.get("name", "there").split()[0],
        "work_summary": work_summary,
        "review_link": "https://g.page/r/firestoneroofing/review",
        "google_review_link": "https://g.page/r/firestoneroofing/review",
        "facebook_review_link": "https://facebook.com/firestoneroofing/reviews",
        "office_phone": "(555) 123-4567"
    }
    
    # Send SMS
    if job.get("phone"):
        message = format_template(template.get("sms", ""), data)
        await send_sms(job["phone"], message)
    
    # Send email
    if job.get("email"):
        subject = format_template(template.get("email_subject", ""), data)
        body = format_template(template.get("email_body", ""), data)
        await send_email(job["email"], subject, body)
    
    # Update job status
    await db.contacts.update_one(
        {"_id": ObjectId(job_id)},
        {"$set": {"status": "completed", "completed_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    await db.job_events.insert_one({
        "job_id": job_id,
        "event_type": "job_completion",
        "notification_sent": True,
        "timestamp": datetime.now(timezone.utc).isoformat()
    })
    
    return {"success": True, "message": "Job completion notifications sent"}

# ==================== FINANCING FOLLOW-UP ====================

@router.post("/financing/process-followups")
async def process_financing_followups(background_tasks: BackgroundTasks):
    """Process financing follow-ups for abandoned financing views"""
    db = get_db()
    
    config = await db.automation_config.find_one({"type": "global"})
    settings = config.get("automations", DEFAULT_AUTOMATIONS).get("financing_followup", DEFAULT_AUTOMATIONS["financing_followup"]) if config else DEFAULT_AUTOMATIONS["financing_followup"]
    
    if not settings.get("enabled", True):
        return {"success": False, "message": "Financing follow-up automation is disabled"}
    
    now = datetime.now(timezone.utc)
    hours_delay = settings.get("hours_delay", 24)
    cutoff = now - timedelta(hours=hours_delay)
    
    processed = []
    
    # Find proposals where financing was viewed but not selected
    proposals = await db.proposals.find({
        "financing_viewed": True,
        "financing_selected": {"$ne": True},
        "financing_viewed_at": {"$lt": cutoff.isoformat()},
        "financing_followup_sent": {"$ne": True}
    }).to_list(length=50)
    
    for proposal in proposals:
        job = await db.contacts.find_one({"_id": ObjectId(proposal["job_id"])}) if proposal.get("job_id") else None
        if not job:
            continue
        
        template = MESSAGE_TEMPLATES.get("financing_reminder", {})
        
        # Calculate monthly payment estimate
        total = proposal.get("total_amount", 0)
        monthly = total / 60 if total > 0 else 0  # Rough 60-month estimate
        
        data = {
            "name": job.get("name", "there").split()[0],
            "monthly_payment": f"{monthly:,.0f}",
            "project_cost": f"{total:,.2f}",
            "rep_name": proposal.get("rep_name", "Your Firestone Rep"),
            "rep_phone": "(555) 123-4567"
        }
        
        # Send SMS
        if job.get("phone"):
            message = format_template(template.get("sms", ""), data)
            await send_sms(job["phone"], message)
        
        # Send email
        if job.get("email"):
            subject = format_template(template.get("email_subject", ""), data)
            body = format_template(template.get("email_body", ""), data)
            await send_email(job["email"], subject, body)
        
        # Mark as sent
        await db.proposals.update_one(
            {"_id": proposal["_id"]},
            {"$set": {"financing_followup_sent": True, "financing_followup_sent_at": now.isoformat()}}
        )
        
        processed.append({
            "proposal_id": str(proposal["_id"]),
            "job_id": proposal.get("job_id"),
            "monthly_estimate": monthly
        })
    
    await db.automation_logs.insert_one({
        "type": "financing_followup",
        "processed": len(processed),
        "details": processed,
        "run_at": now.isoformat()
    })
    
    return {"success": True, "processed": len(processed), "details": processed}

# ==================== WEATHER-TRIGGERED OUTREACH ====================

@router.post("/weather/check-alerts")
async def check_weather_alerts(background_tasks: BackgroundTasks):
    """Check for severe weather alerts and trigger outreach campaigns"""
    db = get_db()
    
    config = await db.automation_config.find_one({"type": "global"})
    settings = config.get("automations", DEFAULT_AUTOMATIONS).get("weather_outreach", DEFAULT_AUTOMATIONS["weather_outreach"]) if config else DEFAULT_AUTOMATIONS["weather_outreach"]
    
    if not settings.get("enabled", True):
        return {"success": False, "message": "Weather outreach automation is disabled"}
    
    counties = settings.get("counties", MONITORED_COUNTIES)
    state = settings.get("state", MONITORED_STATE)
    triggers = settings.get("triggers", ["hail", "wind", "tornado", "severe_storm"])
    
    # Check NWS API for alerts
    alerts_found = []
    
    try:
        async with httpx.AsyncClient() as client:
            for county in counties:
                # National Weather Service API
                response = await client.get(
                    f"https://api.weather.gov/alerts/active",
                    params={"area": state, "status": "actual", "message_type": "alert"},
                    timeout=10
                )
                
                if response.status_code == 200:
                    data = response.json()
                    for feature in data.get("features", []):
                        props = feature.get("properties", {})
                        event = props.get("event", "").lower()
                        areas = props.get("areaDesc", "").lower()
                        
                        # Check if this is a trigger event in our monitored county
                        if county.lower() in areas:
                            for trigger in triggers:
                                if trigger in event:
                                    alerts_found.append({
                                        "county": county,
                                        "event": props.get("event"),
                                        "severity": props.get("severity"),
                                        "headline": props.get("headline"),
                                        "description": props.get("description", "")[:500]
                                    })
                                    break
    except Exception as e:
        print(f"Weather API error: {e}")
    
    # If alerts found, trigger campaigns
    campaigns_created = []
    
    for alert in alerts_found:
        # Check if we already sent a campaign for this alert today
        today = datetime.now(timezone.utc).date().isoformat()
        existing = await db.weather_campaigns.find_one({
            "county": alert["county"],
            "date": today,
            "event": alert["event"]
        })
        
        if existing:
            continue
        
        # Create campaign record
        campaign = {
            "county": alert["county"],
            "event": alert["event"],
            "severity": alert["severity"],
            "date": today,
            "status": "pending",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        result = await db.weather_campaigns.insert_one(campaign)
        campaign["id"] = str(result.inserted_id)
        campaigns_created.append(campaign)
    
    await db.automation_logs.insert_one({
        "type": "weather_check",
        "alerts_found": len(alerts_found),
        "campaigns_created": len(campaigns_created),
        "details": {"alerts": alerts_found, "campaigns": campaigns_created},
        "run_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {
        "success": True,
        "alerts_found": len(alerts_found),
        "campaigns_created": len(campaigns_created),
        "alerts": alerts_found,
        "campaigns": campaigns_created
    }

@router.post("/weather/send-campaign/{campaign_id}")
async def send_weather_campaign(campaign_id: str, background_tasks: BackgroundTasks):
    """Send outreach campaign to contacts in affected area"""
    db = get_db()
    
    campaign = await db.weather_campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    
    county = campaign["county"]
    storm_type = campaign["event"]
    
    template = MESSAGE_TEMPLATES.get("storm_damage_inspection", {})
    
    # Find contacts in the affected county
    # This searches for the county name in the address/city fields
    contacts = await db.contacts.find({
        "$or": [
            {"city": {"$regex": county, "$options": "i"}},
            {"address": {"$regex": county, "$options": "i"}}
        ],
        "weather_campaign_sent": {"$ne": campaign_id}
    }).to_list(length=500)
    
    sent_count = 0
    
    for contact in contacts:
        data = {
            "county": county,
            "storm_type": storm_type,
            "office_phone": "(555) 123-4567",
            "booking_link": "https://firestoneroofing.com/schedule"
        }
        
        # Send SMS
        if contact.get("phone"):
            message = format_template(template.get("sms", ""), data)
            await send_sms(contact["phone"], message)
            sent_count += 1
        
        # Mark contact
        await db.contacts.update_one(
            {"_id": contact["_id"]},
            {"$set": {"weather_campaign_sent": campaign_id}}
        )
    
    # Update campaign status
    await db.weather_campaigns.update_one(
        {"_id": ObjectId(campaign_id)},
        {"$set": {"status": "sent", "sent_count": sent_count, "sent_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"success": True, "sent_count": sent_count}

# ==================== CLAIM STATUS UPDATES ====================

@router.post("/claims/update-status")
async def update_claim_status(job_id: str, status: str, approved_amount: Optional[float] = None, notes: Optional[str] = None):
    """Update claim status and send appropriate notifications"""
    db = get_db()
    
    job = await db.contacts.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    config = await db.automation_config.find_one({"type": "global"})
    settings = config.get("automations", DEFAULT_AUTOMATIONS).get("claim_status_updates", DEFAULT_AUTOMATIONS["claim_status_updates"]) if config else DEFAULT_AUTOMATIONS["claim_status_updates"]
    
    now = datetime.now(timezone.utc)
    
    # Update job record
    update_data = {
        "claim_status": status,
        "claim_status_updated_at": now.isoformat()
    }
    if approved_amount:
        update_data["approved_amount"] = approved_amount
    if notes:
        update_data["claim_notes"] = notes
    
    await db.contacts.update_one({"_id": ObjectId(job_id)}, {"$set": update_data})
    
    # Send notifications based on status
    if status == "approved" and settings.get("notify_on_approval", True):
        template = MESSAGE_TEMPLATES.get("claim_approved", {})
        data = {
            "name": job.get("name", "there").split()[0],
            "property_address": job.get("address", "your property"),
            "claim_number": job.get("claim_number", "N/A"),
            "approved_amount": f"{approved_amount:,.2f}" if approved_amount else "TBD",
            "insurance_company": job.get("insurance_company", "your insurance company"),
            "office_phone": "(555) 123-4567",
            "rep_name": job.get("assigned_rep", "Firestone Team")
        }
        
        if job.get("phone"):
            message = format_template(template.get("sms", ""), data)
            await send_sms(job["phone"], message)
        
        if job.get("email"):
            subject = format_template(template.get("email_subject", ""), data)
            body = format_template(template.get("email_body", ""), data)
            await send_email(job["email"], subject, body)
    
    elif status == "denied" and settings.get("notify_on_denial", True):
        template = MESSAGE_TEMPLATES.get("claim_denied", {})
        data = {
            "name": job.get("name", "there").split()[0],
            "rep_phone": "(555) 123-4567",
            "rep_name": job.get("assigned_rep", "Firestone Team")
        }
        
        if job.get("phone"):
            message = format_template(template.get("sms", ""), data)
            await send_sms(job["phone"], message)
        
        if job.get("email"):
            subject = format_template(template.get("email_subject", ""), data)
            body = format_template(template.get("email_body", ""), data)
            await send_email(job["email"], subject, body)
    
    await db.job_events.insert_one({
        "job_id": job_id,
        "event_type": "claim_status_update",
        "status": status,
        "approved_amount": approved_amount,
        "notification_sent": True,
        "timestamp": now.isoformat()
    })
    
    return {"success": True, "status": status, "notifications_sent": True}

# ==================== AUTOMATION LOGS & STATS ====================

@router.get("/logs")
async def get_automation_logs(automation_type: Optional[str] = None, limit: int = 50):
    """Get automation run logs"""
    db = get_db()
    
    query = {}
    if automation_type:
        query["type"] = automation_type
    
    logs = await db.automation_logs.find(query).sort("run_at", -1).limit(limit).to_list(length=limit)
    
    for log in logs:
        log["id"] = str(log["_id"])
        del log["_id"]
    
    return {"logs": logs}

@router.get("/stats")
async def get_automation_stats():
    """Get automation statistics"""
    db = get_db()
    
    now = datetime.now(timezone.utc)
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    this_week = today - timedelta(days=today.weekday())
    this_month = today.replace(day=1)
    
    stats = {
        "today": {
            "stale_leads_contacted": await db.automation_logs.count_documents({"type": "stale_lead_revival", "run_at": {"$gte": today.isoformat()}}),
            "invoice_reminders_sent": await db.automation_logs.count_documents({"type": "invoice_aging", "run_at": {"$gte": today.isoformat()}}),
            "supplement_followups": await db.automation_logs.count_documents({"type": "supplement_followup", "run_at": {"$gte": today.isoformat()}}),
        },
        "this_week": {
            "total_automations": await db.automation_logs.count_documents({"run_at": {"$gte": this_week.isoformat()}}),
        },
        "this_month": {
            "total_automations": await db.automation_logs.count_documents({"run_at": {"$gte": this_month.isoformat()}}),
            "weather_campaigns": await db.weather_campaigns.count_documents({"created_at": {"$gte": this_month.isoformat()}}),
        }
    }
    
    return stats

# ==================== MANUAL TRIGGERS ====================

@router.post("/trigger/{automation_type}")
async def trigger_automation(automation_type: str, background_tasks: BackgroundTasks):
    """Manually trigger an automation to run immediately"""
    
    if automation_type == "stale_leads":
        return await process_stale_leads(background_tasks)
    elif automation_type == "supplement_followups":
        return await process_supplement_followups(background_tasks)
    elif automation_type == "invoice_aging":
        return await process_invoice_aging(background_tasks)
    elif automation_type == "financing_followups":
        return await process_financing_followups(background_tasks)
    elif automation_type == "weather_check":
        return await check_weather_alerts(background_tasks)
    else:
        raise HTTPException(status_code=400, detail=f"Unknown automation type: {automation_type}")
