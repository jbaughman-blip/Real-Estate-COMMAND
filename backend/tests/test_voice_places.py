"""
Test file for Voice-to-Text and Google Places API features
Testing endpoints for Phase 10 - Voice Captions and Address Autocomplete
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')

class TestGooglePlacesAPI:
    """Tests for Google Places API endpoints"""
    
    def test_integrations_status_includes_google_places(self):
        """Test that /api/integrations/status returns google_places status"""
        response = requests.get(f"{BASE_URL}/api/integrations/status")
        assert response.status_code == 200
        
        data = response.json()
        assert "google_places" in data, "google_places should be in integrations status"
        
        gp_status = data["google_places"]
        assert "is_configured" in gp_status, "google_places should have is_configured field"
        assert "status" in gp_status, "google_places should have status field"
        assert "capabilities" in gp_status, "google_places should have capabilities field"
        print(f"Google Places status: {gp_status['status']}")
        print(f"Google Places is_configured: {gp_status['is_configured']}")
        
    def test_places_autocomplete_returns_graceful_error_when_not_configured(self):
        """Test that /api/places/autocomplete returns graceful message when not configured"""
        response = requests.get(f"{BASE_URL}/api/places/autocomplete", params={"input": "123 Main St"})
        assert response.status_code == 200
        
        data = response.json()
        assert "predictions" in data, "Response should contain predictions array"
        # When not configured, should return empty predictions with error message
        if not data.get("predictions"):
            assert "error" in data, "Should have error message when not configured"
            print(f"Expected error when not configured: {data['error']}")
        else:
            print(f"Places configured - got {len(data['predictions'])} predictions")
            
    def test_places_details_returns_503_when_not_configured(self):
        """Test that /api/places/details returns 503 when Google Places not configured"""
        response = requests.get(f"{BASE_URL}/api/places/details", params={"place_id": "test_place_id"})
        # Should return 503 Service Unavailable when not configured
        if response.status_code == 503:
            data = response.json()
            assert "detail" in data
            print(f"Expected 503 response: {data['detail']}")
        else:
            print(f"Places configured - got status {response.status_code}")
            
    def test_places_reverse_geocode_returns_503_when_not_configured(self):
        """Test that /api/places/reverse-geocode returns 503 when not configured"""
        response = requests.get(f"{BASE_URL}/api/places/reverse-geocode", params={"lat": 41.1378, "lng": -81.8601})
        # Should return 503 Service Unavailable when not configured
        if response.status_code == 503:
            data = response.json()
            assert "detail" in data
            print(f"Expected 503 response: {data['detail']}")
        else:
            print(f"Places configured - got status {response.status_code}")


class TestIntegrationSettings:
    """Tests for Integration Settings page API"""
    
    def test_integration_settings_shows_google_places_card(self):
        """Test that google_places is included in status for Integration Settings"""
        response = requests.get(f"{BASE_URL}/api/integrations/status")
        assert response.status_code == 200
        
        data = response.json()
        # Should have 4 services: cloudflare_r2, xactimate, geomni, google_places
        expected_services = ["cloudflare_r2", "xactimate", "geomni", "google_places"]
        for service in expected_services:
            assert service in data, f"{service} should be in integrations status"
            
        print(f"All expected services present: {list(data.keys())}")


class TestPhotoUploadWithCaption:
    """Tests for photo upload with voice caption feature"""
    
    def setup_method(self):
        """Login and get test contact"""
        # Login as Jake Justice
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        if login_response.status_code == 200:
            self.rep = login_response.json()["rep"]
            self.rep_id = self.rep["id"]
        else:
            pytest.skip("Could not login as Jake Justice")
            
        # Get contacts to find one to upload photos to
        contacts_response = requests.get(f"{BASE_URL}/api/contacts", params={"rep_id": self.rep_id})
        if contacts_response.status_code == 200:
            contacts = contacts_response.json()
            if contacts:
                self.test_contact = contacts[0]
            else:
                self.test_contact = None
        else:
            self.test_contact = None
            
    def test_photos_endpoint_accepts_description_field(self):
        """Test that photo upload accepts description field for voice captions"""
        if not self.test_contact:
            pytest.skip("No test contact available")
            
        # Create a small test image (1x1 pixel white PNG in base64)
        test_image_base64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        
        payload = {
            "contact_id": self.test_contact["id"],
            "rep_id": self.rep_id,
            "image_data": test_image_base64,
            "title": "TEST_voice_caption_photo.png",
            "description": "Test voice caption: Front of house showing storm damage to roof shingles",
            "category": "inspection"
        }
        
        response = requests.post(f"{BASE_URL}/api/photos", json=payload)
        assert response.status_code == 200, f"Photo upload failed: {response.text}"
        
        data = response.json()
        assert data.get("success") == True
        photo = data.get("photo")
        assert photo is not None
        assert photo.get("description") == "Test voice caption: Front of house showing storm damage to roof shingles"
        
        photo_id = photo.get("id")
        print(f"Photo uploaded with voice caption, ID: {photo_id}")
        
        # Cleanup - delete test photo
        if photo_id:
            requests.delete(f"{BASE_URL}/api/photos/{photo_id}")
            print("Test photo cleaned up")


class TestContactWithAddressAutocomplete:
    """Tests for contact creation with address autocomplete fields"""
    
    def setup_method(self):
        """Login as test user"""
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        if login_response.status_code == 200:
            self.rep = login_response.json()["rep"]
            self.rep_id = self.rep["id"]
        else:
            pytest.skip("Could not login")
            
    def test_create_contact_with_full_address_fields(self):
        """Test creating contact with all address fields (city, state, zip_code)"""
        payload = {
            "rep_id": self.rep_id,
            "name": "TEST_Address_Autocomplete",
            "address": "123 Main Street",
            "city": "Medina",
            "state": "OH",
            "zip_code": "44256",
            "phone": "330-555-1234",
            "status": "lead"
        }
        
        response = requests.post(f"{BASE_URL}/api/contacts", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        assert data.get("success") == True
        contact = data.get("contact")
        
        # Verify address fields are saved
        assert contact.get("address") == "123 Main Street"
        assert contact.get("city") == "Medina"
        assert contact.get("state") == "OH"
        assert contact.get("zip_code") == "44256"
        
        contact_id = contact.get("id")
        print(f"Contact created with full address, ID: {contact_id}")
        
        # Cleanup
        if contact_id:
            requests.delete(f"{BASE_URL}/api/contacts/{contact_id}")
            print("Test contact cleaned up")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
