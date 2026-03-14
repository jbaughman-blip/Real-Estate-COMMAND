"""Gmail Integration Routes
Full inbox access - read, send, reply, search emails using Google Gmail API
"""
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import RedirectResponse, HTMLResponse
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone, timedelta
import os
import logging
import base64
import httpx
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/gmail", tags=["Gmail"])

# Will be set by server.py
db = None

def set_db(database):
    global db
    db = database

# Google OAuth configuration
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")
GOOGLE_REDIRECT_URI = os.environ.get("GOOGLE_REDIRECT_URI", "")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "")

# Gmail API scopes - simplified to avoid verification requirements
GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send"
]


class EmailCompose(BaseModel):
    to: str
    subject: str
    body: str
    reply_to_id: Optional[str] = None
    cc: Optional[str] = None
    bcc: Optional[str] = None


class BatchEmailRequest(BaseModel):
    contact_ids: List[str]
    template_id: Optional[str] = None
    subject: str
    body: str


class GmailConnectRequest(BaseModel):
    rep_id: str
    auth_code: str


# ==================== HELPER FUNCTIONS ====================

async def get_valid_access_token(rep_id: str) -> tuple[str, dict]:
    """Get a valid access token, refreshing if necessary. Returns (token, rep_doc)"""
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    if not rep or not rep.get("gmail_connected"):
        raise HTTPException(status_code=400, detail="Gmail not connected")
    
    tokens = rep.get("gmail_tokens", {})
    access_token = tokens.get("access_token")
    expires_at = tokens.get("expires_at", 0)
    
    # Check if token is expired (with 5 min buffer)
    if expires_at < datetime.now(timezone.utc).timestamp() + 300:
        refresh_token = tokens.get("refresh_token")
        if not refresh_token:
            raise HTTPException(status_code=401, detail="Gmail token expired, please reconnect")
        
        # Refresh the token
        async with httpx.AsyncClient() as client:
            refresh_response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token"
                }
            )
            
            if refresh_response.status_code != 200:
                logger.error(f"Token refresh failed: {refresh_response.text}")
                raise HTTPException(status_code=401, detail="Failed to refresh Gmail token, please reconnect")
            
            new_tokens = refresh_response.json()
            access_token = new_tokens["access_token"]
            new_expires_at = datetime.now(timezone.utc).timestamp() + new_tokens.get("expires_in", 3600)
            
            # Update stored tokens
            await db.reps.update_one(
                {"id": rep_id},
                {"$set": {
                    "gmail_tokens.access_token": access_token,
                    "gmail_tokens.expires_at": new_expires_at
                }}
            )
            
            rep["gmail_tokens"]["access_token"] = access_token
    
    return access_token, rep


def format_email(raw_message: dict, include_body: bool = False) -> dict:
    """Format raw Gmail API message into clean structure"""
    payload = raw_message.get("payload", {})
    headers = {h["name"].lower(): h["value"] for h in payload.get("headers", [])}
    
    email_data = {
        "id": raw_message.get("id"),
        "thread_id": raw_message.get("threadId"),
        "snippet": raw_message.get("snippet", ""),
        "from": headers.get("from", ""),
        "to": headers.get("to", ""),
        "subject": headers.get("subject", "(No Subject)"),
        "date": headers.get("date", ""),
        "labels": raw_message.get("labelIds", []),
        "is_unread": "UNREAD" in raw_message.get("labelIds", []),
        "is_starred": "STARRED" in raw_message.get("labelIds", []),
    }
    
    if include_body:
        body = extract_body(payload)
        email_data["body"] = body
    
    return email_data


def extract_body(payload: dict) -> str:
    """Extract email body from payload, handling multipart messages"""
    body = ""
    
    # Direct body
    if payload.get("body", {}).get("data"):
        try:
            body = base64.urlsafe_b64decode(payload["body"]["data"]).decode("utf-8")
        except Exception:
            pass
    
    # Multipart
    elif payload.get("parts"):
        html_body = ""
        text_body = ""
        
        for part in payload["parts"]:
            mime_type = part.get("mimeType", "")
            
            if mime_type == "text/html" and part.get("body", {}).get("data"):
                try:
                    html_body = base64.urlsafe_b64decode(part["body"]["data"]).decode("utf-8")
                except Exception:
                    pass
            elif mime_type == "text/plain" and part.get("body", {}).get("data"):
                try:
                    text_body = base64.urlsafe_b64decode(part["body"]["data"]).decode("utf-8")
                except Exception:
                    pass
            
            # Handle nested multipart
            if part.get("parts"):
                for subpart in part["parts"]:
                    sub_mime = subpart.get("mimeType", "")
                    if sub_mime == "text/html" and subpart.get("body", {}).get("data"):
                        try:
                            html_body = base64.urlsafe_b64decode(subpart["body"]["data"]).decode("utf-8")
                        except Exception:
                            pass
                    elif sub_mime == "text/plain" and subpart.get("body", {}).get("data"):
                        try:
                            text_body = base64.urlsafe_b64decode(subpart["body"]["data"]).decode("utf-8")
                        except Exception:
                            pass
        
        body = html_body if html_body else text_body
    
    return body


# ==================== ENDPOINTS ====================

@router.get("/status/{rep_id}")
async def get_gmail_status(rep_id: str):
    """Check if Gmail is connected for a user"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    rep = await db.reps.find_one({"id": rep_id}, {"_id": 0, "gmail_tokens": 0})
    if not rep:
        raise HTTPException(status_code=404, detail="Rep not found")
    
    return {
        "connected": rep.get("gmail_connected", False),
        "email": rep.get("gmail_email"),
        "last_sync": rep.get("gmail_last_sync")
    }


@router.get("/auth-url/{rep_id}")
async def get_auth_url(rep_id: str):
    """Get Google OAuth URL for Gmail authorization"""
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        return {
            "auth_url": None,
            "message": "Gmail integration not configured. Admin needs to add Google OAuth credentials.",
            "setup_required": True
        }
    
    import urllib.parse
    
    scope = " ".join(GMAIL_SCOPES)
    redirect_uri = GOOGLE_REDIRECT_URI or f"{FRONTEND_URL}/api/gmail/callback"
    
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": scope,
        "access_type": "offline",
        "prompt": "consent",
        "state": rep_id
    }
    
    auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"
    
    return {"auth_url": auth_url}


@router.get("/callback")
async def gmail_oauth_callback(code: str = None, state: str = None, error: str = None):
    """Handle Gmail OAuth callback - redirects to frontend after storing tokens"""
    if error:
        logger.error(f"Gmail OAuth error: {error}")
        return RedirectResponse(f"{FRONTEND_URL}/communications?gmail_error={error}")
    
    if not code or not state:
        return RedirectResponse(f"{FRONTEND_URL}/communications?gmail_error=missing_params")
    
    rep_id = state
    redirect_uri = GOOGLE_REDIRECT_URI or f"{FRONTEND_URL}/api/gmail/callback"
    
    try:
        async with httpx.AsyncClient() as client:
            # Exchange code for tokens
            token_response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "code": code,
                    "grant_type": "authorization_code",
                    "redirect_uri": redirect_uri
                }
            )
            
            if token_response.status_code != 200:
                logger.error(f"Token exchange failed: {token_response.text}")
                return RedirectResponse(f"{FRONTEND_URL}/communications?gmail_error=token_exchange_failed")
            
            tokens = token_response.json()
            
            # Get user email from Gmail API
            profile_response = await client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/profile",
                headers={"Authorization": f"Bearer {tokens['access_token']}"}
            )
            
            if profile_response.status_code != 200:
                logger.error(f"Profile fetch failed: {profile_response.text}")
                return RedirectResponse(f"{FRONTEND_URL}/communications?gmail_error=profile_fetch_failed")
            
            profile = profile_response.json()
            
            # Store tokens for rep
            await db.reps.update_one(
                {"id": rep_id},
                {"$set": {
                    "gmail_connected": True,
                    "gmail_email": profile.get("emailAddress"),
                    "gmail_tokens": {
                        "access_token": tokens["access_token"],
                        "refresh_token": tokens.get("refresh_token"),
                        "expires_at": datetime.now(timezone.utc).timestamp() + tokens.get("expires_in", 3600)
                    },
                    "gmail_connected_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            
            logger.info(f"Gmail connected for rep {rep_id}: {profile.get('emailAddress')}")
            
            # Return HTML that posts message to parent window and closes
            return HTMLResponse(content=f"""
            <!DOCTYPE html>
            <html>
            <head><title>Gmail Connected</title></head>
            <body>
                <script>
                    if (window.opener) {{
                        window.opener.postMessage({{
                            type: 'gmail_auth_success',
                            email: '{profile.get("emailAddress", "")}'
                        }}, '*');
                        window.close();
                    }} else {{
                        window.location.href = '{FRONTEND_URL}/communications?gmail_connected=true';
                    }}
                </script>
                <p>Gmail connected successfully! You can close this window.</p>
            </body>
            </html>
            """)
            
    except Exception as e:
        logger.error(f"Gmail OAuth callback error: {e}")
        return RedirectResponse(f"{FRONTEND_URL}/communications?gmail_error={str(e)}")


@router.post("/connect")
async def connect_gmail(data: GmailConnectRequest):
    """Connect Gmail using OAuth authorization code (alternative to callback flow)"""
    redirect_uri = GOOGLE_REDIRECT_URI or f"{FRONTEND_URL}/api/gmail/callback"
    
    try:
        async with httpx.AsyncClient() as client:
            # Exchange code for tokens
            token_response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "code": data.auth_code,
                    "grant_type": "authorization_code",
                    "redirect_uri": redirect_uri
                }
            )
            
            if token_response.status_code != 200:
                raise HTTPException(status_code=400, detail="Failed to exchange code for tokens")
            
            tokens = token_response.json()
            
            # Get Gmail profile
            profile_response = await client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/profile",
                headers={"Authorization": f"Bearer {tokens['access_token']}"}
            )
            profile = profile_response.json()
            
            # Store in database
            await db.reps.update_one(
                {"id": data.rep_id},
                {"$set": {
                    "gmail_connected": True,
                    "gmail_email": profile.get("emailAddress"),
                    "gmail_tokens": {
                        "access_token": tokens["access_token"],
                        "refresh_token": tokens.get("refresh_token"),
                        "expires_at": datetime.now(timezone.utc).timestamp() + tokens.get("expires_in", 3600)
                    },
                    "gmail_connected_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            
            return {
                "success": True,
                "email": profile.get("emailAddress"),
                "message": "Gmail connected successfully"
            }
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error connecting Gmail: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/disconnect/{rep_id}")
async def disconnect_gmail(rep_id: str):
    """Disconnect Gmail from account"""
    await db.reps.update_one(
        {"id": rep_id},
        {
            "$set": {"gmail_connected": False},
            "$unset": {
                "gmail_email": "",
                "gmail_tokens": "",
                "gmail_connected_at": ""
            }
        }
    )
    
    return {"success": True, "message": "Gmail disconnected"}


@router.get("/inbox/{rep_id}")
async def get_inbox(
    rep_id: str,
    folder: str = "INBOX",
    max_results: int = Query(default=20, le=100),
    page_token: Optional[str] = None,
    query: Optional[str] = None
):
    """Get emails from inbox"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            # Build query parameters
            params = {
                "maxResults": max_results,
                "labelIds": folder
            }
            
            if page_token:
                params["pageToken"] = page_token
            
            if query:
                params["q"] = query
            
            # Get message list
            list_response = await client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages",
                headers={"Authorization": f"Bearer {access_token}"},
                params=params
            )
            
            if list_response.status_code != 200:
                logger.error(f"Failed to list messages: {list_response.text}")
                raise HTTPException(status_code=400, detail="Failed to fetch emails")
            
            list_data = list_response.json()
            messages = list_data.get("messages", [])
            
            # Fetch full message details for each (batch of first 20)
            email_list = []
            for msg in messages[:20]:
                msg_response = await client.get(
                    f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{msg['id']}",
                    headers={"Authorization": f"Bearer {access_token}"},
                    params={"format": "metadata", "metadataHeaders": ["From", "To", "Subject", "Date"]}
                )
                
                if msg_response.status_code == 200:
                    full_msg = msg_response.json()
                    email_list.append(format_email(full_msg))
            
            return {
                "emails": email_list,
                "next_page_token": list_data.get("nextPageToken"),
                "result_size_estimate": list_data.get("resultSizeEstimate", 0)
            }
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching inbox: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/message/{rep_id}/{message_id}")
async def get_email(rep_id: str, message_id: str):
    """Get a single email by ID with full body"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            msg_response = await client.get(
                f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}",
                headers={"Authorization": f"Bearer {access_token}"},
                params={"format": "full"}
            )
            
            if msg_response.status_code != 200:
                logger.error(f"Failed to get message: {msg_response.text}")
                raise HTTPException(status_code=404, detail="Email not found")
            
            message = msg_response.json()
            
            # Mark as read
            await client.post(
                f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}/modify",
                headers={"Authorization": f"Bearer {access_token}"},
                json={"removeLabelIds": ["UNREAD"]}
            )
            
            return format_email(message, include_body=True)
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching email: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/send/{rep_id}")
async def send_email(rep_id: str, email: EmailCompose):
    """Send an email"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        # Create email message
        if email.reply_to_id:
            message = MIMEMultipart()
        else:
            message = MIMEMultipart()
        
        message["to"] = email.to
        message["subject"] = email.subject
        message["from"] = rep.get("gmail_email", "")
        
        if email.cc:
            message["cc"] = email.cc
        if email.bcc:
            message["bcc"] = email.bcc
        
        # Attach body as HTML
        message.attach(MIMEText(email.body, "html"))
        
        # Encode message
        raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode()
        
        async with httpx.AsyncClient() as client:
            send_payload = {"raw": raw_message}
            
            # If replying, include thread ID
            if email.reply_to_id:
                # Get the thread ID from the original message
                orig_response = await client.get(
                    f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{email.reply_to_id}",
                    headers={"Authorization": f"Bearer {access_token}"},
                    params={"format": "minimal"}
                )
                if orig_response.status_code == 200:
                    orig_msg = orig_response.json()
                    send_payload["threadId"] = orig_msg.get("threadId")
            
            send_response = await client.post(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
                headers={"Authorization": f"Bearer {access_token}"},
                json=send_payload
            )
            
            if send_response.status_code != 200:
                logger.error(f"Failed to send email: {send_response.text}")
                raise HTTPException(status_code=400, detail="Failed to send email")
            
            result = send_response.json()
            
            # Log sent email
            await db.sent_emails.insert_one({
                "rep_id": rep_id,
                "to": email.to,
                "subject": email.subject,
                "sent_at": datetime.now(timezone.utc).isoformat(),
                "gmail_message_id": result.get("id")
            })
            
            return {"success": True, "message_id": result.get("id")}
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error sending email: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/thread/{rep_id}/{thread_id}")
async def get_thread(rep_id: str, thread_id: str):
    """Get all messages in an email thread"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            thread_response = await client.get(
                f"https://gmail.googleapis.com/gmail/v1/users/me/threads/{thread_id}",
                headers={"Authorization": f"Bearer {access_token}"},
                params={"format": "full"}
            )
            
            if thread_response.status_code != 200:
                raise HTTPException(status_code=404, detail="Thread not found")
            
            thread = thread_response.json()
            
            messages = [format_email(msg, include_body=True) for msg in thread.get("messages", [])]
            
            return {
                "thread_id": thread_id,
                "messages": messages,
                "message_count": len(messages)
            }
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching thread: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/labels/{rep_id}")
async def get_labels(rep_id: str):
    """Get Gmail labels/folders"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            labels_response = await client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/labels",
                headers={"Authorization": f"Bearer {access_token}"}
            )
            
            if labels_response.status_code != 200:
                raise HTTPException(status_code=400, detail="Failed to fetch labels")
            
            labels = labels_response.json().get("labels", [])
            
            # Format labels
            formatted = [
                {
                    "id": label.get("id"),
                    "name": label.get("name"),
                    "type": label.get("type"),
                    "messages_total": label.get("messagesTotal", 0),
                    "messages_unread": label.get("messagesUnread", 0)
                }
                for label in labels
            ]
            
            return {"labels": formatted}
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching labels: {e}")
        return {
            "labels": [
                {"id": "INBOX", "name": "Inbox", "type": "system"},
                {"id": "SENT", "name": "Sent", "type": "system"},
                {"id": "DRAFT", "name": "Drafts", "type": "system"},
                {"id": "STARRED", "name": "Starred", "type": "system"},
                {"id": "TRASH", "name": "Trash", "type": "system"}
            ]
        }


@router.post("/star/{rep_id}/{message_id}")
async def toggle_star(rep_id: str, message_id: str, star: bool = True):
    """Star or unstar an email"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            modify_response = await client.post(
                f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}/modify",
                headers={"Authorization": f"Bearer {access_token}"},
                json={
                    "addLabelIds": ["STARRED"] if star else [],
                    "removeLabelIds": [] if star else ["STARRED"]
                }
            )
            
            if modify_response.status_code != 200:
                raise HTTPException(status_code=400, detail="Failed to modify email")
            
            return {"success": True, "starred": star}
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error toggling star: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/message/{rep_id}/{message_id}")
async def delete_email(rep_id: str, message_id: str, permanent: bool = False):
    """Move email to trash or permanently delete"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            if permanent:
                delete_response = await client.delete(
                    f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}",
                    headers={"Authorization": f"Bearer {access_token}"}
                )
            else:
                delete_response = await client.post(
                    f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}/trash",
                    headers={"Authorization": f"Bearer {access_token}"}
                )
            
            if delete_response.status_code not in [200, 204]:
                raise HTTPException(status_code=400, detail="Failed to delete email")
            
            return {"success": True, "message": "Email deleted" if permanent else "Email moved to trash"}
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting email: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/archive/{rep_id}/{message_id}")
async def archive_email(rep_id: str, message_id: str):
    """Archive an email (remove from inbox)"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            modify_response = await client.post(
                f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}/modify",
                headers={"Authorization": f"Bearer {access_token}"},
                json={"removeLabelIds": ["INBOX"]}
            )
            
            if modify_response.status_code != 200:
                raise HTTPException(status_code=400, detail="Failed to archive email")
            
            return {"success": True, "message": "Email archived"}
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error archiving email: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/search/{rep_id}")
async def search_emails(
    rep_id: str,
    q: str = Query(..., description="Search query"),
    max_results: int = Query(default=20, le=100)
):
    """Search emails using Gmail search syntax"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    try:
        async with httpx.AsyncClient() as client:
            search_response = await client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages",
                headers={"Authorization": f"Bearer {access_token}"},
                params={"q": q, "maxResults": max_results}
            )
            
            if search_response.status_code != 200:
                raise HTTPException(status_code=400, detail="Search failed")
            
            search_data = search_response.json()
            messages = search_data.get("messages", [])
            
            # Fetch details for each result
            email_list = []
            for msg in messages[:max_results]:
                msg_response = await client.get(
                    f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{msg['id']}",
                    headers={"Authorization": f"Bearer {access_token}"},
                    params={"format": "metadata", "metadataHeaders": ["From", "To", "Subject", "Date"]}
                )
                
                if msg_response.status_code == 200:
                    email_list.append(format_email(msg_response.json()))
            
            return {
                "emails": email_list,
                "total_results": search_data.get("resultSizeEstimate", 0)
            }
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error searching emails: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/batch-send/{rep_id}")
async def send_batch_emails(rep_id: str, batch: BatchEmailRequest):
    """Send emails to multiple contacts with variable replacement"""
    access_token, rep = await get_valid_access_token(rep_id)
    
    if not batch.contact_ids:
        raise HTTPException(status_code=400, detail="No contacts selected")
    
    if len(batch.contact_ids) > 100:
        raise HTTPException(status_code=400, detail="Maximum 100 recipients per batch")
    
    # Get contacts from database
    contacts = await db.contacts.find(
        {"id": {"$in": batch.contact_ids}},
        {"_id": 0}
    ).to_list(100)
    
    if not contacts:
        raise HTTPException(status_code=404, detail="No valid contacts found")
    
    # Filter contacts with valid email addresses
    valid_contacts = [c for c in contacts if c.get("email")]
    
    if not valid_contacts:
        raise HTTPException(status_code=400, detail="None of the selected contacts have email addresses")
    
    # Get the template if specified (for future use in logging/tracking)
    if batch.template_id:
        await db.email_templates.find_one({"id": batch.template_id}, {"_id": 0})
    
    results = {
        "success": [],
        "failed": [],
        "skipped": []
    }
    
    # Get rep info for variable replacement
    rep_info = await db.reps.find_one({"id": rep_id}, {"_id": 0})
    
    for contact in valid_contacts:
        try:
            # Replace variables in subject and body
            subject = batch.subject
            body = batch.body
            
            # Variable replacement
            replacements = {
                "{customer_name}": contact.get("name", ""),
                "{customer_email}": contact.get("email", ""),
                "{customer_phone}": contact.get("phone", ""),
                "{property_address}": contact.get("address", ""),
                "{rep_name}": rep_info.get("name", "") if rep_info else "",
                "{rep_phone}": rep_info.get("phone", "") if rep_info else "",
                "{rep_email}": rep.get("gmail_email", ""),
                "{company_name}": "Firestone Roofing",
                "{claim_number}": contact.get("claim_number", ""),
                "{adjuster_name}": contact.get("adjuster_name", ""),
                "{date_of_loss}": contact.get("date_of_loss", ""),
                "{estimate_amount}": str(contact.get("estimate_amount", "")),
                "{project_type}": contact.get("project_type", "Roof Replacement"),
                "{install_date}": contact.get("install_date", ""),
            }
            
            for placeholder, value in replacements.items():
                subject = subject.replace(placeholder, str(value) if value else "")
                body = body.replace(placeholder, str(value) if value else "")
            
            # Create and send email
            message = MIMEMultipart()
            message["to"] = contact["email"]
            message["subject"] = subject
            message["from"] = rep.get("gmail_email", "")
            message.attach(MIMEText(body, "html"))
            
            raw_message = base64.urlsafe_b64encode(message.as_bytes()).decode()
            
            async with httpx.AsyncClient() as client:
                send_response = await client.post(
                    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
                    headers={"Authorization": f"Bearer {access_token}"},
                    json={"raw": raw_message}
                )
                
                if send_response.status_code == 200:
                    result = send_response.json()
                    results["success"].append({
                        "contact_id": contact["id"],
                        "contact_name": contact.get("name"),
                        "email": contact["email"],
                        "message_id": result.get("id")
                    })
                    
                    # Log sent email
                    await db.sent_emails.insert_one({
                        "rep_id": rep_id,
                        "to": contact["email"],
                        "contact_id": contact["id"],
                        "subject": subject,
                        "template_id": batch.template_id,
                        "batch_send": True,
                        "sent_at": datetime.now(timezone.utc).isoformat(),
                        "gmail_message_id": result.get("id")
                    })
                else:
                    results["failed"].append({
                        "contact_id": contact["id"],
                        "contact_name": contact.get("name"),
                        "email": contact["email"],
                        "error": send_response.text[:200]
                    })
                    
        except Exception as e:
            logger.error(f"Error sending to {contact.get('email')}: {e}")
            results["failed"].append({
                "contact_id": contact["id"],
                "contact_name": contact.get("name"),
                "email": contact.get("email"),
                "error": str(e)[:200]
            })
    
    # Add skipped contacts (no email)
    for contact in contacts:
        if not contact.get("email"):
            results["skipped"].append({
                "contact_id": contact["id"],
                "contact_name": contact.get("name"),
                "reason": "No email address"
            })
    
    return {
        "total_attempted": len(valid_contacts),
        "successful": len(results["success"]),
        "failed": len(results["failed"]),
        "skipped": len(results["skipped"]),
        "results": results
    }


@router.get("/contacts-for-batch/{rep_id}")
async def get_contacts_for_batch(
    rep_id: str,
    status: Optional[str] = None,
    lead_source: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(default=100, le=500)
):
    """Get contacts available for batch email - only those with email addresses"""
    query = {
        "email": {"$exists": True, "$nin": [None, ""]},
        "$or": [{"rep_id": rep_id}, {"visibility": "team"}]
    }
    
    if status:
        query["status"] = status
    
    if lead_source:
        query["lead_source"] = lead_source
    
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"address": {"$regex": search, "$options": "i"}}
        ]
    
    contacts = await db.contacts.find(
        query,
        {
            "_id": 0,
            "id": 1,
            "name": 1,
            "email": 1,
            "phone": 1,
            "status": 1,
            "lead_source": 1,
            "address": 1,
            "city": 1,
            "state": 1
        }
    ).sort("date_updated", -1).limit(limit).to_list(limit)
    
    return {
        "contacts": contacts,
        "total": len(contacts)
    }
