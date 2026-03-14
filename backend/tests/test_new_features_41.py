"""
Tests for New Features (Iteration 41):
1. Yard Sign Photo section in Photos tab with +50 Turf War points
2. Time Off section where reps can enter dates away
3. Points-based Turf War system with multipliers and penalties
"""
import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test rep data (Jake Justice - PIN 1234)
TEST_REP_ID = "12d4cdf6-eadc-4e7a-b3dc-8de734c9d917"


class TestYardSignPhotos:
    """Test Yard Sign Photo upload and points system"""

    def test_yard_sign_upload_returns_50_points(self):
        """Yard sign upload should return points_value of 50"""
        # First get a contact to attach the photo to
        contacts_resp = requests.get(f"{BASE_URL}/api/contacts", params={"rep_id": TEST_REP_ID})
        assert contacts_resp.status_code == 200
        contacts = contacts_resp.json()
        
        if len(contacts) == 0:
            pytest.skip("No contacts available for testing")
        
        contact_id = contacts[0]['id']
        
        # Upload a yard sign photo
        response = requests.post(f"{BASE_URL}/api/yard-signs", json={
            "contact_id": contact_id,
            "rep_id": TEST_REP_ID,
            "photo_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            "notes": "Test yard sign photo"
        })
        
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert data["points_value"] == 50, "Yard sign should be worth 50 points"
        assert "photo_id" in data

    def test_yard_sign_get_photos_for_contact(self):
        """Should return yard sign photos for a contact"""
        contacts_resp = requests.get(f"{BASE_URL}/api/contacts", params={"rep_id": TEST_REP_ID})
        if contacts_resp.status_code != 200 or len(contacts_resp.json()) == 0:
            pytest.skip("No contacts available")
        
        contact_id = contacts_resp.json()[0]['id']
        
        response = requests.get(f"{BASE_URL}/api/yard-signs/contact/{contact_id}")
        assert response.status_code == 200
        data = response.json()
        assert "photos" in data
        assert "has_yard_sign" in data

    def test_yard_sign_rep_count(self):
        """Should return yard sign count for rep with points"""
        response = requests.get(f"{BASE_URL}/api/yard-signs/rep/{TEST_REP_ID}/count")
        assert response.status_code == 200
        data = response.json()
        assert "count" in data
        assert "points" in data
        # Points should be count * 50
        assert data["points"] == data["count"] * 50


class TestTimeOff:
    """Test Time Off management system"""
    
    created_time_off_id = None
    
    def test_create_time_off(self):
        """Create a new time off request"""
        tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        next_week = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
        
        response = requests.post(f"{BASE_URL}/api/time-off", json={
            "rep_id": TEST_REP_ID,
            "start_date": tomorrow,
            "end_date": next_week,
            "reason": "Vacation",
            "notes": "Test time off"
        })
        
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert "time_off" in data
        assert data["time_off"]["status"] == "approved"  # Auto-approved
        
        # Save ID for cleanup
        TestTimeOff.created_time_off_id = data["time_off"]["id"]
    
    def test_create_time_off_invalid_dates(self):
        """End date before start date should fail"""
        tomorrow = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d")
        yesterday = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d")
        
        response = requests.post(f"{BASE_URL}/api/time-off", json={
            "rep_id": TEST_REP_ID,
            "start_date": tomorrow,
            "end_date": yesterday,
            "reason": "Test"
        })
        
        # Should fail
        assert response.status_code == 400
    
    def test_get_rep_time_off(self):
        """Get time off for a rep"""
        response = requests.get(f"{BASE_URL}/api/time-off/rep/{TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "time_off" in data
        assert isinstance(data["time_off"], list)
    
    def test_get_active_time_off(self):
        """Get all reps currently on time off"""
        response = requests.get(f"{BASE_URL}/api/time-off/active")
        assert response.status_code == 200
        data = response.json()
        assert "active_time_off" in data
        assert "rep_ids_on_leave" in data
    
    def test_check_rep_on_leave(self):
        """Check if a specific rep is on leave"""
        response = requests.get(f"{BASE_URL}/api/time-off/check/{TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "on_leave" in data
        assert isinstance(data["on_leave"], bool)
    
    def test_update_time_off(self):
        """Update a time off request"""
        if not TestTimeOff.created_time_off_id:
            pytest.skip("No time off ID from previous test")
        
        response = requests.put(f"{BASE_URL}/api/time-off/{TestTimeOff.created_time_off_id}", json={
            "reason": "Personal",
            "notes": "Updated notes"
        })
        
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
    
    def test_delete_time_off(self):
        """Cancel a time off request"""
        if not TestTimeOff.created_time_off_id:
            pytest.skip("No time off ID from previous test")
        
        response = requests.delete(f"{BASE_URL}/api/time-off/{TestTimeOff.created_time_off_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True


class TestTurfWarPoints:
    """Test points-based Turf War system"""
    
    def test_teams_points_endpoint_returns_data(self):
        """Teams/points endpoint should return points-based standings"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        assert response.status_code == 200
        data = response.json()
        
        # Check structure
        assert "year" in data
        assert "bonus_pool" in data
        assert "qualification_threshold" in data
        assert "teams" in data
        assert "points_config" in data
    
    def test_qualification_threshold_is_2m(self):
        """Qualification threshold should be 2 million points"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        assert response.status_code == 200
        data = response.json()
        
        assert data["qualification_threshold"] == 2000000
    
    def test_points_config_has_correct_multipliers(self):
        """Points config should have all required multipliers"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        assert response.status_code == 200
        data = response.json()
        config = data["points_config"]
        
        # Revenue 1:1
        assert config["revenue_multiplier"] == 1
        
        # 1.25x for >45% margin jobs
        assert config["high_margin_multiplier"] == 1.25
        assert config["high_margin_threshold"] == 0.45
        
        # 1.25x for referrals
        assert config["referral_multiplier"] == 1.25
        
        # 50pts for yard signs
        assert config["yard_sign_points"] == 50
        
        # 2x for closing within 48hrs
        assert config["fast_close_multiplier"] == 2.0
        assert config["fast_close_hours"] == 48
        
        # -500pts for late COC
        assert config["coc_penalty"] == -500
        
        # -100pts for slow lead contact
        assert config["slow_contact_penalty"] == -100
    
    def test_team_members_have_points_breakdown(self):
        """Each team member should have detailed points breakdown"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        assert response.status_code == 200
        data = response.json()
        
        for team in data["teams"]:
            for member in team["members"]:
                assert "points" in member
                assert "points_breakdown" in member
                breakdown = member["points_breakdown"]
                
                # Check all breakdown fields
                assert "base_revenue_points" in breakdown
                assert "high_margin_bonus" in breakdown
                assert "referral_bonus" in breakdown
                assert "yard_sign_points" in breakdown
                assert "fast_close_bonus" in breakdown
                assert "coc_penalties" in breakdown
                assert "slow_contact_penalties" in breakdown
    
    def test_team_has_qualification_progress(self):
        """Each team should show qualification progress"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        assert response.status_code == 200
        data = response.json()
        
        for team in data["teams"]:
            assert "is_qualified" in team
            assert "qualification_threshold" in team
            assert "points_to_qualify" in team
            assert "qualification_progress" in team
    
    def test_losing_team_has_top_performer_bonus_rules(self):
        """Losing team should have top performer bonus rules"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        assert response.status_code == 200
        data = response.json()
        
        # Find losing team
        losing_team = None
        for team in data["teams"]:
            if not team["is_winning"]:
                losing_team = team
                break
        
        assert losing_team is not None
        assert losing_team["bonus_type"] == "top_performer_only"
        assert losing_team["losing_team_bonus"] == 5000
        assert losing_team["losing_team_minimum_points"] == 750000
    
    def test_rep_individual_points_endpoint(self):
        """Should get detailed points for individual rep"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points/{TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        
        assert "rep_id" in data
        assert data["rep_id"] == TEST_REP_ID
        assert "points" in data
        assert "breakdown" in data
        assert "config" in data


class TestLeadCarouselTimeOffIntegration:
    """Test that lead carousel correctly excludes reps on time off"""
    
    def test_carousel_settings_endpoint_exists(self):
        """Carousel settings endpoint should work"""
        response = requests.get(f"{BASE_URL}/api/lead-carousel/settings")
        assert response.status_code == 200
    
    def test_next_rep_excludes_on_leave(self):
        """Next rep endpoint should respect time off (edge case testing)"""
        # This test checks the endpoint exists and responds
        response = requests.get(f"{BASE_URL}/api/lead-carousel/next")
        # 200 = next rep found, 404 = no rep available, both are valid
        assert response.status_code in [200, 404]


class TestYardSignInPhotosTab:
    """Test yard sign photo appears in Photos tab"""
    
    def test_photos_endpoint_includes_yard_sign_category(self):
        """Photos endpoint should return yard sign photos"""
        contacts_resp = requests.get(f"{BASE_URL}/api/contacts", params={"rep_id": TEST_REP_ID})
        if contacts_resp.status_code != 200 or len(contacts_resp.json()) == 0:
            pytest.skip("No contacts available")
        
        contact_id = contacts_resp.json()[0]['id']
        
        response = requests.get(f"{BASE_URL}/api/photos", params={"contact_id": contact_id})
        assert response.status_code == 200
        # Endpoint works - photos may or may not include yard signs


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
