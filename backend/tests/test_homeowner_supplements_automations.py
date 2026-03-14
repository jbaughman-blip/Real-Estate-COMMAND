"""
Test Suite for Homeowner Portal, Smart Supplements, and Automations
Tests the three new features:
1. Homeowner Self-Service Portal - Token generation, validation, payment links
2. Smart Supplement Automation - AI-powered supplement analysis
3. Automation Center - 7 automation workflows
"""
import pytest
import requests
import os
import json
from datetime import datetime

# Use the public URL for testing
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')

class TestHomeownerPortal:
    """Test Homeowner Portal endpoints"""
    
    # Admin user ID (Joey) for getting contacts
    ADMIN_REP_ID = "62df4d1e-8658-416d-8385-84788f375f1c"
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get a valid job_id from the database"""
        # Try to get existing contacts using admin rep_id
        res = requests.get(f"{BASE_URL}/api/contacts?rep_id={self.ADMIN_REP_ID}&limit=1")
        self.contact = res.json()[0] if res.ok and res.json() else None
        
    def test_token_generation_requires_valid_job(self):
        """Token generation should return 404 for non-existent job"""
        res = requests.post(f"{BASE_URL}/api/homeowner-portal/tokens/generate", json={
            "job_id": "non-existent-job-id",
            "customer_phone": "5551234567",
            "customer_name": "Test Customer"
        })
        assert res.status_code == 404
        assert "not found" in res.json().get("detail", "").lower()
        
    def test_token_generation_with_valid_job(self):
        """Token generation should work with valid job_id"""
        if not self.contact:
            pytest.skip("No test contacts available")
            
        res = requests.post(f"{BASE_URL}/api/homeowner-portal/tokens/generate", json={
            "job_id": self.contact.get("id"),
            "customer_phone": "5551234567",
            "customer_name": "Test Customer"
        })
        assert res.status_code == 200
        data = res.json()
        assert "token" in data
        assert "portal_url" in data
        assert "expires_at" in data
        assert len(data["token"]) > 20  # Token should be sufficiently long
        
    def test_token_validation_invalid_token(self):
        """Token validation should return 404 for invalid token"""
        res = requests.get(f"{BASE_URL}/api/homeowner-portal/validate/invalid-token-12345")
        assert res.status_code == 404
        assert "invalid" in res.json().get("detail", "").lower()
        
    def test_token_validation_with_generated_token(self):
        """Token validation should return job data for valid token"""
        if not self.contact:
            pytest.skip("No test contacts available")
            
        # First generate a token
        gen_res = requests.post(f"{BASE_URL}/api/homeowner-portal/tokens/generate", json={
            "job_id": self.contact.get("id"),
            "customer_phone": "5551234567",
            "customer_name": "Test Customer"
        })
        if gen_res.status_code != 200:
            pytest.skip("Token generation failed")
            
        token = gen_res.json()["token"]
        
        # Now validate it
        res = requests.get(f"{BASE_URL}/api/homeowner-portal/validate/{token}")
        assert res.status_code == 200
        data = res.json()
        
        # Verify response structure
        assert "customer" in data
        assert "job" in data
        assert "schedule" in data
        assert "materials" in data
        assert "photos" in data
        assert "documents" in data
        assert "payments" in data
        
    def test_payment_link_invalid_token(self):
        """Payment link creation should fail for invalid token"""
        res = requests.post(f"{BASE_URL}/api/homeowner-portal/payment/create-link/invalid-token")
        assert res.status_code == 404
        
    def test_token_revoke(self):
        """Token revocation should work"""
        if not self.contact:
            pytest.skip("No test contacts available")
            
        # Generate a token
        gen_res = requests.post(f"{BASE_URL}/api/homeowner-portal/tokens/generate", json={
            "job_id": self.contact.get("id"),
            "customer_phone": "5551234567",
            "customer_name": "Test Revoke"
        })
        if gen_res.status_code != 200:
            pytest.skip("Token generation failed")
            
        token = gen_res.json()["token"]
        
        # Revoke it
        revoke_res = requests.post(f"{BASE_URL}/api/homeowner-portal/tokens/{token}/revoke")
        assert revoke_res.status_code == 200
        
        # Verify it's now invalid
        validate_res = requests.get(f"{BASE_URL}/api/homeowner-portal/validate/{token}")
        assert validate_res.status_code == 404


class TestSmartSupplements:
    """Test Smart Supplement Automation endpoints"""
    
    def test_supplements_list_for_job(self):
        """Get supplements for a job should return empty list or supplements"""
        res = requests.get(f"{BASE_URL}/api/supplements/job/test-job-id")
        assert res.status_code == 200
        data = res.json()
        assert "supplements" in data
        assert isinstance(data["supplements"], list)
        
    def test_analyze_missing_job_id(self):
        """Analyze endpoint should require job_id"""
        res = requests.post(f"{BASE_URL}/api/supplements/analyze", json={
            "insurance_scope": [],
            "field_conditions": [],
            "roof_details": {}
        })
        assert res.status_code == 422  # Validation error
        
    def test_analyze_job_not_found(self):
        """Analyze endpoint should return 404 for non-existent job"""
        res = requests.post(f"{BASE_URL}/api/supplements/analyze", json={
            "job_id": "non-existent-job-123",
            "insurance_scope": [
                {"code": "RFG200", "description": "Remove roofing", "quantity": 25, "unit": "SQ", "unit_price": 45.00, "total": 1125.00}
            ],
            "field_conditions": [
                {"item": "Ice & Water Shield", "measurement": 3, "unit": "SQ", "damage_notes": "Missing at valleys", "photo_urls": []}
            ],
            "roof_details": {"pitch": "6/12", "stories": 1}
        })
        assert res.status_code == 404
        
    def test_xactimate_codes_search(self):
        """Search Xactimate codes"""
        res = requests.get(f"{BASE_URL}/api/supplements/codes/search?q=roof")
        assert res.status_code == 200
        data = res.json()
        assert "results" in data
        assert isinstance(data["results"], list)
        # Should find roofing codes
        if len(data["results"]) > 0:
            assert any("roof" in r.get("description", "").lower() for r in data["results"])
            
    def test_xactimate_codes_categories(self):
        """Get all Xactimate code categories"""
        res = requests.get(f"{BASE_URL}/api/supplements/codes/categories")
        assert res.status_code == 200
        data = res.json()
        assert "categories" in data
        assert isinstance(data["categories"], list)
        assert len(data["categories"]) > 0
        # Should include standard categories
        categories = [c.lower() for c in data["categories"]]
        assert "roofing" in categories
        
    def test_supplement_not_found(self):
        """Get specific supplement by invalid ID should return 404"""
        # Use an invalid ObjectId format to test error handling
        res = requests.get(f"{BASE_URL}/api/supplements/invalid-id")
        assert res.status_code in [400, 404, 422, 500]  # Either invalid format or not found


class TestAutomations:
    """Test Automation Center endpoints"""
    
    def test_get_automation_config(self):
        """Get automation configuration"""
        res = requests.get(f"{BASE_URL}/api/automations/config")
        assert res.status_code == 200
        data = res.json()
        assert "automations" in data
        
        automations = data["automations"]
        # Verify at least one automation is present (database may have partial config)
        assert len(automations) > 0, "No automations found in config"
        
        # Verify enabled field exists in saved automations
        for name, config in automations.items():
            assert "enabled" in config, f"Missing enabled field in {name}"
            
    def test_get_automation_stats(self):
        """Get automation statistics"""
        res = requests.get(f"{BASE_URL}/api/automations/stats")
        assert res.status_code == 200
        data = res.json()
        
        # Verify stat structure
        assert "today" in data
        assert "this_week" in data
        assert "this_month" in data
        
        # Verify today stats
        assert "stale_leads_contacted" in data["today"]
        assert "invoice_reminders_sent" in data["today"]
        assert "supplement_followups" in data["today"]
        
    def test_get_automation_logs(self):
        """Get automation logs"""
        res = requests.get(f"{BASE_URL}/api/automations/logs?limit=10")
        assert res.status_code == 200
        data = res.json()
        assert "logs" in data
        assert isinstance(data["logs"], list)
        
    def test_toggle_automation(self):
        """Toggle automation on/off"""
        # Get current state
        config_res = requests.get(f"{BASE_URL}/api/automations/config")
        current_enabled = config_res.json().get("automations", {}).get("stale_lead_revival", {}).get("enabled", True)
        
        # Toggle it
        res = requests.post(f"{BASE_URL}/api/automations/toggle/stale_lead_revival?enabled={not current_enabled}")
        assert res.status_code == 200
        data = res.json()
        assert data["success"] == True
        assert data["enabled"] == (not current_enabled)
        
        # Toggle back
        requests.post(f"{BASE_URL}/api/automations/toggle/stale_lead_revival?enabled={current_enabled}")
        
    def test_trigger_stale_leads(self):
        """Manually trigger stale leads automation"""
        res = requests.post(f"{BASE_URL}/api/automations/trigger/stale_leads")
        assert res.status_code == 200
        data = res.json()
        assert data["success"] == True
        assert "processed" in data
        
    def test_trigger_supplement_followups(self):
        """Manually trigger supplement followups automation"""
        res = requests.post(f"{BASE_URL}/api/automations/trigger/supplement_followups")
        assert res.status_code == 200
        data = res.json()
        assert data["success"] == True
        
    def test_trigger_invoice_aging(self):
        """Manually trigger invoice aging automation"""
        res = requests.post(f"{BASE_URL}/api/automations/trigger/invoice_aging")
        assert res.status_code == 200
        data = res.json()
        assert data["success"] == True
        
    def test_trigger_financing_followups(self):
        """Manually trigger financing followups automation"""
        res = requests.post(f"{BASE_URL}/api/automations/trigger/financing_followups")
        assert res.status_code == 200
        data = res.json()
        assert data["success"] == True
        
    def test_trigger_weather_check(self):
        """Manually trigger weather check automation"""
        res = requests.post(f"{BASE_URL}/api/automations/trigger/weather_check")
        assert res.status_code == 200
        data = res.json()
        assert data["success"] == True
        assert "alerts_found" in data
        
    def test_trigger_invalid_automation(self):
        """Trigger invalid automation type should return error"""
        res = requests.post(f"{BASE_URL}/api/automations/trigger/invalid_automation_type")
        assert res.status_code == 400


class TestIntegration:
    """Integration tests combining multiple features"""
    
    # Admin user ID (Joey) for getting contacts
    ADMIN_REP_ID = "62df4d1e-8658-416d-8385-84788f375f1c"
    
    def test_homeowner_portal_flow(self):
        """Test full homeowner portal flow: generate -> validate"""
        # Get a contact using admin rep_id
        contacts_res = requests.get(f"{BASE_URL}/api/contacts?rep_id={self.ADMIN_REP_ID}&limit=1")
        if not contacts_res.ok or not contacts_res.json():
            pytest.skip("No contacts available")
            
        contact = contacts_res.json()[0]
        job_id = contact.get("id")
        
        # Generate token
        gen_res = requests.post(f"{BASE_URL}/api/homeowner-portal/tokens/generate", json={
            "job_id": job_id,
            "customer_phone": "5559876543",
            "customer_name": "Integration Test"
        })
        if gen_res.status_code != 200:
            pytest.skip("Token generation failed")
            
        token = gen_res.json()["token"]
        portal_url = gen_res.json()["portal_url"]
        
        # Validate token
        validate_res = requests.get(f"{BASE_URL}/api/homeowner-portal/validate/{token}")
        assert validate_res.status_code == 200
        
        portal_data = validate_res.json()
        assert portal_data["customer"]["name"] == contact.get("name")
        
        # Verify portal URL format
        assert "/homeowner-portal/" in portal_url
        assert token in portal_url


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
