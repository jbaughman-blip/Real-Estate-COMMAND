"""
Phase 7 Testing - Firestone Restorations Sales Team App
Tests for: Login, CRM Pipeline, Material Ordering, Packages, Proposals, Photo Documentation
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com').rstrip('/')


class TestAuthEndpoints:
    """Test authentication endpoints"""
    
    def test_login_joey_admin(self):
        """Test admin login with Joey PIN 0000"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert data["rep"]["name"] == "Joey"
        assert data["rep"]["role"] == "admin"
        print(f"Admin login successful: {data['rep']['name']} ({data['rep']['role']})")
        return data["rep"]["id"]
    
    def test_login_jake_rep(self):
        """Test sales rep login with Jake Justice PIN 1234"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert data["rep"]["name"] == "Jake Justice"
        assert data["rep"]["role"] == "rep"
        print(f"Rep login successful: {data['rep']['name']} ({data['rep']['role']})")
    
    def test_login_invalid_credentials(self):
        """Test login with invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "InvalidUser",
            "pin": "9999"
        })
        assert response.status_code == 401
    
    def test_get_all_reps(self):
        """Test getting all reps list"""
        response = requests.get(f"{BASE_URL}/api/auth/reps")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 7  # Should have at least 7 reps
        print(f"Found {len(data)} sales reps")


class TestCRMContacts:
    """Test CRM contact endpoints"""
    
    @pytest.fixture
    def rep_id(self):
        """Get rep ID from login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        return response.json()["rep"]["id"]
    
    def test_get_contacts(self, rep_id):
        """Test getting contacts list"""
        response = requests.get(f"{BASE_URL}/api/contacts?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} contacts for rep")
    
    def test_create_contact(self, rep_id):
        """Test creating a new contact"""
        contact_data = {
            "rep_id": rep_id,
            "name": "TEST_John Smith",
            "address": "123 Test Street",
            "city": "Medina",
            "state": "OH",
            "zip_code": "44256",
            "phone": "(330) 555-1234",
            "email": "test@example.com",
            "status": "lead",
            "visibility": "personal",
            "track": "retail"
        }
        response = requests.post(f"{BASE_URL}/api/contacts", json=contact_data)
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert "contact" in data
        print(f"Created contact: {data['contact']['name']}")
        return data["contact"]["id"]
    
    def test_update_contact_status(self, rep_id):
        """Test updating contact status"""
        # First create a contact
        contact_data = {
            "rep_id": rep_id,
            "name": "TEST_Status Update",
            "address": "456 Test Ave",
            "status": "lead"
        }
        create_resp = requests.post(f"{BASE_URL}/api/contacts", json=contact_data)
        contact_id = create_resp.json()["contact"]["id"]
        
        # Update status
        update_resp = requests.put(f"{BASE_URL}/api/contacts/{contact_id}", json={
            "status": "inspection_scheduled"
        })
        assert update_resp.status_code == 200
        
        # Verify update
        get_resp = requests.get(f"{BASE_URL}/api/contacts/{contact_id}")
        assert get_resp.json()["status"] == "inspection_scheduled"
        print("Contact status updated successfully")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/contacts/{contact_id}")
    
    def test_contact_track_insurance(self, rep_id):
        """Test creating insurance track contact (track derived from insurance_company)"""
        contact_data = {
            "rep_id": rep_id,
            "name": "TEST_Insurance Contact",
            "address": "789 Insurance Blvd",
            "insurance_company": "State Farm",
            "claim_number": "CLM-123456",
            "status": "lead"
        }
        response = requests.post(f"{BASE_URL}/api/contacts", json=contact_data)
        assert response.status_code == 200
        data = response.json()
        # Track is derived from insurance_company in frontend - backend doesn't store track field
        assert data["contact"]["insurance_company"] == "State Farm"
        print(f"Created insurance contact: {data['contact']['name']} - Insurance: {data['contact']['insurance_company']}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/contacts/{data['contact']['id']}")


class TestMaterialOrdering:
    """Test material ordering endpoints"""
    
    @pytest.fixture
    def rep_id(self):
        """Get rep ID from login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        return response.json()["rep"]["id"]
    
    def test_get_catalog(self):
        """Test getting material catalog"""
        response = requests.get(f"{BASE_URL}/api/materials/catalog")
        assert response.status_code == 200
        data = response.json()
        assert "products" in data
        assert len(data["products"]) > 0
        print(f"Catalog has {len(data['products'])} products")
        
        # Check suppliers
        suppliers = set(p["supplier"] for p in data["products"])
        assert "ABC Supply" in suppliers or "SRS Distribution" in suppliers
        print(f"Suppliers: {suppliers}")
    
    def test_get_orders(self, rep_id):
        """Test getting material orders"""
        response = requests.get(f"{BASE_URL}/api/materials/orders?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} material orders")
    
    def test_create_order(self, rep_id):
        """Test creating a material order"""
        order_data = {
            "rep_id": rep_id,
            "supplier": "ABC Supply",
            "items": [
                {
                    "id": "test-item-1",
                    "name": "GAF Timberline HDZ Charcoal",
                    "sku": "TL-HDZ-CHAR",
                    "quantity": 10,
                    "price": 42.50,
                    "unit": "bundle"
                }
            ],
            "delivery_address": "123 Job Site St",
            "notes": "Test order"
        }
        response = requests.post(f"{BASE_URL}/api/materials/orders", json=order_data)
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print(f"Created order: {data['order']['order_number']}")


class TestPackages:
    """Test Good-Better-Best packages endpoints"""
    
    def test_get_packages(self):
        """Test getting package tiers"""
        response = requests.get(f"{BASE_URL}/api/packages")
        assert response.status_code == 200
        data = response.json()
        
        # Should have good, better, best
        assert "good" in data
        assert "better" in data
        assert "best" in data
        
        # Check package structure
        for tier in ["good", "better", "best"]:
            pkg = data[tier]
            assert "name" in pkg
            assert "base_price_per_sq" in pkg
            assert "warranty" in pkg
            assert "features" in pkg
            print(f"{tier.upper()}: ${pkg['base_price_per_sq']}/sq - {pkg['warranty']}")
    
    def test_calculate_price(self):
        """Test package price calculator"""
        calc_data = {
            "package_type": "better",
            "squares": 25,
            "addons": [
                {"type": "gutters", "quantity": 150}
            ]
        }
        response = requests.post(f"{BASE_URL}/api/packages/calculate", json=calc_data)
        assert response.status_code == 200
        data = response.json()
        
        assert "base_price" in data
        assert "subtotal" in data
        assert "tax" in data
        assert "total" in data
        assert "package" in data
        
        print(f"Package calculation: Base ${data['base_price']}, Total ${data['total']}")


class TestProposals:
    """Test proposals endpoints"""
    
    @pytest.fixture
    def rep_id(self):
        """Get rep ID from login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        return response.json()["rep"]["id"]
    
    def test_get_proposals(self, rep_id):
        """Test getting proposals list"""
        response = requests.get(f"{BASE_URL}/api/proposals?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} proposals")
    
    def test_create_proposal(self, rep_id):
        """Test creating a proposal"""
        # First create a contact
        contact_data = {
            "rep_id": rep_id,
            "name": "TEST_Proposal Customer",
            "address": "123 Proposal St"
        }
        contact_resp = requests.post(f"{BASE_URL}/api/contacts", json=contact_data)
        contact_id = contact_resp.json()["contact"]["id"]
        
        # Create proposal
        proposal_data = {
            "rep_id": rep_id,
            "contact_id": contact_id,
            "package_type": "better",
            "line_items": [
                {"description": "Better Package - 25 squares", "price": 11250},
                {"description": "Gutter Replacement", "price": 1500}
            ],
            "tax_rate": 7.25,
            "notes": "Test proposal"
        }
        response = requests.post(f"{BASE_URL}/api/proposals", json=proposal_data)
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert "proposal" in data
        print(f"Created proposal: {data['proposal']['proposal_number']}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/contacts/{contact_id}")


class TestPhotoDocumentation:
    """Test photo documentation endpoints"""
    
    @pytest.fixture
    def rep_id(self):
        """Get rep ID from login"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        return response.json()["rep"]["id"]
    
    def test_get_photos(self, rep_id):
        """Test getting photos list"""
        response = requests.get(f"{BASE_URL}/api/photos?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} photos")
    
    def test_get_projects(self, rep_id):
        """Test getting projects list"""
        response = requests.get(f"{BASE_URL}/api/photos/projects?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} projects")
    
    def test_get_photo_reports(self, rep_id):
        """Test getting photo reports"""
        response = requests.get(f"{BASE_URL}/api/photo-reports?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} photo reports")


class TestSidebarNavigation:
    """Test sidebar navigation groups"""
    
    def test_api_root(self):
        """Test API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "Firestone" in data["message"]
        print(f"API: {data['message']} v{data['version']}")
    
    def test_gaf_shingles(self):
        """Test GAF shingles endpoint (RESOURCES group)"""
        response = requests.get(f"{BASE_URL}/api/gaf/shingles")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        print(f"Found {len(data)} GAF shingle products")
    
    def test_social_posts(self):
        """Test social posts endpoint (RESOURCES group)"""
        response = requests.get(f"{BASE_URL}/api/social-posts")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        print(f"Found {len(data)} social post templates")
    
    def test_schedule(self):
        """Test schedule endpoint (PROJECT MGMT group)"""
        response = requests.get(f"{BASE_URL}/api/schedule")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} schedule items")
    
    def test_goals(self):
        """Test goals endpoint (SALES group)"""
        response = requests.get(f"{BASE_URL}/api/goals")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Found {len(data)} goals")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
