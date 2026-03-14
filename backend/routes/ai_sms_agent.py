"""
AI SMS Follow-Up Agent
Automated conversational SMS follow-ups for leads using Claude AI
"""

import os
import logging
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from bson import ObjectId
from dotenv import load_dotenv

load_dotenv()

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/ai-sms", tags=["AI SMS Agent"])

# Database connection
def get_db():
    from server import db
    return db

# ==================== MODELS ====================

class ConversationMessage(BaseModel):
    role: str  # "assistant" or "user"
    content: str
    timestamp: str

class SMSAgentConfig(BaseModel):
    enabled: bool = True
    auto_followup_enabled: bool = True
    followup_delay_minutes: int = 5
    max_messages_per_lead: int = 10
    business_hours_only: bool = True
    business_start_hour: int = 9
    business_end_hour: int = 18
    personality: str = "friendly_professional"
    company_name: str = "Firestone Roofing"
    rep_name: Optional[str] = None

class SendSMSRequest(BaseModel):
    contact_id: str
    message: Optional[str] = None  # If None, AI generates the message

class ManualMessageRequest(BaseModel):
    contact_id: str
    message: str

# ==================== AI CONVERSATION ENGINE ====================

async def get_ai_response(contact: dict, conversation_history: List[dict], incoming_message: str = None) -> str:
    """Generate AI response using Claude"""
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            logger.warning("EMERGENT_LLM_KEY not configured")
            return None
        
        # Build context about the contact
        contact_name = contact.get('name', 'there')
        first_name = contact_name.split()[0] if contact_name else 'there'
        address = contact.get('address', '')
        stage = contact.get('stage', 'lead')
        lead_source = contact.get('lead_source', 'unknown')
        
        # System prompt for the AI
        system_message = f"""You are a friendly, professional SMS assistant for Firestone Roofing and Restoration, a roofing company in Northeast Ohio.

Your job is to:
1. Follow up with leads to schedule free roof inspections/estimates
2. Answer basic questions about roofing services
3. Book appointments when the customer is ready
4. Keep responses SHORT (under 160 chars when possible, max 300 chars)
5. Be warm and personable but professional
6. Use the customer's first name

Customer Info:
- Name: {contact_name}
- Address: {address}
- Current Stage: {stage}
- Lead Source: {lead_source}

Company Info:
- Name: Firestone Roofing and Restoration
- Services: Roof replacement, repairs, inspections, insurance claims
- Phone: (330) 608-7531
- Service Area: Northeast Ohio (Medina, Summit, Stark, Wayne counties)

Guidelines:
- If they ask about pricing, say we offer free inspections and estimates vary by project
- If they want to schedule, ask what day/time works best for them
- If they mention insurance/storm damage, mention we specialize in insurance claims
- Don't be pushy - if they're not interested, thank them politely
- Keep it conversational, like texting a friend who happens to be a roofer"""

        # Create unique session ID for this conversation
        session_id = f"sms-{contact.get('id', 'unknown')}"
        
        # Initialize chat
        chat = LlmChat(
            api_key=api_key,
            session_id=session_id,
            system_message=system_message
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        
        # Build conversation context
        context_parts = []
        
        # Add conversation history (last 10 messages for context)
        for msg in conversation_history[-10:]:
            role = "Assistant" if msg.get('role') == 'assistant' else "Customer"
            context_parts.append(f"{role}: {msg.get('content', '')}")
        
        # Build the prompt
        if incoming_message:
            # Responding to a customer message
            context_parts.append(f"Customer: {incoming_message}")
            prompt = f"""Previous conversation:
{chr(10).join(context_parts)}

Generate a short, friendly SMS response to the customer's last message. Keep it under 160 characters if possible."""
        else:
            # Initial outreach or follow-up
            if not conversation_history:
                prompt = f"""This is a new lead. Send a friendly initial outreach SMS to {first_name} thanking them for their interest and asking when would be a good time for a free roof inspection. Keep it short and personal."""
            else:
                prompt = f"""Previous conversation:
{chr(10).join(context_parts)}

It's been a while since we heard from the customer. Send a friendly follow-up SMS to check in. Keep it short and not pushy."""
        
        # Get AI response
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Clean up response (remove quotes if AI wrapped it)
        if response:
            response = response.strip()
            if response.startswith('"') and response.endswith('"'):
                response = response[1:-1]
            if response.startswith("'") and response.endswith("'"):
                response = response[1:-1]
        
        return response
        
    except Exception as e:
        logger.error(f"AI response generation failed: {e}")
        return None

async def send_sms_via_twilio(to_phone: str, message: str) -> dict:
    """Send SMS via Twilio"""
    try:
        account_sid = os.environ.get('TWILIO_ACCOUNT_SID')
        auth_token = os.environ.get('TWILIO_AUTH_TOKEN')
        from_phone = os.environ.get('TWILIO_PHONE_NUMBER')
        
        if not all([account_sid, auth_token, from_phone]):
            logger.warning("Twilio not configured")
            return {"success": False, "error": "Twilio not configured", "mock": True}
        
        from twilio.rest import Client
        client = Client(account_sid, auth_token)
        
        # Normalize phone number
        phone = to_phone.replace("-", "").replace(" ", "").replace("(", "").replace(")", "")
        if not phone.startswith("+"):
            phone = "+1" + phone if not phone.startswith("1") else "+" + phone
        
        sms = client.messages.create(
            body=message,
            from_=from_phone,
            to=phone
        )
        
        return {"success": True, "sid": sms.sid, "status": sms.status}
        
    except Exception as e:
        logger.error(f"Twilio send failed: {e}")
        return {"success": False, "error": str(e)}

# ==================== API ENDPOINTS ====================

@router.get("/status")
async def get_agent_status():
    """Get AI SMS Agent status and configuration"""
    db = get_db()
    
    # Get config
    config = await db.ai_sms_config.find_one({"type": "global"})
    if not config:
        config = SMSAgentConfig().dict()
    else:
        config.pop("_id", None)
    
    # Get stats
    today = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    
    stats = {
        "messages_sent_today": await db.ai_sms_messages.count_documents({
            "role": "assistant",
            "created_at": {"$gte": today.isoformat()}
        }),
        "conversations_active": await db.ai_sms_conversations.count_documents({
            "status": "active"
        }),
        "appointments_booked_today": await db.ai_sms_conversations.count_documents({
            "appointment_booked": True,
            "updated_at": {"$gte": today.isoformat()}
        }),
        "total_conversations": await db.ai_sms_conversations.count_documents({})
    }
    
    # Check Twilio status
    twilio_configured = all([
        os.environ.get('TWILIO_ACCOUNT_SID'),
        os.environ.get('TWILIO_AUTH_TOKEN'),
        os.environ.get('TWILIO_PHONE_NUMBER')
    ])
    
    # Check AI status
    ai_configured = bool(os.environ.get('EMERGENT_LLM_KEY'))
    
    return {
        "config": config,
        "stats": stats,
        "twilio_configured": twilio_configured,
        "ai_configured": ai_configured,
        "ready": twilio_configured and ai_configured
    }

@router.post("/config")
async def update_agent_config(config: SMSAgentConfig):
    """Update AI SMS Agent configuration"""
    db = get_db()
    
    await db.ai_sms_config.update_one(
        {"type": "global"},
        {"$set": {**config.dict(), "type": "global", "updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True
    )
    
    return {"success": True, "config": config.dict()}

@router.post("/send")
async def send_ai_sms(request: SendSMSRequest):
    """Send an AI-generated SMS to a contact"""
    db = get_db()
    
    # Get contact
    contact = await db.contacts.find_one({"id": request.contact_id})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    phone = contact.get('phone')
    if not phone:
        raise HTTPException(status_code=400, detail="Contact has no phone number")
    
    # Get or create conversation
    conversation = await db.ai_sms_conversations.find_one({"contact_id": request.contact_id})
    if not conversation:
        conversation = {
            "contact_id": request.contact_id,
            "contact_name": contact.get('name', 'Unknown'),
            "phone": phone,
            "status": "active",
            "appointment_booked": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        await db.ai_sms_conversations.insert_one(conversation)
    
    # Get conversation history
    messages = await db.ai_sms_messages.find(
        {"contact_id": request.contact_id}
    ).sort("created_at", 1).to_list(100)
    
    history = [{"role": m.get("role"), "content": m.get("content")} for m in messages]
    
    # Generate AI response if no message provided
    if request.message:
        message = request.message
    else:
        message = await get_ai_response(contact, history)
        if not message:
            raise HTTPException(status_code=500, detail="Failed to generate AI response")
    
    # Send SMS
    result = await send_sms_via_twilio(phone, message)
    
    # Log the message
    msg_doc = {
        "contact_id": request.contact_id,
        "role": "assistant",
        "content": message,
        "twilio_result": result,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.ai_sms_messages.insert_one(msg_doc)
    
    # Update conversation
    await db.ai_sms_conversations.update_one(
        {"contact_id": request.contact_id},
        {"$set": {"updated_at": datetime.now(timezone.utc).isoformat(), "last_message": message}}
    )
    
    return {
        "success": result.get("success", False),
        "message": message,
        "twilio_result": result
    }

@router.post("/webhook/incoming")
async def handle_incoming_sms(request: Request):
    """Webhook handler for incoming SMS from Twilio"""
    db = get_db()
    
    try:
        form_data = await request.form()
        from_phone = form_data.get("From", "")
        body = form_data.get("Body", "")
        
        logger.info(f"Incoming SMS from {from_phone}: {body}")
        
        # Normalize phone for lookup
        phone_normalized = from_phone.replace("+1", "").replace("+", "")
        
        # Find contact by phone
        contact = await db.contacts.find_one({
            "$or": [
                {"phone": {"$regex": phone_normalized}},
                {"phone": from_phone}
            ]
        })
        
        if not contact:
            logger.warning(f"No contact found for phone: {from_phone}")
            # Create a new lead from the incoming SMS
            contact = {
                "id": str(ObjectId()),
                "name": f"SMS Lead {from_phone}",
                "phone": from_phone,
                "stage": "lead",
                "lead_source": "sms_inbound",
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.contacts.insert_one(contact)
        
        contact_id = contact.get('id')
        
        # Log incoming message
        msg_doc = {
            "contact_id": contact_id,
            "role": "user",
            "content": body,
            "from_phone": from_phone,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.ai_sms_messages.insert_one(msg_doc)
        
        # Update conversation
        await db.ai_sms_conversations.update_one(
            {"contact_id": contact_id},
            {
                "$set": {
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                    "last_customer_message": body,
                    "status": "active"
                }
            },
            upsert=True
        )
        
        # Get conversation history
        messages = await db.ai_sms_messages.find(
            {"contact_id": contact_id}
        ).sort("created_at", 1).to_list(100)
        
        history = [{"role": m.get("role"), "content": m.get("content")} for m in messages]
        
        # Generate AI response
        ai_response = await get_ai_response(contact, history, body)
        
        if ai_response:
            # Send AI response
            result = await send_sms_via_twilio(from_phone, ai_response)
            
            # Log outgoing message
            out_msg = {
                "contact_id": contact_id,
                "role": "assistant",
                "content": ai_response,
                "twilio_result": result,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.ai_sms_messages.insert_one(out_msg)
            
            # Check if appointment was mentioned
            appointment_keywords = ["schedule", "appointment", "come by", "tomorrow", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "morning", "afternoon", "evening"]
            if any(kw in body.lower() for kw in appointment_keywords):
                await db.ai_sms_conversations.update_one(
                    {"contact_id": contact_id},
                    {"$set": {"appointment_mentioned": True}}
                )
        
        # Return TwiML response (empty to not send duplicate)
        return {"message": "OK"}
        
    except Exception as e:
        logger.error(f"Incoming SMS webhook error: {e}")
        return {"error": str(e)}

@router.get("/conversations")
async def get_conversations(status: str = None, limit: int = 50):
    """Get all SMS conversations"""
    db = get_db()
    
    query = {}
    if status:
        query["status"] = status
    
    conversations = await db.ai_sms_conversations.find(query).sort("updated_at", -1).limit(limit).to_list(limit)
    
    # Clean up ObjectIds
    for conv in conversations:
        conv.pop("_id", None)
    
    return {"conversations": conversations}

@router.get("/conversations/{contact_id}")
async def get_conversation(contact_id: str):
    """Get a specific conversation with message history"""
    db = get_db()
    
    conversation = await db.ai_sms_conversations.find_one({"contact_id": contact_id})
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    conversation.pop("_id", None)
    
    # Get messages
    messages = await db.ai_sms_messages.find(
        {"contact_id": contact_id}
    ).sort("created_at", 1).to_list(100)
    
    for msg in messages:
        msg.pop("_id", None)
    
    # Get contact info
    contact = await db.contacts.find_one({"id": contact_id})
    if contact:
        contact.pop("_id", None)
    
    return {
        "conversation": conversation,
        "messages": messages,
        "contact": contact
    }

@router.post("/conversations/{contact_id}/manual")
async def send_manual_message(contact_id: str, request: ManualMessageRequest):
    """Send a manual (non-AI) message in a conversation"""
    db = get_db()
    
    contact = await db.contacts.find_one({"id": contact_id})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    phone = contact.get('phone')
    if not phone:
        raise HTTPException(status_code=400, detail="Contact has no phone number")
    
    # Send SMS
    result = await send_sms_via_twilio(phone, request.message)
    
    # Log message
    msg_doc = {
        "contact_id": contact_id,
        "role": "assistant",
        "content": request.message,
        "manual": True,
        "twilio_result": result,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.ai_sms_messages.insert_one(msg_doc)
    
    # Update conversation
    await db.ai_sms_conversations.update_one(
        {"contact_id": contact_id},
        {"$set": {"updated_at": datetime.now(timezone.utc).isoformat(), "last_message": request.message}},
        upsert=True
    )
    
    return {"success": result.get("success", False), "result": result}

@router.post("/conversations/{contact_id}/pause")
async def pause_conversation(contact_id: str):
    """Pause AI auto-responses for a conversation"""
    db = get_db()
    
    await db.ai_sms_conversations.update_one(
        {"contact_id": contact_id},
        {"$set": {"status": "paused", "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"success": True, "status": "paused"}

@router.post("/conversations/{contact_id}/resume")
async def resume_conversation(contact_id: str):
    """Resume AI auto-responses for a conversation"""
    db = get_db()
    
    await db.ai_sms_conversations.update_one(
        {"contact_id": contact_id},
        {"$set": {"status": "active", "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"success": True, "status": "active"}

@router.post("/trigger/new-lead")
async def trigger_new_lead_followup(contact_id: str):
    """Trigger AI follow-up for a new lead"""
    db = get_db()
    
    # Check config
    config = await db.ai_sms_config.find_one({"type": "global"})
    if config and not config.get("auto_followup_enabled", True):
        return {"success": False, "reason": "Auto follow-up disabled"}
    
    # Get contact
    contact = await db.contacts.find_one({"id": contact_id})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    if not contact.get("phone"):
        return {"success": False, "reason": "No phone number"}
    
    # Check if already messaged
    existing = await db.ai_sms_messages.find_one({"contact_id": contact_id})
    if existing:
        return {"success": False, "reason": "Already messaged"}
    
    # Send initial AI message
    result = await send_ai_sms(SendSMSRequest(contact_id=contact_id))
    
    return result

@router.get("/analytics")
async def get_analytics(days: int = 30):
    """Get AI SMS Agent analytics"""
    db = get_db()
    
    start_date = datetime.now(timezone.utc) - timedelta(days=days)
    
    # Messages sent
    messages_sent = await db.ai_sms_messages.count_documents({
        "role": "assistant",
        "created_at": {"$gte": start_date.isoformat()}
    })
    
    # Messages received
    messages_received = await db.ai_sms_messages.count_documents({
        "role": "user",
        "created_at": {"$gte": start_date.isoformat()}
    })
    
    # Response rate (conversations with customer reply)
    total_convos = await db.ai_sms_conversations.count_documents({
        "created_at": {"$gte": start_date.isoformat()}
    })
    
    convos_with_reply = await db.ai_sms_conversations.count_documents({
        "created_at": {"$gte": start_date.isoformat()},
        "last_customer_message": {"$exists": True}
    })
    
    response_rate = (convos_with_reply / total_convos * 100) if total_convos > 0 else 0
    
    # Appointments mentioned
    appointments = await db.ai_sms_conversations.count_documents({
        "created_at": {"$gte": start_date.isoformat()},
        "appointment_mentioned": True
    })
    
    return {
        "period_days": days,
        "messages_sent": messages_sent,
        "messages_received": messages_received,
        "total_conversations": total_convos,
        "response_rate": round(response_rate, 1),
        "appointments_mentioned": appointments
    }
