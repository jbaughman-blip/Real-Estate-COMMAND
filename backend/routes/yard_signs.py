"""Yard Sign Photo Management
Tracks yard sign photos for jobs - used in Turf War points calculation
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
import uuid
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/yard-signs", tags=["yard-signs"])

db = None

def set_db(database):
    global db
    db = database


class YardSignPhotoRequest(BaseModel):
    contact_id: str
    rep_id: str
    photo_data: str  # Base64 encoded image
    notes: Optional[str] = None
    location: Optional[dict] = None  # GPS coordinates if available


@router.post("")
async def upload_yard_sign_photo(request: YardSignPhotoRequest):
    """Upload a yard sign photo for a job"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Create yard sign record
        photo_id = str(uuid.uuid4())
        record = {
            "id": photo_id,
            "contact_id": request.contact_id,
            "rep_id": request.rep_id,
            "photo_data": request.photo_data,
            "notes": request.notes,
            "location": request.location,
            "verified": False,  # Can be verified by admin
            "created_at": datetime.now(timezone.utc).isoformat(),
            "points_awarded": False
        }
        
        await db.yard_sign_photos.insert_one(record)
        
        # Also add to contact's photos with yard_sign category
        photo_record = {
            "id": photo_id,
            "contact_id": request.contact_id,
            "rep_id": request.rep_id,
            "image_data": request.photo_data,
            "title": "Yard Sign Photo",
            "description": request.notes or "Yard sign in place at property",
            "category": "yard_sign",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.photos.insert_one(photo_record)
        
        # Update contact to mark yard sign photo uploaded
        await db.contacts.update_one(
            {"id": request.contact_id},
            {
                "$set": {
                    "yard_sign_photo": True,
                    "yard_sign_photo_date": datetime.now(timezone.utc).isoformat()
                }
            }
        )
        
        # Get rep name for logging
        rep = await db.reps.find_one({"id": request.rep_id}, {"_id": 0, "name": 1})
        rep_name = rep.get("name", "Unknown") if rep else "Unknown"
        
        logger.info(f"Yard sign photo uploaded by {rep_name} for contact {request.contact_id}")
        
        return {
            "success": True,
            "photo_id": photo_id,
            "points_value": 50  # Yard sign photos are worth 50 points
        }
        
    except Exception as e:
        logger.error(f"Error uploading yard sign photo: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/contact/{contact_id}")
async def get_yard_sign_photos(contact_id: str):
    """Get yard sign photos for a contact"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        photos = await db.yard_sign_photos.find(
            {"contact_id": contact_id},
            {"_id": 0}
        ).sort("created_at", -1).to_list(10)
        
        return {"photos": photos, "has_yard_sign": len(photos) > 0}
        
    except Exception as e:
        logger.error(f"Error getting yard sign photos: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/rep/{rep_id}/count")
async def get_rep_yard_sign_count(rep_id: str, period: str = "month"):
    """Get yard sign photo count for a rep (for points calculation)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Calculate date range
        now = datetime.now(timezone.utc)
        if period == "week":
            start = (now - timedelta(days=7)).isoformat()
        elif period == "month":
            start = (now - timedelta(days=30)).isoformat()
        elif period == "year":
            start = (now - timedelta(days=365)).isoformat()
        else:
            start = "2020-01-01"  # All time
        
        count = await db.yard_sign_photos.count_documents({
            "rep_id": rep_id,
            "created_at": {"$gte": start}
        })
        
        return {
            "count": count,
            "points": count * 50,  # 50 points per yard sign
            "period": period
        }
        
    except Exception as e:
        logger.error(f"Error getting yard sign count: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{photo_id}")
async def delete_yard_sign_photo(photo_id: str, rep_id: str):
    """Delete a yard sign photo"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    try:
        # Verify ownership
        photo = await db.yard_sign_photos.find_one({"id": photo_id})
        if not photo:
            raise HTTPException(status_code=404, detail="Photo not found")
        
        if photo.get("rep_id") != rep_id:
            raise HTTPException(status_code=403, detail="Not authorized to delete this photo")
        
        # Delete from yard_sign_photos
        await db.yard_sign_photos.delete_one({"id": photo_id})
        
        # Delete from photos collection
        await db.photos.delete_one({"id": photo_id, "category": "yard_sign"})
        
        return {"success": True}
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting yard sign photo: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# Helper functions for points calculation
async def get_yard_sign_points(rep_id: str, start_date: str, end_date: str) -> int:
    """Calculate yard sign points for a rep in a date range"""
    if db is None:
        return 0
    
    count = await db.yard_sign_photos.count_documents({
        "rep_id": rep_id,
        "created_at": {"$gte": start_date, "$lte": end_date}
    })
    
    return count * 50  # 50 points per yard sign


from datetime import timedelta
