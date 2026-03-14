"""Project Manager Portal - Backend Routes
Handles signed job workflows, cost tracking, and COC generation
Accessible only to Jake Justice and Joey
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone, timedelta
import uuid
import os
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/pm-portal", tags=["pm-portal"])

db = None

def set_db(database):
    global db
    db = database


# Authorized users for PM Portal
PM_PORTAL_USERS = ["Jake Justice", "Joey"]

# Workflow stages
WORKFLOW_STAGES = [
    {
        "id": "data_verification",
        "name": "Data Verification",
        "order": 1,
        "tasks": [
            {"id": "work_order_pdf_ok", "name": "Work Order PDF Uploaded", "required": True},
            {"id": "signed_contract_ok", "name": "Signed Contract on File", "required": True},
            {"id": "deposit_confirmed_ok", "name": "Deposit Confirmed", "required": True}
        ]
    },
    {
        "id": "pre_install",
        "name": "Pre-Install",
        "order": 2,
        "tasks": [
            {"id": "material_order_ok", "name": "Material Order Confirmed", "required": True},
            {"id": "m1_payment_logged", "name": "M1 Payment Logged", "required": True},
            {"id": "permit_submitted", "name": "Permit Submitted", "required": True},
            {"id": "permit_approved", "name": "Permit Approved", "required": False}
        ]
    },
    {
        "id": "scheduling",
        "name": "Scheduling",
        "order": 3,
        "tasks": [
            {"id": "install_scheduled", "name": "Install Date Scheduled", "required": True},
            {"id": "crew_assigned", "name": "Crew Assigned", "required": True},
            {"id": "materials_delivered", "name": "Materials Delivered", "required": False}
        ]
    },
    {
        "id": "post_install",
        "name": "Post-Install",
        "order": 4,
        "tasks": [
            {"id": "install_complete", "name": "Installation Complete", "required": True},
            {"id": "final_inspection_ok", "name": "Final Inspection Passed", "required": True},
            {"id": "coc_generated", "name": "COC Generated", "required": True},
            {"id": "coc_sent", "name": "COC Sent to Insurance", "required": True},
            {"id": "final_payment_received", "name": "Final Payment Received", "required": True}
        ]
    }
]


# ==================== MODELS ====================

class M1Payment(BaseModel):
    amount: float
    date: str  # ISO date string
    payee: str  # Sales rep who receives M1
    notes: Optional[str] = None


class ActualCosts(BaseModel):
    material_cost: float = 0
    labor_cost: float = 0
    notes: Optional[str] = None


class TaskUpdate(BaseModel):
    task_id: str
    completed: bool
    completed_by: Optional[str] = None
    completed_at: Optional[str] = None
    notes: Optional[str] = None


class COCRequest(BaseModel):
    photos: List[str] = []  # Base64 or URLs
    notes: Optional[str] = None
    send_to_email: Optional[str] = None


class JobScheduling(BaseModel):
    install_date: str
    crew_id: Optional[str] = None
    crew_name: Optional[str] = None
    notes: Optional[str] = None


# ==================== AUTH HELPER ====================

async def verify_pm_access(user_id: str) -> bool:
    """Verify user has PM Portal access"""
    if db is None:
        return False
    
    user = await db.reps.find_one({"id": user_id}, {"_id": 0, "name": 1, "role": 1})
    if not user:
        return False
    
    # Check if user is admin or in PM_PORTAL_USERS list
    if user.get("role") == "admin" or user.get("name") in PM_PORTAL_USERS:
        return True
    
    return False


# ==================== ROUTES ====================

@router.get("/access-check/{user_id}")
async def check_pm_access(user_id: str):
    """Check if user has access to PM Portal"""
    has_access = await verify_pm_access(user_id)
    return {"has_access": has_access}


@router.get("/workflow-config")
async def get_workflow_config():
    """Get workflow stage configuration"""
    return {"stages": WORKFLOW_STAGES}


@router.get("/jobs")
async def get_pm_jobs(user_id: str, stage: Optional[str] = None, skip: int = 0, limit: int = 50):
    """Get all signed jobs for PM Portal"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Verify access
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied. PM Portal access required.")
    
    # Query for signed proposals/jobs
    query = {
        "$or": [
            {"status": {"$in": ["signed", "paid"]}},  # From proposals
            {"pipeline_stage": {"$in": ["Signed", "signed", "In Progress", "in_progress", "Scheduled"]}}  # From contacts
        ]
    }
    
    if stage:
        query["pm_workflow_stage"] = stage
    
    limit = min(limit, 100)
    
    # Get from proposals (signed contracts)
    proposals = await db.proposals.find(
        {"status": {"$in": ["signed", "paid"]}},
        {"_id": 0, "access_token": 0}
    ).sort("signed_at", -1).skip(skip).limit(limit).to_list(limit)
    
    # Get from contacts with signed status
    contacts = await db.contacts.find(
        {"pipeline_stage": {"$in": ["Signed", "signed", "In Progress", "in_progress", "Scheduled"]}},
        {"_id": 0}
    ).sort("date_updated", -1).skip(skip).limit(limit).to_list(limit)
    
    # Merge and format jobs
    jobs = []
    seen_ids = set()
    
    for proposal in proposals:
        job_id = proposal.get("contact_id") or proposal.get("id")
        if job_id in seen_ids:
            continue
        seen_ids.add(job_id)
        
        # Get PM workflow data
        pm_data = await db.pm_jobs.find_one({"job_id": job_id}, {"_id": 0})
        
        jobs.append({
            "id": job_id,
            "source": "proposal",
            "proposal_id": proposal.get("id"),
            "customer_name": proposal.get("customer_name"),
            "address": proposal.get("customer_address"),
            "email": proposal.get("customer_email"),
            "phone": proposal.get("customer_phone"),
            "rep_name": proposal.get("rep_name"),
            "rep_id": proposal.get("rep_id"),
            "total_price": proposal.get("total_price", 0),
            "signed_at": proposal.get("signed_at"),
            "paid_at": proposal.get("paid_at"),
            "status": proposal.get("status"),
            # PM workflow fields
            "pm_workflow_stage": pm_data.get("workflow_stage") if pm_data else "data_verification",
            "pm_tasks": pm_data.get("tasks", {}) if pm_data else {},
            "m1_payment": pm_data.get("m1_payment") if pm_data else None,
            "actual_material_cost": pm_data.get("actual_material_cost", 0) if pm_data else 0,
            "actual_labor_cost": pm_data.get("actual_labor_cost", 0) if pm_data else 0,
            "scheduling": pm_data.get("scheduling") if pm_data else None,
            "coc_data": pm_data.get("coc_data") if pm_data else None
        })
    
    for contact in contacts:
        contact_id = contact.get("id")
        if contact_id in seen_ids:
            continue
        seen_ids.add(contact_id)
        
        # Get PM workflow data
        pm_data = await db.pm_jobs.find_one({"job_id": contact_id}, {"_id": 0})
        
        jobs.append({
            "id": contact_id,
            "source": "contact",
            "customer_name": contact.get("name"),
            "address": contact.get("address"),
            "email": contact.get("email"),
            "phone": contact.get("phone"),
            "rep_name": contact.get("rep_name"),
            "rep_id": contact.get("rep_id") or contact.get("assigned_rep_id"),
            "total_price": contact.get("job_value", 0) or contact.get("proposal_total", 0),
            "signed_at": contact.get("signed_at") or contact.get("date_updated"),
            "status": contact.get("pipeline_stage"),
            # PM workflow fields
            "pm_workflow_stage": pm_data.get("workflow_stage") if pm_data else "data_verification",
            "pm_tasks": pm_data.get("tasks", {}) if pm_data else {},
            "m1_payment": pm_data.get("m1_payment") if pm_data else None,
            "actual_material_cost": pm_data.get("actual_material_cost", 0) if pm_data else 0,
            "actual_labor_cost": pm_data.get("actual_labor_cost", 0) if pm_data else 0,
            "scheduling": pm_data.get("scheduling") if pm_data else None,
            "coc_data": pm_data.get("coc_data") if pm_data else None
        })
    
    # Filter by stage if specified
    if stage:
        jobs = [j for j in jobs if j.get("pm_workflow_stage") == stage]
    
    # Sort by signed date
    jobs.sort(key=lambda x: x.get("signed_at") or "", reverse=True)
    
    return {
        "jobs": jobs[:limit],
        "total": len(jobs),
        "stages": WORKFLOW_STAGES
    }


@router.get("/jobs/{job_id}")
async def get_pm_job(job_id: str, user_id: str):
    """Get detailed PM job data"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get PM data
    pm_data = await db.pm_jobs.find_one({"job_id": job_id}, {"_id": 0})
    
    # Get proposal data
    proposal = await db.proposals.find_one(
        {"$or": [{"id": job_id}, {"contact_id": job_id}]},
        {"_id": 0, "access_token": 0}
    )
    
    # Get contact data
    contact = await db.contacts.find_one({"id": job_id}, {"_id": 0})
    
    if not proposal and not contact:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Merge data
    job = {
        "id": job_id,
        "proposal": proposal,
        "contact": contact,
        "pm_data": pm_data or {
            "job_id": job_id,
            "workflow_stage": "data_verification",
            "tasks": {},
            "m1_payment": None,
            "actual_material_cost": 0,
            "actual_labor_cost": 0,
            "scheduling": None,
            "coc_data": None,
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        "stages": WORKFLOW_STAGES
    }
    
    return job


@router.put("/jobs/{job_id}/task")
async def update_job_task(job_id: str, user_id: str, task_update: TaskUpdate):
    """Update a workflow task status"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get or create PM job record
    pm_job = await db.pm_jobs.find_one({"job_id": job_id})
    
    task_data = {
        "completed": task_update.completed,
        "completed_by": task_update.completed_by or user_id,
        "completed_at": task_update.completed_at or datetime.now(timezone.utc).isoformat(),
        "notes": task_update.notes
    }
    
    if pm_job:
        # Update existing
        await db.pm_jobs.update_one(
            {"job_id": job_id},
            {
                "$set": {
                    f"tasks.{task_update.task_id}": task_data,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            }
        )
    else:
        # Create new
        await db.pm_jobs.insert_one({
            "id": str(uuid.uuid4()),
            "job_id": job_id,
            "workflow_stage": "data_verification",
            "tasks": {task_update.task_id: task_data},
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        })
    
    # Check if stage should advance
    await check_and_advance_stage(job_id)
    
    return {"success": True, "task_id": task_update.task_id}


@router.put("/jobs/{job_id}/stage")
async def update_job_stage(job_id: str, user_id: str, stage_data: dict):
    """Manually update job workflow stage"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    new_stage = stage_data.get("stage")
    if not new_stage:
        raise HTTPException(status_code=400, detail="Stage required")
    
    # Validate stage
    valid_stages = [s["id"] for s in WORKFLOW_STAGES]
    if new_stage not in valid_stages:
        raise HTTPException(status_code=400, detail="Invalid stage")
    
    await db.pm_jobs.update_one(
        {"job_id": job_id},
        {
            "$set": {
                "workflow_stage": new_stage,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    return {"success": True, "stage": new_stage}


@router.put("/jobs/{job_id}/m1-payment")
async def log_m1_payment(job_id: str, user_id: str, payment: M1Payment):
    """Log M1 (sales rep) payment"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    m1_data = {
        "amount": payment.amount,
        "date": payment.date,
        "payee": payment.payee,
        "notes": payment.notes,
        "logged_by": user_id,
        "logged_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.pm_jobs.update_one(
        {"job_id": job_id},
        {
            "$set": {
                "m1_payment": m1_data,
                "tasks.m1_payment_logged": {
                    "completed": True,
                    "completed_by": user_id,
                    "completed_at": datetime.now(timezone.utc).isoformat()
                },
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    return {"success": True, "m1_payment": m1_data}


@router.put("/jobs/{job_id}/actual-costs")
async def update_actual_costs(job_id: str, user_id: str, costs: ActualCosts):
    """Update actual material and labor costs"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    await db.pm_jobs.update_one(
        {"job_id": job_id},
        {
            "$set": {
                "actual_material_cost": costs.material_cost,
                "actual_labor_cost": costs.labor_cost,
                "cost_notes": costs.notes,
                "costs_updated_by": user_id,
                "costs_updated_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    # Update profitability in job_costs collection
    await update_job_profitability(job_id, costs.material_cost, costs.labor_cost)
    
    return {"success": True}


@router.put("/jobs/{job_id}/scheduling")
async def update_job_scheduling(job_id: str, user_id: str, scheduling: JobScheduling):
    """Update job scheduling information"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    schedule_data = {
        "install_date": scheduling.install_date,
        "crew_id": scheduling.crew_id,
        "crew_name": scheduling.crew_name,
        "notes": scheduling.notes,
        "scheduled_by": user_id,
        "scheduled_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.pm_jobs.update_one(
        {"job_id": job_id},
        {
            "$set": {
                "scheduling": schedule_data,
                "tasks.install_scheduled": {
                    "completed": True,
                    "completed_by": user_id,
                    "completed_at": datetime.now(timezone.utc).isoformat()
                },
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    return {"success": True, "scheduling": schedule_data}


@router.post("/jobs/{job_id}/coc")
async def generate_coc(job_id: str, user_id: str, coc_request: COCRequest):
    """Generate Certificate of Completion (COC) using AI"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get job data
    job = await get_pm_job(job_id, user_id)
    proposal = job.get("proposal", {})
    contact = job.get("contact", {})
    
    customer_name = proposal.get("customer_name") or contact.get("name") or "Customer"
    address = proposal.get("customer_address") or contact.get("address") or ""
    
    # Generate COC content using AI
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        api_key = os.environ.get("EMERGENT_LLM_KEY")
        if not api_key:
            raise HTTPException(status_code=500, detail="AI service not configured")
        
        chat = LlmChat(
            api_key=api_key,
            session_id=f"coc_{job_id}",
            system_message="""You are a professional document writer for Firestone Restorations, a roofing company. 
            Generate a formal Certificate of Completion (COC) for a completed roofing project.
            Include all relevant details provided, maintain a professional tone, and format it appropriately.
            The document should include:
            - Header with company name
            - Certificate title
            - Customer information
            - Project details
            - Completion statement
            - Warranty information
            - Signature section"""
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        
        prompt = f"""Generate a Certificate of Completion for:
        
Customer Name: {customer_name}
Property Address: {address}
Project Type: Roof Replacement/Repair
Completion Date: {datetime.now(timezone.utc).strftime('%B %d, %Y')}
Contract Amount: ${proposal.get('total_price', 0):,.2f}
Package Selected: {proposal.get('selected_package_id', 'Standard').replace('pkg_', '').title()}

Additional Notes: {coc_request.notes or 'No additional notes'}

Please format this as a professional Certificate of Completion document."""
        
        response = await chat.send_message(UserMessage(text=prompt))
        
        coc_content = response
        
    except Exception as e:
        logger.error(f"Error generating COC: {e}")
        # Fallback to template
        coc_content = f"""
CERTIFICATE OF COMPLETION

FIRESTONE RESTORATIONS
Professional Roofing Services | NE Ohio

This certifies that roofing work has been completed at:

Customer: {customer_name}
Property Address: {address}

Project completed on: {datetime.now(timezone.utc).strftime('%B %d, %Y')}

All work has been performed in accordance with industry standards and manufacturer specifications.

_______________________________
Authorized Signature

_______________________________
Date
"""
    
    # Save COC data
    coc_data = {
        "id": str(uuid.uuid4()),
        "content": coc_content,
        "photos": coc_request.photos,
        "notes": coc_request.notes,
        "generated_by": user_id,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "sent_to": coc_request.send_to_email,
        "sent_at": None
    }
    
    await db.pm_jobs.update_one(
        {"job_id": job_id},
        {
            "$set": {
                "coc_data": coc_data,
                "tasks.coc_generated": {
                    "completed": True,
                    "completed_by": user_id,
                    "completed_at": datetime.now(timezone.utc).isoformat()
                },
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    return {"success": True, "coc": coc_data}


@router.post("/jobs/{job_id}/coc/send")
async def send_coc_email(job_id: str, user_id: str, send_data: dict):
    """Send COC to insurance company/adjuster via email"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    email_to = send_data.get("email")
    if not email_to:
        raise HTTPException(status_code=400, detail="Email address required")
    
    # Get job and COC data
    pm_job = await db.pm_jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not pm_job or not pm_job.get("coc_data"):
        raise HTTPException(status_code=400, detail="COC not generated yet")
    
    coc_data = pm_job.get("coc_data", {})
    
    # Get proposal/contact data for email
    proposal = await db.proposals.find_one(
        {"$or": [{"id": job_id}, {"contact_id": job_id}]},
        {"_id": 0}
    )
    contact = await db.contacts.find_one({"id": job_id}, {"_id": 0})
    
    customer_name = ""
    address = ""
    if proposal:
        customer_name = proposal.get("customer_name", "")
        address = proposal.get("customer_address", "")
    elif contact:
        customer_name = contact.get("name", "")
        address = contact.get("address", "")
    
    # Send email
    try:
        # Check for email configuration
        users = await db.users.find({}, {"_id": 0}).to_list(10)
        user_with_gmail = next((u for u in users if u.get("gmail_connected")), None)
        
        subject = f"Certificate of Completion - {customer_name} - {address}"
        body = f"""Dear Insurance Representative,

Please find below the Certificate of Completion for the roofing project at:

Customer: {customer_name}
Address: {address}

---

{coc_data.get('content', '')}

---

If you require any additional documentation or have questions, please don't hesitate to contact us.

Best regards,
Firestone Restorations
"""
        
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
                to=email_to,
                subject=subject,
                body=body
            )
            
            # Update COC as sent
            await db.pm_jobs.update_one(
                {"job_id": job_id},
                {
                    "$set": {
                        "coc_data.sent_to": email_to,
                        "coc_data.sent_at": datetime.now(timezone.utc).isoformat(),
                        "tasks.coc_sent": {
                            "completed": True,
                            "completed_by": user_id,
                            "completed_at": datetime.now(timezone.utc).isoformat()
                        },
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }
                }
            )
            
            return {"success": True, "message": f"COC sent to {email_to}"}
        else:
            # Log that email would be sent (mocked)
            logger.info(f"COC email would be sent to {email_to}")
            
            await db.pm_jobs.update_one(
                {"job_id": job_id},
                {
                    "$set": {
                        "coc_data.sent_to": email_to,
                        "coc_data.sent_at": datetime.now(timezone.utc).isoformat(),
                        "tasks.coc_sent": {
                            "completed": True,
                            "completed_by": user_id,
                            "completed_at": datetime.now(timezone.utc).isoformat()
                        },
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }
                }
            )
            
            return {"success": True, "message": f"COC marked as sent to {email_to}", "mocked": True}
            
    except Exception as e:
        logger.error(f"Error sending COC email: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to send email: {str(e)}")


@router.get("/stats")
async def get_pm_stats(user_id: str):
    """Get PM Portal statistics"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    if not await verify_pm_access(user_id):
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Count jobs by stage
    stage_counts = {}
    for stage in WORKFLOW_STAGES:
        count = await db.pm_jobs.count_documents({"workflow_stage": stage["id"]})
        stage_counts[stage["id"]] = count
    
    # Get total signed jobs
    signed_proposals = await db.proposals.count_documents({"status": {"$in": ["signed", "paid"]}})
    
    # Get pending jobs (no PM data yet)
    jobs_with_pm_data = await db.pm_jobs.count_documents({})
    pending_setup = max(0, signed_proposals - jobs_with_pm_data)
    
    # Calculate total revenue in pipeline
    pipeline_jobs = await db.pm_jobs.find({}, {"_id": 0, "job_id": 1}).to_list(500)
    job_ids = [j["job_id"] for j in pipeline_jobs]
    
    total_revenue = 0
    if job_ids:
        proposals = await db.proposals.find(
            {"$or": [{"id": {"$in": job_ids}}, {"contact_id": {"$in": job_ids}}]},
            {"_id": 0, "total_price": 1}
        ).to_list(500)
        total_revenue = sum(p.get("total_price", 0) for p in proposals)
    
    return {
        "stage_counts": stage_counts,
        "total_jobs": signed_proposals,
        "pending_setup": pending_setup,
        "total_revenue_in_pipeline": total_revenue,
        "completed_this_month": stage_counts.get("post_install", 0)
    }


# ==================== HELPER FUNCTIONS ====================

async def check_and_advance_stage(job_id: str):
    """Check if all required tasks in current stage are complete and advance if so"""
    pm_job = await db.pm_jobs.find_one({"job_id": job_id}, {"_id": 0})
    if not pm_job:
        return
    
    current_stage = pm_job.get("workflow_stage", "data_verification")
    tasks = pm_job.get("tasks", {})
    
    # Find current stage config
    current_stage_config = None
    next_stage = None
    for i, stage in enumerate(WORKFLOW_STAGES):
        if stage["id"] == current_stage:
            current_stage_config = stage
            if i + 1 < len(WORKFLOW_STAGES):
                next_stage = WORKFLOW_STAGES[i + 1]["id"]
            break
    
    if not current_stage_config or not next_stage:
        return
    
    # Check if all required tasks are complete
    all_required_complete = True
    for task in current_stage_config.get("tasks", []):
        if task.get("required"):
            task_data = tasks.get(task["id"], {})
            if not task_data.get("completed"):
                all_required_complete = False
                break
    
    # Advance stage if all required tasks complete
    if all_required_complete:
        await db.pm_jobs.update_one(
            {"job_id": job_id},
            {
                "$set": {
                    "workflow_stage": next_stage,
                    f"stage_completed.{current_stage}": datetime.now(timezone.utc).isoformat(),
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            }
        )


async def update_job_profitability(job_id: str, material_cost: float, labor_cost: float):
    """Update job profitability calculations with actual costs"""
    # Get proposal data
    proposal = await db.proposals.find_one(
        {"$or": [{"id": job_id}, {"contact_id": job_id}]},
        {"_id": 0}
    )
    
    if not proposal:
        return
    
    total_price = proposal.get("total_price", 0)
    total_cost = material_cost + labor_cost
    profit = total_price - total_cost
    margin = (profit / total_price * 100) if total_price > 0 else 0
    
    # Update or create job cost record
    await db.job_costs.update_one(
        {"contact_id": job_id},
        {
            "$set": {
                "contract_amount": total_price,
                "shingles_cost": material_cost,  # Using material_cost for simplicity
                "labor_cost": labor_cost,
                "total_cost": total_cost,
                "gross_profit": profit,
                "profit_margin": round(margin, 2),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
