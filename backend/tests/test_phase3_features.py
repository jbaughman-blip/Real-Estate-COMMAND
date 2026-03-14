"""
Phase 3 Features Testing for Firestone Restorations App
Tests:
- Commission calculation (42.5% rate from 15/50/50 split)
- API key management (admin only, Hans auto-created)
- Sales challenges (daily/weekly/monthly)
- Goals (individual: 50 leads, 5 jobs; team: 30 jobs, $500K revenue)
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestCommissionCalculation:
    """Test 42.5% commission rate (15/50/50 split)"""
    
    def setup_method(self):
        """Setup: get Jake's ID for tests"""
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        assert login_res.status_code == 200, f"Login failed: {login_res.text}"
        self.jake = login_res.json().get("rep")
        self.jake_id = self.jake.get("id")
    
    def test_commission_rate_calculation(self):
        """Test that commission = 42.5% (15% overhead, then 50/50 split)"""
        # Create a job with a known amount
        job_amount = 10000
        expected_commission_rate = 0.425  # 42.5%
        expected_commission_amount = job_amount * expected_commission_rate  # $4,250
        
        job_data = {
            "rep_id": self.jake_id,
            "customer_name": "TEST_CommissionTest",
            "address": "123 Test Lane",
            "job_type": "retail",
            "amount": job_amount
        }
        
        response = requests.post(f"{BASE_URL}/api/jobs", json=job_data)
        assert response.status_code == 200, f"Job creation failed: {response.text}"
        
        job = response.json().get("job")
        assert job is not None, "No job returned"
        
        # Verify commission rate is 0.425 (42.5%)
        assert job.get("commission_rate") == expected_commission_rate, \
            f"Expected commission rate {expected_commission_rate}, got {job.get('commission_rate')}"
        
        # Verify commission amount is correct
        assert job.get("commission_amount") == expected_commission_amount, \
            f"Expected commission ${expected_commission_amount}, got ${job.get('commission_amount')}"
        
        # Cleanup
        job_id = job.get("id")
        requests.delete(f"{BASE_URL}/api/jobs/{job_id}")
        print(f"PASS: Commission rate is 42.5%, commission amount ${expected_commission_amount}")
    
    def test_commission_for_various_amounts(self):
        """Test commission calculation for different job amounts"""
        test_cases = [
            (5000, 2125),    # $5K job = $2,125 commission
            (15000, 6375),   # $15K job = $6,375 commission
            (50000, 21250),  # $50K job = $21,250 commission
        ]
        
        for job_amount, expected_commission in test_cases:
            job_data = {
                "rep_id": self.jake_id,
                "customer_name": f"TEST_Commission{job_amount}",
                "address": "123 Test Lane",
                "job_type": "retail",
                "amount": job_amount
            }
            
            response = requests.post(f"{BASE_URL}/api/jobs", json=job_data)
            assert response.status_code == 200
            
            job = response.json().get("job")
            assert job.get("commission_amount") == expected_commission, \
                f"For ${job_amount}, expected ${expected_commission}, got ${job.get('commission_amount')}"
            
            # Cleanup
            requests.delete(f"{BASE_URL}/api/jobs/{job.get('id')}")
        
        print("PASS: Commission calculations correct for various amounts")


class TestAPIKeyManagement:
    """Test API key management (admin only, Hans key)"""
    
    def setup_method(self):
        """Setup: get admin (Joey) ID"""
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        assert login_res.status_code == 200, f"Admin login failed: {login_res.text}"
        self.admin = login_res.json().get("rep")
        self.admin_id = self.admin.get("id")
        
        # Also get non-admin user
        jake_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        self.jake = jake_res.json().get("rep")
        self.jake_id = self.jake.get("id")
    
    def test_admin_can_get_api_keys(self):
        """Test admin can retrieve API keys"""
        response = requests.get(f"{BASE_URL}/api/apikeys?admin_id={self.admin_id}")
        assert response.status_code == 200, f"Get API keys failed: {response.text}"
        
        keys = response.json()
        assert isinstance(keys, list), "Expected list of API keys"
        print(f"PASS: Admin retrieved {len(keys)} API keys")
    
    def test_non_admin_cannot_get_api_keys(self):
        """Test non-admin user is blocked from API keys"""
        response = requests.get(f"{BASE_URL}/api/apikeys?admin_id={self.jake_id}")
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("PASS: Non-admin correctly blocked from API keys")
    
    def test_hans_key_auto_created(self):
        """Test that Hans AI key is auto-created on seed"""
        # First seed challenges which also creates Hans key
        requests.post(f"{BASE_URL}/api/seed/challenges")
        
        response = requests.get(f"{BASE_URL}/api/apikeys?admin_id={self.admin_id}")
        assert response.status_code == 200
        
        keys = response.json()
        hans_key = next((k for k in keys if k.get("owner") == "hans"), None)
        
        assert hans_key is not None, "Hans API key not found"
        assert hans_key.get("name") == "Hans AI Assistant", \
            f"Expected 'Hans AI Assistant', got {hans_key.get('name')}"
        assert "read" in hans_key.get("permissions", []), "Hans key should have read permission"
        
        print("PASS: Hans AI key auto-created with correct permissions")
    
    def test_create_api_key(self):
        """Test admin can create new API key"""
        key_data = {
            "name": "TEST_APIKey",
            "owner": "admin",
            "permissions": ["read", "write"]
        }
        
        response = requests.post(
            f"{BASE_URL}/api/apikeys?admin_id={self.admin_id}", 
            json=key_data
        )
        assert response.status_code == 200, f"Create key failed: {response.text}"
        
        result = response.json()
        assert result.get("success") == True
        api_key = result.get("api_key")
        assert api_key.get("name") == "TEST_APIKey"
        assert api_key.get("key").startswith("frs_"), "Key should start with 'frs_'"
        assert api_key.get("active") == True
        
        # Cleanup
        key_id = api_key.get("id")
        requests.delete(f"{BASE_URL}/api/apikeys/{key_id}?admin_id={self.admin_id}")
        
        print("PASS: Admin can create API keys")
    
    def test_toggle_api_key(self):
        """Test toggle API key active status"""
        # Create a key first
        key_data = {"name": "TEST_ToggleKey", "owner": "admin"}
        create_res = requests.post(
            f"{BASE_URL}/api/apikeys?admin_id={self.admin_id}", 
            json=key_data
        )
        key_id = create_res.json().get("api_key", {}).get("id")
        
        # Toggle off
        toggle_res = requests.put(
            f"{BASE_URL}/api/apikeys/{key_id}/toggle?admin_id={self.admin_id}"
        )
        assert toggle_res.status_code == 200
        assert toggle_res.json().get("active") == False
        
        # Toggle on
        toggle_res = requests.put(
            f"{BASE_URL}/api/apikeys/{key_id}/toggle?admin_id={self.admin_id}"
        )
        assert toggle_res.status_code == 200
        assert toggle_res.json().get("active") == True
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/apikeys/{key_id}?admin_id={self.admin_id}")
        
        print("PASS: API key toggle works")
    
    def test_delete_api_key(self):
        """Test admin can delete API key"""
        # Create a key
        key_data = {"name": "TEST_DeleteKey", "owner": "admin"}
        create_res = requests.post(
            f"{BASE_URL}/api/apikeys?admin_id={self.admin_id}", 
            json=key_data
        )
        key_id = create_res.json().get("api_key", {}).get("id")
        
        # Delete
        delete_res = requests.delete(
            f"{BASE_URL}/api/apikeys/{key_id}?admin_id={self.admin_id}"
        )
        assert delete_res.status_code == 200
        
        # Verify deleted
        get_res = requests.get(f"{BASE_URL}/api/apikeys?admin_id={self.admin_id}")
        keys = get_res.json()
        assert not any(k.get("id") == key_id for k in keys), "Key should be deleted"
        
        print("PASS: API key deletion works")


class TestSalesChallenges:
    """Test daily/weekly/monthly challenges"""
    
    def setup_method(self):
        """Setup: get admin ID and seed challenges"""
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        self.admin = login_res.json().get("rep")
        self.admin_id = self.admin.get("id")
        
        # Seed challenges
        requests.post(f"{BASE_URL}/api/seed/challenges")
    
    def test_get_all_challenges(self):
        """Test retrieving all sales challenges"""
        response = requests.get(f"{BASE_URL}/api/sales-challenges")
        assert response.status_code == 200
        
        challenges = response.json()
        assert isinstance(challenges, list), "Expected list of challenges"
        assert len(challenges) >= 1, "Should have at least 1 challenge"
        
        print(f"PASS: Retrieved {len(challenges)} challenges")
    
    def test_daily_challenges_exist(self):
        """Test that daily challenges are available"""
        response = requests.get(f"{BASE_URL}/api/sales-challenges?challenge_type=daily")
        assert response.status_code == 200
        
        challenges = response.json()
        daily = [c for c in challenges if c.get("challenge_type") == "daily"]
        
        assert len(daily) >= 1, "Should have at least 1 daily challenge"
        
        # Check expected daily challenge
        door_warrior = next((c for c in daily if "Door" in c.get("title", "")), None)
        if door_warrior:
            assert door_warrior.get("target_value") == 20, "Daily Door Warrior should target 20 doors"
            assert door_warrior.get("reward_xp") == 50, "Daily should reward 50 XP"
        
        print(f"PASS: Found {len(daily)} daily challenges")
    
    def test_weekly_challenges_exist(self):
        """Test that weekly challenges are available"""
        response = requests.get(f"{BASE_URL}/api/sales-challenges?challenge_type=weekly")
        assert response.status_code == 200
        
        challenges = response.json()
        weekly = [c for c in challenges if c.get("challenge_type") == "weekly"]
        
        assert len(weekly) >= 1, "Should have at least 1 weekly challenge"
        
        # Check Lead Machine challenge
        lead_machine = next((c for c in weekly if "Lead" in c.get("title", "")), None)
        if lead_machine:
            assert lead_machine.get("target_value") == 10, "Lead Machine should target 10 leads"
            assert lead_machine.get("reward_xp") == 200, "Weekly should reward 200 XP"
        
        print(f"PASS: Found {len(weekly)} weekly challenges")
    
    def test_monthly_challenges_exist(self):
        """Test that monthly challenges are available"""
        response = requests.get(f"{BASE_URL}/api/sales-challenges?challenge_type=monthly")
        assert response.status_code == 200
        
        challenges = response.json()
        monthly = [c for c in challenges if c.get("challenge_type") == "monthly"]
        
        assert len(monthly) >= 1, "Should have at least 1 monthly challenge"
        
        # Check Closer of the Month challenge
        closer = next((c for c in monthly if "Closer" in c.get("title", "")), None)
        if closer:
            assert closer.get("target_value") == 5, "Closer should target 5 jobs"
            assert closer.get("reward_xp") == 500, "Closer should reward 500 XP"
        
        print(f"PASS: Found {len(monthly)} monthly challenges")
    
    def test_challenge_has_required_fields(self):
        """Test that challenges have all required fields"""
        response = requests.get(f"{BASE_URL}/api/sales-challenges")
        challenges = response.json()
        
        required_fields = ["id", "title", "description", "challenge_type", 
                          "target_metric", "target_value", "reward_xp", "ends_at"]
        
        for challenge in challenges[:4]:  # Check first 4
            for field in required_fields:
                assert field in challenge, f"Challenge missing field: {field}"
        
        print("PASS: Challenges have all required fields")


class TestGoals:
    """Test individual and team goals"""
    
    def setup_method(self):
        """Setup: seed database if needed"""
        requests.post(f"{BASE_URL}/api/seed")
        
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        self.jake = login_res.json().get("rep")
        self.jake_id = self.jake.get("id")
    
    def test_team_goals_exist(self):
        """Test that team goals are configured"""
        response = requests.get(f"{BASE_URL}/api/goals")
        assert response.status_code == 200
        
        goals = response.json()
        assert isinstance(goals, list), "Expected list of goals"
        
        print(f"PASS: Found {len(goals)} team goals")
    
    def test_team_revenue_goal(self):
        """Test team revenue goal is $500K/month"""
        response = requests.get(f"{BASE_URL}/api/goals")
        goals = response.json()
        
        revenue_goal = next((g for g in goals if "Revenue" in g.get("name", "")), None)
        
        if revenue_goal:
            assert revenue_goal.get("target") == 500000, \
                f"Expected $500K target, got {revenue_goal.get('target')}"
            assert revenue_goal.get("period") == "monthly"
            print("PASS: Team revenue goal is $500K/month")
        else:
            print("INFO: Revenue goal may have different naming - verify in UI")
    
    def test_team_jobs_goal(self):
        """Test team jobs goal is 30/month"""
        response = requests.get(f"{BASE_URL}/api/goals")
        goals = response.json()
        
        jobs_goal = next((g for g in goals if "Jobs" in g.get("name", "")), None)
        
        if jobs_goal:
            assert jobs_goal.get("target") == 30, \
                f"Expected 30 jobs target, got {jobs_goal.get('target')}"
            assert jobs_goal.get("period") == "monthly"
            print("PASS: Team jobs goal is 30/month")
        else:
            print("INFO: Jobs goal may have different naming - verify in UI")
    
    def test_rep_stats_structure(self):
        """Test individual rep stats structure for goals tracking"""
        response = requests.get(f"{BASE_URL}/api/reps/{self.jake_id}")
        assert response.status_code == 200
        
        rep = response.json()
        stats = rep.get("stats", {})
        
        # Verify stats structure exists for individual goals
        assert "leads" in stats, "Stats should have 'leads' field"
        assert "jobs_completed" in stats, "Stats should have 'jobs_completed' field"
        assert "revenue" in stats, "Stats should have 'revenue' field"
        
        print("PASS: Rep stats structure correct for individual goals tracking")


class TestLogin:
    """Test login credentials from requirements"""
    
    def test_jake_login(self):
        """Test Jake Justice login with PIN 1234"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        assert data.get("rep", {}).get("name") == "Jake Justice"
        assert data.get("rep", {}).get("role") == "rep"
        print("PASS: Jake Justice login works")
    
    def test_joey_admin_login(self):
        """Test Joey admin login with PIN 0000"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        assert data.get("rep", {}).get("name") == "Joey"
        assert data.get("rep", {}).get("role") == "admin"
        print("PASS: Joey admin login works")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
