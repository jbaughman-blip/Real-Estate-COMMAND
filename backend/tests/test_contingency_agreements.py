"""Tests for Digital Contingency Agreement feature"""
import pytest
import requests
import os
import uuid
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data
TEST_CONTACT_ID = f"TEST_CONTINGENCY_{uuid.uuid4().hex[:8]}"
TEST_REP_ID = f"TEST_REP_{uuid.uuid4().hex[:8]}"

class TestContingencyAgreementAPIs:
    """Test suite for Contingency Agreement API endpoints"""
    
    created_agreement_id = None
    created_token = None
    
    # ===== POST /api/contingency-agreements =====
    def test_01_create_agreement_success(self):
        """Test creating a new contingency agreement"""
        payload = {
            "contact_id": TEST_CONTACT_ID,
            "rep_id": TEST_REP_ID,
            "rep_name": "Joey Test",
            "homeowner_name": "TEST_John Smith",
            "property_address": "123 Test Ave, Columbus, OH 43215",
            "homeowner_phone": "+16145551234",
            "homeowner_email": "test@test.com",
            "insurance_company": "State Farm",
            "policy_number": "POL-TEST-001",
            "claim_number": "CLM-TEST-001",
            "date_of_loss": "2025-12-01",
            "cancellation_fee": 500
        }
        
        response = requests.post(f"{BASE_URL}/api/contingency-agreements", json=payload)
        
        # Status code check
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Data validation
        data = response.json()
        assert data["success"] == True
        assert "agreement" in data
        assert "signing_url" in data
        assert "full_signing_url" in data
        
        agreement = data["agreement"]
        assert agreement["contact_id"] == TEST_CONTACT_ID
        assert agreement["homeowner_name"] == "TEST_John Smith"
        assert agreement["insurance_company"] == "State Farm"
        assert agreement["status"] == "sent"
        assert "token" in agreement
        assert "id" in agreement
        assert "agreement_text" in agreement  # Full agreement text
        
        # Store for later tests
        TestContingencyAgreementAPIs.created_agreement_id = agreement["id"]
        TestContingencyAgreementAPIs.created_token = agreement["token"]
        
        print(f"✓ Created agreement: {agreement['id']}")
        print(f"✓ Token: {agreement['token'][:20]}...")
        print(f"✓ Signing URL: {data['signing_url']}")
    
    def test_02_create_agreement_with_missing_fields(self):
        """Test creating agreement with missing required fields"""
        payload = {
            "contact_id": TEST_CONTACT_ID,
            "rep_id": TEST_REP_ID,
            # Missing required fields
        }
        
        response = requests.post(f"{BASE_URL}/api/contingency-agreements", json=payload)
        
        # Should fail with validation error
        assert response.status_code == 422, f"Expected 422 for missing fields, got {response.status_code}"
        print("✓ Correctly rejected incomplete payload")
    
    # ===== GET /api/contingency-agreements/contact/{id} =====
    def test_03_get_agreements_for_contact(self):
        """Test getting all agreements for a contact"""
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/contact/{TEST_CONTACT_ID}")
        
        assert response.status_code == 200
        
        data = response.json()
        assert "agreements" in data
        assert isinstance(data["agreements"], list)
        assert len(data["agreements"]) >= 1
        
        # Find our created agreement
        found = False
        for agreement in data["agreements"]:
            if agreement["id"] == TestContingencyAgreementAPIs.created_agreement_id:
                found = True
                assert agreement["status"] == "sent"
                assert agreement["homeowner_name"] == "TEST_John Smith"
                break
        
        assert found, "Created agreement not found in contact's agreements"
        print(f"✓ Found {len(data['agreements'])} agreement(s) for contact")
    
    def test_04_get_agreements_for_nonexistent_contact(self):
        """Test getting agreements for a non-existent contact"""
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/contact/nonexistent-contact-xxx")
        
        assert response.status_code == 200
        
        data = response.json()
        assert "agreements" in data
        assert data["agreements"] == []  # Empty list
        print("✓ Returns empty list for non-existent contact")
    
    # ===== GET /api/contingency-agreements/by-token/{token} =====
    def test_05_get_agreement_by_token(self):
        """Test getting agreement by signing token (public signing page)"""
        token = TestContingencyAgreementAPIs.created_token
        
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/by-token/{token}")
        
        assert response.status_code == 200
        
        data = response.json()
        assert data["homeowner_name"] == "TEST_John Smith"
        assert data["insurance_company"] == "State Farm"
        assert data["property_address"] == "123 Test Ave, Columbus, OH 43215"
        assert data["status"] == "viewed"  # Status changes to viewed on first access
        assert "agreement_text" in data
        print("✓ Retrieved agreement by token and status changed to 'viewed'")
    
    def test_06_get_agreement_by_invalid_token(self):
        """Test getting agreement with invalid token"""
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/by-token/invalid-token-xxx")
        
        assert response.status_code == 404
        print("✓ Returns 404 for invalid token")
    
    # ===== GET /api/contingency-agreements/{id} =====
    def test_07_get_agreement_by_id(self):
        """Test getting specific agreement by ID"""
        agreement_id = TestContingencyAgreementAPIs.created_agreement_id
        
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/{agreement_id}")
        
        assert response.status_code == 200
        
        data = response.json()
        assert data["id"] == agreement_id
        assert data["homeowner_name"] == "TEST_John Smith"
        print(f"✓ Retrieved agreement by ID: {agreement_id[:8]}...")
    
    def test_08_get_agreement_by_invalid_id(self):
        """Test getting agreement with invalid ID"""
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/invalid-id-xxx")
        
        assert response.status_code == 404
        print("✓ Returns 404 for invalid agreement ID")
    
    # ===== POST /api/contingency-agreements/{id}/resend =====
    def test_09_resend_agreement(self):
        """Test resending agreement with new token"""
        agreement_id = TestContingencyAgreementAPIs.created_agreement_id
        old_token = TestContingencyAgreementAPIs.created_token
        
        response = requests.post(f"{BASE_URL}/api/contingency-agreements/{agreement_id}/resend")
        
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        assert "token" in data
        assert data["token"] != old_token  # New token generated
        assert "signing_url" in data
        
        # Update stored token
        TestContingencyAgreementAPIs.created_token = data["token"]
        print(f"✓ Resent agreement with new token: {data['token'][:20]}...")
    
    # ===== POST /api/contingency-agreements/by-token/{token}/sign =====
    def test_10_sign_agreement_missing_checkboxes(self):
        """Test signing agreement without all checkboxes checked"""
        token = TestContingencyAgreementAPIs.created_token
        
        payload = {
            "signer_name": "John Smith",
            "checkbox_read_agreement": True,
            "checkbox_cancellation_right": False,  # Missing
            "checkbox_authorize_representation": True
        }
        
        response = requests.post(f"{BASE_URL}/api/contingency-agreements/by-token/{token}/sign", json=payload)
        
        assert response.status_code == 400
        data = response.json()
        assert "checkboxes" in data.get("detail", "").lower()
        print("✓ Correctly rejected signature with missing checkboxes")
    
    def test_11_sign_agreement_success(self):
        """Test successfully signing agreement"""
        token = TestContingencyAgreementAPIs.created_token
        
        payload = {
            "signer_name": "John Smith TEST",
            "checkbox_read_agreement": True,
            "checkbox_cancellation_right": True,
            "checkbox_authorize_representation": True
        }
        
        response = requests.post(f"{BASE_URL}/api/contingency-agreements/by-token/{token}/sign", json=payload)
        
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        assert data["signer_name"] == "John Smith TEST"
        assert "cancellation_deadline" in data
        assert "signature_date" in data
        print(f"✓ Agreement signed by: {data['signer_name']}")
        print(f"✓ Cancellation deadline: {data['cancellation_deadline']}")
    
    def test_12_sign_already_signed_agreement(self):
        """Test signing an already signed agreement"""
        token = TestContingencyAgreementAPIs.created_token
        
        payload = {
            "signer_name": "Another Person",
            "checkbox_read_agreement": True,
            "checkbox_cancellation_right": True,
            "checkbox_authorize_representation": True
        }
        
        response = requests.post(f"{BASE_URL}/api/contingency-agreements/by-token/{token}/sign", json=payload)
        
        assert response.status_code == 400
        print("✓ Correctly rejected re-signing of already signed agreement")
    
    def test_13_verify_signed_agreement_status(self):
        """Test that signed agreement has correct status"""
        agreement_id = TestContingencyAgreementAPIs.created_agreement_id
        
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/{agreement_id}")
        
        assert response.status_code == 200
        
        data = response.json()
        assert data["status"] == "signed"
        assert data["signer_name"] == "John Smith TEST"
        assert data["signed_at"] is not None
        assert data["cancellation_deadline"] is not None
        assert data["checkboxes"]["read_agreement"] == True
        assert data["checkboxes"]["cancellation_right"] == True
        assert data["checkboxes"]["authorize_representation"] == True
        print("✓ Agreement status verified as 'signed' with all checkboxes")
    
    # ===== PUT /api/contingency-agreements/{id}/void =====
    def test_14_void_signed_agreement_should_fail(self):
        """Test voiding a signed agreement (should fail)"""
        agreement_id = TestContingencyAgreementAPIs.created_agreement_id
        
        response = requests.put(f"{BASE_URL}/api/contingency-agreements/{agreement_id}/void")
        
        assert response.status_code == 400
        print("✓ Correctly prevented voiding of signed agreement")
    
    def test_15_void_unsigned_agreement(self):
        """Test voiding an unsigned agreement"""
        # Create a new agreement to void
        payload = {
            "contact_id": TEST_CONTACT_ID,
            "rep_id": TEST_REP_ID,
            "rep_name": "Joey Test",
            "homeowner_name": "TEST_Void Test",
            "property_address": "456 Void St, Columbus, OH 43215",
            "homeowner_phone": "+16145559999",
            "homeowner_email": "void@test.com",
            "insurance_company": "Allstate",
            "policy_number": "POL-VOID-001",
            "claim_number": "CLM-VOID-001",
            "date_of_loss": "2025-11-01",
            "cancellation_fee": 500
        }
        
        create_response = requests.post(f"{BASE_URL}/api/contingency-agreements", json=payload)
        assert create_response.status_code == 200
        new_agreement_id = create_response.json()["agreement"]["id"]
        
        # Now void it
        void_response = requests.put(f"{BASE_URL}/api/contingency-agreements/{new_agreement_id}/void")
        
        assert void_response.status_code == 200
        data = void_response.json()
        assert data["success"] == True
        
        # Verify status
        get_response = requests.get(f"{BASE_URL}/api/contingency-agreements/{new_agreement_id}")
        assert get_response.json()["status"] == "voided"
        print(f"✓ Successfully voided agreement: {new_agreement_id[:8]}...")
    
    # ===== GET /api/contingency-agreements/rep/{rep_id} =====
    def test_16_get_agreements_for_rep(self):
        """Test getting all agreements for a rep"""
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/rep/{TEST_REP_ID}")
        
        assert response.status_code == 200
        
        data = response.json()
        assert "agreements" in data
        assert isinstance(data["agreements"], list)
        assert len(data["agreements"]) >= 1
        print(f"✓ Found {len(data['agreements'])} agreement(s) for rep")
    
    def test_17_get_agreements_for_rep_with_status_filter(self):
        """Test getting agreements for rep filtered by status"""
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/rep/{TEST_REP_ID}?status=signed")
        
        assert response.status_code == 200
        
        data = response.json()
        assert "agreements" in data
        # All returned agreements should be signed
        for agreement in data["agreements"]:
            assert agreement["status"] == "signed"
        print(f"✓ Status filter working, found {len(data['agreements'])} signed agreement(s)")
    
    def test_18_public_signing_page_shows_signed_status(self):
        """Test public signing page shows signed status for signed agreement"""
        token = TestContingencyAgreementAPIs.created_token
        
        response = requests.get(f"{BASE_URL}/api/contingency-agreements/by-token/{token}")
        
        assert response.status_code == 200
        
        data = response.json()
        assert data["status"] == "signed"
        assert "message" in data
        print("✓ Public page correctly shows signed status")


# ===== Cleanup after tests =====
@pytest.fixture(scope="module", autouse=True)
def cleanup():
    """Cleanup test data after all tests complete"""
    yield
    # Note: In a real scenario, we'd delete TEST_ prefixed data
    print("\n--- Test cleanup complete ---")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
