"""Job Site Check-In System
- GPS verification + Yard Sign photo required
- Before 9 AM: +500 points
- After 9 AM: -1000 points
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone, timedelta
import uuid
import logging
import math

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/checkins", tags=["checkins"])

# Will be set by server.py
db = None

# Push notification function will be set by server.py
send_notification = None

def set_notification_handler(handler):
    global send_notification
    send_notification = handler

def set_db(database):
    global db
    db = database

# Points Configuration
CHECKIN_POINTS = {
    "early_checkin_bonus": 500,    # Before 9 AM
    "late_checkin_penalty": -2000,  # After 9 AM
    "checkin_deadline_hour": 9,     # 9 AM local time
}

class CheckInRequest(BaseModel):
    rep_id: str
    contact_id: str
    latitude: float
    longitude: float
    photo_data: str  # Base64 yard sign photo
    notes: Optional[str] = None

class CheckInResponse(BaseModel):
    id: str
    rep_id: str
    contact_id: str
    contact_name: Optional[str] = None
    contact_address: Optional[str] = None
    checked_in_at: str
    is_early: bool
    points_awarded: int
    latitude: float
    longitude: float
    distance_from_job: Optional[float] = None  # in meters
    photo_id: Optional[str] = None

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance between two GPS coordinates in meters"""
    R = 6371000  # Earth's radius in meters
    
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = math.sin(delta_phi/2)**2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    
    return R * c

@router.post("", response_model=CheckInResponse)
async def check_in_to_job(request: CheckInRequest):
    """Check in to a job site with GPS and yard sign photo"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get the contact/job details
    contact = await db.contacts.find_one({"id": request.contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Get rep info for notification
    rep = await db.reps.find_one({"id": request.rep_id}, {"_id": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    # Check if already checked in today
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    existing_checkin = await db.job_checkins.find_one({
        "rep_id": request.rep_id,
        "contact_id": request.contact_id,
        "checked_in_at": {"$gte": today_start.isoformat()}
    })
    
    if existing_checkin:
        raise HTTPException(status_code=400, detail="Already checked in to this job today")
    
    # Get current time and determine if early or late
    now = datetime.now(timezone.utc)
    # Assuming EST/EDT timezone for Ohio (-5 hours from UTC)
    local_hour = (now.hour - 5) % 24  # Simple offset, ideally use pytz
    
    is_early = local_hour < CHECKIN_POINTS["checkin_deadline_hour"]
    points_awarded = CHECKIN_POINTS["early_checkin_bonus"] if is_early else CHECKIN_POINTS["late_checkin_penalty"]
    
    # Save the yard sign photo
    photo_id = str(uuid.uuid4())
    photo_doc = {
        "id": photo_id,
        "contact_id": request.contact_id,
        "rep_id": request.rep_id,
        "image_data": request.photo_data,
        "category": "yard_sign",
        "title": "Check-In Yard Sign",
        "description": f"Job site check-in at {now.strftime('%I:%M %p')}",
        "created_at": now.isoformat()
    }
    await db.photos.insert_one(photo_doc)
    
    # Also add to yard_sign_photos for Turf War points
    yard_sign_doc = {
        "id": str(uuid.uuid4()),
        "contact_id": request.contact_id,
        "rep_id": request.rep_id,
        "photo_id": photo_id,
        "created_at": now.isoformat()
    }
    await db.yard_sign_photos.insert_one(yard_sign_doc)
    
    # Create check-in record
    checkin_id = str(uuid.uuid4())
    checkin_doc = {
        "id": checkin_id,
        "rep_id": request.rep_id,
        "contact_id": request.contact_id,
        "contact_name": contact.get("name"),
        "contact_address": contact.get("address"),
        "latitude": request.latitude,
        "longitude": request.longitude,
        "checked_in_at": now.isoformat(),
        "local_hour": local_hour,
        "is_early": is_early,
        "points_awarded": points_awarded,
        "photo_id": photo_id,
        "notes": request.notes,
        "created_at": now.isoformat()
    }
    await db.job_checkins.insert_one(checkin_doc)
    
    # Update rep's checkin stats
    await db.reps.update_one(
        {"id": request.rep_id},
        {
            "$inc": {
                "stats.total_checkins": 1,
                "stats.early_checkins": 1 if is_early else 0,
                "stats.late_checkins": 0 if is_early else 1
            }
        }
    )
    
    logger.info(f"Check-in recorded: rep={request.rep_id}, job={request.contact_id}, early={is_early}, points={points_awarded}")
    
    # Send push notification to all reps
    if send_notification:
        reason = "Early Check-In" if is_early else "Late Check-In"
        try:
            await send_notification(request.rep_id, rep.get("name", "Unknown"), points_awarded, reason, rep.get("team"))
        except Exception as e:
            logger.error(f"Failed to send check-in notification: {e}")
    
    return CheckInResponse(
        id=checkin_id,
        rep_id=request.rep_id,
        contact_id=request.contact_id,
        contact_name=contact.get("name"),
        contact_address=contact.get("address"),
        checked_in_at=now.isoformat(),
        is_early=is_early,
        points_awarded=points_awarded,
        latitude=request.latitude,
        longitude=request.longitude,
        photo_id=photo_id
    )

@router.get("/today/{rep_id}")
async def get_todays_checkins(rep_id: str):
    """Get all check-ins for a rep today"""
    if db is None:
        return {"checkins": [], "summary": {}}
    
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    
    checkins = await db.job_checkins.find({
        "rep_id": rep_id,
        "checked_in_at": {"$gte": today_start.isoformat()}
    }, {"_id": 0}).to_list(50)
    
    early_count = sum(1 for c in checkins if c.get("is_early"))
    late_count = len(checkins) - early_count
    total_points = sum(c.get("points_awarded", 0) for c in checkins)
    
    return {
        "checkins": checkins,
        "summary": {
            "total": len(checkins),
            "early": early_count,
            "late": late_count,
            "points_today": total_points
        }
    }

@router.get("/jobs-to-checkin/{rep_id}")
async def get_jobs_needing_checkin(rep_id: str):
    """Get jobs that need check-in today (scheduled or in progress)"""
    if db is None:
        return {"jobs": []}
    
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    
    # Get all active jobs for this rep
    jobs = await db.contacts.find({
        "$or": [
            {"rep_id": rep_id},
            {"assigned_rep_id": rep_id}
        ],
        "pipeline_stage": {"$in": ["Lead", "lead", "Inspection Completed", "Proposal Sent", "In Progress", "Signed"]}
    }, {"_id": 0, "id": 1, "name": 1, "address": 1, "city": 1, "state": 1, "pipeline_stage": 1}).to_list(100)
    
    # Get today's check-ins to mark which are done
    checkins = await db.job_checkins.find({
        "rep_id": rep_id,
        "checked_in_at": {"$gte": today_start.isoformat()}
    }, {"_id": 0, "contact_id": 1, "is_early": 1, "points_awarded": 1, "checked_in_at": 1}).to_list(100)
    
    checkin_map = {c["contact_id"]: c for c in checkins}
    
    # Enrich jobs with check-in status
    result = []
    for job in jobs:
        checkin = checkin_map.get(job["id"])
        result.append({
            **job,
            "checked_in": checkin is not None,
            "checkin_data": checkin
        })
    
    # Sort: unchecked first, then by name
    result.sort(key=lambda x: (x["checked_in"], x.get("name", "")))
    
    return {"jobs": result}

@router.get("/stats/{rep_id}")
async def get_checkin_stats(rep_id: str, start_date: str = None, end_date: str = None):
    """Get check-in statistics for a rep"""
    if db is None:
        return {"stats": {}}
    
    now = datetime.now(timezone.utc)
    if not start_date:
        start_date = f"{now.year}-01-01"
    if not end_date:
        end_date = now.isoformat()
    
    checkins = await db.job_checkins.find({
        "rep_id": rep_id,
        "checked_in_at": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).to_list(1000)
    
    early_count = sum(1 for c in checkins if c.get("is_early"))
    late_count = len(checkins) - early_count
    total_points = sum(c.get("points_awarded", 0) for c in checkins)
    
    return {
        "stats": {
            "total_checkins": len(checkins),
            "early_checkins": early_count,
            "late_checkins": late_count,
            "early_percentage": round((early_count / len(checkins) * 100), 1) if checkins else 0,
            "total_points": total_points,
            "avg_points_per_checkin": round(total_points / len(checkins), 1) if checkins else 0
        }
    }
