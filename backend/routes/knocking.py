"""Knocking routes for door-to-door sales tracking"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone
from typing import Optional, Dict, Any
import uuid

router = APIRouter(prefix="/api/knocking", tags=["knocking"])

db = None

def set_db(database):
    global db
    db = database


class HouseCreate(BaseModel):
    address: str
    status: str  # inspected, come_back, new_roof, not_interested
    notes: Optional[str] = ""
    rep_id: str
    rep_name: str
    location: Optional[Dict[str, float]] = None


class HouseUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None


@router.get("/houses")
async def get_houses(rep_id: str, limit: int = 100):
    """Get houses knocked by a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    houses = await db.knocking_houses.find(
        {"rep_id": rep_id},
        {"_id": 0}
    ).sort("knocked_at", -1).limit(limit).to_list(limit)
    
    return {"houses": houses}


@router.post("/houses")
async def add_house(house: HouseCreate):
    """Add a knocked house"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    doc = {
        "id": str(uuid.uuid4()),
        "address": house.address,
        "status": house.status,
        "notes": house.notes,
        "rep_id": house.rep_id,
        "rep_name": house.rep_name,
        "location": house.location,
        "knocked_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.knocking_houses.insert_one(doc)
    doc.pop("_id", None)
    
    return {"house": doc}


@router.put("/houses/{house_id}")
async def update_house(house_id: str, update: HouseUpdate):
    """Update house status"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    update_doc = {"updated_at": datetime.now(timezone.utc).isoformat()}
    if update.status:
        update_doc["status"] = update.status
    if update.notes is not None:
        update_doc["notes"] = update.notes
    
    result = await db.knocking_houses.update_one(
        {"id": house_id},
        {"$set": update_doc}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="House not found")
    
    return {"success": True}


@router.delete("/houses/{house_id}")
async def delete_house(house_id: str):
    """Delete a house from the list"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    result = await db.knocking_houses.delete_one({"id": house_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="House not found")
    
    return {"success": True}


@router.get("/stats/{rep_id}")
async def get_knocking_stats(rep_id: str):
    """Get knocking statistics for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    # Today's stats
    today_houses = await db.knocking_houses.find(
        {"rep_id": rep_id, "knocked_at": {"$regex": f"^{today}"}}
    ).to_list(1000)
    
    today_stats = {
        "total": len(today_houses),
        "inspected": len([h for h in today_houses if h.get("status") == "inspected"]),
        "come_back": len([h for h in today_houses if h.get("status") == "come_back"]),
        "new_roof": len([h for h in today_houses if h.get("status") == "new_roof"]),
        "not_interested": len([h for h in today_houses if h.get("status") == "not_interested"])
    }
    
    # All time stats
    all_time = await db.knocking_houses.count_documents({"rep_id": rep_id})
    
    return {
        "today": today_stats,
        "all_time": all_time
    }
