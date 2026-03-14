"""
QuickQuote - Roofr-style Lead Generation Tool
Public-facing instant roof estimate with automatic lead capture and round-robin assignment.
"""

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
from bson import ObjectId
import logging
import secrets
import string

router = APIRouter(prefix="/api/estimator", tags=["QuickQuote"])
logger = logging.getLogger(__name__)

# Database reference - set by main server
db = None

# Notification helper - will be set from main server
send_next_up_notification = None

def set_db(database):
    global db
    db = database

def set_notification_handler(handler):
    global send_next_up_notification
    send_next_up_notification = handler


# ==================== MODELS ====================

class PricingTier(BaseModel):
    name: str = "Good"
    price_per_square_min: float = 280
    price_per_square_max: float = 320
    description: str = ""


class PricingConfig(BaseModel):
    tiers: List[PricingTier] = [
        PricingTier(name="Good", price_per_square_min=280, price_per_square_max=320, description="Essential Protection"),
        PricingTier(name="Better", price_per_square_min=350, price_per_square_max=400, description="Enhanced Protection"),
        PricingTier(name="Best", price_per_square_min=450, price_per_square_max=520, description="The Cadillac"),
    ]
    # Multipliers
    steep_pitch_multiplier: float = 1.15
    two_story_multiplier: float = 1.10
    three_story_multiplier: float = 1.20


class EstimatorQuestion(BaseModel):
    id: str
    question: str
    options: List[str]
    required: bool = True


class EstimatorLinkCreate(BaseModel):
    name: str  # e.g., "Facebook Spring 2026" or "Jake Justice - Personal"
    source: str  # e.g., "facebook", "google", "door_hanger", "website"
    description: Optional[str] = None
    custom_heading: Optional[str] = None
    custom_subheading: Optional[str] = None
    calendar_link: Optional[str] = None  # Calendly or Google Calendar link
    is_active: bool = True
    assigned_rep_id: Optional[str] = None  # None = Company (round-robin), rep_id = direct assignment


class EstimateSubmission(BaseModel):
    link_id: str
    # Contact info
    name: str
    email: str
    phone: str
    # Property info
    address: str
    home_sqft: int
    roof_squares: float
    # Questionnaire answers
    project_type: str  # "replacement", "repair", "insurance_claim"
    current_material: str  # "asphalt", "tile", "metal", "not_sure"
    stories: str  # "1", "2", "3+"
    roof_age: str  # "0-10", "10-20", "20+", "not_sure"
    known_damage: str  # "storm", "leak", "wear", "none"
    timeline: str  # "asap", "1-3_months", "exploring"
    # Additional notes
    notes: Optional[str] = None


# ==================== HELPER FUNCTIONS ====================

def serialize_doc(doc):
    """Convert MongoDB document to JSON-serializable dict"""
    if doc is None:
        return None
    result = {k: v for k, v in doc.items() if k != '_id'}
    if '_id' in doc:
        result['id'] = str(doc['_id'])
    return result


def generate_slug(length=8):
    """Generate a random URL-safe slug"""
    chars = string.ascii_lowercase + string.digits
    return ''.join(secrets.choice(chars) for _ in range(length))


async def get_pricing_config():
    """Get or create pricing configuration"""
    config = await db.estimator_config.find_one({"type": "pricing"})
    if not config:
        default_config = {
            "type": "pricing",
            "tiers": [
                {"name": "Good", "price_per_square_min": 280, "price_per_square_max": 320, "description": "Essential Protection"},
                {"name": "Better", "price_per_square_min": 350, "price_per_square_max": 400, "description": "Enhanced Protection"},
                {"name": "Best", "price_per_square_min": 450, "price_per_square_max": 520, "description": "The Cadillac"},
            ],
            "steep_pitch_multiplier": 1.15,
            "two_story_multiplier": 1.10,
            "three_story_multiplier": 1.20,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        await db.estimator_config.insert_one(default_config)
        config = default_config
    return config


async def get_next_salesperson_for_lead():
    """Get next salesperson from carousel for lead assignment"""
    settings = await db.carousel_settings.find_one({"type": "main"})
    if not settings:
        return None
    
    salespeople = settings.get("salespeople", [])
    active_people = [p for p in salespeople if p.get("is_active", True)]
    
    if not active_people:
        return None
    
    # Sort by order and get current pointer
    sorted_people = sorted(active_people, key=lambda x: x.get("order", 0))
    pointer = settings.get("current_pointer", 0) % len(sorted_people)
    
    return sorted_people[pointer]


async def advance_carousel_pointer():
    """Move carousel pointer to next person"""
    settings = await db.carousel_settings.find_one({"type": "main"})
    if not settings:
        return
    
    salespeople = settings.get("salespeople", [])
    active_count = len([p for p in salespeople if p.get("is_active", True)])
    
    if active_count > 0:
        new_pointer = (settings.get("current_pointer", 0) + 1) % active_count
        await db.carousel_settings.update_one(
            {"_id": settings["_id"]},
            {"$set": {"current_pointer": new_pointer, "updated_at": datetime.now(timezone.utc)}}
        )


async def create_lead_from_estimate(submission: EstimateSubmission, assigned_rep: dict, estimate_range: dict, link_info: dict):
    """Create a lead in the CRM and lead assignments from estimate submission"""
    
    # Create lead assignment for carousel tracking
    assignment = {
        "lead_name": submission.name,
        "lead_email": submission.email,
        "lead_phone": submission.phone,
        "source": f"estimator_{link_info.get('source', 'website')}",
        "assigned_to_id": assigned_rep["rep_id"],
        "assigned_to_name": assigned_rep["name"],
        "assigned_at": datetime.now(timezone.utc),
        "first_contact_at": None,
        "response_time_minutes": None,
        "contact_method": None,
        "notes": f"Instant Estimate: ${estimate_range['min']:,} - ${estimate_range['max']:,}",
        "status": "pending",
        "estimator_link_id": submission.link_id
    }
    
    result = await db.lead_assignments.insert_one(assignment)
    lead_id = str(result.inserted_id)
    
    # Create notification for assigned salesperson
    notification = {
        "rep_id": assigned_rep["rep_id"],
        "type": "estimate_lead",
        "title": "New Estimate Lead!",
        "message": f"New lead from Instant Estimator: {submission.name} at {submission.address}",
        "read": False,
        "created_at": datetime.now(timezone.utc),
        "data": {
            "lead_name": submission.name,
            "address": submission.address,
            "estimate_range": estimate_range,
            "source": link_info.get("source", "website")
        }
    }
    await db.notifications.insert_one(notification)
    
    return lead_id


# ==================== DEFAULT QUESTIONS ====================

DEFAULT_QUESTIONS = [
    {
        "id": "project_type",
        "question": "What type of project is this?",
        "options": ["Full Replacement", "Repair", "Insurance Claim"]
    },
    {
        "id": "current_material",
        "question": "What's your current roof material?",
        "options": ["Asphalt Shingles", "Tile", "Metal", "Not Sure"]
    },
    {
        "id": "stories",
        "question": "How many stories is your home?",
        "options": ["1 Story", "2 Stories", "3+ Stories"]
    },
    {
        "id": "roof_age",
        "question": "Approximate age of your roof?",
        "options": ["0-10 years", "10-20 years", "20+ years", "Not Sure"]
    },
    {
        "id": "known_damage",
        "question": "Any known damage?",
        "options": ["Storm Damage", "Leak", "Wear & Tear", "None"]
    },
    {
        "id": "timeline",
        "question": "How soon do you need this done?",
        "options": ["ASAP", "1-3 Months", "Just Exploring"]
    }
]


# ==================== ADMIN ENDPOINTS ====================

@router.get("/config/pricing")
async def get_pricing():
    """Get pricing configuration"""
    config = await get_pricing_config()
    return serialize_doc(config)


@router.put("/config/pricing")
async def update_pricing(data: PricingConfig):
    """Update pricing configuration"""
    config = await get_pricing_config()
    
    update_data = {
        "tiers": [t.model_dump() for t in data.tiers],
        "steep_pitch_multiplier": data.steep_pitch_multiplier,
        "two_story_multiplier": data.two_story_multiplier,
        "three_story_multiplier": data.three_story_multiplier,
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.estimator_config.update_one(
        {"_id": config["_id"]},
        {"$set": update_data}
    )
    
    return {"success": True, "message": "Pricing updated"}


@router.get("/sales-reps")
async def get_sales_reps():
    """Get all sales reps for assignment dropdown"""
    reps = await db.reps.find({}, {"_id": 0, "pin": 0}).to_list(100)
    return [{"id": rep.get("id"), "name": rep.get("name"), "role": rep.get("role")} for rep in reps]


@router.get("/links")
async def get_estimator_links(rep_id: Optional[str] = Query(None), role: Optional[str] = Query(None)):
    """Get estimator links - filtered by rep if not admin"""
    # Admins and managers see all links
    if role in ["admin", "manager"]:
        links = await db.estimator_links.find({}).sort("created_at", -1).to_list(100)
    elif rep_id:
        # Regular reps only see their own links (assigned to them) OR company-wide links
        links = await db.estimator_links.find({
            "$or": [
                {"assigned_rep_id": rep_id},
                {"assigned_rep_id": None}  # Company round-robin links
            ]
        }).sort("created_at", -1).to_list(100)
    else:
        # No rep_id provided, return empty
        links = []
    
    return [serialize_doc(link) for link in links]


class QuickSetupInput(BaseModel):
    source: str = "business_card"
    calendar_link_template: Optional[str] = None  # e.g., "https://calendly.com/firestone-{rep_slug}"
    include_company_link: bool = True


@router.post("/links/quick-setup")
async def quick_setup_all_reps(data: QuickSetupInput):
    """Bulk create personal estimator links for all sales reps"""
    # Get all non-admin reps
    reps = await db.reps.find({"role": {"$ne": "admin"}}, {"_id": 0, "pin": 0}).to_list(100)
    
    if not reps:
        raise HTTPException(status_code=400, detail="No sales reps found")
    
    created_links = []
    skipped_reps = []
    
    for rep in reps:
        rep_id = rep.get("id")
        rep_name = rep.get("name", "Unknown")
        
        # Check if this rep already has a personal link
        existing = await db.estimator_links.find_one({"assigned_rep_id": rep_id})
        if existing:
            skipped_reps.append(rep_name)
            continue
        
        # Generate unique slug
        slug = generate_slug(8)
        while await db.estimator_links.find_one({"slug": slug}):
            slug = generate_slug(8)
        
        # Generate calendar link if template provided
        calendar_link = None
        if data.calendar_link_template:
            rep_slug = rep_name.lower().replace(" ", "-")
            calendar_link = data.calendar_link_template.replace("{rep_slug}", rep_slug).replace("{rep_name}", rep_name)
        
        link = {
            "name": f"{rep_name} - Personal",
            "slug": slug,
            "source": data.source,
            "description": f"Personal estimator link for {rep_name}",
            "custom_heading": f"Get Your Free Estimate from {rep_name}",
            "custom_subheading": "Find out what a new roof costs in 60 seconds",
            "calendar_link": calendar_link,
            "is_active": True,
            "assigned_rep_id": rep_id,
            "assigned_rep_name": rep_name,
            "stats": {
                "views": 0,
                "started": 0,
                "completed": 0,
                "scheduled": 0
            },
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        
        result = await db.estimator_links.insert_one(link)
        link["id"] = str(result.inserted_id)
        created_links.append({"name": link["name"], "slug": slug, "rep": rep_name})
    
    # Optionally create company round-robin link
    company_link_created = False
    if data.include_company_link:
        existing_company = await db.estimator_links.find_one({"assigned_rep_id": None})
        if not existing_company:
            slug = generate_slug(8)
            while await db.estimator_links.find_one({"slug": slug}):
                slug = generate_slug(8)
            
            company_link = {
                "name": "Company - Round Robin",
                "slug": slug,
                "source": data.source,
                "description": "Company-wide estimator that rotates leads through all reps",
                "custom_heading": "Get Your Free Roof Estimate",
                "custom_subheading": "Find out what a new roof costs in 60 seconds",
                "calendar_link": data.calendar_link_template.replace("{rep_slug}", "firestone").replace("{rep_name}", "Firestone") if data.calendar_link_template else None,
                "is_active": True,
                "assigned_rep_id": None,
                "assigned_rep_name": None,
                "stats": {
                    "views": 0,
                    "started": 0,
                    "completed": 0,
                    "scheduled": 0
                },
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc)
            }
            
            await db.estimator_links.insert_one(company_link)
            company_link_created = True
    
    return {
        "success": True,
        "created_count": len(created_links),
        "skipped_count": len(skipped_reps),
        "skipped_reps": skipped_reps,
        "created_links": created_links,
        "company_link_created": company_link_created,
        "message": f"Created {len(created_links)} personal links" + (f", skipped {len(skipped_reps)} (already exist)" if skipped_reps else "")
    }


@router.post("/links")
async def create_estimator_link(data: EstimatorLinkCreate):
    """Create a new estimator link"""
    slug = generate_slug(8)
    
    # Ensure unique slug
    while await db.estimator_links.find_one({"slug": slug}):
        slug = generate_slug(8)
    
    # Get assigned rep details if specified
    assigned_rep_name = None
    if data.assigned_rep_id:
        rep = await db.reps.find_one({"id": data.assigned_rep_id}, {"_id": 0, "name": 1})
        if rep:
            assigned_rep_name = rep.get("name")
    
    link = {
        "name": data.name,
        "slug": slug,
        "source": data.source,
        "description": data.description,
        "custom_heading": data.custom_heading or "Get Your Free Roof Estimate",
        "custom_subheading": data.custom_subheading or "Find out what a new roof costs in 60 seconds",
        "calendar_link": data.calendar_link,
        "is_active": data.is_active,
        "assigned_rep_id": data.assigned_rep_id,  # None = Company round-robin
        "assigned_rep_name": assigned_rep_name,
        "stats": {
            "views": 0,
            "started": 0,
            "completed": 0,
            "scheduled": 0
        },
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }
    
    result = await db.estimator_links.insert_one(link)
    link["id"] = str(result.inserted_id)
    
    return serialize_doc(link)


@router.get("/links/{link_id}")
async def get_estimator_link(link_id: str):
    """Get a specific estimator link by ID"""
    try:
        link = await db.estimator_links.find_one({"_id": ObjectId(link_id)})
    except:
        link = await db.estimator_links.find_one({"slug": link_id})
    
    if not link:
        raise HTTPException(status_code=404, detail="Estimator link not found")
    
    return serialize_doc(link)


@router.put("/links/{link_id}")
async def update_estimator_link(link_id: str, data: EstimatorLinkCreate):
    """Update an estimator link"""
    try:
        obj_id = ObjectId(link_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid link ID")
    
    # Get assigned rep details if specified
    assigned_rep_name = None
    if data.assigned_rep_id:
        rep = await db.reps.find_one({"id": data.assigned_rep_id}, {"_id": 0, "name": 1})
        if rep:
            assigned_rep_name = rep.get("name")
    
    update_data = {
        "name": data.name,
        "source": data.source,
        "description": data.description,
        "custom_heading": data.custom_heading,
        "custom_subheading": data.custom_subheading,
        "calendar_link": data.calendar_link,
        "is_active": data.is_active,
        "assigned_rep_id": data.assigned_rep_id,
        "assigned_rep_name": assigned_rep_name,
        "updated_at": datetime.now(timezone.utc)
    }
    
    result = await db.estimator_links.update_one(
        {"_id": obj_id},
        {"$set": update_data}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Link not found")
    
    return {"success": True, "message": "Link updated"}


@router.delete("/links/{link_id}")
async def delete_estimator_link(link_id: str):
    """Delete an estimator link"""
    try:
        obj_id = ObjectId(link_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid link ID")
    
    result = await db.estimator_links.delete_one({"_id": obj_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Link not found")
    
    return {"success": True, "message": "Link deleted"}


# ==================== PUBLIC ENDPOINTS ====================

@router.get("/public/{slug}")
async def get_public_estimator(slug: str):
    """Get public estimator data by slug (for embedding)"""
    link = await db.estimator_links.find_one({"slug": slug, "is_active": True})
    
    if not link:
        raise HTTPException(status_code=404, detail="Estimator not found or inactive")
    
    # Increment view count
    await db.estimator_links.update_one(
        {"_id": link["_id"]},
        {"$inc": {"stats.views": 1}}
    )
    
    # Get pricing config
    pricing = await get_pricing_config()
    
    return {
        "link": serialize_doc(link),
        "questions": DEFAULT_QUESTIONS,
        "pricing": {
            "tiers": pricing.get("tiers", []),
            "multipliers": {
                "steep_pitch": pricing.get("steep_pitch_multiplier", 1.15),
                "two_story": pricing.get("two_story_multiplier", 1.10),
                "three_story": pricing.get("three_story_multiplier", 1.20)
            }
        }
    }


@router.post("/public/{slug}/start")
async def track_estimator_start(slug: str):
    """Track when someone starts the estimator"""
    result = await db.estimator_links.update_one(
        {"slug": slug},
        {"$inc": {"stats.started": 1}}
    )
    return {"success": True}


@router.post("/public/{slug}/submit")
async def submit_estimate(slug: str, data: EstimateSubmission):
    """Submit estimate request and create lead"""
    link = await db.estimator_links.find_one({"slug": slug, "is_active": True})
    
    if not link:
        raise HTTPException(status_code=404, detail="Estimator not found or inactive")
    
    # Get pricing config
    pricing = await get_pricing_config()
    tiers = pricing.get("tiers", [])
    
    # Calculate multiplier based on answers
    multiplier = 1.0
    if data.stories == "2":
        multiplier *= pricing.get("two_story_multiplier", 1.10)
    elif data.stories == "3+":
        multiplier *= pricing.get("three_story_multiplier", 1.20)
    
    # Calculate estimates for each tier
    roof_squares = data.roof_squares
    estimates = []
    overall_min = float('inf')
    overall_max = 0
    
    for tier in tiers:
        tier_min = int(roof_squares * tier["price_per_square_min"] * multiplier)
        tier_max = int(roof_squares * tier["price_per_square_max"] * multiplier)
        estimates.append({
            "name": tier["name"],
            "description": tier.get("description", ""),
            "min": tier_min,
            "max": tier_max
        })
        if tier_min < overall_min:
            overall_min = tier_min
        if tier_max > overall_max:
            overall_max = tier_max
    
    # Determine assignment: Direct to rep OR round-robin carousel
    assigned_rep = None
    use_carousel = True
    
    if link.get("assigned_rep_id"):
        # Direct assignment to specific rep
        rep_details = await db.reps.find_one({"id": link["assigned_rep_id"]}, {"_id": 0, "pin": 0})
        if rep_details:
            assigned_rep = {
                "rep_id": link["assigned_rep_id"],
                "name": rep_details.get("name", link.get("assigned_rep_name", "Firestone Team")),
                "avatar": rep_details.get("avatar_url")
            }
            use_carousel = False
    
    if use_carousel:
        # Get from carousel round-robin
        assigned_rep = await get_next_salesperson_for_lead()
        
        if not assigned_rep:
            # Fallback - no reps available
            assigned_rep = {
                "rep_id": "unassigned",
                "name": "Firestone Team",
                "avatar": None
            }
        else:
            # Advance carousel for next lead
            await advance_carousel_pointer()
            
            # Send "You're Up Next" notification to the NEW next person
            if send_next_up_notification:
                next_rep = await get_next_salesperson_for_lead()
                if next_rep and next_rep["rep_id"] != "unassigned":
                    try:
                        await send_next_up_notification(next_rep["rep_id"], next_rep["name"])
                        logger.info(f"Sent 'next up' notification to {next_rep['name']}")
                    except Exception as e:
                        logger.error(f"Failed to send notification: {e}")
    
    # Get rep details for profile display
    rep_details = await db.reps.find_one({"id": assigned_rep["rep_id"]}, {"_id": 0, "pin": 0})
    
    # Create the estimate record
    estimate_record = {
        "link_id": str(link["_id"]),
        "link_slug": slug,
        "source": link.get("source", "website"),
        # Contact
        "name": data.name,
        "email": data.email,
        "phone": data.phone,
        # Property
        "address": data.address,
        "home_sqft": data.home_sqft,
        "roof_squares": data.roof_squares,
        # Answers
        "project_type": data.project_type,
        "current_material": data.current_material,
        "stories": data.stories,
        "roof_age": data.roof_age,
        "known_damage": data.known_damage,
        "timeline": data.timeline,
        "notes": data.notes,
        # Estimate
        "estimate_min": overall_min,
        "estimate_max": overall_max,
        "estimates_by_tier": estimates,
        "multiplier_applied": multiplier,
        # Assignment
        "assigned_to_id": assigned_rep["rep_id"],
        "assigned_to_name": assigned_rep["name"],
        # Tracking
        "created_at": datetime.now(timezone.utc),
        "scheduled_inspection": False,
        "converted": False
    }
    
    result = await db.estimate_submissions.insert_one(estimate_record)
    estimate_id = str(result.inserted_id)
    
    # Update link stats
    await db.estimator_links.update_one(
        {"_id": link["_id"]},
        {"$inc": {"stats.completed": 1}}
    )
    
    # Create lead in carousel system
    await create_lead_from_estimate(
        data,
        assigned_rep,
        {"min": overall_min, "max": overall_max},
        link
    )
    
    return {
        "success": True,
        "estimate_id": estimate_id,
        "estimate": {
            "overall_min": overall_min,
            "overall_max": overall_max,
            "by_tier": estimates,
            "roof_squares": roof_squares,
            "multiplier": multiplier
        },
        "assigned_rep": {
            "id": assigned_rep["rep_id"],
            "name": assigned_rep["name"],
            "avatar": assigned_rep.get("avatar") or (rep_details.get("avatar_url") if rep_details else None),
            "calendar_link": link.get("calendar_link"),
            "phone": rep_details.get("phone") if rep_details else None,
            "email": rep_details.get("email") if rep_details else None
        },
        "message": f"Your estimate is ready! {assigned_rep['name']} will be in touch shortly."
    }


@router.post("/public/{slug}/scheduled")
async def track_scheduled(slug: str, estimate_id: str = Query(...)):
    """Track when someone schedules an inspection"""
    # Update link stats
    await db.estimator_links.update_one(
        {"slug": slug},
        {"$inc": {"stats.scheduled": 1}}
    )
    
    # Update estimate record
    try:
        await db.estimate_submissions.update_one(
            {"_id": ObjectId(estimate_id)},
            {"$set": {"scheduled_inspection": True, "scheduled_at": datetime.now(timezone.utc)}}
        )
    except:
        pass
    
    return {"success": True}


# ==================== ANALYTICS ENDPOINTS ====================

@router.get("/analytics/overview")
async def get_analytics_overview(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    """Get overall estimator analytics"""
    query = {}
    
    if start_date or end_date:
        query["created_at"] = {}
        if start_date:
            query["created_at"]["$gte"] = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        if end_date:
            query["created_at"]["$lte"] = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
    
    # Get all submissions
    submissions = await db.estimate_submissions.find(query).to_list(1000)
    
    # Aggregate by source
    by_source = {}
    for sub in submissions:
        source = sub.get("source", "unknown")
        if source not in by_source:
            by_source[source] = {"total": 0, "scheduled": 0, "converted": 0}
        by_source[source]["total"] += 1
        if sub.get("scheduled_inspection"):
            by_source[source]["scheduled"] += 1
        if sub.get("converted"):
            by_source[source]["converted"] += 1
    
    # Get link stats
    links = await db.estimator_links.find({}).to_list(100)
    link_stats = []
    for link in links:
        stats = link.get("stats", {})
        conversion_rate = 0
        if stats.get("views", 0) > 0:
            conversion_rate = round(stats.get("completed", 0) / stats["views"] * 100, 1)
        
        link_stats.append({
            "id": str(link["_id"]),
            "name": link.get("name"),
            "slug": link.get("slug"),
            "source": link.get("source"),
            "views": stats.get("views", 0),
            "started": stats.get("started", 0),
            "completed": stats.get("completed", 0),
            "scheduled": stats.get("scheduled", 0),
            "conversion_rate": conversion_rate
        })
    
    # Overall stats
    total_submissions = len(submissions)
    total_scheduled = len([s for s in submissions if s.get("scheduled_inspection")])
    total_converted = len([s for s in submissions if s.get("converted")])
    
    # Average estimate
    estimates = [s.get("estimate_max", 0) for s in submissions if s.get("estimate_max")]
    avg_estimate = sum(estimates) / len(estimates) if estimates else 0
    
    return {
        "total_submissions": total_submissions,
        "total_scheduled": total_scheduled,
        "total_converted": total_converted,
        "schedule_rate": round(total_scheduled / total_submissions * 100, 1) if total_submissions > 0 else 0,
        "conversion_rate": round(total_converted / total_submissions * 100, 1) if total_submissions > 0 else 0,
        "avg_estimate": round(avg_estimate, 0),
        "by_source": by_source,
        "links": link_stats
    }


@router.get("/analytics/submissions")
async def get_submissions(
    link_id: Optional[str] = None,
    source: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    limit: int = Query(default=50, le=200),
    skip: int = 0
):
    """Get estimate submissions with filters"""
    query = {}
    
    if link_id:
        query["link_id"] = link_id
    if source:
        query["source"] = source
    
    if start_date or end_date:
        query["created_at"] = {}
        if start_date:
            query["created_at"]["$gte"] = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        if end_date:
            query["created_at"]["$lte"] = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
    
    cursor = db.estimate_submissions.find(query).sort("created_at", -1).skip(skip).limit(limit)
    submissions = await cursor.to_list(limit)
    
    total = await db.estimate_submissions.count_documents(query)
    
    return {
        "submissions": [serialize_doc(s) for s in submissions],
        "total": total,
        "limit": limit,
        "skip": skip
    }


@router.get("/analytics/rep-performance")
async def get_rep_performance():
    """Get per-rep performance metrics for QuickQuote leads"""
    # Get all non-admin reps
    reps = await db.reps.find({"role": {"$ne": "admin"}}, {"_id": 0, "pin": 0}).to_list(100)
    
    # Get all lead assignments from estimator
    assignments = await db.lead_assignments.find({
        "source": {"$regex": "^estimator_"}
    }).to_list(1000)
    
    # Get estimate submissions with conversion tracking
    submissions = await db.estimate_submissions.find({}).to_list(1000)
    
    # Build rep performance map
    rep_stats = {}
    for rep in reps:
        rep_id = rep.get("id")
        rep_stats[rep_id] = {
            "id": rep_id,
            "name": rep.get("name", "Unknown"),
            "leads_received": 0,
            "leads_contacted": 0,
            "leads_converted": 0,
            "total_response_minutes": 0,
            "response_count": 0
        }
    
    # Calculate stats from assignments
    for assignment in assignments:
        rep_id = assignment.get("assigned_to_id")
        if rep_id not in rep_stats:
            continue
        
        rep_stats[rep_id]["leads_received"] += 1
        
        if assignment.get("first_contact_at"):
            rep_stats[rep_id]["leads_contacted"] += 1
            
            # Calculate response time
            if assignment.get("response_time_minutes"):
                rep_stats[rep_id]["total_response_minutes"] += assignment["response_time_minutes"]
                rep_stats[rep_id]["response_count"] += 1
    
    # Check converted submissions
    for sub in submissions:
        rep_id = sub.get("assigned_to_id")
        if rep_id in rep_stats and sub.get("converted"):
            rep_stats[rep_id]["leads_converted"] += 1
    
    # Compute final metrics
    performance_list = []
    total_response_time = 0
    total_response_count = 0
    total_converted = 0
    total_leads = 0
    total_revenue = 0
    
    for rep_id, stats in rep_stats.items():
        leads = stats["leads_received"]
        contacted = stats["leads_contacted"]
        converted = stats["leads_converted"]
        
        avg_response = None
        if stats["response_count"] > 0:
            avg_response = round(stats["total_response_minutes"] / stats["response_count"], 1)
            total_response_time += stats["total_response_minutes"]
            total_response_count += stats["response_count"]
        
        contact_rate = round(contacted / leads * 100, 1) if leads > 0 else 0
        close_rate = round(converted / leads * 100, 1) if leads > 0 else 0
        
        # Simulated trend for now (would need historical data in production)
        import random
        trend = random.randint(-15, 25) if leads > 0 else 0
        
        performance_list.append({
            "id": rep_id,
            "name": stats["name"],
            "leads_received": leads,
            "leads_contacted": contacted,
            "leads_converted": converted,
            "avg_response_minutes": avg_response,
            "contact_rate": contact_rate,
            "close_rate": close_rate,
            "trend": trend
        })
        
        total_leads += leads
        total_converted += converted
    
    # Sort by close rate then leads received
    performance_list.sort(key=lambda x: (x["close_rate"], x["leads_received"]), reverse=True)
    
    # Generate coaching tips
    coaching_tips = []
    for rep in performance_list:
        if rep["avg_response_minutes"] and rep["avg_response_minutes"] > 60:
            coaching_tips.append({
                "rep_name": rep["name"],
                "suggestion": f"Response time averaging {rep['avg_response_minutes']} min. Aim for under 15 min for best results.",
                "icon": "Clock"
            })
        if rep["leads_received"] > 3 and rep["contact_rate"] < 50:
            coaching_tips.append({
                "rep_name": rep["name"],
                "suggestion": f"Only {rep['contact_rate']}% contact rate. Follow up on assigned leads more consistently.",
                "icon": "Users"
            })
        if rep["leads_contacted"] > 3 and rep["close_rate"] < 20:
            coaching_tips.append({
                "rep_name": rep["name"],
                "suggestion": f"Converting {rep['close_rate']}% of leads. Consider sales training or script review.",
                "icon": "Target"
            })
    
    # Calculate team averages
    team_close_rate = round(total_converted / total_leads * 100, 1) if total_leads > 0 else 0
    avg_team_response = round(total_response_time / total_response_count, 1) if total_response_count > 0 else None
    
    return {
        "total_reps": len(performance_list),
        "avg_response_time": avg_team_response,
        "team_close_rate": team_close_rate,
        "total_revenue": total_revenue,  # Would need actual revenue tracking
        "reps": performance_list,
        "coaching_tips": coaching_tips[:5]  # Top 5 coaching opportunities
    }

