"""
Test Build Checklist and Turf War Scoring Features
- Build Checklist tab in JobDetailModal
- Build Checklist data persistence via PUT /api/contacts/{id}
- Turf War Points Scoring System display
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestBuildChecklist:
    """Build Checklist feature tests"""
    
    def test_get_contact_with_build_checklist(self):
        """Test that contact endpoint returns build_checklist data"""
        contact_id = "03f14ae9-0dc4-43ff-adca-becc1eb59197"
        response = requests.get(f"{BASE_URL}/api/contacts/{contact_id}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Verify build_checklist exists
        assert "build_checklist" in data, "build_checklist field missing from contact"
        checklist = data["build_checklist"]
        
        # Verify all required fields exist
        assert "shingle_type" in checklist, "shingle_type missing"
        assert "shingle_color" in checklist, "shingle_color missing"
        assert "drip_edge_color" in checklist, "drip_edge_color missing"
        assert "valley_type" in checklist, "valley_type missing"
        assert "pipe_boots_count" in checklist, "pipe_boots_count missing"
        assert "pipe_boots_color" in checklist, "pipe_boots_color missing"
        assert "flashing_color" in checklist, "flashing_color missing"
        assert "notes" in checklist, "notes field missing"
        
        print(f"PASS: Contact has build_checklist with all fields: {checklist}")
    
    def test_update_build_checklist(self):
        """Test saving build checklist data via PUT /api/contacts/{id}"""
        contact_id = "03f14ae9-0dc4-43ff-adca-becc1eb59197"
        
        # Update build checklist
        new_checklist = {
            "shingle_type": "Timberline AS II",
            "shingle_color": "Charcoal",
            "drip_edge_color": "White",
            "valley_type": "closed",
            "pipe_boots_count": "4",
            "pipe_boots_color": "Black",
            "flashing_color": "Black",
            "notes": "Updated test notes for verification"
        }
        
        response = requests.put(
            f"{BASE_URL}/api/contacts/{contact_id}",
            json={"build_checklist": new_checklist}
        )
        
        assert response.status_code == 200, f"PUT failed with {response.status_code}"
        
        # Verify data was persisted
        get_response = requests.get(f"{BASE_URL}/api/contacts/{contact_id}")
        assert get_response.status_code == 200
        
        saved_checklist = get_response.json().get("build_checklist", {})
        assert saved_checklist.get("shingle_type") == "Timberline AS II"
        assert saved_checklist.get("shingle_color") == "Charcoal"
        assert saved_checklist.get("valley_type") == "closed"
        
        print(f"PASS: Build checklist updated and persisted correctly")
        
        # Restore original values
        original_checklist = {
            "shingle_type": "Timberline HDZ",
            "shingle_color": "Weathered Wood",
            "drip_edge_color": "Brown",
            "valley_type": "open",
            "pipe_boots_count": "6",
            "pipe_boots_color": "Brown",
            "flashing_color": "Brown",
            "notes": "Premium installation with matching accessories"
        }
        requests.put(f"{BASE_URL}/api/contacts/{contact_id}", json={"build_checklist": original_checklist})
        print("Restored original build checklist data")


class TestTurfWarScoringSystem:
    """Turf War Points Scoring System tests"""
    
    def test_turf_war_points_endpoint(self):
        """Test /api/ranks/teams/points returns scoring data"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Verify teams exist
        assert "teams" in data, "teams field missing"
        assert len(data["teams"]) >= 2, "Should have at least 2 teams"
        
        # Verify bonus pool
        assert "bonus_pool" in data, "bonus_pool missing"
        assert data["bonus_pool"] == 20000, f"Expected 20000, got {data['bonus_pool']}"
        
        print(f"PASS: Turf War teams endpoint returns correct structure")
    
    def test_scoring_criteria_values(self):
        """Verify scoring criteria match requirements"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        data = response.json()
        
        # Access points config from route module
        from routes.turf_war_points import POINTS_CONFIG
        
        # Verify EARN POINTS criteria
        assert POINTS_CONFIG["revenue_multiplier"] == 1, "Revenue should be 1:1"
        assert POINTS_CONFIG["high_margin_multiplier"] == 1.25, "High margin should be 1.25x"
        assert POINTS_CONFIG["high_margin_threshold"] == 0.45, "High margin threshold should be 45%"
        assert POINTS_CONFIG["referral_multiplier"] == 1.25, "Referral should be 1.25x"
        assert POINTS_CONFIG["yard_sign_points"] == 50, "Yard sign should be +50 pts"
        assert POINTS_CONFIG["fast_close_multiplier"] == 2.0, "Fast close should be 2x"
        assert POINTS_CONFIG["fast_close_hours"] == 48, "Fast close threshold should be 48 hrs"
        
        # Verify PENALTIES
        assert POINTS_CONFIG["coc_penalty"] == -500, "Late COC penalty should be -500 pts"
        assert POINTS_CONFIG["slow_contact_penalty"] == -100, "Slow contact penalty should be -100 pts"
        
        print(f"PASS: All scoring criteria match requirements")
    
    def test_qualification_threshold(self):
        """Verify 2M points qualification threshold"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams/points")
        data = response.json()
        
        assert "qualification_threshold" in data, "qualification_threshold missing"
        assert data["qualification_threshold"] == 2000000, f"Expected 2M, got {data['qualification_threshold']}"
        
        print(f"PASS: Qualification threshold is 2,000,000 points")


class TestContactUpdateModel:
    """Test ContactUpdate model accepts build_checklist"""
    
    def test_contact_update_accepts_build_checklist(self):
        """Verify ContactUpdate model has build_checklist field (line 223 in server.py)"""
        # Create a test contact update payload
        payload = {
            "build_checklist": {
                "shingle_type": "Test",
                "notes": "Test notes"
            }
        }
        
        # This should be accepted by the API
        contact_id = "03f14ae9-0dc4-43ff-adca-becc1eb59197"
        response = requests.put(
            f"{BASE_URL}/api/contacts/{contact_id}",
            json=payload
        )
        
        # Should succeed
        assert response.status_code == 200, f"ContactUpdate should accept build_checklist, got {response.status_code}"
        print(f"PASS: ContactUpdate model accepts build_checklist field")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
