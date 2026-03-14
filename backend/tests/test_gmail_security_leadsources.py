"""
Test Suite for Gmail Integration, Lead Carousel, and Security Features
Tests: 
- Gmail OAuth auth-url endpoint
- Gmail status endpoint 
- Lead Sources (carousel vs self-generated)
- Custom lead source creation
- Lead update/edit endpoint
- Security endpoints (users, audit-logs)
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestGmailIntegration:
    """Gmail OAuth and connection tests"""
    
    def test_gmail_auth_url_returns_valid_google_oauth_url(self):
        """Gmail auth-url endpoint should return valid Google OAuth URL"""
        # Use a test rep ID
        test_rep_id = "test-rep-001"
        response = requests.get(f"{BASE_URL}/api/gmail/auth-url/{test_rep_id}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Should have auth_url field
        assert "auth_url" in data, "Response should contain 'auth_url' field"
        
        # If auth_url is not None, it should contain accounts.google.com
        if data.get("auth_url"):
            assert "accounts.google.com" in data["auth_url"], "Auth URL should contain accounts.google.com"
            assert "oauth2" in data["auth_url"].lower(), "Auth URL should be an OAuth endpoint"
            print(f"PASS: Gmail auth URL is valid: {data['auth_url'][:80]}...")
        else:
            # If no auth URL, should have setup_required or message
            assert data.get("setup_required") or data.get("message"), "Should indicate setup is required"
            print(f"PASS: Gmail integration not configured - message: {data.get('message', 'setup required')}")
    
    def test_gmail_status_for_existing_rep(self):
        """Gmail status endpoint should return connection status for reps"""
        # Get an existing rep ID from the database
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        assert reps_response.status_code == 200, "Failed to get reps list"
        reps = reps_response.json()
        
        if len(reps) > 0:
            rep_id = reps[0].get("id")
            response = requests.get(f"{BASE_URL}/api/gmail/status/{rep_id}")
            
            assert response.status_code == 200, f"Expected 200, got {response.status_code}"
            data = response.json()
            
            # Should have connected field
            assert "connected" in data, "Response should contain 'connected' field"
            assert isinstance(data["connected"], bool), "'connected' should be a boolean"
            print(f"PASS: Gmail status for rep {rep_id}: connected={data['connected']}, email={data.get('email', 'N/A')}")
        else:
            pytest.skip("No reps available for testing")
    
    def test_gmail_status_for_nonexistent_rep(self):
        """Gmail status endpoint should return 404 for nonexistent rep"""
        response = requests.get(f"{BASE_URL}/api/gmail/status/nonexistent-rep-xyz")
        
        assert response.status_code == 404, f"Expected 404 for nonexistent rep, got {response.status_code}"
        print("PASS: Gmail status returns 404 for nonexistent rep")


class TestLeadCarouselSources:
    """Lead sources management tests"""
    
    def test_get_lead_sources_returns_carousel_and_self_generated(self):
        """Lead sources endpoint should return carousel vs self-generated sources"""
        response = requests.get(f"{BASE_URL}/api/lead-carousel/sources")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Should have both carousel and self-generated sources
        assert "carousel_sources" in data, "Response should contain 'carousel_sources'"
        assert "self_generated_sources" in data, "Response should contain 'self_generated_sources'"
        assert "custom_sources" in data, "Response should contain 'custom_sources'"
        
        # Carousel sources should include expected items
        carousel = data["carousel_sources"]
        assert isinstance(carousel, list), "'carousel_sources' should be a list"
        expected_carousel = ["quickquote", "triple_dialer", "website", "social_ads", "facebook", "google"]
        for expected in expected_carousel:
            assert expected in carousel, f"'{expected}' should be in carousel sources"
        
        # Self-generated sources should include expected items
        self_gen = data["self_generated_sources"]
        assert isinstance(self_gen, list), "'self_generated_sources' should be a list"
        expected_self = ["knock", "referral", "direct_mail"]
        for expected in expected_self:
            assert expected in self_gen, f"'{expected}' should be in self-generated sources"
        
        print(f"PASS: Lead sources returned correctly - Carousel: {len(carousel)}, Self-gen: {len(self_gen)}, Custom: {len(data['custom_sources'])}")
    
    def test_create_custom_lead_source(self):
        """Should be able to create a custom lead source via API"""
        import time
        unique_key = f"test_source_{int(time.time())}"
        
        payload = {
            "name": "Test Custom Source",
            "key": unique_key,
            "is_carousel": True
        }
        
        response = requests.post(f"{BASE_URL}/api/lead-carousel/sources", json=payload)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        assert data.get("success") == True, "Should return success=True"
        assert data.get("source", {}).get("key") == unique_key, "Should return created source with key"
        
        print(f"PASS: Custom lead source created: {unique_key}")
        
        # Clean up - delete the test source
        delete_response = requests.delete(f"{BASE_URL}/api/lead-carousel/sources/{unique_key}")
        assert delete_response.status_code == 200, "Cleanup: failed to delete test source"
        print(f"PASS: Test source cleaned up")
    
    def test_create_duplicate_source_fails(self):
        """Creating a source with existing key should fail"""
        import time
        unique_key = f"dup_test_{int(time.time())}"
        
        payload = {
            "name": "Duplicate Test Source",
            "key": unique_key,
            "is_carousel": False
        }
        
        # Create first time
        response1 = requests.post(f"{BASE_URL}/api/lead-carousel/sources", json=payload)
        assert response1.status_code == 200, "First creation should succeed"
        
        # Try to create again with same key
        response2 = requests.post(f"{BASE_URL}/api/lead-carousel/sources", json=payload)
        assert response2.status_code == 400, f"Duplicate should fail with 400, got {response2.status_code}"
        
        print("PASS: Duplicate source creation correctly rejected")
        
        # Clean up
        requests.delete(f"{BASE_URL}/api/lead-carousel/sources/{unique_key}")
    
    def test_cannot_delete_predefined_sources(self):
        """Should not be able to delete predefined sources like 'facebook'"""
        response = requests.delete(f"{BASE_URL}/api/lead-carousel/sources/facebook")
        
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        print("PASS: Cannot delete predefined sources")


class TestLeadCarouselCRUD:
    """Lead carousel CRUD operations"""
    
    def test_get_carousel_settings(self):
        """Should return carousel settings with salespeople and next_up"""
        response = requests.get(f"{BASE_URL}/api/lead-carousel/settings")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert "salespeople" in data, "Response should contain 'salespeople'"
        assert "current_pointer" in data, "Response should contain 'current_pointer'"
        assert "next_up" in data, "Response should contain 'next_up'"
        assert "eligible_sources" in data, "Response should contain 'eligible_sources'"
        
        print(f"PASS: Carousel settings returned - {len(data['salespeople'])} salespeople, next_up: {data['next_up']}")
    
    def test_add_and_update_lead(self):
        """Should be able to add a lead and then update it"""
        # Add a new lead
        add_payload = {
            "name": "TEST_Update Lead",
            "email": "updatetest@example.com",
            "phone": "555-123-4567",
            "source": "manual",
            "notes": "Test lead for update testing"
        }
        
        add_response = requests.post(f"{BASE_URL}/api/lead-carousel/leads", json=add_payload)
        assert add_response.status_code == 200, f"Add lead failed: {add_response.status_code}: {add_response.text}"
        add_data = add_response.json()
        
        assert add_data.get("success") == True, "Add should return success=True"
        lead_id = add_data.get("assignment", {}).get("lead_id") or add_data.get("assignment", {}).get("id")
        assert lead_id, "Should return lead_id in assignment"
        
        print(f"PASS: Lead created with ID: {lead_id}")
        
        # Update the lead
        update_payload = {
            "lead_name": "TEST_Updated Lead Name",
            "lead_email": "updated@example.com",
            "status": "contacted"
        }
        
        update_response = requests.put(f"{BASE_URL}/api/lead-carousel/leads/{lead_id}", json=update_payload)
        assert update_response.status_code == 200, f"Update lead failed: {update_response.status_code}: {update_response.text}"
        update_data = update_response.json()
        
        assert update_data.get("success") == True, "Update should return success=True"
        assert update_data.get("lead", {}).get("lead_name") == "TEST_Updated Lead Name", "Name should be updated"
        assert update_data.get("lead", {}).get("status") == "contacted", "Status should be updated"
        
        print(f"PASS: Lead updated successfully")
        
        # Clean up - delete the test lead
        delete_response = requests.delete(f"{BASE_URL}/api/lead-carousel/leads/{lead_id}")
        assert delete_response.status_code == 200, "Cleanup: failed to delete test lead"
        print(f"PASS: Test lead cleaned up")
    
    def test_get_lead_by_id(self):
        """Should be able to get a lead by ID"""
        # First create a lead
        payload = {
            "name": "TEST_Get Lead",
            "email": "gettest@example.com",
            "source": "website"
        }
        
        create_response = requests.post(f"{BASE_URL}/api/lead-carousel/leads", json=payload)
        assert create_response.status_code == 200
        lead_id = create_response.json().get("assignment", {}).get("lead_id") or create_response.json().get("assignment", {}).get("id")
        
        # Get the lead
        get_response = requests.get(f"{BASE_URL}/api/lead-carousel/leads/{lead_id}")
        assert get_response.status_code == 200, f"Get lead failed: {get_response.status_code}"
        data = get_response.json()
        
        assert data.get("lead_name") == "TEST_Get Lead", "Lead name should match"
        print(f"PASS: Get lead by ID works")
        
        # Clean up
        requests.delete(f"{BASE_URL}/api/lead-carousel/leads/{lead_id}")
    
    def test_get_lead_assignments_with_filters(self):
        """Should be able to get lead assignments with filters"""
        response = requests.get(f"{BASE_URL}/api/lead-carousel/assignments")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert "assignments" in data, "Response should contain 'assignments'"
        assert "total" in data, "Response should contain 'total'"
        
        # Test with source filter
        filtered_response = requests.get(f"{BASE_URL}/api/lead-carousel/assignments?source=facebook")
        assert filtered_response.status_code == 200, "Filtered request should succeed"
        
        print(f"PASS: Lead assignments returned - total: {data['total']}")


class TestSecurityEndpoints:
    """Security module tests"""
    
    def test_security_users_requires_auth(self):
        """Security users endpoint should require authentication"""
        response = requests.get(f"{BASE_URL}/api/security/users")
        
        # Should return 401 for unauthenticated request
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: Security /users endpoint requires authentication")
    
    def test_security_audit_logs_requires_auth(self):
        """Security audit logs endpoint should require authentication"""
        response = requests.get(f"{BASE_URL}/api/security/audit-logs")
        
        # Should return 401 for unauthenticated request
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: Security /audit-logs endpoint requires authentication")
    
    def test_security_sessions_requires_auth(self):
        """Security sessions endpoint should require authentication"""
        response = requests.get(f"{BASE_URL}/api/security/sessions")
        
        # Should return 401 for unauthenticated request
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: Security /sessions endpoint requires authentication")
    
    def test_security_login_attempts_requires_auth(self):
        """Security login attempts endpoint should require authentication"""
        response = requests.get(f"{BASE_URL}/api/security/login-attempts")
        
        # Should return 401 for unauthenticated request
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: Security /login-attempts endpoint requires authentication")
    
    def test_security_login_with_invalid_credentials(self):
        """Security login should reject invalid credentials"""
        payload = {
            "email": "invalid@test.com",
            "password": "wrongpassword123"
        }
        
        response = requests.post(f"{BASE_URL}/api/security/login", json=payload)
        
        # Should return 401 for invalid credentials
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("PASS: Security login correctly rejects invalid credentials")
    
    def test_security_register_validates_password_strength(self):
        """Security register should validate password strength"""
        payload = {
            "email": "test@example.com",
            "password": "weak",  # Too short, no special chars
            "name": "Test User",
            "pin": "1234"
        }
        
        response = requests.post(f"{BASE_URL}/api/security/register", json=payload)
        
        # Should reject weak password with 422 validation error
        assert response.status_code == 422, f"Expected 422, got {response.status_code}"
        print("PASS: Security register validates password strength")


class TestLeadCarouselStats:
    """Lead carousel statistics tests"""
    
    def test_get_carousel_stats(self):
        """Should return carousel statistics"""
        response = requests.get(f"{BASE_URL}/api/lead-carousel/stats")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Should have statistics fields
        assert "total_leads" in data, "Response should contain 'total_leads'"
        assert "contacted" in data, "Response should contain 'contacted'"
        assert "not_contacted" in data, "Response should contain 'not_contacted'"
        assert "contact_rate" in data, "Response should contain 'contact_rate'"
        assert "avg_response_time" in data, "Response should contain 'avg_response_time'"
        assert "by_salesperson" in data, "Response should contain 'by_salesperson'"
        assert "by_source" in data, "Response should contain 'by_source'"
        
        print(f"PASS: Carousel stats - total: {data['total_leads']}, contacted: {data['contacted']}, rate: {data['contact_rate']}%")


# Run tests if executed directly
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
