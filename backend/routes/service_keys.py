"""Service Keys Management for External API Integrations
Manages API keys for push notifications, SMS, email, and other external services
"""
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
import uuid
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/service-keys", tags=["Service Keys"])

# Database will be set by server.py
db = None

def set_db(database):
    global db
    db = database


class ServiceKeyCreate(BaseModel):
    name: str
    service: str
    key_value: str
    description: Optional[str] = None


class ServiceKeyResponse(BaseModel):
    id: str
    name: str
    service: str
    key_value: str
    description: Optional[str]
    created_at: str
    updated_at: Optional[str]


@router.get("")
async def get_service_keys(admin_id: str = Query(...)):
    """Get all service keys (admin only)"""
    if db is None:
        return []
    
    try:
        # Verify admin - check reps collection
        user = await db.reps.find_one({"id": admin_id})
        if not user or user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Admin access required")
        
        cursor = db.service_keys.find({}, {"_id": 0})
        keys = await cursor.to_list(100)
        return keys
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching service keys: {e}")
        return []


@router.post("")
async def create_service_key(key: ServiceKeyCreate, admin_id: str = Query(...)):
    """Create a new service key"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    try:
        # Verify admin - check reps collection
        user = await db.reps.find_one({"id": admin_id})
        if not user or user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Admin access required")
        
        key_doc = {
            "id": str(uuid.uuid4()),
            "name": key.name,
            "service": key.service,
            "key_value": key.key_value,
            "description": key.description,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "updated_at": None,
            "created_by": admin_id
        }
        
        await db.service_keys.insert_one(key_doc)
        
        # Don't return _id
        key_doc.pop("_id", None)
        return key_doc
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating service key: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/{key_id}")
async def update_service_key(key_id: str, key: ServiceKeyCreate, admin_id: str = Query(...)):
    """Update a service key"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    try:
        # Verify admin - check reps collection
        user = await db.reps.find_one({"id": admin_id})
        if not user or user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Admin access required")
        
        result = await db.service_keys.update_one(
            {"id": key_id},
            {
                "$set": {
                    "name": key.name,
                    "service": key.service,
                    "key_value": key.key_value,
                    "description": key.description,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            }
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Service key not found")
        
        return {"success": True, "message": "Service key updated"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating service key: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{key_id}")
async def delete_service_key(key_id: str, admin_id: str = Query(...)):
    """Delete a service key"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not available")
    
    try:
        # Verify admin - check reps collection
        user = await db.reps.find_one({"id": admin_id})
        if not user or user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Admin access required")
        
        result = await db.service_keys.delete_one({"id": key_id})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Service key not found")
        
        return {"success": True, "message": "Service key deleted"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting service key: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/by-service/{service}")
async def get_key_by_service(service: str):
    """Get a service key by service type (for internal use)"""
    if db is None:
        return None
    
    try:
        key = await db.service_keys.find_one({"service": service}, {"_id": 0})
        return key
    except Exception as e:
        logger.error(f"Error fetching service key by service: {e}")
        return None
