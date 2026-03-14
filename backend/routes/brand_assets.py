"""
Brand Assets Routes
Handles logo, image, and archived post management
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
import uuid
from datetime import datetime

router = APIRouter(prefix="/api/brand-assets", tags=["Brand Assets"])

# Database reference (set by server.py)
db = None

def set_db(database):
    global db
    db = database


# ==================== MODELS ====================

class BrandAsset(BaseModel):
    id: str
    name: str
    type: str  # logos, images, archived
    data: str  # base64 encoded
    mimeType: str
    size: int
    uploadedAt: str
    tags: List[str] = []
    archivedAt: Optional[str] = None
    originalFolder: Optional[str] = None


class BrandAssetCreate(BaseModel):
    name: str
    type: str
    data: str
    mimeType: str
    size: int
    tags: List[str] = []


class BrandAssetUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    tags: Optional[List[str]] = None
    archivedAt: Optional[str] = None
    originalFolder: Optional[str] = None


# ==================== ENDPOINTS ====================

@router.get("")
async def get_all_assets():
    """Get all brand assets grouped by type"""
    logos = await db.brand_assets.find({"type": "logos"}, {"_id": 0}).to_list(100)
    images = await db.brand_assets.find({"type": "images"}, {"_id": 0}).to_list(100)
    archived = await db.brand_assets.find({"type": "archived"}, {"_id": 0}).to_list(100)
    
    return {
        "logos": logos,
        "images": images,
        "archived": archived
    }


@router.get("/{asset_id}")
async def get_asset(asset_id: str):
    """Get a single asset"""
    asset = await db.brand_assets.find_one({"id": asset_id}, {"_id": 0})
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    return asset


@router.post("")
async def create_asset(asset: BrandAssetCreate):
    """Upload a new brand asset"""
    asset_dict = asset.dict()
    asset_dict["id"] = str(uuid.uuid4())
    asset_dict["uploadedAt"] = datetime.utcnow().isoformat()
    
    await db.brand_assets.insert_one(asset_dict)
    asset_dict.pop("_id", None)
    return asset_dict


@router.put("/{asset_id}")
async def update_asset(asset_id: str, update: BrandAssetUpdate):
    """Update an asset (used for archiving/restoring)"""
    existing = await db.brand_assets.find_one({"id": asset_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    update_dict = {k: v for k, v in update.dict().items() if v is not None}
    update_dict["updatedAt"] = datetime.utcnow().isoformat()
    
    await db.brand_assets.update_one(
        {"id": asset_id},
        {"$set": update_dict}
    )
    
    updated = await db.brand_assets.find_one({"id": asset_id}, {"_id": 0})
    return updated


@router.delete("/{asset_id}")
async def delete_asset(asset_id: str):
    """Delete an asset"""
    result = await db.brand_assets.delete_one({"id": asset_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Asset not found")
    return {"deleted": True, "id": asset_id}


@router.post("/{asset_id}/archive")
async def archive_asset(asset_id: str):
    """Archive an asset"""
    asset = await db.brand_assets.find_one({"id": asset_id})
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    await db.brand_assets.update_one(
        {"id": asset_id},
        {"$set": {
            "originalFolder": asset.get("type"),
            "type": "archived",
            "archivedAt": datetime.utcnow().isoformat()
        }}
    )
    
    updated = await db.brand_assets.find_one({"id": asset_id}, {"_id": 0})
    return updated


@router.post("/{asset_id}/restore")
async def restore_asset(asset_id: str):
    """Restore an archived asset"""
    asset = await db.brand_assets.find_one({"id": asset_id})
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    target_folder = asset.get("originalFolder", "images")
    
    await db.brand_assets.update_one(
        {"id": asset_id},
        {"$set": {
            "type": target_folder,
            "archivedAt": None
        }}
    )
    
    updated = await db.brand_assets.find_one({"id": asset_id}, {"_id": 0})
    return updated
