"""
QuickMeasure/Geomni (Verisk) Integration Service
Aerial roof measurement reports

Production Setup:
1. Get API credentials from Verisk at https://www.verisk.com/insurance/capabilities/claims/geomni/
2. Add to Settings page or backend/.env:
   - GEOMNI_API_URL=https://api.geomni.ai/v1
   - GEOMNI_API_KEY=your_api_key
   - GEOMNI_CLIENT_ID=your_client_id
   - GEOMNI_CLIENT_SECRET=your_client_secret

API Capabilities:
- Order aerial measurement reports
- Retrieve completed reports
- Get property information
- Access satellite/aerial imagery
- Generate roof diagrams
"""

import os
import logging
import httpx
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from pydantic import BaseModel

logger = logging.getLogger(__name__)


class GeomniConfig(BaseModel):
    """Configuration for Geomni/QuickMeasure API"""
    api_url: str = "https://api.geomni.ai/v1"
    api_key: Optional[str] = None
    client_id: Optional[str] = None
    client_secret: Optional[str] = None
    is_sandbox: bool = True


class RoofSection(BaseModel):
    """Roof section measurement"""
    name: str
    pitch: str  # e.g., "6/12"
    area_sqft: float
    material: Optional[str] = None


class RoofReport(BaseModel):
    """QuickMeasure roof measurement report"""
    report_id: Optional[str] = None
    order_id: Optional[str] = None
    property_address: str
    city: str
    state: str
    zip_code: str
    total_area_sqft: float = 0
    total_squares: float = 0
    ridge_length_ft: float = 0
    hip_length_ft: float = 0
    valley_length_ft: float = 0
    eave_length_ft: float = 0
    rake_length_ft: float = 0
    drip_edge_length_ft: float = 0
    flashing_length_ft: float = 0
    step_flashing_length_ft: float = 0
    predominant_pitch: Optional[str] = None
    roof_sections: List[RoofSection] = []
    waste_factor: float = 10.0  # percentage
    report_url: Optional[str] = None
    satellite_image_url: Optional[str] = None
    status: str = "pending"  # pending, processing, completed, failed
    created_at: str = None
    completed_at: Optional[str] = None


class GeomniService:
    """
    QuickMeasure/Geomni API Integration
    Currently STUBBED - Configure credentials to enable
    """
    
    def __init__(self):
        self.config = GeomniConfig(
            api_url=os.environ.get("GEOMNI_API_URL", "https://api.geomni.ai/v1"),
            api_key=os.environ.get("GEOMNI_API_KEY"),
            client_id=os.environ.get("GEOMNI_CLIENT_ID"),
            client_secret=os.environ.get("GEOMNI_CLIENT_SECRET"),
            is_sandbox=os.environ.get("GEOMNI_SANDBOX", "true").lower() == "true"
        )
        self.is_configured = bool(self.config.api_key or (self.config.client_id and self.config.client_secret))
        self._access_token = None
        self._token_expires = None
        
        if self.is_configured:
            logger.info("Geomni/QuickMeasure API configured")
        else:
            logger.info("Geomni/QuickMeasure API not configured - running in MOCK mode")
    
    def update_config(self, config: Dict[str, Any]):
        """Update configuration from settings"""
        self.config = GeomniConfig(**config)
        self.is_configured = bool(self.config.api_key or (self.config.client_id and self.config.client_secret))
        self._access_token = None
        self._token_expires = None
    
    async def _get_access_token(self) -> str:
        """Get OAuth2 access token"""
        if not self.is_configured:
            return "mock_token"
        
        # Check if token is still valid
        if self._access_token and self._token_expires:
            if datetime.now(timezone.utc) < self._token_expires:
                return self._access_token
        
        # If we have an API key, use it directly
        if self.config.api_key:
            return self.config.api_key
        
        # Otherwise, use OAuth
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.config.api_url}/oauth/token",
                data={
                    "grant_type": "client_credentials",
                    "client_id": self.config.client_id,
                    "client_secret": self.config.client_secret,
                }
            )
            response.raise_for_status()
            data = response.json()
            self._access_token = data["access_token"]
            from datetime import timedelta
            self._token_expires = datetime.now(timezone.utc) + timedelta(seconds=data.get("expires_in", 3600) - 60)
            return self._access_token
    
    async def _request(self, method: str, endpoint: str, data: Dict = None) -> Dict:
        """Make authenticated API request"""
        if not self.is_configured:
            logger.warning(f"[MOCK] Geomni API call: {method} {endpoint}")
            return {"mock": True, "endpoint": endpoint}
        
        token = await self._get_access_token()
        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json"
        }
        
        async with httpx.AsyncClient() as client:
            if method == "GET":
                response = await client.get(f"{self.config.api_url}{endpoint}", headers=headers)
            elif method == "POST":
                response = await client.post(f"{self.config.api_url}{endpoint}", headers=headers, json=data)
            elif method == "PUT":
                response = await client.put(f"{self.config.api_url}{endpoint}", headers=headers, json=data)
            elif method == "DELETE":
                response = await client.delete(f"{self.config.api_url}{endpoint}", headers=headers)
            
            response.raise_for_status()
            return response.json()
    
    # ==================== REPORT ORDERING ====================
    
    async def order_report(
        self,
        address: str,
        city: str,
        state: str,
        zip_code: str,
        report_type: str = "standard",  # standard, premium, commercial
        contact_email: Optional[str] = None,
        callback_url: Optional[str] = None
    ) -> Dict[str, Any]:
        """Order a new roof measurement report"""
        if not self.is_configured:
            # Return mock order response
            order_id = f"QM-{datetime.now().strftime('%Y%m%d%H%M%S')}"
            return {
                "success": True,
                "mock": True,
                "order_id": order_id,
                "status": "mock_ordered",
                "estimated_delivery": "24-48 hours (MOCK)",
                "report_type": report_type,
                "pricing": {
                    "standard": 15.00,
                    "premium": 25.00,
                    "commercial": 45.00
                }[report_type],
                "message": "Report ordered (MOCK MODE - configure Geomni API credentials for real reports)"
            }
        
        payload = {
            "address": {
                "street": address,
                "city": city,
                "state": state,
                "postalCode": zip_code
            },
            "reportType": report_type,
            "deliveryEmail": contact_email,
            "callbackUrl": callback_url
        }
        
        result = await self._request("POST", "/orders", payload)
        return {
            "success": True,
            "order_id": result.get("orderId"),
            "status": result.get("status"),
            "data": result
        }
    
    async def get_report_status(self, order_id: str) -> Dict[str, Any]:
        """Check the status of a report order"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "order_id": order_id,
                "status": "processing",
                "progress": 50,
                "estimated_completion": "2 hours",
                "message": "Report status retrieved (MOCK MODE)"
            }
        
        result = await self._request("GET", f"/orders/{order_id}")
        return {"success": True, "data": result}
    
    async def get_report(self, report_id: str) -> Dict[str, Any]:
        """Get completed report data"""
        if not self.is_configured:
            # Return comprehensive mock report
            return {
                "success": True,
                "mock": True,
                "report_id": report_id,
                "report": {
                    "total_area_sqft": 2450,
                    "total_squares": 24.5,
                    "ridge_length_ft": 85,
                    "hip_length_ft": 42,
                    "valley_length_ft": 28,
                    "eave_length_ft": 156,
                    "rake_length_ft": 92,
                    "drip_edge_length_ft": 248,
                    "flashing_length_ft": 45,
                    "step_flashing_length_ft": 32,
                    "predominant_pitch": "6/12",
                    "roof_sections": [
                        {"name": "Main Roof - North", "pitch": "6/12", "area_sqft": 1200},
                        {"name": "Main Roof - South", "pitch": "6/12", "area_sqft": 1100},
                        {"name": "Garage", "pitch": "4/12", "area_sqft": 150}
                    ],
                    "waste_factor": 10.0,
                    "recommended_materials": {
                        "shingles_bundles": 82,  # 3 bundles per square + waste
                        "underlayment_rolls": 5,
                        "ridge_cap_bundles": 3,
                        "drip_edge_pieces": 25,
                        "ice_water_shield_rolls": 2
                    }
                },
                "report_url": f"https://mock-geomni.com/reports/{report_id}.pdf",
                "satellite_image_url": f"https://mock-geomni.com/images/{report_id}_satellite.jpg",
                "message": "Report retrieved (MOCK MODE)"
            }
        
        result = await self._request("GET", f"/reports/{report_id}")
        return {"success": True, "data": result}
    
    # ==================== PROPERTY LOOKUP ====================
    
    async def lookup_property(self, address: str, city: str, state: str, zip_code: str) -> Dict[str, Any]:
        """Look up property information by address"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "property": {
                    "address": address,
                    "city": city,
                    "state": state,
                    "zip_code": zip_code,
                    "parcel_id": "MOCK-12345",
                    "year_built": 1985,
                    "roof_type": "Asphalt Shingle",
                    "stories": 2,
                    "square_footage": 2400,
                    "lot_size_sqft": 10890,
                    "last_sale_date": "2018-06-15",
                    "last_sale_price": 285000
                },
                "message": "Property info retrieved (MOCK MODE)"
            }
        
        result = await self._request("GET", f"/properties?address={address}&city={city}&state={state}&zip={zip_code}")
        return {"success": True, "data": result}
    
    # ==================== IMAGERY ====================
    
    async def get_satellite_image(self, address: str, city: str, state: str, zip_code: str) -> Dict[str, Any]:
        """Get satellite/aerial imagery for a property"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "image_url": "https://via.placeholder.com/800x600?text=Satellite+Image+(MOCK)",
                "capture_date": "2024-03-15",
                "resolution": "0.5m",
                "message": "Satellite image retrieved (MOCK MODE)"
            }
        
        result = await self._request("GET", f"/imagery?address={address}&city={city}&state={state}&zip={zip_code}")
        return {"success": True, "data": result}
    
    # ==================== SERVICE STATUS ====================
    
    def get_status(self) -> Dict[str, Any]:
        """Get service configuration status"""
        return {
            "service": "QuickMeasure (Geomni)",
            "provider": "Verisk",
            "is_configured": self.is_configured,
            "is_sandbox": self.config.is_sandbox,
            "api_url": self.config.api_url,
            "status": "CONNECTED" if self.is_configured else "MOCK MODE - Configure API credentials",
            "pricing": {
                "standard_report": 15.00,
                "premium_report": 25.00,
                "commercial_report": 45.00
            },
            "capabilities": [
                "Order aerial roof measurements",
                "Retrieve completed reports",
                "Property information lookup",
                "Satellite/aerial imagery",
                "Automatic roof section detection",
                "Material quantity calculations"
            ]
        }


# Singleton instance
geomni_service = GeomniService()
