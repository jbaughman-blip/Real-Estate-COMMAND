"""
RoofR Measurement Integration Routes
Pay-as-you-go roof measurement service integration
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone
from bson import ObjectId
import os
import httpx

router = APIRouter(prefix="/api/roofr", tags=["roofr"])

# Get database from server.py
def get_db():
    from server import db
    return db

# ==================== MODELS ====================

class MeasurementOrderRequest(BaseModel):
    job_id: str
    address: str
    city: Optional[str] = ""
    state: Optional[str] = ""
    zip_code: Optional[str] = ""
    roof_type: Optional[str] = "residential"
    priority: Optional[str] = "standard"  # "standard", "rush", "same_day"
    notes: Optional[str] = ""

class MeasurementReportResponse(BaseModel):
    report_id: str
    status: str
    total_squares: Optional[float] = None
    predominant_pitch: Optional[str] = None
    ridge_length: Optional[float] = None
    hip_length: Optional[float] = None
    valley_length: Optional[float] = None
    eave_length: Optional[float] = None
    rake_length: Optional[float] = None
    flashing_length: Optional[float] = None
    drip_edge_length: Optional[float] = None
    facets: Optional[int] = None
    stories: Optional[int] = None

# ==================== ROOFR API CONFIG ====================

ROOFR_API_BASE = "https://api.roofr.com/v1"
ROOFR_PRICING = {
    "standard": 15.00,  # Standard delivery (24-48 hrs)
    "rush": 25.00,      # Rush delivery (4-8 hrs)
    "same_day": 40.00   # Same day delivery
}

async def get_roofr_headers():
    """Get RoofR API headers with authentication"""
    api_key = os.environ.get("ROOFR_API_KEY")
    if not api_key:
        return None
    return {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

# ==================== API ENDPOINTS ====================

@router.get("/status")
async def get_roofr_status():
    """Check RoofR integration status"""
    api_key = os.environ.get("ROOFR_API_KEY")
    
    return {
        "configured": bool(api_key),
        "pricing": ROOFR_PRICING,
        "features": [
            "Aerial roof measurements",
            "Slope and pitch analysis",
            "Material calculations",
            "Xactimate ESX export",
            "PDF reports"
        ]
    }

@router.post("/order")
async def order_measurement(request: MeasurementOrderRequest, background_tasks: BackgroundTasks):
    """Order a new roof measurement from RoofR"""
    db = get_db()
    
    # Verify job exists
    try:
        job = await db.contacts.find_one({"_id": ObjectId(request.job_id)})
    except:
        job = None
    
    headers = await get_roofr_headers()
    
    # Calculate cost
    cost = ROOFR_PRICING.get(request.priority, ROOFR_PRICING["standard"])
    
    # Create order record
    order = {
        "job_id": request.job_id,
        "address": request.address,
        "city": request.city,
        "state": request.state,
        "zip_code": request.zip_code,
        "roof_type": request.roof_type,
        "priority": request.priority,
        "notes": request.notes,
        "cost": cost,
        "status": "pending",
        "ordered_at": datetime.now(timezone.utc).isoformat(),
        "roofr_order_id": None,
        "report_url": None
    }
    
    if headers:
        # Real API call to RoofR
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{ROOFR_API_BASE}/measurements",
                    headers=headers,
                    json={
                        "address": {
                            "street": request.address,
                            "city": request.city,
                            "state": request.state,
                            "zip": request.zip_code
                        },
                        "building_type": request.roof_type,
                        "priority": request.priority,
                        "notes": request.notes
                    },
                    timeout=30
                )
                
                if response.status_code in [200, 201]:
                    data = response.json()
                    order["roofr_order_id"] = data.get("id")
                    order["status"] = "processing"
                else:
                    order["status"] = "api_error"
                    order["error"] = response.text[:500]
        except Exception as e:
            order["status"] = "connection_error"
            order["error"] = str(e)[:500]
    else:
        # Demo mode - simulate order
        order["roofr_order_id"] = f"DEMO-{datetime.now().strftime('%Y%m%d%H%M%S')}"
        order["status"] = "demo_processing"
    
    result = await db.roofr_orders.insert_one(order)
    order["id"] = str(result.inserted_id)
    
    # Update job with measurement order reference
    if job:
        await db.contacts.update_one(
            {"_id": ObjectId(request.job_id)},
            {"$set": {"roofr_order_id": order["id"], "roofr_status": order["status"]}}
        )
    
    return {
        "success": True,
        "order_id": order["id"],
        "roofr_order_id": order["roofr_order_id"],
        "status": order["status"],
        "cost": cost,
        "estimated_delivery": "24-48 hours" if request.priority == "standard" else "4-8 hours" if request.priority == "rush" else "Same day"
    }

@router.get("/order/{order_id}")
async def get_order_status(order_id: str):
    """Get measurement order status"""
    db = get_db()
    
    try:
        order = await db.roofr_orders.find_one({"_id": ObjectId(order_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid order ID")
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    order["id"] = str(order["_id"])
    del order["_id"]
    
    # If we have a real RoofR order, check status
    headers = await get_roofr_headers()
    if headers and order.get("roofr_order_id") and not order["roofr_order_id"].startswith("DEMO"):
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{ROOFR_API_BASE}/measurements/{order['roofr_order_id']}",
                    headers=headers,
                    timeout=30
                )
                
                if response.status_code == 200:
                    data = response.json()
                    order["status"] = data.get("status", order["status"])
                    if data.get("report_url"):
                        order["report_url"] = data["report_url"]
                    if data.get("measurements"):
                        order["measurements"] = data["measurements"]
        except:
            pass
    
    return order

@router.get("/job/{job_id}/measurements")
async def get_job_measurements(job_id: str):
    """Get all measurement orders for a job"""
    db = get_db()
    
    orders = await db.roofr_orders.find({"job_id": job_id}).sort("ordered_at", -1).to_list(length=100)
    
    for order in orders:
        order["id"] = str(order["_id"])
        del order["_id"]
    
    return {"orders": orders}

@router.get("/report/{order_id}")
async def get_measurement_report(order_id: str):
    """Get detailed measurement report"""
    db = get_db()
    
    try:
        order = await db.roofr_orders.find_one({"_id": ObjectId(order_id)})
    except:
        raise HTTPException(status_code=400, detail="Invalid order ID")
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    # If demo mode, return sample data
    if order.get("roofr_order_id", "").startswith("DEMO"):
        return {
            "order_id": order_id,
            "status": "completed",
            "demo_mode": True,
            "measurements": {
                "total_squares": 28.5,
                "predominant_pitch": "6/12",
                "ridge_length_ft": 45,
                "hip_length_ft": 32,
                "valley_length_ft": 28,
                "eave_length_ft": 180,
                "rake_length_ft": 95,
                "flashing_length_ft": 65,
                "drip_edge_length_ft": 275,
                "facets": 8,
                "stories": 2,
                "waste_factor": 0.15,
                "total_area_sqft": 2850
            },
            "materials_estimate": {
                "shingles_bundles": 86,
                "underlayment_rolls": 6,
                "starter_strip_ft": 180,
                "ridge_cap_ft": 45,
                "ice_water_shield_sqft": 360,
                "drip_edge_ft": 275,
                "step_flashing_pcs": 24,
                "pipe_boots": 3,
                "vents": 4
            },
            "report_url": None,
            "generated_at": datetime.now(timezone.utc).isoformat()
        }
    
    # Real RoofR API call for report
    headers = await get_roofr_headers()
    if headers and order.get("roofr_order_id"):
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{ROOFR_API_BASE}/measurements/{order['roofr_order_id']}/report",
                    headers=headers,
                    timeout=30
                )
                
                if response.status_code == 200:
                    return response.json()
        except:
            pass
    
    return {
        "order_id": order_id,
        "status": order.get("status", "unknown"),
        "message": "Report not yet available"
    }

@router.post("/webhook")
async def roofr_webhook(payload: Dict[str, Any]):
    """Handle RoofR webhooks for order status updates"""
    db = get_db()
    
    event_type = payload.get("event")
    order_id = payload.get("order_id") or payload.get("measurement_id")
    
    if not order_id:
        return {"received": True}
    
    # Find and update our order
    order = await db.roofr_orders.find_one({"roofr_order_id": order_id})
    
    if order:
        update_data = {
            "status": payload.get("status", order.get("status")),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        if payload.get("report_url"):
            update_data["report_url"] = payload["report_url"]
        
        if payload.get("measurements"):
            update_data["measurements"] = payload["measurements"]
        
        await db.roofr_orders.update_one(
            {"_id": order["_id"]},
            {"$set": update_data}
        )
        
        # Update job status
        if order.get("job_id"):
            await db.contacts.update_one(
                {"_id": ObjectId(order["job_id"])},
                {"$set": {"roofr_status": update_data["status"]}}
            )
    
    return {"received": True}

@router.get("/pricing")
async def get_pricing():
    """Get RoofR pricing tiers"""
    return {
        "tiers": [
            {
                "id": "standard",
                "name": "Standard",
                "price": ROOFR_PRICING["standard"],
                "delivery": "24-48 hours",
                "features": ["Full roof measurements", "Slope analysis", "PDF report"]
            },
            {
                "id": "rush",
                "name": "Rush",
                "price": ROOFR_PRICING["rush"],
                "delivery": "4-8 hours",
                "features": ["Full roof measurements", "Slope analysis", "PDF report", "Priority processing"]
            },
            {
                "id": "same_day",
                "name": "Same Day",
                "price": ROOFR_PRICING["same_day"],
                "delivery": "Same business day",
                "features": ["Full roof measurements", "Slope analysis", "PDF report", "Immediate processing", "Dedicated analyst"]
            }
        ],
        "included_all": [
            "Aerial imagery analysis",
            "Total square footage",
            "Pitch measurements per facet",
            "Linear measurements (ridge, hip, valley, eave, rake)",
            "Material waste calculations",
            "Xactimate-ready data"
        ]
    }
