"""
Notifications API for Lead Carousel and other alerts
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone, timedelta

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])

db = None

def init_db(database):
    global db
    db = database


class NotificationCreate(BaseModel):
    rep_id: str
    title: str
    message: str
    type: str = "info"  # info, warning, success, lead_alert
    action_url: Optional[str] = None
    priority: str = "normal"  # low, normal, high, urgent


class NotificationUpdate(BaseModel):
    read: Optional[bool] = None
    dismissed: Optional[bool] = None


@router.get("/{rep_id}")
async def get_notifications(rep_id: str, unread_only: bool = False, limit: int = 20):
    """Get notifications for a specific rep"""
    query = {"rep_id": rep_id, "dismissed": {"$ne": True}}
    
    if unread_only:
        query["read"] = False
    
    notifications = await db.notifications.find(query).sort("created_at", -1).limit(limit).to_list(limit)
    
    # Convert ObjectId to string
    for n in notifications:
        n["id"] = str(n.pop("_id"))
    
    return {"notifications": notifications, "count": len(notifications)}


@router.get("/{rep_id}/unread-count")
async def get_unread_count(rep_id: str):
    """Get count of unread notifications"""
    count = await db.notifications.count_documents({
        "rep_id": rep_id,
        "read": False,
        "dismissed": {"$ne": True}
    })
    return {"unread_count": count}


@router.post("/")
async def create_notification(notification: NotificationCreate):
    """Create a new notification"""
    doc = {
        "rep_id": notification.rep_id,
        "title": notification.title,
        "message": notification.message,
        "type": notification.type,
        "action_url": notification.action_url,
        "priority": notification.priority,
        "read": False,
        "dismissed": False,
        "created_at": datetime.now(timezone.utc)
    }
    
    result = await db.notifications.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    if "_id" in doc:
        del doc["_id"]
    
    return doc


@router.put("/{notification_id}")
async def update_notification(notification_id: str, update: NotificationUpdate):
    """Mark notification as read or dismissed"""
    from bson import ObjectId
    
    update_doc = {"updated_at": datetime.now(timezone.utc)}
    if update.read is not None:
        update_doc["read"] = update.read
    if update.dismissed is not None:
        update_doc["dismissed"] = update.dismissed
    
    result = await db.notifications.update_one(
        {"_id": ObjectId(notification_id)},
        {"$set": update_doc}
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    return {"success": True}


@router.post("/{rep_id}/mark-all-read")
async def mark_all_read(rep_id: str):
    """Mark all notifications as read for a rep"""
    result = await db.notifications.update_many(
        {"rep_id": rep_id, "read": False},
        {"$set": {"read": True, "updated_at": datetime.now(timezone.utc)}}
    )
    return {"marked_read": result.modified_count}


@router.delete("/{rep_id}/clear-all")
async def clear_all_notifications(rep_id: str):
    """Dismiss all notifications for a rep"""
    result = await db.notifications.update_many(
        {"rep_id": rep_id},
        {"$set": {"dismissed": True, "updated_at": datetime.now(timezone.utc)}}
    )
    return {"cleared": result.modified_count}


# Helper function to send "You're Up Next" notification
async def send_next_up_notification(rep_id: str, rep_name: str):
    """Send notification to rep that they're next in the carousel"""
    # Check if there's already a recent "next up" notification (within last 5 minutes)
    recent = await db.notifications.find_one({
        "rep_id": rep_id,
        "type": "lead_alert",
        "title": "You're Up Next!",
        "created_at": {"$gte": datetime.now(timezone.utc) - timedelta(minutes=5)},
        "dismissed": {"$ne": True}
    })
    
    if recent:
        return None  # Don't spam with duplicate notifications
    
    doc = {
        "rep_id": rep_id,
        "title": "You're Up Next!",
        "message": f"Get ready {rep_name}! You're next in the Lead Carousel. The next incoming lead will be assigned to you.",
        "type": "lead_alert",
        "action_url": "/lead-carousel",
        "priority": "high",
        "read": False,
        "dismissed": False,
        "created_at": datetime.now(timezone.utc)
    }
    
    result = await db.notifications.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    return doc
