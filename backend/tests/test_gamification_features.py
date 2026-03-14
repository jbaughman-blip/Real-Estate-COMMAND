"""
Test Suite for Gamification Features:
- Goals & Incentives (CoD-themed revenue milestones)
- Rank Leaderboard (CoD-style ranks up to Prestige at $1M)
- Team Competition 'Turf War' (Bloods vs Crips for $20K prize pool)
- Races (first to 5/10/20 retail jobs)
- End of Year Bounties
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestRanksConfig:
    """Test ranks configuration endpoint"""
    
    def test_get_ranks_config(self):
        """GET /api/ranks/config returns all ranks and milestones"""
        response = requests.get(f"{BASE_URL}/api/ranks/config")
        assert response.status_code == 200
        
        data = response.json()
        assert "ranks" in data
        assert "milestones" in data
        assert "races" in data
        assert "bounties" in data
        
        # Verify 17 ranks exist
        assert len(data["ranks"]) == 17
        
        # Verify 7 CoD-themed milestones exist
        assert len(data["milestones"]) == 7
        
        # Verify milestone names
        milestone_names = [m["title"] for m in data["milestones"]]
        assert "First Blood" in milestone_names
        assert "Double Kill" in milestone_names
        assert "UAV" in milestone_names
        assert "Care Package" in milestone_names
        assert "Predator Missile" in milestone_names
        assert "AC-130" in milestone_names
        assert "NUKE" in milestone_names
        
        print("PASS: Ranks config returns all CoD-themed content")


class TestLeaderboard:
    """Test rank leaderboard endpoint"""
    
    def test_get_leaderboard(self):
        """GET /api/ranks/leaderboard returns team members with ranks"""
        response = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert response.status_code == 200
        
        data = response.json()
        assert "leaderboard" in data
        assert "year" in data
        assert "total_team_revenue" in data
        
        # Verify leaderboard has entries
        assert len(data["leaderboard"]) > 0
        
        # Verify structure of first entry
        first = data["leaderboard"][0]
        required_fields = ["id", "name", "ytd_revenue", "rank", "rank_icon", "rank_color", "position"]
        for field in required_fields:
            assert field in first, f"Missing field: {field}"
        
        # Verify sorted by revenue (descending)
        revenues = [e["ytd_revenue"] for e in data["leaderboard"]]
        assert revenues == sorted(revenues, reverse=True)
        
        print(f"PASS: Leaderboard returns {len(data['leaderboard'])} team members sorted by revenue")


class TestTeamCompetition:
    """Test Team Competition (Turf War) endpoints"""
    
    def test_get_teams(self):
        """GET /api/ranks/teams returns team competition data"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams")
        assert response.status_code == 200
        
        data = response.json()
        
        # Verify structure
        assert "year" in data
        assert "bonus_pool" in data
        assert "qualification_threshold" in data
        assert "losing_team_bonus" in data
        assert "losing_team_minimum" in data
        assert "teams" in data
        assert "total_revenue" in data
        assert "lead_amount" in data
        assert "days_remaining" in data
        
        # Verify bonus rules per requirements
        assert data["bonus_pool"] == 20000, "Prize pool should be $20K"
        assert data["qualification_threshold"] == 1500000, "Qualification threshold should be $1.5M"
        assert data["losing_team_bonus"] == 5000, "Losing team top performer bonus should be $5K"
        assert data["losing_team_minimum"] == 750000, "Losing team minimum should be $750K"
        
        print("PASS: Teams API returns correct bonus rules ($20K pool, $1.5M qual, $5K/$750K losing team)")
    
    def test_teams_structure(self):
        """Verify teams have correct members (Bloods/Crips)"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams")
        assert response.status_code == 200
        
        data = response.json()
        teams = data["teams"]
        
        # Verify 2 teams exist
        assert len(teams) == 2
        
        # Find Bloods and Crips
        team_names = [t["name"] for t in teams]
        assert "Bloods" in team_names
        assert "Crips" in team_names
        
        bloods = next(t for t in teams if t["name"] == "Bloods")
        crips = next(t for t in teams if t["name"] == "Crips")
        
        # Verify Bloods members (Trey, Mason, Jake)
        bloods_names = [m["name"] for m in bloods["members"]]
        assert any("Trey" in n for n in bloods_names), "Trey should be on Bloods"
        assert any("Mason" in n for n in bloods_names), "Mason should be on Bloods"
        assert any("Jake" in n for n in bloods_names), "Jake should be on Bloods"
        
        # Verify Crips members (Quentin, Micheal, Kyle)
        crips_names = [m["name"] for m in crips["members"]]
        assert any("Quentin" in n for n in crips_names), "Quentin should be on Crips"
        assert any("Micheal" in n or "Michael" in n for n in crips_names), "Micheal should be on Crips"
        assert any("Kyle" in n for n in crips_names), "Kyle should be on Crips"
        
        print("PASS: Teams have correct members (Bloods: Trey/Mason/Jake, Crips: Quentin/Micheal/Kyle)")
    
    def test_team_qualification_status(self):
        """Verify team qualification status is calculated correctly"""
        response = requests.get(f"{BASE_URL}/api/ranks/teams")
        assert response.status_code == 200
        
        data = response.json()
        
        for team in data["teams"]:
            # Verify qualification fields exist
            assert "is_qualified" in team
            assert "qualification_progress" in team
            assert "revenue_to_qualify" in team
            
            # Verify calculation
            expected_qualified = team["total_revenue"] >= data["qualification_threshold"]
            assert team["is_qualified"] == expected_qualified
            
            if not team["is_qualified"]:
                expected_to_qualify = data["qualification_threshold"] - team["total_revenue"]
                assert team["revenue_to_qualify"] == expected_to_qualify
        
        print("PASS: Team qualification status calculated correctly")


class TestRaces:
    """Test Races endpoints (first to 5/10/20 retail jobs)"""
    
    def test_get_races(self):
        """GET /api/ranks/races returns race status"""
        response = requests.get(f"{BASE_URL}/api/ranks/races")
        assert response.status_code == 200
        
        data = response.json()
        assert "races" in data
        
        races = data["races"]
        assert len(races) == 3, "Should have 3 races (5/10/20 jobs)"
        
        # Verify race structure
        for race in races:
            assert "id" in race
            assert "jobs_required" in race
            assert "bonus" in race
            assert "title" in race
            assert "is_claimed" in race
        
        # Verify job requirements
        jobs_required = sorted([r["jobs_required"] for r in races])
        assert jobs_required == [5, 10, 20], "Races should be for 5, 10, 20 jobs"
        
        print("PASS: Races API returns 3 races (first to 5/10/20 retail jobs)")


class TestBounties:
    """Test End of Year Bounty endpoints"""
    
    def test_get_bounties(self):
        """GET /api/ranks/bounties returns bounty status"""
        response = requests.get(f"{BASE_URL}/api/ranks/bounties")
        assert response.status_code == 200
        
        data = response.json()
        assert "bounties" in data
        
        bounties = data["bounties"]
        assert len(bounties) == 4, "Should have 4 bounty types"
        
        # Verify bounty types
        bounty_ids = [b["id"] for b in bounties]
        assert "biggest_job" in bounty_ids
        assert "most_claims" in bounty_ids
        assert "best_margin" in bounty_ids
        assert "fastest_closer" in bounty_ids
        
        print("PASS: Bounties API returns 4 end-of-year bounty rewards")


class TestRepMilestones:
    """Test rep-specific milestone endpoints"""
    
    def test_get_rep_milestones(self):
        """GET /api/ranks/milestones/{rep_id} returns milestone progress"""
        # First get a rep ID from leaderboard
        leaderboard_resp = requests.get(f"{BASE_URL}/api/ranks/leaderboard")
        assert leaderboard_resp.status_code == 200
        rep_id = leaderboard_resp.json()["leaderboard"][0]["id"]
        
        # Get milestones for this rep
        response = requests.get(f"{BASE_URL}/api/ranks/milestones/{rep_id}")
        assert response.status_code == 200
        
        data = response.json()
        assert "milestones" in data
        assert "total_earned" in data
        
        # Verify milestone structure
        for milestone in data["milestones"]:
            assert "title" in milestone
            assert "revenue" in milestone
            assert "bonus" in milestone
            assert "earned" in milestone
            assert "progress" in milestone
        
        print(f"PASS: Milestones API returns progress for rep {rep_id}")
    
    def test_rep_milestones_invalid_id(self):
        """GET /api/ranks/milestones with invalid ID returns 404"""
        response = requests.get(f"{BASE_URL}/api/ranks/milestones/invalid-rep-id")
        assert response.status_code == 404
        print("PASS: Invalid rep ID returns 404")


class TestCoDBonusAmounts:
    """Verify CoD-themed bonus amounts match requirements"""
    
    def test_milestone_bonus_amounts(self):
        """Verify milestone bonus amounts match spec"""
        response = requests.get(f"{BASE_URL}/api/ranks/config")
        assert response.status_code == 200
        
        milestones = response.json()["milestones"]
        
        # Map expected bonuses per requirements
        expected = {
            "First Blood": {"revenue": 100000, "bonus": 250},
            "Double Kill": {"revenue": 200000, "bonus": 500},
            "UAV": {"revenue": 300000, "bonus": 750},
            "Care Package": {"revenue": 500000, "bonus": 1500},
            "Predator Missile": {"revenue": 650000, "bonus": 2000},
            "AC-130": {"revenue": 800000, "bonus": 3000},
            "NUKE": {"revenue": 1000000, "bonus": 10000}
        }
        
        for milestone in milestones:
            title = milestone["title"]
            if title in expected:
                assert milestone["revenue"] == expected[title]["revenue"], f"{title} revenue mismatch"
                assert milestone["bonus"] == expected[title]["bonus"], f"{title} bonus mismatch"
        
        print("PASS: All CoD milestone bonuses match requirements:")
        print("  First Blood: $250 at $100K")
        print("  Double Kill: $500 at $200K")
        print("  UAV: $750 at $300K")
        print("  Care Package: $1,500 at $500K")
        print("  Predator Missile: $2,000 at $650K")
        print("  AC-130: $3,000 at $800K")
        print("  NUKE: $10,000 at $1M")


class TestPrestigeRank:
    """Verify PRESTIGE rank at $1M"""
    
    def test_prestige_rank_exists(self):
        """Verify PRESTIGE rank at $1M threshold"""
        response = requests.get(f"{BASE_URL}/api/ranks/config")
        assert response.status_code == 200
        
        ranks = response.json()["ranks"]
        
        # Find PRESTIGE rank
        prestige = next((r for r in ranks if r["rank"] == "PRESTIGE"), None)
        assert prestige is not None, "PRESTIGE rank should exist"
        assert prestige["min_revenue"] == 1000000, "PRESTIGE should be at $1M"
        assert prestige.get("prestige", False) == True
        
        print("PASS: PRESTIGE rank exists at $1M with prestige flag")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
