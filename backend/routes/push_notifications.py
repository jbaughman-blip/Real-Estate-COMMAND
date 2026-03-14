"""Push Notifications for Turf War Points
Sends browser push notifications to ALL reps when points are added/removed
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
import json
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/push", tags=["Push Notifications"])

# Database will be set by server.py
db = None

def set_db(database):
    global db
    db = database

# Store for push subscriptions (in production, use database)
push_subscriptions = {}


class PushSubscription(BaseModel):
    endpoint: str
    keys: dict
    rep_id: str


class PointsNotification(BaseModel):
    rep_id: str
    rep_name: str
    points: int
    reason: str
    team: Optional[str] = None


@router.post("/subscribe")
async def subscribe_to_push(subscription: PushSubscription):
    """Subscribe a user to push notifications"""
    try:
        # Store subscription in database
        if db is not None:
            await db.push_subscriptions.update_one(
                {"rep_id": subscription.rep_id},
                {
                    "$set": {
                        "endpoint": subscription.endpoint,
                        "keys": subscription.keys,
                        "rep_id": subscription.rep_id,
                        "subscribed_at": datetime.now(timezone.utc).isoformat(),
                        "active": True
                    }
                },
                upsert=True
            )
        
        # Also store in memory for quick access
        push_subscriptions[subscription.rep_id] = {
            "endpoint": subscription.endpoint,
            "keys": subscription.keys
        }
        
        return {"success": True, "message": "Subscribed to push notifications"}
    except Exception as e:
        logger.error(f"Error subscribing to push: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/subscribe/{rep_id}")
async def unsubscribe_from_push(rep_id: str):
    """Unsubscribe a user from push notifications"""
    try:
        if db is not None:
            await db.push_subscriptions.update_one(
                {"rep_id": rep_id},
                {"$set": {"active": False}}
            )
        
        if rep_id in push_subscriptions:
            del push_subscriptions[rep_id]
        
        return {"success": True, "message": "Unsubscribed from push notifications"}
    except Exception as e:
        logger.error(f"Error unsubscribing from push: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/subscriptions")
async def get_subscriptions():
    """Get all active push subscriptions"""
    try:
        subscriptions = []
        if db is not None:
            cursor = db.push_subscriptions.find({"active": True}, {"_id": 0})
            subscriptions = await cursor.to_list(1000)
        return subscriptions
    except Exception as e:
        logger.error(f"Error getting subscriptions: {e}")
        return []


@router.post("/notify/points")
async def notify_points_change(notification: PointsNotification):
    """Send push notification to all reps about a points change"""
    try:
        # Format the notification message
        if notification.points > 0:
            title = "Turf War Points Earned!"
            body = f"{notification.rep_name} earned +{notification.points:,} points - {notification.reason}"
            icon = "trophy"
        else:
            title = "Turf War Points Penalty"
            body = f"{notification.rep_name} lost {abs(notification.points):,} points - {notification.reason}"
            icon = "warning"
        
        # Store notification in database for history
        notification_doc = {
            "rep_id": notification.rep_id,
            "rep_name": notification.rep_name,
            "points": notification.points,
            "reason": notification.reason,
            "team": notification.team,
            "title": title,
            "body": body,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "delivered_to": []
        }
        
        if db is not None:
            await db.point_notifications.insert_one(notification_doc)
        
        # Get all active subscriptions
        subscriptions = []
        if db is not None:
            cursor = db.push_subscriptions.find({"active": True}, {"_id": 0})
            subscriptions = await cursor.to_list(1000)
        
        # Return notification data for frontend to handle via WebSocket broadcast
        return {
            "success": True,
            "notification": {
                "title": title,
                "body": body,
                "icon": icon,
                "tag": "turf-war-points",
                "data": {
                    "rep_id": notification.rep_id,
                    "rep_name": notification.rep_name,
                    "points": notification.points,
                    "reason": notification.reason,
                    "team": notification.team
                }
            },
            "subscribers_count": len(subscriptions)
        }
    except Exception as e:
        logger.error(f"Error sending points notification: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/history")
async def get_notification_history(limit: int = 50):
    """Get recent point notifications"""
    try:
        if db is None:
            return []
        
        cursor = db.point_notifications.find(
            {}, 
            {"_id": 0}
        ).sort("created_at", -1).limit(limit)
        
        notifications = await cursor.to_list(limit)
        return notifications
    except Exception as e:
        logger.error(f"Error getting notification history: {e}")
        return []


# Helper function to be called from other routes when points change
async def send_points_notification(rep_id: str, rep_name: str, points: int, reason: str, team: str = None):
    """Helper function to send points notification from other routes"""
    try:
        notification = PointsNotification(
            rep_id=rep_id,
            rep_name=rep_name,
            points=points,
            reason=reason,
            team=team
        )
        return await notify_points_change(notification)
    except Exception as e:
        logger.error(f"Error in send_points_notification: {e}")
        return None
