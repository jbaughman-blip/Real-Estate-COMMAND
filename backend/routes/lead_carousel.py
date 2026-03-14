"""
Lead Carousel / Round-Robin Assignment System
Automatically assigns incoming leads to salespeople in round-robin rotation.
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
from bson import ObjectId
import logging

router = APIRouter(prefix="/api/lead-carousel", tags=["Lead Carousel"])
logger = logging.getLogger(__name__)

# Database reference - set by main server
db = None

def set_db(database):
    global db
    db = database


# ==================== MODELS ====================

class CarouselSalesperson(BaseModel):
    rep_id: str
    name: str
    avatar: Optional[str] = None
    is_active: bool = True  # False = skipped/vacation
    skip_reason: Optional[str] = None  # "vacation", "sick", "training", etc.
    order: int = 0


class CarouselSettings(BaseModel):
    salespeople: List[CarouselSalesperson] = []
    current_pointer: int = 0  # Index of next person to receive lead


class LeadInput(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    source: str = "manual"  # "quickquote", "triple_dialer", "website", "social_ads", "facebook", "google"
    notes: Optional[str] = None
    address: Optional[str] = None
    instant_estimate: Optional[str] = None  # For QuickQuote leads


# Lead sources that should go through the carousel (company-generated)
CAROUSEL_ELIGIBLE_SOURCES = [
    "quickquote",
    "triple_dialer", 
    "website",
    "social_ads",
    "facebook",  # Facebook Ads
    "google",    # Google Ads
]

# Lead sources that are self-generated (skip carousel, assigned directly to rep)
SELF_GENERATED_SOURCES = [
    "knock",
    "referral", 
    "direct_mail",
]


def is_carousel_eligible(source: str) -> bool:
    """Check if a lead source should go through the carousel distribution"""
    return source.lower() in CAROUSEL_ELIGIBLE_SOURCES


class LeadAssignment(BaseModel):
    lead_id: str
    lead_name: str
    lead_email: Optional[str] = None
    lead_phone: Optional[str] = None
    source: str
    assigned_to_id: str
    assigned_to_name: str


class LeadUpdate(BaseModel):
    """Model for updating a carousel lead"""
    lead_name: Optional[str] = None
    lead_email: Optional[str] = None
    lead_phone: Optional[str] = None
    lead_address: Optional[str] = None
    source: Optional[str] = None
    assigned_to_id: Optional[str] = None  # For reassignment
    status: Optional[str] = None  # pending, contacted, converted, lost
    notes: Optional[str] = None
    instant_estimate: Optional[str] = None


class CustomSourceInput(BaseModel):
    """Model for adding a custom lead source"""
    name: str  # e.g., "Partner Referral Program"
    key: str   # e.g., "partner_referral"
    is_carousel: bool = True  # Whether it goes through carousel


class MarkContactInput(BaseModel):
    contact_method: str = "call"  # "call", "text", "email"
    notes: Optional[str] = None


class UpdateCarouselInput(BaseModel):
    salespeople: List[CarouselSalesperson]


class ToggleSkipInput(BaseModel):
    skip_reason: Optional[str] = None


# ==================== HELPER FUNCTIONS ====================

def serialize_doc(doc):
    """Convert MongoDB document to JSON-serializable dict"""
    if doc is None:
        return None
    result = {k: v for k, v in doc.items() if k != '_id'}
    if '_id' in doc:
        result['id'] = str(doc['_id'])
    return result


async def get_carousel_settings():
    """Get or create carousel settings"""
    settings = await db.carousel_settings.find_one({"type": "main"})
    if not settings:
        # Initialize with all active sales reps (exclude Owner role)
        reps = await db.reps.find({"role": {"$ne": "admin"}}).to_list(100)
        salespeople = []
        for i, rep in enumerate(reps):
            salespeople.append({
                "rep_id": rep.get("id", str(rep.get("_id"))),
                "name": rep["name"],
                "avatar": rep.get("avatar_url"),
                "is_active": True,
                "skip_reason": None,
                "order": i
            })
        
        settings = {
            "type": "main",
            "salespeople": salespeople,
            "current_pointer": 0,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        await db.carousel_settings.insert_one(settings)
    
    return settings


async def get_next_active_salesperson(settings):
    """Get the next active salesperson in rotation, skipping inactive ones and those on time off"""
    salespeople = settings.get("salespeople", [])
    if not salespeople:
        return None, -1
    
    # Sort by order
    sorted_people = sorted(salespeople, key=lambda x: x.get("order", 0))
    active_people = [p for p in sorted_people if p.get("is_active", True)]
    
    # Additionally filter out reps on time off
    from datetime import date
    today = date.today().isoformat()
    
    # Get reps on leave
    reps_on_leave = await db.time_off.find({
        "status": "approved",
        "start_date": {"$lte": today},
        "end_date": {"$gte": today}
    }, {"_id": 0, "rep_id": 1}).to_list(100)
    leave_rep_ids = set(r["rep_id"] for r in reps_on_leave)
    
    # Filter out reps on leave
    available_people = [p for p in active_people if p.get("rep_id") not in leave_rep_ids]
    
    if not available_people:
        # Fall back to active people if all are on leave
        available_people = active_people
    
    if not available_people:
        return None, -1
    
    pointer = settings.get("current_pointer", 0) % len(available_people)
    return available_people[pointer], pointer


async def advance_pointer(settings_id):
    """Move pointer to next person"""
    settings = await db.carousel_settings.find_one({"_id": settings_id})
    salespeople = settings.get("salespeople", [])
    active_count = len([p for p in salespeople if p.get("is_active", True)])
    
    if active_count > 0:
        new_pointer = (settings.get("current_pointer", 0) + 1) % active_count
        await db.carousel_settings.update_one(
            {"_id": settings_id},
            {"$set": {"current_pointer": new_pointer, "updated_at": datetime.now(timezone.utc)}}
        )


async def create_notification(rep_id: str, lead_name: str, source: str):
    """Create in-app notification for assigned lead"""
    notification = {
        "rep_id": rep_id,
        "type": "lead_assigned",
        "title": "New Lead Assigned",
        "message": f"You've been assigned a new {source} lead: {lead_name}",
        "read": False,
        "created_at": datetime.now(timezone.utc),
        "data": {
            "lead_name": lead_name,
            "source": source
        }
    }
    await db.notifications.insert_one(notification)


# ==================== ENDPOINTS ====================

@router.get("/settings")
async def get_settings():
    """Get carousel configuration"""
    settings = await get_carousel_settings()
    
    # Get the next person up
    next_person, pointer = await get_next_active_salesperson(settings)
    
    return {
        "salespeople": settings.get("salespeople", []),
        "current_pointer": settings.get("current_pointer", 0),
        "next_up": next_person,
        "active_count": len([p for p in settings.get("salespeople", []) if p.get("is_active", True)]),
        "eligible_sources": CAROUSEL_ELIGIBLE_SOURCES,
        "self_generated_sources": SELF_GENERATED_SOURCES
    }


@router.get("/config")
async def get_config():
    """Get carousel configuration (alias for /settings for frontend compatibility)"""
    settings = await get_carousel_settings()
    
    # Get the next person up
    next_person, pointer = await get_next_active_salesperson(settings)
    
    return {
        "salespeople": settings.get("salespeople", []),
        "current_pointer": settings.get("current_pointer", 0),
        "next_up": next_person,
        "active_count": len([p for p in settings.get("salespeople", []) if p.get("is_active", True)]),
        "eligible_sources": CAROUSEL_ELIGIBLE_SOURCES,
        "self_generated_sources": SELF_GENERATED_SOURCES,
        "contact_window_hours": 1,  # 1 hour to contact leads
        "penalty_points": -2000,  # Penalty for missing contact window
        "enabled": True
    }


@router.put("/settings")
async def update_settings(data: UpdateCarouselInput):
    """Update carousel settings (reorder, add/remove salespeople)"""
    settings = await get_carousel_settings()
    
    # Update with new order
    salespeople_data = [sp.model_dump() for sp in data.salespeople]
    
    await db.carousel_settings.update_one(
        {"_id": settings["_id"]},
        {
            "$set": {
                "salespeople": salespeople_data,
                "updated_at": datetime.now(timezone.utc)
            }
        }
    )
    
    return {"success": True, "message": "Carousel settings updated"}


@router.post("/salespeople/{rep_id}/toggle-skip")
async def toggle_skip(rep_id: str, data: ToggleSkipInput):
    """Toggle skip/vacation status for a salesperson"""
    settings = await get_carousel_settings()
    
    salespeople = settings.get("salespeople", [])
    updated = False
    
    for sp in salespeople:
        if sp["rep_id"] == rep_id:
            # Toggle the is_active status
            sp["is_active"] = not sp.get("is_active", True)
            sp["skip_reason"] = data.skip_reason if not sp["is_active"] else None
            updated = True
            break
    
    if not updated:
        raise HTTPException(status_code=404, detail="Salesperson not found in carousel")
    
    await db.carousel_settings.update_one(
        {"_id": settings["_id"]},
        {
            "$set": {
                "salespeople": salespeople,
                "updated_at": datetime.now(timezone.utc)
            }
        }
    )
    
    return {"success": True, "message": "Skip status updated"}


@router.post("/leads")
async def add_lead(data: LeadInput):
    """Add a new lead and assign via round-robin"""
    settings = await get_carousel_settings()
    
    # Get next person
    next_person, pointer = await get_next_active_salesperson(settings)
    
    if not next_person:
        raise HTTPException(status_code=400, detail="No active salespeople in rotation")
    
    # Create the lead assignment
    assignment = {
        "lead_name": data.name,
        "lead_email": data.email,
        "lead_phone": data.phone,
        "source": data.source,
        "assigned_to_id": next_person["rep_id"],
        "assigned_to_name": next_person["name"],
        "assigned_at": datetime.now(timezone.utc),
        "first_contact_at": None,
        "response_time_minutes": None,
        "contact_method": None,
        "notes": data.notes,
        "status": "pending"  # pending, contacted, converted, lost
    }
    
    result = await db.lead_assignments.insert_one(assignment)
    assignment["lead_id"] = str(result.inserted_id)
    
    # Advance the pointer for next lead
    await advance_pointer(settings["_id"])
    
    # Create notification for assigned salesperson
    await create_notification(next_person["rep_id"], data.name, data.source)
    
    logger.info(f"Lead '{data.name}' from {data.source} assigned to {next_person['name']}")
    
    return {
        "success": True,
        "assignment": serialize_doc(assignment),
        "assigned_to": next_person["name"],
        "message": f"Lead assigned to {next_person['name']}"
    }


@router.post("/webhook/facebook")
async def facebook_webhook(data: dict):
    """Webhook endpoint for Facebook Lead Ads (ready for future integration)"""
    # Parse Facebook lead data
    lead_data = LeadInput(
        name=data.get("full_name", data.get("name", "Facebook Lead")),
        email=data.get("email"),
        phone=data.get("phone_number"),
        source="facebook",
        notes=f"Facebook Ad: {data.get('ad_name', 'Unknown')}"
    )
    
    return await add_lead(lead_data)


@router.post("/webhook/google")
async def google_webhook(data: dict):
    """Webhook endpoint for Google Lead Forms (ready for future integration)"""
    # Parse Google lead data
    lead_data = LeadInput(
        name=data.get("user_column_data", [{}])[0].get("string_value", "Google Lead"),
        email=next((d.get("string_value") for d in data.get("user_column_data", []) if "email" in d.get("column_id", "").lower()), None),
        phone=next((d.get("string_value") for d in data.get("user_column_data", []) if "phone" in d.get("column_id", "").lower()), None),
        source="google",
        notes="Google Lead Form Submission"
    )
    
    return await add_lead(lead_data)


@router.post("/webhook/quickquote")
async def quickquote_webhook(data: dict):
    """Webhook endpoint for QuickQuote form submissions"""
    # QuickQuote leads include instant estimate data
    lead_data = LeadInput(
        name=data.get("name", data.get("full_name", "QuickQuote Lead")),
        email=data.get("email"),
        phone=data.get("phone", data.get("phone_number")),
        source="quickquote",
        address=data.get("address"),
        instant_estimate=data.get("estimate", data.get("instant_estimate")),
        notes=f"QuickQuote Submission - Estimate: {data.get('estimate', 'N/A')}"
    )
    
    return await add_lead(lead_data)


@router.post("/webhook/triple-dialer")
async def triple_dialer_webhook(data: dict):
    """Webhook endpoint for Triple Dialer leads"""
    lead_data = LeadInput(
        name=data.get("name", data.get("lead_name", "Triple Dialer Lead")),
        email=data.get("email"),
        phone=data.get("phone", data.get("phone_number")),
        source="triple_dialer",
        address=data.get("address"),
        notes=f"Triple Dialer - Campaign: {data.get('campaign', 'Unknown')}"
    )
    
    return await add_lead(lead_data)


@router.post("/webhook/website")
async def website_webhook(data: dict):
    """Webhook endpoint for website contact form submissions"""
    lead_data = LeadInput(
        name=data.get("name", data.get("full_name", "Website Lead")),
        email=data.get("email"),
        phone=data.get("phone", data.get("phone_number")),
        source="website",
        address=data.get("address"),
        notes=f"Website Form: {data.get('form_name', 'Contact Form')} - {data.get('message', '')}"
    )
    
    return await add_lead(lead_data)


@router.post("/webhook/social-ads")
async def social_ads_webhook(data: dict):
    """Webhook endpoint for Social Media Ads (Instagram, TikTok, etc.)"""
    platform = data.get("platform", data.get("ad_platform", "Social Media"))
    lead_data = LeadInput(
        name=data.get("name", data.get("full_name", f"{platform} Lead")),
        email=data.get("email"),
        phone=data.get("phone", data.get("phone_number")),
        source="social_ads",
        notes=f"{platform} Ad: {data.get('ad_name', data.get('campaign', 'Unknown'))}"
    )
    
    return await add_lead(lead_data)


@router.put("/leads/{lead_id}")
async def update_lead(lead_id: str, data: LeadUpdate):
    """Update a carousel lead - edit details, reassign, change status"""
    from bson import ObjectId
    
    try:
        obj_id = ObjectId(lead_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid lead ID format")
    
    # Build update document
    update_fields = {}
    
    if data.lead_name is not None:
        update_fields["lead_name"] = data.lead_name
    if data.lead_email is not None:
        update_fields["lead_email"] = data.lead_email
    if data.lead_phone is not None:
        update_fields["lead_phone"] = data.lead_phone
    if data.lead_address is not None:
        update_fields["lead_address"] = data.lead_address
    if data.source is not None:
        update_fields["source"] = data.source
    if data.status is not None:
        update_fields["status"] = data.status
    if data.notes is not None:
        update_fields["notes"] = data.notes
    if data.instant_estimate is not None:
        update_fields["instant_estimate"] = data.instant_estimate
    
    # Handle reassignment
    if data.assigned_to_id is not None:
        # Get the new rep's name
        new_rep = await db.reps.find_one({"id": data.assigned_to_id}, {"_id": 0})
        if not new_rep:
            raise HTTPException(status_code=404, detail="Rep not found for reassignment")
        update_fields["assigned_to_id"] = data.assigned_to_id
        update_fields["assigned_to_name"] = new_rep.get("name", "Unknown")
        update_fields["reassigned_at"] = datetime.now(timezone.utc)
    
    if not update_fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    update_fields["updated_at"] = datetime.now(timezone.utc)
    
    result = await db.lead_assignments.update_one(
        {"_id": obj_id},
        {"$set": update_fields}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    # Fetch updated lead
    updated_lead = await db.lead_assignments.find_one({"_id": obj_id})
    updated_lead["id"] = str(updated_lead.pop("_id"))
    
    return {"success": True, "lead": serialize_doc(updated_lead)}


@router.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str):
    """Delete a carousel lead"""
    from bson import ObjectId
    
    try:
        obj_id = ObjectId(lead_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid lead ID format")
    
    result = await db.lead_assignments.delete_one({"_id": obj_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    return {"success": True, "message": "Lead deleted"}


@router.get("/leads/{lead_id}")
async def get_lead(lead_id: str):
    """Get a single carousel lead by ID"""
    from bson import ObjectId
    
    try:
        obj_id = ObjectId(lead_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid lead ID format")
    
    lead = await db.lead_assignments.find_one({"_id": obj_id})
    
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    lead["id"] = str(lead.pop("_id"))
    return serialize_doc(lead)


@router.get("/sources")
async def get_sources():
    """Get all lead sources (predefined + custom)"""
    # Get custom sources from database
    custom_sources = []
    if db is not None:
        cursor = db.custom_lead_sources.find({}, {"_id": 0})
        custom_sources = await cursor.to_list(100)
    
    return {
        "carousel_sources": CAROUSEL_ELIGIBLE_SOURCES,
        "self_generated_sources": SELF_GENERATED_SOURCES,
        "custom_sources": custom_sources
    }


@router.post("/sources")
async def add_custom_source(data: CustomSourceInput):
    """Add a custom lead source"""
    # Check if key already exists
    existing = await db.custom_lead_sources.find_one({"key": data.key})
    if existing:
        raise HTTPException(status_code=400, detail="Source with this key already exists")
    
    source_doc = {
        "name": data.name,
        "key": data.key,
        "is_carousel": data.is_carousel,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.custom_lead_sources.insert_one(source_doc)
    source_doc.pop("_id", None)
    
    return {"success": True, "source": source_doc}


@router.delete("/sources/{source_key}")
async def delete_custom_source(source_key: str):
    """Delete a custom lead source"""
    # Don't allow deleting predefined sources
    if source_key in CAROUSEL_ELIGIBLE_SOURCES or source_key in SELF_GENERATED_SOURCES:
        raise HTTPException(status_code=400, detail="Cannot delete predefined sources")
    
    result = await db.custom_lead_sources.delete_one({"key": source_key})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Custom source not found")
    
    return {"success": True, "message": "Source deleted"}


@router.get("/assignments")
async def get_assignments(
    rep_id: Optional[str] = None,
    source: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(default=50, le=200),
    skip: int = 0
):
    """Get lead assignments with filters"""
    query = {}
    
    if rep_id:
        query["assigned_to_id"] = rep_id
    if source:
        query["source"] = source
    if status:
        query["status"] = status
    
    # Date filtering
    if start_date or end_date:
        query["assigned_at"] = {}
        if start_date:
            query["assigned_at"]["$gte"] = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        if end_date:
            query["assigned_at"]["$lte"] = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
    
    cursor = db.lead_assignments.find(query).sort("assigned_at", -1).skip(skip).limit(limit)
    assignments = await cursor.to_list(limit)
    
    total = await db.lead_assignments.count_documents(query)
    
    return {
        "assignments": [serialize_doc(a) for a in assignments],
        "total": total,
        "limit": limit,
        "skip": skip
    }


@router.post("/assignments/{assignment_id}/contact")
async def mark_first_contact(assignment_id: str, data: MarkContactInput):
    """Mark first contact on a lead assignment"""
    try:
        obj_id = ObjectId(assignment_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid assignment ID")
    
    assignment = await db.lead_assignments.find_one({"_id": obj_id})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    if assignment.get("first_contact_at"):
        return {"success": True, "message": "First contact already recorded"}
    
    now = datetime.now(timezone.utc)
    assigned_at = assignment.get("assigned_at")
    
    # Calculate response time in minutes
    response_time = None
    if assigned_at:
        # Ensure both datetimes are timezone-aware
        if assigned_at.tzinfo is None:
            assigned_at = assigned_at.replace(tzinfo=timezone.utc)
        delta = now - assigned_at
        response_time = int(delta.total_seconds() / 60)
    
    await db.lead_assignments.update_one(
        {"_id": obj_id},
        {
            "$set": {
                "first_contact_at": now,
                "response_time_minutes": response_time,
                "contact_method": data.contact_method,
                "status": "contacted"
            }
        }
    )
    
    return {
        "success": True,
        "response_time_minutes": response_time,
        "message": f"First contact recorded ({response_time} minutes)"
    }


@router.get("/stats")
async def get_stats(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    """Get response time statistics"""
    query = {}
    
    if start_date or end_date:
        query["assigned_at"] = {}
        if start_date:
            query["assigned_at"]["$gte"] = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        if end_date:
            query["assigned_at"]["$lte"] = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
    
    # Get all assignments
    assignments = await db.lead_assignments.find(query).to_list(1000)
    
    # Calculate stats
    total_leads = len(assignments)
    contacted = [a for a in assignments if a.get("first_contact_at")]
    not_contacted = [a for a in assignments if not a.get("first_contact_at")]
    
    response_times = [a.get("response_time_minutes") for a in contacted if a.get("response_time_minutes") is not None]
    avg_response_time = sum(response_times) / len(response_times) if response_times else 0
    
    # Response time buckets
    under_15 = len([t for t in response_times if t < 15])
    under_60 = len([t for t in response_times if 15 <= t < 60])
    over_60 = len([t for t in response_times if t >= 60])
    
    # Per-salesperson stats
    rep_stats = {}
    for assignment in assignments:
        rep_id = assignment.get("assigned_to_id")
        rep_name = assignment.get("assigned_to_name")
        
        if rep_id not in rep_stats:
            rep_stats[rep_id] = {
                "name": rep_name,
                "total": 0,
                "contacted": 0,
                "response_times": [],
                "avg_response_time": 0
            }
        
        rep_stats[rep_id]["total"] += 1
        if assignment.get("first_contact_at"):
            rep_stats[rep_id]["contacted"] += 1
            if assignment.get("response_time_minutes") is not None:
                rep_stats[rep_id]["response_times"].append(assignment["response_time_minutes"])
    
    # Calculate per-rep averages
    for rep_id, stats in rep_stats.items():
        if stats["response_times"]:
            stats["avg_response_time"] = round(sum(stats["response_times"]) / len(stats["response_times"]), 1)
        del stats["response_times"]  # Don't send raw times
    
    # Source breakdown
    source_counts = {}
    for assignment in assignments:
        source = assignment.get("source", "unknown")
        source_counts[source] = source_counts.get(source, 0) + 1
    
    return {
        "total_leads": total_leads,
        "contacted": len(contacted),
        "not_contacted": len(not_contacted),
        "contact_rate": round(len(contacted) / total_leads * 100, 1) if total_leads > 0 else 0,
        "avg_response_time": round(avg_response_time, 1),
        "response_buckets": {
            "under_15_min": under_15,
            "15_to_60_min": under_60,
            "over_60_min": over_60,
            "no_contact": len(not_contacted)
        },
        "by_salesperson": list(rep_stats.values()),
        "by_source": source_counts
    }


@router.put("/assignments/{assignment_id}/status")
async def update_assignment_status(assignment_id: str, status: str = Query(...)):
    """Update lead status (pending, contacted, converted, lost)"""
    try:
        obj_id = ObjectId(assignment_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid assignment ID")
    
    valid_statuses = ["pending", "contacted", "converted", "lost"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    result = await db.lead_assignments.update_one(
        {"_id": obj_id},
        {"$set": {"status": status, "updated_at": datetime.now(timezone.utc)}}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    return {"success": True, "message": f"Status updated to {status}"}



@router.get("/lead-sources/stats")
async def get_lead_source_stats(rep_id: Optional[str] = None):
    """Get lead source statistics for visualization - optionally filtered by rep"""
    query = {}
    if rep_id:
        query["assigned_to_id"] = rep_id
    
    assignments = await db.lead_assignments.find(query).to_list(length=10000)
    
    # Source breakdown with colors
    source_display_names = {
        "quickquote": "QuickQuote",
        "triple_dialer": "Triple Dialer", 
        "website": "Website",
        "social_ads": "Social Media Ads",
        "facebook": "Facebook",
        "google": "Google Ads",
        "knock": "Door Knock",
        "referral": "Referral",
        "direct_mail": "Direct Mail",
        "manual": "Manual Entry",
        "estimator_facebook": "Estimator (Facebook)",
        "estimator_business_card": "Estimator (Business Card)",
        "estimator_google": "Estimator (Google)",
    }
    
    source_colors = {
        "quickquote": "#E8563A",      # Firestone Orange
        "triple_dialer": "#3B82F6",   # Blue
        "website": "#10B981",         # Green
        "social_ads": "#8B5CF6",      # Purple
        "facebook": "#1877F2",        # Facebook Blue
        "google": "#EA4335",          # Google Red
        "knock": "#F59E0B",           # Amber
        "referral": "#EC4899",        # Pink
        "direct_mail": "#6366F1",     # Indigo
        "manual": "#71717A",          # Gray
        "estimator_facebook": "#1877F2",
        "estimator_business_card": "#14B8A6",
        "estimator_google": "#EA4335",
    }
    
    source_counts = {}
    source_conversion = {}  # Track converted leads per source
    
    for assignment in assignments:
        source = assignment.get("source", "unknown")
        source_counts[source] = source_counts.get(source, 0) + 1
        
        # Track conversions
        if source not in source_conversion:
            source_conversion[source] = {"total": 0, "converted": 0, "contacted": 0}
        source_conversion[source]["total"] += 1
        if assignment.get("status") == "converted":
            source_conversion[source]["converted"] += 1
        if assignment.get("contacted_at"):
            source_conversion[source]["contacted"] += 1
    
    # Format for frontend charts
    sources_data = []
    for source, count in sorted(source_counts.items(), key=lambda x: x[1], reverse=True):
        display_name = source_display_names.get(source, source.replace("_", " ").title())
        color = source_colors.get(source, "#71717A")
        conv_data = source_conversion.get(source, {"total": count, "converted": 0, "contacted": 0})
        
        sources_data.append({
            "source": source,
            "name": display_name,
            "count": count,
            "color": color,
            "conversion_rate": round(conv_data["converted"] / conv_data["total"] * 100, 1) if conv_data["total"] > 0 else 0,
            "contact_rate": round(conv_data["contacted"] / conv_data["total"] * 100, 1) if conv_data["total"] > 0 else 0,
            "is_carousel": source in CAROUSEL_ELIGIBLE_SOURCES,
            "is_self_generated": source in SELF_GENERATED_SOURCES
        })
    
    # Calculate totals
    total_leads = sum(source_counts.values())
    carousel_leads = sum(c for s, c in source_counts.items() if s in CAROUSEL_ELIGIBLE_SOURCES)
    self_gen_leads = sum(c for s, c in source_counts.items() if s in SELF_GENERATED_SOURCES)
    
    return {
        "sources": sources_data,
        "totals": {
            "all_leads": total_leads,
            "carousel_leads": carousel_leads,
            "self_generated_leads": self_gen_leads,
            "other_leads": total_leads - carousel_leads - self_gen_leads
        },
        "summary": {
            "carousel_percentage": round(carousel_leads / total_leads * 100, 1) if total_leads > 0 else 0,
            "self_gen_percentage": round(self_gen_leads / total_leads * 100, 1) if total_leads > 0 else 0
        }
    }
