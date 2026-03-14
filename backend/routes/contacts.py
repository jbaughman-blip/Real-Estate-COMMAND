"""
Contacts Routes
Handles contact/lead management CRUD operations
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import uuid
from datetime import datetime

router = APIRouter(prefix="/api", tags=["Contacts"])

# Database reference (set by server.py)
db = None

def set_db(database):
    global db
    db = database


# ==================== MODELS ====================

class Contact(BaseModel):
    id: str
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    lead_source: Optional[str] = None
    status: str = "lead"
    assigned_rep_id: Optional[str] = None
    notes: Optional[str] = None
    insurance_carrier: Optional[str] = None
    policy_number: Optional[str] = None
    claim_number: Optional[str] = None
    date_of_loss: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    visibility: Optional[str] = "private"


class ContactCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    lead_source: Optional[str] = None
    status: str = "lead"
    assigned_rep_id: Optional[str] = None
    notes: Optional[str] = None
    insurance_carrier: Optional[str] = None
    policy_number: Optional[str] = None
    claim_number: Optional[str] = None
    date_of_loss: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    visibility: Optional[str] = "private"


class ContactUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    zip_code: Optional[str] = None
    lead_source: Optional[str] = None
    status: Optional[str] = None
    assigned_rep_id: Optional[str] = None
    notes: Optional[str] = None
    insurance_carrier: Optional[str] = None
    policy_number: Optional[str] = None
    claim_number: Optional[str] = None
    date_of_loss: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    visibility: Optional[str] = None
    job_value: Optional[float] = None
    build_checklist: Optional[Dict[str, Any]] = None


# ==================== ENDPOINTS ====================

@router.get("/contacts")
async def get_contacts(
    rep_id: Optional[str] = None,
    visibility: Optional[str] = None,
    status: Optional[str] = None,
    skip: int = 0,
    limit: int = 100
):
    """Get contacts with optional filtering"""
    query = {}
    
    if rep_id:
        if visibility == "all":
            # Get all contacts visible to this rep (assigned or public)
            query["$or"] = [
                {"assigned_rep_id": rep_id},
                {"visibility": "public"}
            ]
        else:
            query["assigned_rep_id"] = rep_id
    
    if status:
        query["status"] = status
    
    cursor = db.contacts.find(query, {"_id": 0}).skip(skip).limit(limit)
    contacts = await cursor.to_list(length=limit)
    return contacts


@router.get("/contacts/{contact_id}")
async def get_contact(contact_id: str):
    """Get a single contact by ID"""
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    return contact


@router.post("/contacts")
async def create_contact(contact_data: ContactCreate):
    """Create a new contact"""
    contact_dict = contact_data.dict()
    contact_dict["id"] = str(uuid.uuid4())
    contact_dict["created_at"] = datetime.utcnow().isoformat()
    contact_dict["updated_at"] = datetime.utcnow().isoformat()
    
    await db.contacts.insert_one(contact_dict)
    
    # Return without _id
    contact_dict.pop("_id", None)
    return contact_dict


@router.put("/contacts/{contact_id}")
async def update_contact(contact_id: str, update_data: ContactUpdate):
    """Update a contact"""
    # Get existing contact
    existing = await db.contacts.find_one({"id": contact_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    # Build update dict with non-None values
    update_dict = {k: v for k, v in update_data.dict().items() if v is not None}
    update_dict["updated_at"] = datetime.utcnow().isoformat()
    
    await db.contacts.update_one(
        {"id": contact_id},
        {"$set": update_dict}
    )
    
    # Return updated contact
    updated = await db.contacts.find_one({"id": contact_id}, {"_id": 0})
    return updated


@router.delete("/contacts/{contact_id}")
async def delete_contact(contact_id: str):
    """Delete a contact"""
    result = await db.contacts.delete_one({"id": contact_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"deleted": True, "id": contact_id}


@router.get("/contacts/{contact_id}/notes")
async def get_contact_notes(contact_id: str):
    """Get notes for a contact"""
    contact = await db.contacts.find_one({"id": contact_id}, {"_id": 0, "notes": 1, "activity_log": 1})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {
        "notes": contact.get("notes", ""),
        "activity_log": contact.get("activity_log", [])
    }


@router.post("/contacts/{contact_id}/notes")
async def add_contact_note(contact_id: str, note_data: dict):
    """Add a note to a contact's activity log"""
    contact = await db.contacts.find_one({"id": contact_id})
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    note = {
        "id": str(uuid.uuid4()),
        "text": note_data.get("text", ""),
        "created_at": datetime.utcnow().isoformat(),
        "created_by": note_data.get("created_by", "Unknown")
    }
    
    await db.contacts.update_one(
        {"id": contact_id},
        {
            "$push": {"activity_log": note},
            "$set": {"updated_at": datetime.utcnow().isoformat()}
        }
    )
    
    return note


@router.get("/contacts/stats/summary")
async def get_contacts_stats(rep_id: Optional[str] = None):
    """Get contact statistics summary"""
    query = {}
    if rep_id:
        query["assigned_rep_id"] = rep_id
    
    # Count by status
    pipeline = [
        {"$match": query},
        {"$group": {
            "_id": "$status",
            "count": {"$sum": 1}
        }}
    ]
    
    cursor = db.contacts.aggregate(pipeline)
    stats = await cursor.to_list(length=100)
    
    # Format response
    result = {
        "total": sum(s["count"] for s in stats),
        "by_status": {s["_id"]: s["count"] for s in stats if s["_id"]}
    }
    
    return result
