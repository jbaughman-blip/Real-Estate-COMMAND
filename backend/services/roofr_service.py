"""RoofR Pay-As-You-Go Roof Measurement Service (MOCK)

This service provides a mock implementation for RoofR roof measurements.
In production, integrate with RoofR's actual API: https://roofr.com

RoofR offers:
- Instant satellite roof measurements
- Pay-per-report pricing
- API integration for automated ordering
"""
import logging
from datetime import datetime, timezone
from typing import Dict, Optional
import random

logger = logging.getLogger(__name__)

# Mock pricing configuration (RoofR actual pricing may vary)
ROOFR_PRICING = {
    "standard": 15.00,  # Standard satellite report
    "premium": 25.00,   # Premium with 3D modeling
    "express": 35.00,   # Express 30-minute delivery
}

class RoofrService:
    """Mock RoofR service for roof measurements"""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key
        self.is_mock = api_key is None
        if self.is_mock:
            logger.info("RoofR API not configured - running in MOCK mode")
    
    async def order_measurement(
        self, 
        address: str, 
        report_type: str = "standard",
        contact_id: Optional[str] = None,
        rep_id: Optional[str] = None
    ) -> Dict:
        """
        Order a roof measurement report from RoofR.
        
        Args:
            address: Property address for measurement
            report_type: Type of report (standard, premium, express)
            contact_id: Optional CRM contact ID to link
            rep_id: Sales rep who ordered
            
        Returns:
            Order confirmation with estimated delivery time
        """
        if self.is_mock:
            return self._mock_order_measurement(address, report_type, contact_id, rep_id)
        
        # TODO: Implement actual RoofR API call
        # POST https://api.roofr.com/v1/measurements
        raise NotImplementedError("RoofR API integration not yet implemented")
    
    async def get_measurement_status(self, order_id: str) -> Dict:
        """Check status of a measurement order"""
        if self.is_mock:
            return self._mock_get_status(order_id)
        
        raise NotImplementedError("RoofR API integration not yet implemented")
    
    async def get_measurement_report(self, order_id: str) -> Dict:
        """Get completed measurement report"""
        if self.is_mock:
            return self._mock_get_report(order_id)
        
        raise NotImplementedError("RoofR API integration not yet implemented")
    
    def _mock_order_measurement(
        self, 
        address: str, 
        report_type: str,
        contact_id: Optional[str],
        rep_id: Optional[str]
    ) -> Dict:
        """Generate mock measurement order"""
        order_id = f"ROOFR-{datetime.now().strftime('%Y%m%d')}-{random.randint(1000, 9999)}"
        price = ROOFR_PRICING.get(report_type, ROOFR_PRICING["standard"])
        
        # Delivery times based on report type
        delivery_hours = {
            "standard": 24,
            "premium": 24,
            "express": 0.5  # 30 minutes
        }
        
        return {
            "success": True,
            "mocked": True,
            "order": {
                "id": order_id,
                "address": address,
                "report_type": report_type,
                "price": price,
                "currency": "USD",
                "status": "processing",
                "estimated_delivery_hours": delivery_hours.get(report_type, 24),
                "ordered_at": datetime.now(timezone.utc).isoformat(),
                "contact_id": contact_id,
                "rep_id": rep_id
            },
            "message": f"[MOCK] Roof measurement ordered. In production, this would cost ${price:.2f} via RoofR Pay-As-You-Go."
        }
    
    def _mock_get_status(self, order_id: str) -> Dict:
        """Generate mock order status"""
        return {
            "success": True,
            "mocked": True,
            "order_id": order_id,
            "status": "completed",
            "message": "[MOCK] Order completed. In production, status would be fetched from RoofR."
        }
    
    def _mock_get_report(self, order_id: str) -> Dict:
        """Generate mock measurement report"""
        # Generate realistic-looking mock measurements
        roof_sq = random.randint(15, 45)  # Roofing squares
        total_sqft = roof_sq * 100
        
        return {
            "success": True,
            "mocked": True,
            "order_id": order_id,
            "report": {
                "total_area_sqft": total_sqft,
                "roofing_squares": roof_sq,
                "predominant_pitch": f"{random.choice([4, 5, 6, 7, 8])}/12",
                "ridge_length_ft": random.randint(40, 120),
                "eave_length_ft": random.randint(80, 200),
                "valley_length_ft": random.randint(20, 60),
                "hip_length_ft": random.randint(30, 80),
                "rake_length_ft": random.randint(60, 150),
                "facets_count": random.randint(4, 12),
                "waste_factor": 0.15,
                "suggested_material_sqft": int(total_sqft * 1.15),
                "complexity": random.choice(["simple", "moderate", "complex"]),
                "stories": random.choice([1, 2]),
                "generated_at": datetime.now(timezone.utc).isoformat()
            },
            "message": "[MOCK] In production, this report would come from RoofR satellite measurements."
        }


# Global service instance
_roofr_service: Optional[RoofrService] = None

def get_roofr_service() -> RoofrService:
    """Get or create RoofR service instance"""
    global _roofr_service
    if _roofr_service is None:
        import os
        api_key = os.environ.get("ROOFR_API_KEY")
        _roofr_service = RoofrService(api_key)
    return _roofr_service
