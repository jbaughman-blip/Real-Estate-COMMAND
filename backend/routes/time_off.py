"""Time Off Management System
Handles rep time off scheduling, lead carousel exclusion, and daily goal scratching
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone, date, timedelta
import uuid
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/time-off", tags=["time-off"])

db = None

def set_db(database):
    global db
    db = database


class TimeOffRequest(BaseModel):
    rep_id: str
    start_date: str  # ISO date string YYYY-MM-DD
    end_date: str    # ISO date string YYYY-MM-DD
    reason: Optional[str] = None
    notes: Optional[str] = None


class TimeOffUpdate(BaseModel):
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    reason: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None  # approved, cancelled


@router.post("")
async def create_time_off(request: TimeOffRequest):
    """Create a new time off request"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Validate dates
        start = datetime.strptime(request.start_date, "%Y-%m-%d").date()
        end = datetime.strptime(request.end_date, "%Y-%m-%d").date()
        
        if end < start:
            raise HTTPException(status_code=400, detail="End date must be after start date")
        
        if start < date.today():
            raise HTTPException(status_code=400, detail="Cannot create time off in the past")
        
        # Check for overlapping time off
        existing = await db.time_off.find_one({
            "rep_id": request.rep_id,
            "status": {"$ne": "cancelled"},
            "$or": [
                {"start_date": {"$lte": request.end_date}, "end_date": {"$gte": request.start_date}}
            ]
        })
        
        if existing:
            raise HTTPException(status_code=400, detail="Overlapping time off request exists")
        
        # Create time off record
        time_off_id = str(uuid.uuid4())
        record = {
            "id": time_off_id,
            "rep_id": request.rep_id,
            "start_date": request.start_date,
            "end_date": request.end_date,
            "reason": request.reason,
            "notes": request.notes,
            "status": "approved",  # Auto-approve for now
            "created_at": datetime.now(timezone.utc).isoformat(),
            "days_count": (end - start).days + 1
        }
        
        await db.time_off.insert_one(record)
        
        # Get rep name for logging
        rep = await db.reps.find_one({"id": request.rep_id}, {"_id": 0, "name": 1})
        rep_name = rep.get("name", "Unknown") if rep else "Unknown"
        
        logger.info(f"Time off created for {rep_name}: {request.start_date} to {request.end_date}")
        
        return {
            "success": True,
            "time_off": {k: v for k, v in record.items() if k != "_id"}
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating time off: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/rep/{rep_id}")
async def get_rep_time_off(rep_id: str, include_past: bool = False):
    """Get all time off for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        query = {"rep_id": rep_id}
        
        if not include_past:
            today = date.today().isoformat()
            query["end_date"] = {"$gte": today}
        
        time_offs = await db.time_off.find(
            query,
            {"_id": 0}
        ).sort("start_date", 1).to_list(100)
        
        return {"time_off": time_offs}
        
    except Exception as e:
        logger.error(f"Error getting time off: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/active")
async def get_active_time_off():
    """Get all reps currently on time off"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        today = date.today().isoformat()
        
        active = await db.time_off.find({
            "status": "approved",
            "start_date": {"$lte": today},
            "end_date": {"$gte": today}
        }, {"_id": 0}).to_list(100)
        
        # Get rep names
        rep_ids = [t["rep_id"] for t in active]
        reps = await db.reps.find({"id": {"$in": rep_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(100)
        rep_map = {r["id"]: r["name"] for r in reps}
        
        for t in active:
            t["rep_name"] = rep_map.get(t["rep_id"], "Unknown")
        
        return {"active_time_off": active, "rep_ids_on_leave": rep_ids}
        
    except Exception as e:
        logger.error(f"Error getting active time off: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{time_off_id}")
async def update_time_off(time_off_id: str, update: TimeOffUpdate):
    """Update a time off request"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        update_data = {k: v for k, v in update.dict().items() if v is not None}
        
        if not update_data:
            raise HTTPException(status_code=400, detail="No updates provided")
        
        update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
        
        result = await db.time_off.update_one(
            {"id": time_off_id},
            {"$set": update_data}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Time off not found")
        
        return {"success": True}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating time off: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{time_off_id}")
async def delete_time_off(time_off_id: str):
    """Cancel/delete a time off request"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Soft delete by marking as cancelled
        result = await db.time_off.update_one(
            {"id": time_off_id},
            {"$set": {"status": "cancelled", "cancelled_at": datetime.now(timezone.utc).isoformat()}}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Time off not found")
        
        return {"success": True}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting time off: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/check/{rep_id}")
async def check_rep_on_leave(rep_id: str, check_date: Optional[str] = None):
    """Check if a rep is on leave for a specific date"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        check = check_date or date.today().isoformat()
        
        on_leave = await db.time_off.find_one({
            "rep_id": rep_id,
            "status": "approved",
            "start_date": {"$lte": check},
            "end_date": {"$gte": check}
        })
        
        return {
            "on_leave": bool(on_leave),
            "time_off": {k: v for k, v in on_leave.items() if k != "_id"} if on_leave else None
        }
        
    except Exception as e:
        logger.error(f"Error checking leave status: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Helper function to be used by other modules
async def get_reps_on_leave_today():
    """Get list of rep IDs currently on leave - for lead carousel exclusion"""
    if db is None:
        return []
    
    today = date.today().isoformat()
    
    active = await db.time_off.find({
        "status": "approved",
        "start_date": {"$lte": today},
        "end_date": {"$gte": today}
    }, {"_id": 0, "rep_id": 1}).to_list(100)
    
    return [t["rep_id"] for t in active]


async def is_rep_on_leave(rep_id: str, check_date: str = None):
    """Check if specific rep is on leave"""
    if db is None:
        return False
    
    check = check_date or date.today().isoformat()
    
    on_leave = await db.time_off.find_one({
        "rep_id": rep_id,
        "status": "approved",
        "start_date": {"$lte": check},
        "end_date": {"$gte": check}
    })
    
    return bool(on_leave)
