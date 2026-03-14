"""Google Calendar integration routes"""
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from datetime import datetime, timezone, timedelta
from typing import Optional, List
import os
import logging
import requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from google.auth.transport.requests import Request as GoogleRequest

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/google-calendar", tags=["google-calendar"])

db = None

def set_db(database):
    global db
    db = database

# Get credentials from environment
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")
FRONTEND_URL = os.environ.get("REACT_APP_BACKEND_URL", "")

# Scopes needed for calendar access
SCOPES = ["https://www.googleapis.com/auth/calendar", "https://www.googleapis.com/auth/userinfo.email"]


class CalendarEventCreate(BaseModel):
    title: str
    description: Optional[str] = ""
    start: str  # ISO format datetime
    end: str    # ISO format datetime
    location: Optional[str] = ""
    event_type: Optional[str] = "appointment"  # appointment, inspection, install
    contact_id: Optional[str] = None


class CalendarEventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    start: Optional[str] = None
    end: Optional[str] = None
    location: Optional[str] = None


@router.get("/status/{rep_id}")
async def get_calendar_connection_status(rep_id: str):
    """Check if rep has connected their Google Calendar"""
    if db is None:
        logger.error("Database not initialized in google_calendar module")
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Use projection that includes base fields to ensure we get a result
    rep = await db.reps.find_one(
        {"id": rep_id}, 
        {"_id": 0, "id": 1, "name": 1, "google_calendar_tokens": 1, "google_email": 1}
    )
    
    if not rep or not rep.get("id"):
        raise HTTPException(status_code=404, detail="Rep not found")
    
    is_connected = bool(rep.get("google_calendar_tokens"))
    
    return {
        "connected": is_connected,
        "email": rep.get("google_email") if is_connected else None,
        "can_connect": bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)
    }


@router.get("/auth/login/{rep_id}")
async def start_google_auth(rep_id: str):
    """Start Google OAuth flow for calendar access"""
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=400, detail="Google Calendar not configured. Admin needs to add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.")
    
    # Build authorization URL
    redirect_uri = f"{FRONTEND_URL}/api/google-calendar/auth/callback"
    
    auth_url = (
        "https://accounts.google.com/o/oauth2/auth?"
        f"client_id={GOOGLE_CLIENT_ID}&"
        f"redirect_uri={redirect_uri}&"
        "scope=https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/userinfo.email&"
        "response_type=code&"
        "access_type=offline&"
        "prompt=consent&"
        f"state={rep_id}"  # Pass rep_id in state
    )
    
    return {"authorization_url": auth_url}


@router.get("/auth/callback")
async def google_auth_callback(code: str = None, state: str = None, error: str = None):
    """Handle Google OAuth callback"""
    if error:
        logger.error(f"Google OAuth error: {error}")
        return RedirectResponse(f"{FRONTEND_URL}/?calendar_error={error}")
    
    if not code or not state:
        return RedirectResponse(f"{FRONTEND_URL}/?calendar_error=missing_params")
    
    rep_id = state
    redirect_uri = f"{FRONTEND_URL}/api/google-calendar/auth/callback"
    
    try:
        # Exchange code for tokens
        token_resp = requests.post('https://oauth2.googleapis.com/token', data={
            'code': code,
            'client_id': GOOGLE_CLIENT_ID,
            'client_secret': GOOGLE_CLIENT_SECRET,
            'redirect_uri': redirect_uri,
            'grant_type': 'authorization_code'
        }).json()
        
        if 'error' in token_resp:
            logger.error(f"Token exchange error: {token_resp}")
            return RedirectResponse(f"{FRONTEND_URL}/?calendar_error={token_resp.get('error')}")
        
        # Get user email
        user_info = requests.get(
            'https://www.googleapis.com/oauth2/v2/userinfo',
            headers={'Authorization': f'Bearer {token_resp["access_token"]}'}
        ).json()
        
        # Save tokens to rep document
        await db.reps.update_one(
            {"id": rep_id},
            {"$set": {
                "google_calendar_tokens": {
                    "access_token": token_resp.get("access_token"),
                    "refresh_token": token_resp.get("refresh_token"),
                    "expires_at": datetime.now(timezone.utc).isoformat() if "expires_in" not in token_resp 
                                  else (datetime.now(timezone.utc) + timedelta(seconds=token_resp["expires_in"])).isoformat()
                },
                "google_email": user_info.get("email")
            }}
        )
        
        logger.info(f"Google Calendar connected for rep {rep_id}, email: {user_info.get('email')}")
        return RedirectResponse(f"{FRONTEND_URL}/?calendar_connected=true")
        
    except Exception as e:
        logger.error(f"Google OAuth callback error: {e}")
        return RedirectResponse(f"{FRONTEND_URL}/?calendar_error=token_exchange_failed")


@router.delete("/disconnect/{rep_id}")
async def disconnect_google_calendar(rep_id: str):
    """Disconnect Google Calendar for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    await db.reps.update_one(
        {"id": rep_id},
        {"$unset": {"google_calendar_tokens": "", "google_email": ""}}
    )
    
    return {"success": True, "message": "Google Calendar disconnected"}


async def get_calendar_credentials(rep_id: str):
    """Get valid Google credentials for a rep, refreshing if needed"""
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "google_calendar_tokens": 1})
    if not rep or not rep.get("google_calendar_tokens"):
        return None
    
    tokens = rep["google_calendar_tokens"]
    
    creds = Credentials(
        token=tokens.get("access_token"),
        refresh_token=tokens.get("refresh_token"),
        token_uri='https://oauth2.googleapis.com/token',
        client_id=GOOGLE_CLIENT_ID,
        client_secret=GOOGLE_CLIENT_SECRET
    )
    
    # Refresh if expired
    if creds.expired and creds.refresh_token:
        try:
            creds.refresh(GoogleRequest())
            # Update stored tokens
            await db.reps.update_one(
                {"id": rep_id},
                {"$set": {
                    "google_calendar_tokens.access_token": creds.token,
                    "google_calendar_tokens.expires_at": datetime.now(timezone.utc).isoformat()
                }}
            )
        except Exception as e:
            logger.error(f"Failed to refresh Google credentials: {e}")
            return None
    
    return creds


@router.get("/events/{rep_id}")
async def get_calendar_events(rep_id: str, days: int = 14):
    """Get upcoming calendar events for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    creds = await get_calendar_credentials(rep_id)
    if not creds:
        raise HTTPException(status_code=401, detail="Google Calendar not connected. Please connect your calendar first.")
    
    try:
        service = build('calendar', 'v3', credentials=creds)
        
        now = datetime.now(timezone.utc)
        time_max = now + timedelta(days=days)
        
        events_result = service.events().list(
            calendarId='primary',
            timeMin=now.isoformat(),
            timeMax=time_max.isoformat(),
            maxResults=50,
            singleEvents=True,
            orderBy='startTime'
        ).execute()
        
        events = events_result.get('items', [])
        
        # Format events
        formatted_events = []
        for event in events:
            start = event.get('start', {})
            end = event.get('end', {})
            
            formatted_events.append({
                "id": event.get('id'),
                "title": event.get('summary', 'No title'),
                "description": event.get('description', ''),
                "start": start.get('dateTime') or start.get('date'),
                "end": end.get('dateTime') or end.get('date'),
                "location": event.get('location', ''),
                "is_all_day": 'date' in start,
                "link": event.get('htmlLink')
            })
        
        return {"events": formatted_events}
        
    except Exception as e:
        logger.error(f"Failed to get calendar events: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch calendar events: {str(e)}")


@router.post("/events/{rep_id}")
async def create_calendar_event(rep_id: str, data: CalendarEventCreate):
    """Create a new calendar event"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    creds = await get_calendar_credentials(rep_id)
    if not creds:
        raise HTTPException(status_code=401, detail="Google Calendar not connected")
    
    try:
        service = build('calendar', 'v3', credentials=creds)
        
        event_body = {
            'summary': data.title,
            'description': data.description or '',
            'start': {'dateTime': data.start, 'timeZone': 'America/New_York'},
            'end': {'dateTime': data.end, 'timeZone': 'America/New_York'},
        }
        
        if data.location:
            event_body['location'] = data.location
        
        event = service.events().insert(calendarId='primary', body=event_body).execute()
        
        # If linked to a contact, save the event ID
        if data.contact_id:
            await db.contacts.update_one(
                {"id": data.contact_id},
                {"$push": {"calendar_events": {
                    "event_id": event.get('id'),
                    "event_type": data.event_type,
                    "title": data.title,
                    "start": data.start,
                    "created_at": datetime.now(timezone.utc).isoformat()
                }}}
            )
        
        return {
            "success": True,
            "event_id": event.get('id'),
            "link": event.get('htmlLink')
        }
        
    except Exception as e:
        logger.error(f"Failed to create calendar event: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to create event: {str(e)}")


@router.put("/events/{rep_id}/{event_id}")
async def update_calendar_event(rep_id: str, event_id: str, data: CalendarEventUpdate):
    """Update an existing calendar event"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    creds = await get_calendar_credentials(rep_id)
    if not creds:
        raise HTTPException(status_code=401, detail="Google Calendar not connected")
    
    try:
        service = build('calendar', 'v3', credentials=creds)
        
        # Get existing event
        event = service.events().get(calendarId='primary', eventId=event_id).execute()
        
        # Update fields
        if data.title is not None:
            event['summary'] = data.title
        if data.description is not None:
            event['description'] = data.description
        if data.start is not None:
            event['start'] = {'dateTime': data.start, 'timeZone': 'America/New_York'}
        if data.end is not None:
            event['end'] = {'dateTime': data.end, 'timeZone': 'America/New_York'}
        if data.location is not None:
            event['location'] = data.location
        
        updated_event = service.events().update(calendarId='primary', eventId=event_id, body=event).execute()
        
        return {"success": True, "event_id": updated_event.get('id')}
        
    except Exception as e:
        logger.error(f"Failed to update calendar event: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to update event: {str(e)}")


@router.delete("/events/{rep_id}/{event_id}")
async def delete_calendar_event(rep_id: str, event_id: str):
    """Delete a calendar event"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    creds = await get_calendar_credentials(rep_id)
    if not creds:
        raise HTTPException(status_code=401, detail="Google Calendar not connected")
    
    try:
        service = build('calendar', 'v3', credentials=creds)
        service.events().delete(calendarId='primary', eventId=event_id).execute()
        
        return {"success": True, "message": "Event deleted"}
        
    except Exception as e:
        logger.error(f"Failed to delete calendar event: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to delete event: {str(e)}")


@router.post("/sync-job/{rep_id}/{contact_id}")
async def sync_job_to_calendar(rep_id: str, contact_id: str, event_type: str = "inspection"):
    """Sync a job/contact event to Google Calendar"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    creds = await get_calendar_credentials(rep_id)
    if not creds:
        raise HTTPException(status_code=401, detail="Google Calendar not connected")
    
    # Get contact details
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Determine event details based on type
    title_prefix = {
        "inspection": "🔍 Inspection",
        "appointment": "📅 Appointment", 
        "install": "🔨 Install"
    }.get(event_type, "📋 Job")
    
    title = f"{title_prefix}: {contact.get('name', 'Unknown')}"
    description = f"Address: {contact.get('address', 'N/A')}\nPhone: {contact.get('phone', 'N/A')}\nEmail: {contact.get('email', 'N/A')}"
    
    # Get scheduled time from contact
    scheduled_time = contact.get(f"{event_type}_scheduled") or contact.get("scheduled_date")
    if not scheduled_time:
        raise HTTPException(status_code=400, detail=f"No {event_type} scheduled for this contact")
    
    # Create the event
    event_data = CalendarEventCreate(
        title=title,
        description=description,
        start=scheduled_time,
        end=(datetime.fromisoformat(scheduled_time.replace('Z', '+00:00')) + timedelta(hours=2)).isoformat(),
        location=contact.get("address", ""),
        event_type=event_type,
        contact_id=contact_id
    )
    
    return await create_calendar_event(rep_id, event_data)
