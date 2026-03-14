"""Team Management Routes
Admin functionality for managing team members (sales reps)
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any
from datetime import datetime, timezone
import uuid
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/team", tags=["team-management"])

db = None

def set_db(database):
    global db
    db = database


class TeamMemberCreate(BaseModel):
    name: str
    pin: str = "1234"  # Default PIN
    role: str = "rep"  # rep, sales_manager, admin
    title: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None


class TeamMemberUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    title: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    active: Optional[bool] = None


class PinResetRequest(BaseModel):
    new_pin: str


@router.get("/members")
async def get_team_members():
    """Get all team members"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    members = await db.reps.find(
        {},
        {"_id": 0, "pin": 0, "webauthn_credential": 0}  # Exclude sensitive data
    ).sort("name", 1).to_list(100)
    
    return {"members": members, "total": len(members)}


@router.get("/members/{member_id}")
async def get_team_member(member_id: str):
    """Get a single team member by ID"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    member = await db.reps.find_one(
        {"id": member_id},
        {"_id": 0, "pin": 0, "webauthn_credential": 0}
    )
    
    if not member:
        raise HTTPException(status_code=404, detail="Team member not found")
    
    return member


@router.post("/members")
async def create_team_member(data: TeamMemberCreate):
    """Create a new team member"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Check if name already exists
    existing = await db.reps.find_one({"name": {"$regex": f"^{data.name}$", "$options": "i"}})
    if existing:
        raise HTTPException(status_code=400, detail="A team member with this name already exists")
    
    # Validate PIN
    if len(data.pin) != 4 or not data.pin.isdigit():
        raise HTTPException(status_code=400, detail="PIN must be exactly 4 digits")
    
    # Create new member
    member_id = str(uuid.uuid4())
    new_member = {
        "id": member_id,
        "name": data.name,
        "pin": data.pin,
        "role": data.role,
        "title": data.title or data.role.replace("_", " ").title(),
        "email": data.email,
        "phone": data.phone,
        "avatar_url": None,
        "xp": 0,
        "level": "Rookie",
        "streak": 0,
        "hot_streak": False,
        "webauthn_credential": None,
        "gmail_connected": False,
        "active": True,
        "stats": {
            "leads": 0,
            "jobs_completed": 0,
            "revenue": 0,
            "monthly_revenue": 0
        },
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": "admin"
    }
    
    await db.reps.insert_one(new_member)
    
    # Remove sensitive data from response
    del new_member["pin"]
    if "_id" in new_member:
        del new_member["_id"]
    
    logger.info(f"Created new team member: {data.name}")
    
    return {
        "success": True,
        "message": f"Team member '{data.name}' created successfully",
        "member": new_member
    }


@router.put("/members/{member_id}")
async def update_team_member(member_id: str, data: TeamMemberUpdate):
    """Update a team member's details"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Check if member exists
    existing = await db.reps.find_one({"id": member_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team member not found")
    
    # Build update dict
    update_data = {}
    if data.name is not None:
        # Check if new name conflicts with another member
        name_conflict = await db.reps.find_one({
            "name": {"$regex": f"^{data.name}$", "$options": "i"},
            "id": {"$ne": member_id}
        })
        if name_conflict:
            raise HTTPException(status_code=400, detail="Another team member with this name already exists")
        update_data["name"] = data.name
    
    if data.role is not None:
        update_data["role"] = data.role
    if data.title is not None:
        update_data["title"] = data.title
    if data.email is not None:
        update_data["email"] = data.email
    if data.phone is not None:
        update_data["phone"] = data.phone
    if data.active is not None:
        update_data["active"] = data.active
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No update data provided")
    
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.reps.update_one(
        {"id": member_id},
        {"$set": update_data}
    )
    
    logger.info(f"Updated team member: {member_id}")
    
    return {
        "success": True,
        "message": "Team member updated successfully"
    }


@router.post("/members/{member_id}/reset-pin")
async def reset_member_pin(member_id: str, data: PinResetRequest):
    """Reset a team member's PIN"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Validate PIN
    if len(data.new_pin) != 4 or not data.new_pin.isdigit():
        raise HTTPException(status_code=400, detail="PIN must be exactly 4 digits")
    
    # Check if member exists
    existing = await db.reps.find_one({"id": member_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team member not found")
    
    await db.reps.update_one(
        {"id": member_id},
        {"$set": {
            "pin": data.new_pin,
            "pin_updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    logger.info(f"PIN reset for team member: {member_id}")
    
    return {
        "success": True,
        "message": "PIN reset successfully"
    }


@router.delete("/members/{member_id}")
async def delete_team_member(member_id: str):
    """Deactivate a team member (soft delete)"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Check if member exists
    existing = await db.reps.find_one({"id": member_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team member not found")
    
    # Soft delete - just mark as inactive
    await db.reps.update_one(
        {"id": member_id},
        {"$set": {
            "active": False,
            "deactivated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    logger.info(f"Deactivated team member: {member_id}")
    
    return {
        "success": True,
        "message": "Team member deactivated successfully"
    }


@router.post("/members/{member_id}/reactivate")
async def reactivate_team_member(member_id: str):
    """Reactivate a deactivated team member"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    # Check if member exists
    existing = await db.reps.find_one({"id": member_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Team member not found")
    
    await db.reps.update_one(
        {"id": member_id},
        {"$set": {
            "active": True,
            "reactivated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    logger.info(f"Reactivated team member: {member_id}")
    
    return {
        "success": True,
        "message": "Team member reactivated successfully"
    }
