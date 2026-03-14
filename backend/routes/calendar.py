"""Google Calendar integration routes"""
from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone, timedelta
from typing import Optional
import os
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/calendar", tags=["calendar"])

# Will be set by main server
db = None

def set_db(database):
    global db
    db = database


@router.post("/sync/{schedule_id}")
async def sync_to_google_calendar(schedule_id: str):
    """Sync a scheduled job to Google Calendar"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Get the schedule item
    item = await db.schedule.find_one({"id": schedule_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")
    
    # Check if user has connected Google
    users = await db.users.find({}, {"_id": 0}).to_list(10)
    user_with_google = next((u for u in users if u.get("gmail_connected")), None)
    
    if not user_with_google or not user_with_google.get("gmail_refresh_token"):
        raise HTTPException(status_code=400, detail="Google not connected. Please connect Google in settings.")
    
    try:
        from emergentintegrations.llm_integration.google_integrations import (
            create_calendar_event,
            EmergentGoogleConfig
        )
        
        EMERGENT_API_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
        
        config = EmergentGoogleConfig(
            emergent_api_key=EMERGENT_API_KEY,
            app_name="firestone-restorations-sales"
        )
        
        # Parse the scheduled date
        week_start = item.get("week_start", "")
        day_name = item.get("day", "Mon")
        scheduled_time = item.get("scheduled_time", "9:00 AM")
        
        # Map day names to offsets
        day_offsets = {"Mon": 0, "Tue": 1, "Wed": 2, "Thu": 3, "Fri": 4, "Sat": 5, "Sun": 6}
        day_offset = day_offsets.get(day_name, 0)
        
        # Calculate the actual date
        base_date = datetime.strptime(week_start, "%Y-%m-%d")
        event_date = base_date + timedelta(days=day_offset)
        
        # Parse time
        try:
            time_parts = scheduled_time.replace("AM", "").replace("PM", "").strip().split(":")
            hour = int(time_parts[0])
            minute = int(time_parts[1]) if len(time_parts) > 1 else 0
            if "PM" in scheduled_time and hour != 12:
                hour += 12
            elif "AM" in scheduled_time and hour == 12:
                hour = 0
        except:
            hour, minute = 9, 0
        
        start_time = event_date.replace(hour=hour, minute=minute)
        end_time = start_time + timedelta(hours=2)  # 2-hour default duration
        
        # Create the event
        event_data = {
            "summary": f"🔨 {item.get('job_name', 'Job')} - Crew {item.get('crew', 1)}",
            "description": f"""
Job Type: {item.get('job_type', 'N/A').replace('_', ' ').title()}
Address: {item.get('address', 'N/A')}
Contact: {item.get('contact_name', 'N/A')}
Phone: {item.get('contact_phone', 'N/A')}
Email: {item.get('contact_email', 'N/A')}

Notes: {item.get('notes', 'N/A')}

--- Firestone Restorations ---
            """.strip(),
            "location": item.get("address", ""),
            "start": {
                "dateTime": start_time.isoformat(),
                "timeZone": "America/New_York"
            },
            "end": {
                "dateTime": end_time.isoformat(),
                "timeZone": "America/New_York"
            },
            "reminders": {
                "useDefault": False,
                "overrides": [
                    {"method": "popup", "minutes": 60},
                    {"method": "email", "minutes": 1440}  # 24 hours before
                ]
            }
        }
        
        result = await create_calendar_event(
            config=config,
            refresh_token=user_with_google.get("gmail_refresh_token"),
            event=event_data
        )
        
        # Store the event ID
        event_id = result.get("id") if isinstance(result, dict) else str(result)
        await db.schedule.update_one(
            {"id": schedule_id},
            {"$set": {"google_calendar_event_id": event_id}}
        )
        
        return {
            "success": True,
            "message": "Event synced to Google Calendar",
            "event_id": event_id
        }
        
    except ImportError:
        raise HTTPException(status_code=500, detail="Google Calendar integration not available")
    except Exception as e:
        logger.error(f"Error syncing to calendar: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to sync: {str(e)}")


@router.delete("/sync/{schedule_id}")
async def remove_from_google_calendar(schedule_id: str):
    """Remove a scheduled job from Google Calendar"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    item = await db.schedule.find_one({"id": schedule_id}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")
    
    event_id = item.get("google_calendar_event_id")
    if not event_id:
        return {"success": True, "message": "No calendar event to remove"}
    
    # Check if user has connected Google
    users = await db.users.find({}, {"_id": 0}).to_list(10)
    user_with_google = next((u for u in users if u.get("gmail_connected")), None)
    
    if not user_with_google or not user_with_google.get("gmail_refresh_token"):
        # Just clear the reference since we can't delete
        await db.schedule.update_one(
            {"id": schedule_id},
            {"$unset": {"google_calendar_event_id": ""}}
        )
        return {"success": True, "message": "Calendar reference cleared"}
    
    try:
        from emergentintegrations.llm_integration.google_integrations import (
            delete_calendar_event,
            EmergentGoogleConfig
        )
        
        EMERGENT_API_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
        
        config = EmergentGoogleConfig(
            emergent_api_key=EMERGENT_API_KEY,
            app_name="firestone-restorations-sales"
        )
        
        await delete_calendar_event(
            config=config,
            refresh_token=user_with_google.get("gmail_refresh_token"),
            event_id=event_id
        )
        
        await db.schedule.update_one(
            {"id": schedule_id},
            {"$unset": {"google_calendar_event_id": ""}}
        )
        
        return {"success": True, "message": "Event removed from Google Calendar"}
        
    except Exception as e:
        logger.error(f"Error removing from calendar: {e}")
        # Clear reference anyway
        await db.schedule.update_one(
            {"id": schedule_id},
            {"$unset": {"google_calendar_event_id": ""}}
        )
        return {"success": True, "message": "Calendar reference cleared (event may still exist)"}


@router.post("/sync-all")
async def sync_all_to_google_calendar(week_start: Optional[str] = None):
    """Sync all scheduled jobs for a week to Google Calendar"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    query = {}
    if week_start:
        query["week_start"] = week_start
    
    items = await db.schedule.find(query, {"_id": 0}).to_list(100)
    
    synced = 0
    failed = 0
    
    for item in items:
        if not item.get("google_calendar_event_id"):
            try:
                await sync_to_google_calendar(item["id"])
                synced += 1
            except:
                failed += 1
    
    return {
        "success": True,
        "synced": synced,
        "failed": failed,
        "total": len(items)
    }
