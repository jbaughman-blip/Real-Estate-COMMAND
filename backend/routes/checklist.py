"""Checklist routes for inspection checklists"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
import uuid

router = APIRouter(prefix="/api/checklist", tags=["checklist"])

db = None

def set_db(database):
    global db
    db = database


class ChecklistTemplate(BaseModel):
    rep_id: str
    template: List[Dict[str, Any]]


class InspectionSave(BaseModel):
    rep_id: str
    rep_name: str
    customer_name: str
    address: str
    checklist_data: Dict[str, Any]
    photos: Optional[Dict[str, List[str]]] = None
    completion_percentage: int


@router.get("/template")
async def get_checklist_template(rep_id: str):
    """Get custom checklist template for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    template = await db.checklist_templates.find_one(
        {"rep_id": rep_id},
        {"_id": 0, "template": 1}
    )
    
    return {"template": template.get("template") if template else None}


@router.post("/template")
async def save_checklist_template(data: ChecklistTemplate):
    """Save custom checklist template"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    await db.checklist_templates.update_one(
        {"rep_id": data.rep_id},
        {
            "$set": {
                "template": data.template,
                "updated_at": datetime.now(timezone.utc).isoformat()
            },
            "$setOnInsert": {
                "id": str(uuid.uuid4()),
                "rep_id": data.rep_id,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        },
        upsert=True
    )
    
    return {"success": True}


@router.get("/inspections")
async def get_inspections(rep_id: str, limit: int = 50):
    """Get saved inspections for a rep"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    inspections = await db.checklist_inspections.find(
        {"rep_id": rep_id},
        {"_id": 0, "photos": 0}  # Exclude photos for list view
    ).sort("created_at", -1).limit(limit).to_list(limit)
    
    return {"inspections": inspections}


@router.get("/inspections/{inspection_id}")
async def get_inspection(inspection_id: str):
    """Get a specific inspection with full details"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    inspection = await db.checklist_inspections.find_one(
        {"id": inspection_id},
        {"_id": 0}
    )
    
    if not inspection:
        raise HTTPException(status_code=404, detail="Inspection not found")
    
    return inspection


@router.post("/inspections")
async def save_inspection(data: InspectionSave):
    """Save an inspection"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    doc = {
        "id": str(uuid.uuid4()),
        "rep_id": data.rep_id,
        "rep_name": data.rep_name,
        "customer_name": data.customer_name,
        "address": data.address,
        "checklist_data": data.checklist_data,
        "photos": data.photos or {},
        "completion_percentage": data.completion_percentage,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.checklist_inspections.insert_one(doc)
    doc.pop("_id", None)
    
    return {"inspection": doc}


@router.delete("/inspections/{inspection_id}")
async def delete_inspection(inspection_id: str):
    """Delete an inspection"""
    if db is None:
        raise HTTPException(status_code=500, detail="Database not initialized")
    
    result = await db.checklist_inspections.delete_one({"id": inspection_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Inspection not found")
    
    return {"success": True}
