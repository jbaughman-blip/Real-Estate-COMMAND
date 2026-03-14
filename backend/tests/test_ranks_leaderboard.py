"""
Test suite for the Call of Duty style Ranks Leaderboard and Goals Tracker feature

Tests cover:
- GET /api/ranks/leaderboard - Team leaderboard with ranks sorted by revenue
- GET /api/ranks/rep/{rep_id} - Detailed rank info for a specific rep
- GET /api/ranks/milestones/{rep_id} - Milestone progress and bonuses earned
- GET /api/ranks/config - Get all ranks and milestones configuration
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestRanksConfiguration:
    """Test the ranks configuration endpoint"""
    
    def test_get_ranks_config(self):
        """GET /api/ranks/config returns all ranks and milestones"""
        response = requests.get(f"{BASE_URL}/api/ranks/config")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "ranks" in data, "Response should contain 'ranks'"
        assert "milestones" in data, "Response should contain 'milestones'"
        
        # Verify ranks structure
        ranks = data["ranks"]
        assert len(ranks) == 17, f"Expected 17 ranks, got {len(ranks)}"
        
        # Verify first rank (Recruit)
        assert ranks[0]["rank"] == "Recruit"
        assert ranks[0]["min_revenue"] == 0
        
        # Verify last rank (PRESTIGE)
        assert ranks[-1]["rank"] == "PRESTIGE"
        assert ranks[-1]["min_revenue"] == 1000000
        assert ranks[-1].get("prestige") == True
        
        # Verify milestones structure
        milestones = data["milestones"]
        assert len(milestones) == 10, f"Expected 10 milestones, got {len(milestones)}"
        
        # Verify first milestone (First Blood)
        assert milestones[0]["revenue"] == 25000
        assert milestones[0]["bonus"] == 250
        assert milestones[0]["title"] == "First Blood"
        
        # Verify PRESTIGE milestone
        assert milestones[-1]["revenue"] == 1000000
        assert milestones[-1]["bonus"] == 15000
        assert milestones[-1]["title"] == "PRESTIGE BONUS"
        
        print("✅ GET /api/ranks/config returns correct ranks and milestones")


class TestLeaderboard:
    """Test the leaderboard endpoint"""
    
    def test_get_leaderboard(self):
        """GET /api/ranks/leaderboard returns all team members sorted by revenue"""
        response = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "leaderboard" in data, "Response should contain 'leaderboard'"
        assert "year" in data, "Response should contain 'year'"
        assert "total_team_revenue" in data, "Response should contain 'total_team_revenue'"
        
        leaderboard = data["leaderboard"]
        assert len(leaderboard) > 0, "Leaderboard should have at least one entry"
        
        # Verify leaderboard is sorted by revenue (descending)
        for i in range(len(leaderboard) - 1):
            assert leaderboard[i]["ytd_revenue"] >= leaderboard[i+1]["ytd_revenue"], \
                f"Leaderboard not sorted correctly at position {i}"
        
        print(f"✅ GET /api/ranks/leaderboard returns {len(leaderboard)} team members sorted by revenue")
    
    def test_leaderboard_entry_structure(self):
        """Verify each leaderboard entry has required fields"""
        response = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert response.status_code == 200
        
        data = response.json()
        leaderboard = data["leaderboard"]
        
        required_fields = [
            "id", "name", "ytd_revenue", "jobs_completed", "rank", 
            "rank_icon", "rank_color", "is_prestige", "position",
            "progress_to_next"
        ]
        
        for entry in leaderboard:
            for field in required_fields:
                assert field in entry, f"Leaderboard entry missing field: {field}"
            
            # Verify position is sequential
            assert entry["position"] > 0, "Position should be positive"
            
            # Verify rank icon is emoji or string
            assert len(entry["rank_icon"]) > 0, "Rank icon should not be empty"
            
            # Verify rank color is hex color
            assert entry["rank_color"].startswith("#"), "Rank color should be hex"
        
        print("✅ All leaderboard entries have correct structure")
    
    def test_joey_staff_sergeant_rank(self):
        """Verify Joey ($250K) has Staff Sergeant rank"""
        response = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert response.status_code == 200
        
        data = response.json()
        leaderboard = data["leaderboard"]
        
        joey = next((e for e in leaderboard if e["name"] == "Joey"), None)
        if joey:
            assert joey["ytd_revenue"] == 250000, f"Joey should have $250K, got ${joey['ytd_revenue']}"
            assert joey["rank"] == "Staff Sergeant", f"Joey should be Staff Sergeant, got {joey['rank']}"
            print(f"✅ Joey verified: ${joey['ytd_revenue']:,} - {joey['rank']}")
        else:
            print("⚠️ Joey not found in leaderboard (may need seed data)")
    
    def test_jake_corporal_rank(self):
        """Verify Jake Justice ($125K) has Corporal rank"""
        response = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert response.status_code == 200
        
        data = response.json()
        leaderboard = data["leaderboard"]
        
        jake = next((e for e in leaderboard if "Jake" in e["name"]), None)
        if jake:
            assert jake["ytd_revenue"] == 125000, f"Jake should have $125K, got ${jake['ytd_revenue']}"
            assert jake["rank"] == "Corporal", f"Jake should be Corporal (at $100K-$149K threshold), got {jake['rank']}"
            print(f"✅ Jake verified: ${jake['ytd_revenue']:,} - {jake['rank']}")
        else:
            print("⚠️ Jake not found in leaderboard (may need seed data)")


class TestRepRankDetails:
    """Test the individual rep rank details endpoint"""
    
    def test_get_rep_rank_details_valid(self):
        """GET /api/ranks/rep/{rep_id} returns detailed rank info"""
        # First get a valid rep_id from leaderboard
        leaderboard_res = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert leaderboard_res.status_code == 200
        
        leaderboard = leaderboard_res.json()["leaderboard"]
        if len(leaderboard) == 0:
            pytest.skip("No reps in leaderboard")
        
        rep_id = leaderboard[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/ranks/rep/{rep_id}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "rep" in data, "Response should contain 'rep'"
        assert "stats" in data, "Response should contain 'stats'"
        assert "rank" in data, "Response should contain 'rank'"
        assert "milestones" in data, "Response should contain 'milestones'"
        assert "all_ranks" in data, "Response should contain 'all_ranks'"
        
        # Verify rep details
        rep = data["rep"]
        assert "id" in rep
        assert "name" in rep
        
        # Verify stats
        stats = data["stats"]
        assert "ytd_revenue" in stats
        assert "jobs_completed" in stats
        
        # Verify rank info
        rank = data["rank"]
        assert "current" in rank
        assert "icon" in rank
        assert "color" in rank
        assert "is_prestige" in rank
        assert "progress_percent" in rank
        
        print(f"✅ GET /api/ranks/rep/{rep_id} returns detailed rank info")
    
    def test_get_rep_rank_details_invalid(self):
        """GET /api/ranks/rep/{invalid_id} returns 404"""
        response = requests.get(f"{BASE_URL}/api/ranks/rep/invalid-rep-id-12345")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("✅ GET /api/ranks/rep/invalid returns 404")


class TestMilestones:
    """Test the milestones endpoint"""
    
    def test_get_rep_milestones(self):
        """GET /api/ranks/milestones/{rep_id} returns milestone progress"""
        # First get a valid rep_id from leaderboard
        leaderboard_res = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert leaderboard_res.status_code == 200
        
        leaderboard = leaderboard_res.json()["leaderboard"]
        if len(leaderboard) == 0:
            pytest.skip("No reps in leaderboard")
        
        rep_id = leaderboard[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/ranks/milestones/{rep_id}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "rep_id" in data
        assert "ytd_revenue" in data
        assert "milestones" in data
        assert "total_earned" in data
        
        milestones = data["milestones"]
        assert len(milestones) == 10, f"Expected 10 milestones, got {len(milestones)}"
        
        # Verify milestone structure
        for milestone in milestones:
            assert "revenue" in milestone
            assert "bonus" in milestone
            assert "title" in milestone
            assert "description" in milestone
            assert "earned" in milestone  # Boolean
            assert "progress" in milestone  # Progress percentage
        
        print(f"✅ GET /api/ranks/milestones/{rep_id} returns milestone progress")
    
    def test_milestones_invalid_rep(self):
        """GET /api/ranks/milestones/{invalid_id} returns 404"""
        response = requests.get(f"{BASE_URL}/api/ranks/milestones/invalid-rep-id-12345")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("✅ GET /api/ranks/milestones/invalid returns 404")
    
    def test_joey_milestones_earned(self):
        """Verify Joey ($250K) has earned expected milestones"""
        # First get Joey's ID
        leaderboard_res = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert leaderboard_res.status_code == 200
        
        leaderboard = leaderboard_res.json()["leaderboard"]
        joey = next((e for e in leaderboard if e["name"] == "Joey"), None)
        
        if not joey:
            pytest.skip("Joey not found in leaderboard")
        
        response = requests.get(f"{BASE_URL}/api/ranks/milestones/{joey['id']}")
        assert response.status_code == 200
        
        data = response.json()
        milestones = data["milestones"]
        
        # Joey at $250K should have earned milestones up to Quarter Million ($250K)
        expected_earned = [
            "First Blood",      # $25K
            "Double Kill",      # $50K
            "Six Figure Club",  # $100K
            "Killing Spree",    # $150K
            "Dominating",       # $200K
            "Quarter Million"   # $250K
        ]
        
        for milestone in milestones:
            if milestone["title"] in expected_earned:
                assert milestone["earned"] == True, \
                    f"Joey should have earned {milestone['title']}"
            else:
                assert milestone["earned"] == False, \
                    f"Joey should NOT have earned {milestone['title']}"
        
        # Verify total earned bonus ($250 + $500 + $1000 + $1500 + $2000 + $2500 = $7,750)
        assert data["total_earned"] == 7750, \
            f"Joey should have earned $7,750 in bonuses, got ${data['total_earned']}"
        
        print(f"✅ Joey has earned 6 milestones, total bonus: ${data['total_earned']:,}")


class TestRankCalculations:
    """Test rank calculation logic via API responses"""
    
    def test_rank_thresholds(self):
        """Verify rank thresholds in config"""
        response = requests.get(f"{BASE_URL}/api/ranks/config")
        assert response.status_code == 200
        
        data = response.json()
        ranks = data["ranks"]
        
        expected_thresholds = [
            ("Recruit", 0),
            ("Private", 25000),
            ("Private First Class", 50000),
            ("Specialist", 75000),
            ("Corporal", 100000),
            ("Sergeant", 150000),
            ("Staff Sergeant", 200000),
            ("Sergeant First Class", 275000),
            ("Master Sergeant", 350000),
            ("First Sergeant", 450000),
            ("Sergeant Major", 550000),
            ("Command Sergeant Major", 650000),
            ("Lieutenant", 750000),
            ("Captain", 850000),
            ("Major", 925000),
            ("General", 975000),
            ("PRESTIGE", 1000000),
        ]
        
        for i, (expected_rank, expected_min) in enumerate(expected_thresholds):
            actual_rank = ranks[i]
            assert actual_rank["rank"] == expected_rank, \
                f"Rank at index {i} should be {expected_rank}, got {actual_rank['rank']}"
            assert actual_rank["min_revenue"] == expected_min, \
                f"Min revenue for {expected_rank} should be ${expected_min}, got ${actual_rank['min_revenue']}"
        
        print("✅ All 17 rank thresholds verified correctly")
    
    def test_leaderboard_positions(self):
        """Verify leaderboard positions are assigned correctly"""
        response = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert response.status_code == 200
        
        data = response.json()
        leaderboard = data["leaderboard"]
        
        for i, entry in enumerate(leaderboard):
            expected_position = i + 1
            assert entry["position"] == expected_position, \
                f"Entry at index {i} should have position {expected_position}, got {entry['position']}"
        
        print("✅ All leaderboard positions are correct")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
