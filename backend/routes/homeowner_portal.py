"""
Homeowner Self-Service Portal Routes
Provides token-based access to job tracking, photo documentation, and payment processing
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import secrets
import os

router = APIRouter(prefix="/api/homeowner-portal", tags=["homeowner-portal"])

# Get database from server.py
def get_db():
    from server import db
    return db

# ==================== MODELS ====================

class PortalTokenCreate(BaseModel):
    job_id: str
    customer_phone: str
    customer_name: str

class PortalTokenResponse(BaseModel):
    token: str
    portal_url: str
    expires_at: str

class JobStageUpdate(BaseModel):
    stage: str
    note: Optional[str] = None

# Job stages enum
JOB_STAGES = [
    "contract_signed",
    "materials_ordered",
    "materials_delivered",
    "crew_scheduled",
    "in_progress",
    "final_inspection",
    "complete"
]

STAGE_LABELS = {
    "contract_signed": "Contract Signed",
    "materials_ordered": "Materials Ordered",
    "materials_delivered": "Materials Delivered",
    "crew_scheduled": "Crew Scheduled",
    "in_progress": "Work In Progress",
    "final_inspection": "Final Inspection",
    "complete": "Project Complete"
}

# ==================== TOKEN MANAGEMENT ====================

@router.post("/tokens/generate", response_model=PortalTokenResponse)
async def generate_portal_token(data: PortalTokenCreate, background_tasks: BackgroundTasks):
    """Generate a unique portal access token for a homeowner"""
    db = get_db()
    
    # Verify job exists - contacts use UUID string "id" field, not ObjectId "_id"
    job = await db.contacts.find_one({"id": data.job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Generate secure token
    token = secrets.token_urlsafe(32)
    
    # Calculate expiry (job completion + 30 days, or 90 days from now if not complete)
    expires_at = datetime.now(timezone.utc) + timedelta(days=90)
    
    # Store token in database
    token_doc = {
        "token": token,
        "job_id": data.job_id,
        "customer_phone": data.customer_phone,
        "customer_name": data.customer_name,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": expires_at.isoformat(),
        "revoked": False,
        "last_accessed": None
    }
    
    await db.portal_tokens.insert_one(token_doc)
    
    # Build portal URL
    base_url = os.environ.get("REACT_APP_BACKEND_URL", "").replace("/api", "")
    portal_url = f"{base_url}/homeowner-portal/{token}"
    
    return PortalTokenResponse(
        token=token,
        portal_url=portal_url,
        expires_at=expires_at.isoformat()
    )

@router.get("/validate/{token}")
async def validate_token(token: str):
    """Validate a portal token and return job data"""
    db = get_db()
    
    # Find token (Motor async)
    token_doc = await db.portal_tokens.find_one({"token": token, "revoked": False})
    if not token_doc:
        raise HTTPException(status_code=404, detail="Invalid or expired token")
    
    # Check expiry
    expires_at = datetime.fromisoformat(token_doc["expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=401, detail="Token has expired")
    
    # Update last accessed
    await db.portal_tokens.update_one(
        {"token": token},
        {"$set": {"last_accessed": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Get job data - contacts use UUID string "id" field
    job = await db.contacts.find_one({"id": token_doc["job_id"]})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Get job photos
    photos_cursor = db.photos.find(
        {"contact_id": token_doc["job_id"]},
        {"_id": 0}
    ).sort("timestamp", -1).limit(50)
    photos = await photos_cursor.to_list(length=50)
    
    # Get job documents (contracts, COCs, etc.)
    docs_cursor = db.documents.find(
        {"job_id": token_doc["job_id"], "visible_to_customer": True},
        {"_id": 0}
    )
    documents = await docs_cursor.to_list(length=100)
    
    # Calculate current stage index
    current_stage = job.get("homeowner_stage", job.get("stage", "contract_signed"))
    stage_index = JOB_STAGES.index(current_stage) if current_stage in JOB_STAGES else 0
    
    # Get crew info if scheduled
    crew_info = None
    if job.get("assigned_crew"):
        # Try both UUID and ObjectId formats for crew lookup
        crew = await db.crews.find_one({"id": job["assigned_crew"]})
        if not crew:
            try:
                crew = await db.crews.find_one({"_id": ObjectId(job["assigned_crew"])})
            except:
                pass
        if crew:
            crew_info = {
                "name": crew.get("name"),
                "lead": crew.get("lead_name"),
                "phone": crew.get("phone")
            }
    
    # Build response
    portal_data = {
        "customer": {
            "name": job.get("name"),
            "address": job.get("address"),
            "phone": job.get("phone"),
            "email": job.get("email")
        },
        "job": {
            "id": job.get("id", str(job.get("_id", ""))),
            "current_stage": current_stage,
            "stage_label": STAGE_LABELS.get(current_stage, current_stage),
            "stage_index": stage_index,
            "total_stages": len(JOB_STAGES),
            "stages": [{"key": s, "label": STAGE_LABELS[s]} for s in JOB_STAGES],
            "estimated_completion": job.get("estimated_completion"),
            "roof_type": job.get("roof_type"),
            "shingle_color": job.get("shingle_color"),
            "square_footage": job.get("square_footage")
        },
        "crew": crew_info,
        "schedule": {
            "arrival_date": job.get("crew_arrival_date"),
            "arrival_window": job.get("crew_arrival_window", "8:00 AM - 10:00 AM"),
            "estimated_duration": job.get("estimated_duration", "1-2 days")
        },
        "materials": {
            "status": job.get("materials_status", "pending"),
            "delivery_date": job.get("materials_delivery_date"),
            "items": job.get("materials_list", [])
        },
        "photos": photos,
        "documents": documents,
        "payments": {
            "total_amount": job.get("total_price", 0),
            "amount_paid": job.get("amount_paid", 0),
            "balance_due": job.get("total_price", 0) - job.get("amount_paid", 0),
            "payment_history": job.get("payment_history", [])
        },
        "updates": job.get("customer_updates", [])
    }
    
    return portal_data

@router.post("/tokens/{token}/revoke")
async def revoke_token(token: str):
    """Revoke a portal token (contractor action)"""
    db = get_db()
    
    result = await db.portal_tokens.update_one(
        {"token": token},
        {"$set": {"revoked": True, "revoked_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Token not found")
    
    return {"success": True, "message": "Token revoked"}

# ==================== SMS NOTIFICATIONS ====================

@router.post("/send-portal-link/{job_id}")
async def send_portal_link_sms(job_id: str, background_tasks: BackgroundTasks):
    """Send portal link to homeowner via SMS"""
    db = get_db()
    
    # Get job - contacts use UUID string "id" field
    job = await db.contacts.find_one({"id": job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    phone = job.get("phone")
    if not phone:
        raise HTTPException(status_code=400, detail="Customer has no phone number")
    
    customer_name = job.get("name", "Valued Customer")
    
    # Generate portal token
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(days=90)
    
    token_doc = {
        "token": token,
        "job_id": job_id,
        "customer_phone": phone,
        "customer_name": customer_name,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": expires_at.isoformat(),
        "revoked": False,
        "sent_via_sms": True
    }
    await db.portal_tokens.insert_one(token_doc)
    
    # Build portal URL
    base_url = os.environ.get("REACT_APP_BACKEND_URL", "").replace("/api", "")
    portal_url = f"{base_url}/homeowner-portal/{token}"
    
    # Send SMS via Twilio
    message = f"Hi {customer_name.split()[0]}! Track your roofing project progress, view photos, and make payments here: {portal_url} - Firestone Roofing"
    
    # Schedule SMS in background
    background_tasks.add_task(send_twilio_sms, phone, message, job_id, db)
    
    return {
        "success": True,
        "message": "Portal link SMS queued for delivery",
        "portal_url": portal_url
    }

async def send_twilio_sms(phone: str, message: str, job_id: str, db):
    """Send SMS via Twilio with retry logic"""
    try:
        from twilio.rest import Client
        
        account_sid = os.environ.get("TWILIO_ACCOUNT_SID")
        auth_token = os.environ.get("TWILIO_AUTH_TOKEN")
        from_number = os.environ.get("TWILIO_PHONE_NUMBER")
        
        if not all([account_sid, auth_token, from_number]):
            print("Twilio credentials not configured")
            return
        
        client = Client(account_sid, auth_token)
        
        # Send with retry
        max_retries = 3
        for attempt in range(max_retries):
            try:
                sms = client.messages.create(
                    body=message,
                    from_=from_number,
                    to=phone
                )
                
                # Log success
                await db.sms_log.insert_one({
                    "job_id": job_id,
                    "phone": phone,
                    "message": message,
                    "sid": sms.sid,
                    "status": "sent",
                    "sent_at": datetime.now(timezone.utc).isoformat()
                })
                return
                
            except Exception as e:
                if attempt == max_retries - 1:
                    # Log failure
                    await db.sms_log.insert_one({
                        "job_id": job_id,
                        "phone": phone,
                        "message": message,
                        "status": "failed",
                        "error": str(e),
                        "attempted_at": datetime.now(timezone.utc).isoformat()
                    })
                    raise
                    
    except Exception as e:
        print(f"SMS send failed: {e}")

# ==================== STAGE CHANGE WEBHOOK ====================

@router.post("/webhook/stage-change")
async def handle_stage_change(data: dict, background_tasks: BackgroundTasks):
    """Webhook handler for job stage changes - auto-sends portal link on contract_signed"""
    db = get_db()
    
    job_id = data.get("job_id")
    new_stage = data.get("new_stage")
    
    if not job_id or not new_stage:
        raise HTTPException(status_code=400, detail="job_id and new_stage required")
    
    # If stage is contract_signed, auto-send portal link
    if new_stage == "contract_signed":
        # contacts use UUID string "id" field
        job = await db.contacts.find_one({"id": job_id})
        if job and job.get("phone"):
            # Check if token already sent
            existing = await db.portal_tokens.find_one({"job_id": job_id, "revoked": False})
            if not existing:
                background_tasks.add_task(
                    send_portal_link_on_stage_change,
                    job_id,
                    job.get("phone"),
                    job.get("name", "Valued Customer"),
                    db
                )
    
    return {"success": True, "message": f"Stage change to {new_stage} processed"}

async def send_portal_link_on_stage_change(job_id: str, phone: str, name: str, db):
    """Background task to send portal link when contract is signed"""
    token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(days=90)
    
    token_doc = {
        "token": token,
        "job_id": job_id,
        "customer_phone": phone,
        "customer_name": name,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "expires_at": expires_at.isoformat(),
        "revoked": False,
        "auto_sent": True
    }
    await db.portal_tokens.insert_one(token_doc)
    
    base_url = os.environ.get("REACT_APP_BACKEND_URL", "").replace("/api", "")
    portal_url = f"{base_url}/homeowner-portal/{token}"
    
    message = f"Hi {name.split()[0]}! Your roofing project with Firestone is confirmed. Track progress & view updates here: {portal_url}"
    
    await send_twilio_sms(phone, message, job_id, db)

# ==================== PAYMENT INTEGRATION ====================

@router.post("/payment/create-link/{token}")
async def create_payment_link(token: str, amount: Optional[float] = None):
    """Create a Stripe payment link for the homeowner"""
    db = get_db()
    
    # Validate token
    token_doc = await db.portal_tokens.find_one({"token": token, "revoked": False})
    if not token_doc:
        raise HTTPException(status_code=404, detail="Invalid token")
    
    # Get job - contacts use UUID string "id" field
    job = await db.contacts.find_one({"id": token_doc["job_id"]})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Calculate amount if not provided
    if amount is None:
        amount = job.get("total_price", 0) - job.get("amount_paid", 0)
    
    if amount <= 0:
        raise HTTPException(status_code=400, detail="No balance due")
    
    try:
        import stripe
        stripe.api_key = os.environ.get("STRIPE_SECRET_KEY")
        
        # Create payment link
        price = stripe.Price.create(
            unit_amount=int(amount * 100),
            currency="usd",
            product_data={
                "name": f"Roofing Project - {job.get('address', 'Service')}",
            },
        )
        
        payment_link = stripe.PaymentLink.create(
            line_items=[{"price": price.id, "quantity": 1}],
            metadata={
                "job_id": job.get("id", str(job.get("_id", ""))),
                "customer_name": job.get("name"),
                "portal_token": token
            },
            after_completion={
                "type": "redirect",
                "redirect": {
                    "url": f"{os.environ.get('REACT_APP_BACKEND_URL', '').replace('/api', '')}/homeowner-portal/{token}?payment=success"
                }
            }
        )
        
        return {
            "payment_url": payment_link.url,
            "amount": amount
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Payment link creation failed: {str(e)}")

@router.post("/payment/webhook")
async def stripe_payment_webhook(request_data: dict):
    """Handle Stripe payment webhook to update job payment status"""
    db = get_db()
    
    event_type = request_data.get("type")
    data = request_data.get("data", {}).get("object", {})
    
    if event_type == "checkout.session.completed":
        metadata = data.get("metadata", {})
        job_id = metadata.get("job_id")
        amount = data.get("amount_total", 0) / 100
        
        if job_id:
            # Update job payment status - contacts use UUID string "id" field
            await db.contacts.update_one(
                {"id": job_id},
                {
                    "$inc": {"amount_paid": amount},
                    "$push": {
                        "payment_history": {
                            "amount": amount,
                            "date": datetime.now(timezone.utc).isoformat(),
                            "method": "stripe",
                            "reference": data.get("payment_intent")
                        }
                    }
                }
            )
    
    return {"received": True}
