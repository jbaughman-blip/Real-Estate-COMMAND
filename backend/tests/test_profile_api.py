"""
Test cases for Sales Rep Profile API endpoints
Tests PUT /api/reps/{rep_id}/profile and GET /api/reps/{rep_id}
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestRepProfileAPI:
    """Test Rep Profile endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Get a valid rep_id for testing"""
        response = requests.get(f"{BASE_URL}/api/reps")
        assert response.status_code == 200, "Failed to get reps list"
        reps = response.json()
        assert len(reps) > 0, "No reps found"
        self.rep_id = reps[0]['id']
        self.rep_name = reps[0]['name']
    
    def test_get_rep_profile(self):
        """Test GET /api/reps/{rep_id} returns rep data"""
        response = requests.get(f"{BASE_URL}/api/reps/{self.rep_id}")
        assert response.status_code == 200
        
        data = response.json()
        assert 'id' in data
        assert 'name' in data
        assert data['id'] == self.rep_id
    
    def test_update_rep_profile(self):
        """Test PUT /api/reps/{rep_id}/profile updates profile data"""
        profile_data = {
            "title": "Test Roofing Specialist",
            "email": "test@firestonerestorations.com",
            "phone": "(330) 555-1234",
            "about": "Test profile about section"
        }
        
        response = requests.put(
            f"{BASE_URL}/api/reps/{self.rep_id}/profile",
            json=profile_data
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data['success'] == True
        assert 'rep' in data
        assert data['rep']['title'] == profile_data['title']
        assert data['rep']['email'] == profile_data['email']
        assert data['rep']['phone'] == profile_data['phone']
        assert data['rep']['about'] == profile_data['about']
    
    def test_profile_persists_after_update(self):
        """Test that profile data persists after update"""
        # First update
        profile_data = {
            "title": "Persistence Test Title",
            "email": "persistence@test.com",
            "phone": "(555) 999-8888"
        }
        
        update_response = requests.put(
            f"{BASE_URL}/api/reps/{self.rep_id}/profile",
            json=profile_data
        )
        assert update_response.status_code == 200
        
        # Verify via GET
        get_response = requests.get(f"{BASE_URL}/api/reps/{self.rep_id}")
        assert get_response.status_code == 200
        
        data = get_response.json()
        assert data['title'] == profile_data['title']
        assert data['email'] == profile_data['email']
        assert data['phone'] == profile_data['phone']
    
    def test_update_partial_profile(self):
        """Test that partial updates work (only update some fields)"""
        # Only update title
        response = requests.put(
            f"{BASE_URL}/api/reps/{self.rep_id}/profile",
            json={"title": "Partial Update Test"}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert data['success'] == True
        assert data['rep']['title'] == "Partial Update Test"
    
    def test_update_invalid_rep_returns_404(self):
        """Test that updating non-existent rep returns 404"""
        response = requests.put(
            f"{BASE_URL}/api/reps/non-existent-id/profile",
            json={"title": "Test"}
        )
        
        assert response.status_code == 404
    
    def test_update_empty_body_returns_400(self):
        """Test that empty update body returns 400"""
        response = requests.put(
            f"{BASE_URL}/api/reps/{self.rep_id}/profile",
            json={}
        )
        
        assert response.status_code == 400


class TestEstimatorPublicAPI:
    """Test Public Estimator API endpoints"""
    
    def test_get_public_estimator(self):
        """Test GET /api/estimator/public/{slug} returns estimator data"""
        response = requests.get(f"{BASE_URL}/api/estimator/public/fd0s60c1")
        assert response.status_code == 200
        
        data = response.json()
        assert 'link' in data
        assert 'pricing' in data
        assert data['link']['slug'] == 'fd0s60c1'
    
    def test_submit_estimate(self):
        """Test POST /api/estimator/public/{slug}/submit generates estimate"""
        # First get the link_id
        get_response = requests.get(f"{BASE_URL}/api/estimator/public/fd0s60c1")
        link_data = get_response.json()
        link_id = link_data['link']['id']
        
        # Submit estimate request
        estimate_data = {
            "link_id": link_id,
            "address": "123 Test St, Cleveland, OH 44101",
            "home_sqft": "2000",
            "roof_squares": 12,
            "stories": "2",
            "project_type": "Full Replacement",
            "current_material": "Asphalt Shingles",
            "roof_age": "10-20 years",
            "known_damage": "None",
            "timeline": "1-3 months",
            "name": "Test Customer",
            "email": "test@example.com",
            "phone": "5551234567"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/estimator/public/fd0s60c1/submit",
            json=estimate_data
        )
        
        assert response.status_code == 200
        data = response.json()
        assert 'estimate' in data
        assert 'roof_squares' in data['estimate']
        # Verify roof squares calculation (~12 for 2000 sqft 2-story)
        assert data['estimate']['roof_squares'] == 12
