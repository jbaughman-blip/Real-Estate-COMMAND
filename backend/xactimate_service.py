"""
Xactimate (XactAnalysis SP) Integration Service
Verisk/Xactware API for insurance estimates

Production Setup:
1. Get API credentials from Verisk at https://www.verisk.com/insurance/capabilities/claims/xactanalysis/
2. Add to Settings page or backend/.env:
   - XACTIMATE_API_URL=https://api.xactware.com/v1
   - XACTIMATE_CLIENT_ID=your_client_id
   - XACTIMATE_CLIENT_SECRET=your_client_secret
   - XACTIMATE_SUBSCRIPTION_KEY=your_subscription_key

API Capabilities:
- Create/Read/Update estimates
- Pull pricing databases by zip code
- Sync estimates with Xactimate desktop
- Submit estimates to insurance carriers
- Retrieve claim status updates
"""

import os
import logging
import httpx
from datetime import datetime, timezone
from typing import Optional, Dict, Any, List
from pydantic import BaseModel

logger = logging.getLogger(__name__)


class XactimateConfig(BaseModel):
    """Configuration for Xactimate API"""
    api_url: str = "https://api.xactware.com/v1"
    client_id: Optional[str] = None
    client_secret: Optional[str] = None
    subscription_key: Optional[str] = None
    is_sandbox: bool = True


class XactimateLineItem(BaseModel):
    """Xactimate line item structure"""
    category: str  # RFG, PLM, EXT, etc.
    selector: str  # Line item code (e.g., RFG SHNGARC)
    description: str
    quantity: float
    unit: str  # SQ, LF, SF, EA
    unit_price: float
    total: float
    notes: Optional[str] = None


class XactimateEstimate(BaseModel):
    """Xactimate estimate structure"""
    estimate_id: Optional[str] = None
    claim_number: Optional[str] = None
    policy_number: Optional[str] = None
    insured_name: str
    property_address: str
    city: str
    state: str
    zip_code: str
    date_of_loss: Optional[str] = None
    adjuster_name: Optional[str] = None
    adjuster_email: Optional[str] = None
    line_items: List[XactimateLineItem] = []
    subtotal: float = 0
    overhead_profit: float = 0  # O&P percentage
    tax: float = 0
    total: float = 0
    status: str = "draft"  # draft, submitted, approved, rejected
    carrier_id: Optional[str] = None
    carrier_name: Optional[str] = None


class XactimateService:
    """
    Xactimate (XactAnalysis SP) API Integration
    Currently STUBBED - Configure credentials to enable
    """
    
    def __init__(self):
        self.config = XactimateConfig(
            api_url=os.environ.get("XACTIMATE_API_URL", "https://api.xactware.com/v1"),
            client_id=os.environ.get("XACTIMATE_CLIENT_ID"),
            client_secret=os.environ.get("XACTIMATE_CLIENT_SECRET"),
            subscription_key=os.environ.get("XACTIMATE_SUBSCRIPTION_KEY"),
            is_sandbox=os.environ.get("XACTIMATE_SANDBOX", "true").lower() == "true"
        )
        self.is_configured = all([
            self.config.client_id,
            self.config.client_secret,
            self.config.subscription_key
        ])
        self._access_token = None
        self._token_expires = None
        
        if self.is_configured:
            logger.info("Xactimate API configured")
        else:
            logger.info("Xactimate API not configured - running in MOCK mode")
    
    def update_config(self, config: Dict[str, Any]):
        """Update configuration from settings"""
        self.config = XactimateConfig(**config)
        self.is_configured = all([
            self.config.client_id,
            self.config.client_secret,
            self.config.subscription_key
        ])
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
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.config.api_url}/oauth/token",
                data={
                    "grant_type": "client_credentials",
                    "client_id": self.config.client_id,
                    "client_secret": self.config.client_secret,
                },
                headers={
                    "Ocp-Apim-Subscription-Key": self.config.subscription_key
                }
            )
            response.raise_for_status()
            data = response.json()
            self._access_token = data["access_token"]
            # Token typically expires in 1 hour
            from datetime import timedelta
            self._token_expires = datetime.now(timezone.utc) + timedelta(seconds=data.get("expires_in", 3600) - 60)
            return self._access_token
    
    async def _request(self, method: str, endpoint: str, data: Dict = None) -> Dict:
        """Make authenticated API request"""
        if not self.is_configured:
            logger.warning(f"[MOCK] Xactimate API call: {method} {endpoint}")
            return {"mock": True, "endpoint": endpoint}
        
        token = await self._get_access_token()
        headers = {
            "Authorization": f"Bearer {token}",
            "Ocp-Apim-Subscription-Key": self.config.subscription_key,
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
    
    # ==================== ESTIMATES ====================
    
    async def create_estimate(self, estimate: XactimateEstimate) -> Dict[str, Any]:
        """Create a new estimate in Xactimate"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "estimate_id": f"MOCK-{datetime.now().strftime('%Y%m%d%H%M%S')}",
                "message": "Estimate created (MOCK MODE - configure Xactimate API credentials)"
            }
        
        payload = {
            "claimNumber": estimate.claim_number,
            "policyNumber": estimate.policy_number,
            "insuredInfo": {
                "name": estimate.insured_name,
                "propertyAddress": {
                    "street": estimate.property_address,
                    "city": estimate.city,
                    "state": estimate.state,
                    "zipCode": estimate.zip_code
                }
            },
            "dateOfLoss": estimate.date_of_loss,
            "lineItems": [
                {
                    "category": item.category,
                    "selector": item.selector,
                    "description": item.description,
                    "quantity": item.quantity,
                    "unit": item.unit
                }
                for item in estimate.line_items
            ]
        }
        
        result = await self._request("POST", "/estimates", payload)
        return {"success": True, "estimate_id": result.get("estimateId"), "data": result}
    
    async def get_estimate(self, estimate_id: str) -> Dict[str, Any]:
        """Get estimate details"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "estimate_id": estimate_id,
                "status": "mock_pending",
                "message": "Estimate retrieved (MOCK MODE)"
            }
        
        result = await self._request("GET", f"/estimates/{estimate_id}")
        return {"success": True, "data": result}
    
    async def update_estimate(self, estimate_id: str, updates: Dict) -> Dict[str, Any]:
        """Update an existing estimate"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "estimate_id": estimate_id,
                "message": "Estimate updated (MOCK MODE)"
            }
        
        result = await self._request("PUT", f"/estimates/{estimate_id}", updates)
        return {"success": True, "data": result}
    
    async def sync_estimate(self, estimate_id: str, direction: str = "both") -> Dict[str, Any]:
        """Sync estimate with Xactimate desktop/cloud"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "estimate_id": estimate_id,
                "sync_direction": direction,
                "message": "Sync initiated (MOCK MODE)"
            }
        
        result = await self._request("POST", f"/estimates/{estimate_id}/sync", {"direction": direction})
        return {"success": True, "data": result}
    
    # ==================== PRICING DATABASE ====================
    
    async def get_pricing_by_zip(self, zip_code: str, category: str = "RFG") -> Dict[str, Any]:
        """Get pricing database for a specific zip code"""
        if not self.is_configured:
            # Return mock roofing pricing data
            return {
                "success": True,
                "mock": True,
                "zip_code": zip_code,
                "category": category,
                "price_list_date": datetime.now().strftime("%Y-%m-%d"),
                "items": [
                    {"selector": "RFG SHNGARC", "description": "Architectural Shingles", "unit": "SQ", "price": 145.00},
                    {"selector": "RFG SHNGDES", "description": "Designer Shingles", "unit": "SQ", "price": 225.00},
                    {"selector": "RFG FELT", "description": "Felt Underlayment 15#", "unit": "SQ", "price": 12.50},
                    {"selector": "RFG SYNTH", "description": "Synthetic Underlayment", "unit": "SQ", "price": 45.00},
                    {"selector": "RFG ICE", "description": "Ice & Water Shield", "unit": "SQ", "price": 85.00},
                    {"selector": "RFG RIDGE", "description": "Ridge Cap", "unit": "LF", "price": 4.50},
                    {"selector": "RFG DRIP", "description": "Drip Edge", "unit": "LF", "price": 1.85},
                ],
                "message": "Pricing retrieved (MOCK MODE - configure for live pricing)"
            }
        
        result = await self._request("GET", f"/pricing?zipCode={zip_code}&category={category}")
        return {"success": True, "data": result}
    
    # ==================== INSURANCE SUBMISSION ====================
    
    async def submit_to_carrier(self, estimate_id: str, carrier_id: str) -> Dict[str, Any]:
        """Submit estimate to insurance carrier"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "estimate_id": estimate_id,
                "carrier_id": carrier_id,
                "submission_id": f"SUB-{datetime.now().strftime('%Y%m%d%H%M%S')}",
                "status": "mock_submitted",
                "message": "Estimate submitted to carrier (MOCK MODE)"
            }
        
        result = await self._request("POST", f"/estimates/{estimate_id}/submit", {"carrierId": carrier_id})
        return {"success": True, "data": result}
    
    async def get_claim_status(self, claim_number: str) -> Dict[str, Any]:
        """Get claim status from carrier"""
        if not self.is_configured:
            return {
                "success": True,
                "mock": True,
                "claim_number": claim_number,
                "status": "pending_review",
                "last_updated": datetime.now().isoformat(),
                "message": "Claim status retrieved (MOCK MODE)"
            }
        
        result = await self._request("GET", f"/claims/{claim_number}/status")
        return {"success": True, "data": result}
    
    # ==================== SERVICE STATUS ====================
    
    def get_status(self) -> Dict[str, Any]:
        """Get service configuration status"""
        return {
            "service": "Xactimate (XactAnalysis SP)",
            "provider": "Verisk/Xactware",
            "is_configured": self.is_configured,
            "is_sandbox": self.config.is_sandbox,
            "api_url": self.config.api_url,
            "status": "CONNECTED" if self.is_configured else "MOCK MODE - Configure API credentials",
            "capabilities": [
                "Create/Read/Update estimates",
                "Pull pricing databases by zip code",
                "Sync with Xactimate desktop",
                "Submit to insurance carriers",
                "Track claim status"
            ]
        }


# Singleton instance
xactimate_service = XactimateService()
