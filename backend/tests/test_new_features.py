"""
Test suite for new features:
- Homeowner Portal API (token generation, validation)
- Smart Supplement Automation API (Xactimate codes search, categories)
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')


class TestSupplementsAPI:
    """Test Smart Supplement Automation API endpoints"""
    
    def test_search_xactimate_codes(self):
        """Test searching Xactimate codes"""
        response = requests.get(f"{BASE_URL}/api/supplements/codes/search?q=roof")
        assert response.status_code == 200
        data = response.json()
        assert "results" in data
        assert len(data["results"]) > 0
        # Check that results have expected fields
        for result in data["results"]:
            assert "code" in result
            assert "description" in result
            assert "unit" in result
            assert "base_price" in result
            assert "category" in result
    
    def test_search_xactimate_codes_by_category(self):
        """Test searching Xactimate codes by category"""
        response = requests.get(f"{BASE_URL}/api/supplements/codes/search?q=&category=Roofing")
        assert response.status_code == 200
        data = response.json()
        assert "results" in data
        # All results should be in Roofing category
        for result in data["results"]:
            assert result["category"] == "Roofing"
    
    def test_get_code_categories(self):
        """Test getting Xactimate code categories"""
        response = requests.get(f"{BASE_URL}/api/supplements/codes/categories")
        assert response.status_code == 200
        data = response.json()
        assert "categories" in data
        # Check expected categories exist
        categories = data["categories"]
        assert "Roofing" in categories
        assert "Ventilation" in categories
        assert "Gutters" in categories
        assert "Labor" in categories
        assert "Decking" in categories
    
    def test_search_drip_edge(self):
        """Test searching for drip edge specifically"""
        response = requests.get(f"{BASE_URL}/api/supplements/codes/search?q=drip")
        assert response.status_code == 200
        data = response.json()
        assert "results" in data
        assert len(data["results"]) >= 1
        # Should find drip edge code
        codes = [r["code"] for r in data["results"]]
        assert "RFG220" in codes
    
    def test_search_empty_query(self):
        """Test search with empty query returns all codes"""
        response = requests.get(f"{BASE_URL}/api/supplements/codes/search?q=")
        assert response.status_code == 200
        data = response.json()
        assert "results" in data
        # Should return all codes
        assert len(data["results"]) > 10


class TestHomeownerPortalAPI:
    """Test Homeowner Self-Service Portal API endpoints"""
    
    @pytest.fixture
    def contact_id(self):
        """Get a valid contact ID for testing"""
        # Get contacts for Joey
        response = requests.get(f"{BASE_URL}/api/contacts?rep_id=invoice-aging-portal")
        if response.status_code == 200:
            contacts = response.json()
            if contacts and len(contacts) > 0:
                return contacts[0]["id"]
        # Fallback to known test contact
        return "f2d41b87-1de5-4711-8aa5-75f252cfb0c5"
    
    def test_generate_portal_token(self, contact_id):
        """Test generating a homeowner portal token"""
        payload = {
            "job_id": contact_id,
            "customer_phone": "+15551234567",
            "customer_name": "Test Customer"
        }
        response = requests.post(
            f"{BASE_URL}/api/homeowner-portal/tokens/generate",
            json=payload
        )
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "portal_url" in data
        assert "expires_at" in data
        assert len(data["token"]) > 20  # Token should be a decent length
        assert "/homeowner-portal/" in data["portal_url"]
    
    def test_validate_portal_token(self, contact_id):
        """Test validating a portal token and getting job data"""
        # First generate a token
        payload = {
            "job_id": contact_id,
            "customer_phone": "+15551234567",
            "customer_name": "Test Customer"
        }
        gen_response = requests.post(
            f"{BASE_URL}/api/homeowner-portal/tokens/generate",
            json=payload
        )
        assert gen_response.status_code == 200
        token = gen_response.json()["token"]
        
        # Now validate the token
        response = requests.get(f"{BASE_URL}/api/homeowner-portal/validate/{token}")
        assert response.status_code == 200
        data = response.json()
        
        # Check expected structure
        assert "customer" in data
        assert "job" in data
        assert "schedule" in data
        assert "materials" in data
        assert "photos" in data
        assert "payments" in data
        
        # Check job data structure
        job = data["job"]
        assert "id" in job
        assert "current_stage" in job
        assert "stages" in job
        assert "total_stages" in job
    
    def test_invalid_token_validation(self):
        """Test that invalid token returns 404"""
        response = requests.get(f"{BASE_URL}/api/homeowner-portal/validate/invalid-token-abc123")
        assert response.status_code == 404
    
    def test_generate_token_invalid_job(self):
        """Test that generating token for invalid job returns 404"""
        payload = {
            "job_id": "invalid-job-id-12345",
            "customer_phone": "+15551234567",
            "customer_name": "Test"
        }
        response = requests.post(
            f"{BASE_URL}/api/homeowner-portal/tokens/generate",
            json=payload
        )
        assert response.status_code == 404


class TestRepsAPI:
    """Test basic API endpoints to ensure server is running"""
    
    def test_get_reps(self):
        """Test getting list of reps"""
        response = requests.get(f"{BASE_URL}/api/reps")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        # Check Joey exists
        joey = next((r for r in data if r["name"] == "Joey"), None)
        assert joey is not None
        assert joey["role"] == "admin"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
