"""
Backend Tests for PM Portal and Dashboard Features
Tests:
- PM Portal access control (Jake Justice and Joey only)
- PM Portal job list API
- PM Portal task updates
- PM Portal M1 payment logging
- PM Portal actual costs entry
- Dashboard data API
- Daily mission endpoints
- Leaderboard, Turf War, Lead Carousel snapshots
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test user IDs from seed data
JAKE_ID = "12d4cdf6-eadc-4e7a-b3dc-8de734c9d917"  # Has PM Portal access
JOEY_ID = "62df4d1e-8658-416d-8385-84788f375f1c"   # Has PM Portal access (admin)
QUENTIN_ID = "4612c245-3fa5-4e08-97ca-f1c905db02f2"  # Should NOT have PM Portal access


class TestPMPortalAccessControl:
    """PM Portal access control tests - only Jake Justice and Joey should have access"""
    
    def test_jake_justice_has_access(self):
        """Jake Justice should have PM Portal access"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/access-check/{JAKE_ID}")
        assert response.status_code == 200
        data = response.json()
        assert data.get("has_access") == True, "Jake Justice should have PM Portal access"
    
    def test_joey_has_access(self):
        """Joey (admin) should have PM Portal access"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/access-check/{JOEY_ID}")
        assert response.status_code == 200
        data = response.json()
        assert data.get("has_access") == True, "Joey should have PM Portal access"
    
    def test_quentin_no_access(self):
        """Quentin Griffin should NOT have PM Portal access"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/access-check/{QUENTIN_ID}")
        assert response.status_code == 200
        data = response.json()
        assert data.get("has_access") == False, "Quentin should NOT have PM Portal access"


class TestPMPortalWorkflowConfig:
    """PM Portal workflow configuration tests"""
    
    def test_get_workflow_config(self):
        """Should return 4 workflow stages"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/workflow-config")
        assert response.status_code == 200
        data = response.json()
        
        assert "stages" in data
        stages = data["stages"]
        assert len(stages) == 4, "Should have 4 workflow stages"
        
        # Verify stage IDs
        stage_ids = [s["id"] for s in stages]
        assert "data_verification" in stage_ids
        assert "pre_install" in stage_ids
        assert "scheduling" in stage_ids
        assert "post_install" in stage_ids
    
    def test_workflow_stage_order(self):
        """Stages should be in correct order"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/workflow-config")
        data = response.json()
        stages = data["stages"]
        
        # Verify order
        assert stages[0]["id"] == "data_verification"
        assert stages[0]["order"] == 1
        assert stages[1]["id"] == "pre_install"
        assert stages[1]["order"] == 2
        assert stages[2]["id"] == "scheduling"
        assert stages[2]["order"] == 3
        assert stages[3]["id"] == "post_install"
        assert stages[3]["order"] == 4
    
    def test_workflow_stages_have_tasks(self):
        """Each stage should have tasks defined"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/workflow-config")
        data = response.json()
        stages = data["stages"]
        
        for stage in stages:
            assert "tasks" in stage
            assert len(stage["tasks"]) > 0, f"Stage {stage['id']} should have tasks"
            
            # Verify task structure
            for task in stage["tasks"]:
                assert "id" in task
                assert "name" in task
                assert "required" in task


class TestPMPortalJobsAPI:
    """PM Portal jobs list API tests"""
    
    def test_get_jobs_with_access(self):
        """Should return jobs list for authorized user"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={JAKE_ID}")
        assert response.status_code == 200
        data = response.json()
        
        assert "jobs" in data
        assert "total" in data
        assert "stages" in data
    
    def test_get_jobs_without_access_denied(self):
        """Should deny access for unauthorized user"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={QUENTIN_ID}")
        assert response.status_code == 403, "Unauthorized user should get 403"
    
    def test_jobs_have_required_fields(self):
        """Jobs should have all required fields"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={JAKE_ID}")
        data = response.json()
        
        if data["jobs"]:
            job = data["jobs"][0]
            required_fields = ["id", "customer_name", "address", "total_price", 
                            "pm_workflow_stage", "pm_tasks"]
            for field in required_fields:
                assert field in job, f"Job should have {field} field"


class TestPMPortalTaskUpdates:
    """PM Portal task update tests"""
    
    def test_update_task_status(self):
        """Should be able to toggle task completion"""
        # Get a job first
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={JAKE_ID}")
        data = response.json()
        
        if not data["jobs"]:
            pytest.skip("No jobs available to test task updates")
        
        job_id = data["jobs"][0]["id"]
        
        # Update a task
        task_update = {
            "task_id": "material_order_ok",
            "completed": True
        }
        response = requests.put(
            f"{BASE_URL}/api/pm-portal/jobs/{job_id}/task?user_id={JAKE_ID}",
            json=task_update
        )
        
        assert response.status_code == 200
        result = response.json()
        assert result.get("success") == True
    
    def test_update_task_denied_for_unauthorized(self):
        """Task updates should be denied for unauthorized users"""
        task_update = {
            "task_id": "material_order_ok",
            "completed": True
        }
        response = requests.put(
            f"{BASE_URL}/api/pm-portal/jobs/any-job-id/task?user_id={QUENTIN_ID}",
            json=task_update
        )
        
        assert response.status_code == 403


class TestPMPortalM1Payment:
    """PM Portal M1 payment logging tests"""
    
    def test_log_m1_payment(self):
        """Should be able to log M1 payment"""
        # Get a job first
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={JAKE_ID}")
        data = response.json()
        
        if not data["jobs"]:
            pytest.skip("No jobs available to test M1 payment")
        
        job_id = data["jobs"][0]["id"]
        
        # Log M1 payment
        m1_payment = {
            "amount": 1500.00,
            "date": datetime.now().strftime("%Y-%m-%d"),
            "payee": "Jake Justice",
            "notes": "Test M1 payment"
        }
        response = requests.put(
            f"{BASE_URL}/api/pm-portal/jobs/{job_id}/m1-payment?user_id={JAKE_ID}",
            json=m1_payment
        )
        
        assert response.status_code == 200
        result = response.json()
        assert result.get("success") == True
        assert "m1_payment" in result
        assert result["m1_payment"]["amount"] == 1500.00


class TestPMPortalActualCosts:
    """PM Portal actual costs entry tests"""
    
    def test_save_actual_costs(self):
        """Should be able to save actual costs"""
        # Get a job first
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={JAKE_ID}")
        data = response.json()
        
        if not data["jobs"]:
            pytest.skip("No jobs available to test costs")
        
        job_id = data["jobs"][0]["id"]
        
        # Save actual costs
        costs = {
            "material_cost": 5000.00,
            "labor_cost": 3000.00,
            "notes": "Test costs entry"
        }
        response = requests.put(
            f"{BASE_URL}/api/pm-portal/jobs/{job_id}/actual-costs?user_id={JAKE_ID}",
            json=costs
        )
        
        assert response.status_code == 200
        result = response.json()
        assert result.get("success") == True
    
    def test_costs_update_denied_for_unauthorized(self):
        """Costs updates should be denied for unauthorized users"""
        costs = {
            "material_cost": 5000.00,
            "labor_cost": 3000.00
        }
        response = requests.put(
            f"{BASE_URL}/api/pm-portal/jobs/any-job-id/actual-costs?user_id={QUENTIN_ID}",
            json=costs
        )
        
        assert response.status_code == 403


class TestPMPortalScheduling:
    """PM Portal scheduling tests"""
    
    def test_save_scheduling(self):
        """Should be able to save scheduling info"""
        # Get a job first
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={JAKE_ID}")
        data = response.json()
        
        if not data["jobs"]:
            pytest.skip("No jobs available to test scheduling")
        
        job_id = data["jobs"][0]["id"]
        
        # Save scheduling
        scheduling = {
            "install_date": "2026-02-15",
            "crew_name": "Crew Alpha",
            "notes": "Test scheduling"
        }
        response = requests.put(
            f"{BASE_URL}/api/pm-portal/jobs/{job_id}/scheduling?user_id={JAKE_ID}",
            json=scheduling
        )
        
        assert response.status_code == 200
        result = response.json()
        assert result.get("success") == True


class TestPMPortalCOC:
    """PM Portal COC generation tests"""
    
    def test_generate_coc(self):
        """Should be able to generate COC"""
        # Get a job first
        response = requests.get(f"{BASE_URL}/api/pm-portal/jobs?user_id={JAKE_ID}")
        data = response.json()
        
        if not data["jobs"]:
            pytest.skip("No jobs available to test COC")
        
        job_id = data["jobs"][0]["id"]
        
        # Generate COC
        coc_request = {
            "notes": "Test COC generation",
            "photos": [],
            "send_to_email": "test@insurance.com"
        }
        response = requests.post(
            f"{BASE_URL}/api/pm-portal/jobs/{job_id}/coc?user_id={JAKE_ID}",
            json=coc_request
        )
        
        assert response.status_code == 200
        result = response.json()
        assert result.get("success") == True
        assert "coc" in result


class TestPMPortalStats:
    """PM Portal stats API tests"""
    
    def test_get_pm_stats(self):
        """Should return PM Portal statistics"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/stats?user_id={JAKE_ID}")
        assert response.status_code == 200
        data = response.json()
        
        assert "stage_counts" in data
        assert "total_jobs" in data
    
    def test_stats_denied_for_unauthorized(self):
        """Stats should be denied for unauthorized users"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/stats?user_id={QUENTIN_ID}")
        assert response.status_code == 403


class TestDashboardDataAPI:
    """Dashboard data API tests"""
    
    def test_dashboard_data_loads(self):
        """Dashboard should load data for valid user"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        assert response.status_code == 200
        data = response.json()
        
        # Verify main sections exist
        assert "rep" in data
        assert "daily_mission" in data
        assert "weekly_goals" in data
        assert "leaderboard" in data
        assert "performance" in data
    
    def test_dashboard_quick_stats(self):
        """Dashboard should include performance quick stats"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        data = response.json()
        
        performance = data.get("performance", {})
        assert "revenue" in performance
        assert "jobs_completed" in performance
        assert "leads" in performance
        assert "close_rate" in performance
    
    def test_dashboard_daily_mission(self):
        """Dashboard should include daily mission data"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        data = response.json()
        
        daily_mission = data.get("daily_mission", {})
        assert "completed_count" in daily_mission
        assert "total_count" in daily_mission
    
    def test_dashboard_weekly_goals(self):
        """Dashboard should include weekly goals"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        data = response.json()
        
        weekly_goals = data.get("weekly_goals", {})
        assert "self_gen_leads" in weekly_goals
        assert "close_replacement" in weekly_goals
        assert "knock_doors" in weekly_goals
        assert "social_posts" in weekly_goals
    
    def test_dashboard_leaderboard(self):
        """Dashboard should include top 5 leaderboard"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        data = response.json()
        
        leaderboard = data.get("leaderboard", [])
        assert len(leaderboard) <= 5, "Leaderboard should have at most 5 entries"
        
        if leaderboard:
            rep = leaderboard[0]
            assert "id" in rep
            assert "name" in rep
            assert "revenue" in rep
            assert "position" in rep
    
    def test_dashboard_turf_war(self):
        """Dashboard should include turf war snapshot"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        data = response.json()
        
        turf_war = data.get("turf_war", {})
        assert "bloods" in turf_war
        assert "crips" in turf_war
        assert "leader" in turf_war
        assert "bloods_pct" in turf_war
        assert "crips_pct" in turf_war
        assert "prize_pool" in turf_war
    
    def test_dashboard_lead_carousel(self):
        """Dashboard should include lead carousel position"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        data = response.json()
        
        lead_carousel = data.get("lead_carousel", {})
        assert "position" in lead_carousel
        assert "total_reps" in lead_carousel
    
    def test_dashboard_quickquote(self):
        """Dashboard should include quickquote snapshot"""
        response = requests.get(f"{BASE_URL}/api/dashboard/data/{JAKE_ID}")
        data = response.json()
        
        quickquote = data.get("top_quickquote", {})
        assert "has_link" in quickquote


class TestDailyMissionGoals:
    """Daily mission goal toggle tests"""
    
    def test_toggle_daily_goal(self):
        """Should be able to toggle daily goal completion"""
        today = datetime.now().strftime("%Y-%m-%d")
        
        # Toggle a goal
        goal_data = {
            "goal_id": "update_clients",
            "completed": True
        }
        response = requests.put(
            f"{BASE_URL}/api/mission-log/{JAKE_ID}/{today}/daily-goal",
            json=goal_data
        )
        
        assert response.status_code == 200


class TestRandomQuotes:
    """Motivational quotes API tests"""
    
    def test_get_random_quote(self):
        """Should return a random motivational quote"""
        response = requests.get(f"{BASE_URL}/api/quotes/random")
        assert response.status_code == 200
        data = response.json()
        
        assert "quote" in data
        assert len(data["quote"]) > 0


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
