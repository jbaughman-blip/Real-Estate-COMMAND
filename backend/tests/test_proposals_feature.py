"""Digital Proposal System - Backend API Tests"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')
API = f"{BASE_URL}/api"


class TestProposalConfig:
    """Test GET /api/proposals/config endpoint"""
    
    def test_get_config_success(self):
        """Config endpoint returns packages, upgrades, and terms"""
        response = requests.get(f"{API}/proposals/config")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "packages" in data, "Config should have packages"
        assert "upgrades" in data, "Config should have upgrades"
        assert "terms" in data, "Config should have terms"
        
        # Verify 3 package tiers
        packages = data["packages"]
        assert len(packages) == 3, f"Expected 3 packages, got {len(packages)}"
        
        # Verify tier names
        tiers = [p["tier"] for p in packages]
        assert "good" in tiers, "Should have 'good' tier"
        assert "better" in tiers, "Should have 'better' tier"
        assert "best" in tiers, "Should have 'best' tier"
        print(f"✓ Config has 3 packages: {[p['name'] for p in packages]}")

    def test_package_pricing_structure(self):
        """Each package has required pricing fields"""
        response = requests.get(f"{API}/proposals/config")
        data = response.json()
        
        for pkg in data["packages"]:
            assert "id" in pkg, f"Package missing id"
            assert "name" in pkg, f"Package missing name"
            assert "price_per_sqft" in pkg, f"Package {pkg['name']} missing price_per_sqft"
            assert "features" in pkg, f"Package {pkg['name']} missing features"
            assert "warranty_years" in pkg, f"Package {pkg['name']} missing warranty_years"
            assert isinstance(pkg["price_per_sqft"], (int, float)), "price_per_sqft should be numeric"
            print(f"✓ Package '{pkg['name']}': ${pkg['price_per_sqft']}/sqft, {pkg['warranty_years']}-year warranty")


class TestProposalCRUD:
    """Test Proposal CRUD operations"""
    
    @pytest.fixture
    def test_proposal_data(self):
        return {
            "contact_id": "pytest_contact_123",
            "rep_id": "pytest_rep",
            "rep_name": "Test Rep",
            "customer_name": "PyTest Customer",
            "customer_email": "pytest@example.com",
            "customer_phone": "555-pytest",
            "customer_address": "123 PyTest St, Test City",
            "roof_sqft": 3000,
            "project_description": "Test proposal from pytest",
            "expires_days": 14
        }
    
    def test_create_proposal(self, test_proposal_data):
        """POST /api/proposals creates new proposal with access URL"""
        response = requests.post(f"{API}/proposals", json=test_proposal_data)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get("success") == True, "Response should have success=True"
        assert "proposal" in data, "Response should have proposal object"
        assert "access_url" in data, "Response should have access_url"
        
        proposal = data["proposal"]
        assert proposal["customer_name"] == test_proposal_data["customer_name"]
        assert proposal["roof_sqft"] == test_proposal_data["roof_sqft"]
        assert proposal["status"] == "draft", "New proposal should be draft status"
        assert "id" in proposal, "Proposal should have ID"
        assert "access_token" in proposal, "Proposal should have access_token"
        
        print(f"✓ Created proposal: {proposal['id'][:8]}... with access_url")
        
        # Store for cleanup
        self.created_proposal_id = proposal["id"]
        return proposal

    def test_list_proposals(self):
        """GET /api/proposals returns list of proposals"""
        response = requests.get(f"{API}/proposals")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"✓ Listed {len(data)} proposals")

    def test_get_proposal_with_token(self):
        """GET /api/proposals/{id}?token=xxx returns proposal for customer view"""
        # First create a proposal
        create_data = {
            "contact_id": "pytest_view_test",
            "rep_id": "pytest_rep",
            "rep_name": "Test Rep",
            "customer_name": "View Test Customer",
            "customer_email": "view@pytest.com",
            "customer_address": "456 View St",
            "roof_sqft": 2500
        }
        create_resp = requests.post(f"{API}/proposals", json=create_data)
        assert create_resp.status_code == 200
        
        proposal = create_resp.json()["proposal"]
        proposal_id = proposal["id"]
        token = proposal["access_token"]
        
        # Get with valid token
        get_resp = requests.get(f"{API}/proposals/{proposal_id}?token={token}")
        assert get_resp.status_code == 200, f"Expected 200, got {get_resp.status_code}"
        
        fetched = get_resp.json()
        assert fetched["customer_name"] == "View Test Customer"
        assert "access_token" not in fetched, "access_token should be hidden from customer view"
        print(f"✓ Retrieved proposal with token (access_token hidden)")
        
        # Cleanup
        requests.delete(f"{API}/proposals/{proposal_id}")

    def test_get_proposal_invalid_token(self):
        """GET /api/proposals/{id}?token=invalid returns 403"""
        # Create proposal first
        create_data = {
            "contact_id": "pytest_invalid_token",
            "rep_id": "pytest_rep",
            "rep_name": "Test Rep",
            "customer_name": "Invalid Token Test",
            "customer_address": "789 Invalid St",
            "roof_sqft": 2000
        }
        create_resp = requests.post(f"{API}/proposals", json=create_data)
        proposal_id = create_resp.json()["proposal"]["id"]
        
        # Try with wrong token
        get_resp = requests.get(f"{API}/proposals/{proposal_id}?token=wrongtoken123")
        assert get_resp.status_code == 403, f"Expected 403, got {get_resp.status_code}"
        print(f"✓ Invalid token correctly returns 403")
        
        # Cleanup
        requests.delete(f"{API}/proposals/{proposal_id}")

    def test_delete_proposal(self, test_proposal_data):
        """DELETE /api/proposals/{id} removes proposal"""
        # Create
        create_resp = requests.post(f"{API}/proposals", json=test_proposal_data)
        proposal_id = create_resp.json()["proposal"]["id"]
        
        # Delete
        delete_resp = requests.delete(f"{API}/proposals/{proposal_id}")
        assert delete_resp.status_code == 200
        assert delete_resp.json().get("success") == True
        
        # Verify deleted
        get_resp = requests.get(f"{API}/proposals/{proposal_id}?token=any")
        assert get_resp.status_code == 404
        print(f"✓ Deleted proposal {proposal_id[:8]}...")


class TestProposalSelection:
    """Test customer package/upgrade selection"""
    
    @pytest.fixture
    def proposal_with_token(self):
        """Create a test proposal and return id + token"""
        create_data = {
            "contact_id": "pytest_selection_test",
            "rep_id": "pytest_rep",
            "rep_name": "Test Rep",
            "customer_name": "Selection Test",
            "customer_address": "Selection St",
            "roof_sqft": 2000
        }
        resp = requests.post(f"{API}/proposals", json=create_data)
        proposal = resp.json()["proposal"]
        yield {"id": proposal["id"], "token": proposal["access_token"]}
        # Cleanup
        requests.delete(f"{API}/proposals/{proposal['id']}")

    def test_select_package(self, proposal_with_token):
        """POST /api/proposals/{id}/select updates selection and calculates price"""
        selection_data = {
            "selected_package_id": "pkg_better",
            "selected_upgrade_ids": ["upg_warranty"]
        }
        
        response = requests.post(
            f"{API}/proposals/{proposal_with_token['id']}/select?token={proposal_with_token['token']}",
            json=selection_data
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get("success") == True
        assert "base_price" in data
        assert "upgrades_total" in data
        assert "total_price" in data
        
        # 2000 sqft * $5.75/sqft = $11,500 for pkg_better
        # + $500 flat for upg_warranty = $12,000 total
        assert data["base_price"] == 2000 * 5.75, f"Expected base_price 11500, got {data['base_price']}"
        assert data["upgrades_total"] == 500, f"Expected upgrades_total 500, got {data['upgrades_total']}"
        assert data["total_price"] == 12000, f"Expected total_price 12000, got {data['total_price']}"
        print(f"✓ Package selection: base=${data['base_price']}, upgrades=${data['upgrades_total']}, total=${data['total_price']}")


class TestProposalSignature:
    """Test proposal signing flow"""
    
    @pytest.fixture
    def proposal_with_token(self):
        create_data = {
            "contact_id": "pytest_sign_test",
            "rep_id": "pytest_rep",
            "rep_name": "Test Rep",
            "customer_name": "Sign Test Customer",
            "customer_address": "Signing St",
            "roof_sqft": 2000
        }
        resp = requests.post(f"{API}/proposals", json=create_data)
        proposal = resp.json()["proposal"]
        yield {"id": proposal["id"], "token": proposal["access_token"]}
        requests.delete(f"{API}/proposals/{proposal['id']}")

    def test_sign_proposal(self, proposal_with_token):
        """POST /api/proposals/{id}/sign saves signature and updates status"""
        sig_data = {
            "signature_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            "signer_name": "Test Signer",
            "accepted_terms": True
        }
        
        response = requests.post(
            f"{API}/proposals/{proposal_with_token['id']}/sign?token={proposal_with_token['token']}",
            json=sig_data
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        assert response.json().get("success") == True
        print(f"✓ Proposal signed successfully")
        
        # Verify status changed to signed
        get_resp = requests.get(
            f"{API}/proposals/{proposal_with_token['id']}?token={proposal_with_token['token']}"
        )
        assert get_resp.json()["status"] == "signed"
        print(f"✓ Proposal status updated to 'signed'")

    def test_sign_requires_terms_acceptance(self, proposal_with_token):
        """Sign fails if terms not accepted"""
        sig_data = {
            "signature_data": "data:image/png;base64,test",
            "signer_name": "Test Signer",
            "accepted_terms": False
        }
        
        response = requests.post(
            f"{API}/proposals/{proposal_with_token['id']}/sign?token={proposal_with_token['token']}",
            json=sig_data
        )
        assert response.status_code == 400
        print(f"✓ Sign correctly rejected when terms not accepted")


class TestProposalSend:
    """Test proposal send functionality"""
    
    def test_send_proposal_generates_url(self):
        """POST /api/proposals/{id}/send returns proposal URL"""
        # Create proposal with email
        create_data = {
            "contact_id": "pytest_send_test",
            "rep_id": "pytest_rep",
            "rep_name": "Test Rep",
            "customer_name": "Send Test",
            "customer_email": "send@pytest.com",
            "customer_address": "Send St",
            "roof_sqft": 2000
        }
        create_resp = requests.post(f"{API}/proposals", json=create_data)
        proposal = create_resp.json()["proposal"]
        proposal_id = proposal["id"]
        
        # Send proposal
        send_resp = requests.post(f"{API}/proposals/{proposal_id}/send")
        assert send_resp.status_code == 200, f"Expected 200, got {send_resp.status_code}"
        
        data = send_resp.json()
        assert "url" in data, "Send response should have URL"
        assert proposal_id in data["url"], "URL should contain proposal ID"
        print(f"✓ Proposal send returned URL: {data['url'][:50]}...")
        
        # Verify status - after GET with token, status goes from sent→viewed (expected behavior)
        get_resp = requests.get(f"{API}/proposals/{proposal_id}?token={proposal['access_token']}")
        status = get_resp.json()["status"]
        # Status could be 'sent' or 'viewed' (viewed when accessed with token)
        assert status in ["sent", "viewed"], f"Expected 'sent' or 'viewed', got {status}"
        print(f"✓ Proposal status: '{status}' (sent→viewed on access is expected)")
        
        # Cleanup
        requests.delete(f"{API}/proposals/{proposal_id}")


class TestExistingProposal:
    """Test with the existing test proposal from main agent"""
    
    def test_existing_proposal_access(self):
        """Access the test proposal created by main agent"""
        proposal_id = "faed46d9-66c2-422b-acec-d8113b6f68f8"
        token = "ql4SThDFw85Dujgh-BgWgeAwclBs28lUUxwmxI2UNKg"
        
        response = requests.get(f"{API}/proposals/{proposal_id}?token={token}")
        
        if response.status_code == 404:
            pytest.skip("Test proposal not found in database")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert data["customer_name"] == "Test Customer"
        assert data["customer_address"] == "123 Test Street"
        assert data["roof_sqft"] == 2000
        print(f"✓ Existing test proposal accessible: {data['customer_name']}")


# Run specific tests with verbose output
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
