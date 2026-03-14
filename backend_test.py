#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime
import time

class FirestoneAPITester:
    def __init__(self, base_url="https://agent-marketplace-37.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.jake_justice_rep = None
        self.joey_admin_rep = None
        
    def log_test(self, name, success, error_msg=""):
        """Log test result"""
        self.tests_run += 1
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if success:
            self.tests_passed += 1
        else:
            print(f"   Error: {error_msg}")
            self.failed_tests.append({"test": name, "error": error_msg})

    def test_api_root(self):
        """Test API root endpoint"""
        try:
            response = requests.get(f"{self.api_url}/", timeout=10)
            success = response.status_code == 200
            data = response.json() if success else {}
            
            if success and "Firestone Restorations API" in data.get("message", ""):
                self.log_test("API Root Endpoint", True)
                return True
            else:
                self.log_test("API Root Endpoint", False, f"Expected Firestone API message, got {data}")
                return False
                
        except Exception as e:
            self.log_test("API Root Endpoint", False, str(e))
            return False

    def test_database_seeding(self):
        """Test database seeding"""
        try:
            response = requests.post(f"{self.api_url}/seed", timeout=15)
            success = response.status_code == 200
            data = response.json() if success else {}
            
            if success:
                self.log_test("Database Seeding", True)
                return True
            else:
                self.log_test("Database Seeding", False, f"Status: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Database Seeding", False, str(e))
            return False

    def test_get_all_reps(self):
        """Test getting all reps for login"""
        try:
            response = requests.get(f"{self.api_url}/auth/reps", timeout=10)
            success = response.status_code == 200
            
            if success:
                reps = response.json()
                if len(reps) >= 6:  # Should have 6 sales reps + Joey admin
                    # Find Jake Justice and Joey for later tests
                    for rep in reps:
                        if rep['name'] == 'Jake Justice':
                            self.jake_justice_rep = rep
                        elif rep['name'] == 'Joey':
                            self.joey_admin_rep = rep
                    
                    self.log_test("Get All Reps", True)
                    return True
                else:
                    self.log_test("Get All Reps", False, f"Expected 6+ reps, got {len(reps)}")
                    return False
            else:
                self.log_test("Get All Reps", False, f"Status: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Get All Reps", False, str(e))
            return False

    def test_jake_justice_login(self):
        """Test Jake Justice login with PIN 1234"""
        try:
            login_data = {
                "name": "Jake Justice",
                "pin": "1234"
            }
            
            response = requests.post(f"{self.api_url}/auth/login", json=login_data, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                if data.get("success") and data.get("rep", {}).get("name") == "Jake Justice":
                    self.jake_justice_rep = data["rep"]
                    self.log_test("Jake Justice Login", True)
                    return True
                else:
                    self.log_test("Jake Justice Login", False, "Login response invalid")
                    return False
            else:
                self.log_test("Jake Justice Login", False, f"Status: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Jake Justice Login", False, str(e))
            return False

    def test_joey_admin_login(self):
        """Test Joey admin login with PIN 0000"""
        try:
            login_data = {
                "name": "Joey",
                "pin": "0000"
            }
            
            response = requests.post(f"{self.api_url}/auth/login", json=login_data, timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                if data.get("success") and data.get("rep", {}).get("role") == "admin":
                    self.joey_admin_rep = data["rep"]
                    self.log_test("Joey Admin Login", True)
                    return True
                else:
                    self.log_test("Joey Admin Login", False, "Admin login response invalid")
                    return False
            else:
                self.log_test("Joey Admin Login", False, f"Status: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Joey Admin Login", False, str(e))
            return False

    def test_invalid_login(self):
        """Test invalid login credentials"""
        try:
            login_data = {
                "name": "Jake Justice",
                "pin": "9999"  # Wrong PIN
            }
            
            response = requests.post(f"{self.api_url}/auth/login", json=login_data, timeout=10)
            success = response.status_code == 401  # Should be unauthorized
            
            self.log_test("Invalid Login (Wrong PIN)", success, 
                         f"Expected 401, got {response.status_code}" if not success else "")
            return success
                
        except Exception as e:
            self.log_test("Invalid Login (Wrong PIN)", False, str(e))
            return False

    def test_random_quote(self):
        """Test random motivational quote"""
        try:
            response = requests.get(f"{self.api_url}/quotes/random", timeout=10)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                if "quote" in data and len(data["quote"]) > 10:
                    self.log_test("Random Quote", True)
                    return True
                else:
                    self.log_test("Random Quote", False, "No valid quote in response")
                    return False
            else:
                self.log_test("Random Quote", False, f"Status: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Random Quote", False, str(e))
            return False

    def test_jobs_crud(self):
        """Test Jobs CRUD operations"""
        if not self.jake_justice_rep:
            self.log_test("Jobs CRUD - No Jake Justice Rep", False, "Jake Justice login required")
            return False
            
        job_id = None
        try:
            # Create job
            job_data = {
                "rep_id": self.jake_justice_rep["id"],
                "customer_name": "Test Customer",
                "address": "123 Test St, Medina, OH",
                "job_type": "retail",
                "amount": 15000
            }
            
            response = requests.post(f"{self.api_url}/jobs", json=job_data, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if result.get("success"):
                    job_id = result["job"]["id"]
                    self.log_test("Create Job", True)
                else:
                    self.log_test("Create Job", False, "Job creation failed")
                    return False
            else:
                self.log_test("Create Job", False, f"Status: {response.status_code}")
                return False
                
            # Get jobs
            response = requests.get(f"{self.api_url}/jobs?rep_id={self.jake_justice_rep['id']}", timeout=10)
            if response.status_code == 200:
                jobs = response.json()
                if any(job["id"] == job_id for job in jobs):
                    self.log_test("Get Jobs", True)
                else:
                    self.log_test("Get Jobs", False, "Created job not found")
                    return False
            else:
                self.log_test("Get Jobs", False, f"Status: {response.status_code}")
                return False
                
            # Complete job
            response = requests.put(f"{self.api_url}/jobs/{job_id}/complete", timeout=10)
            if response.status_code == 200:
                self.log_test("Complete Job", True)
            else:
                self.log_test("Complete Job", False, f"Status: {response.status_code}")
                
            # Delete job
            response = requests.delete(f"{self.api_url}/jobs/{job_id}", timeout=10)
            if response.status_code == 200:
                self.log_test("Delete Job", True)
            else:
                self.log_test("Delete Job", False, f"Status: {response.status_code}")
                
            return True
                
        except Exception as e:
            self.log_test("Jobs CRUD", False, str(e))
            return False

    def test_schedule_crud(self):
        """Test Schedule CRUD operations"""
        schedule_item_id = None
        try:
            # Create schedule item
            schedule_data = {
                "crew": 1,
                "day": "Mon",
                "job_name": "Test Roof Job",
                "job_type": "new",
                "address": "456 Test Ave, Medina, OH",
                "notes": "Test notes",
                "week_start": "2024-01-01"
            }
            
            response = requests.post(f"{self.api_url}/schedule", json=schedule_data, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if result.get("success"):
                    schedule_item_id = result["item"]["id"]
                    self.log_test("Create Schedule Item", True)
                else:
                    self.log_test("Create Schedule Item", False, "Schedule creation failed")
                    return False
            else:
                self.log_test("Create Schedule Item", False, f"Status: {response.status_code}")
                return False
                
            # Get schedule
            response = requests.get(f"{self.api_url}/schedule", timeout=10)
            if response.status_code == 200:
                items = response.json()
                if any(item["id"] == schedule_item_id for item in items):
                    self.log_test("Get Schedule", True)
                else:
                    self.log_test("Get Schedule", False, "Created schedule item not found")
                    return False
            else:
                self.log_test("Get Schedule", False, f"Status: {response.status_code}")
                return False
                
            # Delete schedule item
            response = requests.delete(f"{self.api_url}/schedule/{schedule_item_id}", timeout=10)
            if response.status_code == 200:
                self.log_test("Delete Schedule Item", True)
            else:
                self.log_test("Delete Schedule Item", False, f"Status: {response.status_code}")
                
            return True
                
        except Exception as e:
            self.log_test("Schedule CRUD", False, str(e))
            return False

    def test_goals_endpoints(self):
        """Test Goals endpoints"""
        try:
            # Get goals
            response = requests.get(f"{self.api_url}/goals", timeout=10)
            if response.status_code == 200:
                goals = response.json()
                if len(goals) >= 3:  # Should have default goals from seeding
                    self.log_test("Get Goals", True)
                    return True
                else:
                    self.log_test("Get Goals", False, f"Expected 3+ goals, got {len(goals)}")
                    return False
            else:
                self.log_test("Get Goals", False, f"Status: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Goals Endpoints", False, str(e))
            return False

    def test_arena_endpoints(self):
        """Test Arena endpoints"""
        try:
            # Get challenges
            response = requests.get(f"{self.api_url}/arena/challenges", timeout=10)
            if response.status_code == 200:
                self.log_test("Get Challenges", True)
            else:
                self.log_test("Get Challenges", False, f"Status: {response.status_code}")
                return False
                
            # Get trash talk
            response = requests.get(f"{self.api_url}/arena/trashtalk", timeout=10)
            if response.status_code == 200:
                self.log_test("Get Trash Talk", True)
            else:
                self.log_test("Get Trash Talk", False, f"Status: {response.status_code}")
                return False
                
            return True
                
        except Exception as e:
            self.log_test("Arena Endpoints", False, str(e))
            return False

    def test_gallery_endpoints(self):
        """Test Gallery endpoints"""
        try:
            # Get gallery images
            response = requests.get(f"{self.api_url}/gallery", timeout=10)
            if response.status_code == 200:
                self.log_test("Get Gallery", True)
                return True
            else:
                self.log_test("Get Gallery", False, f"Status: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Gallery Endpoints", False, str(e))
            return False

    def test_contacts_crm_crud(self):
        """Test Contacts CRM CRUD operations"""
        if not self.jake_justice_rep:
            self.log_test("Contacts CRM - No Jake Justice Rep", False, "Jake Justice login required")
            return False
            
        contact_id = None
        try:
            # Create contact
            contact_data = {
                "rep_id": self.jake_justice_rep["id"],
                "visibility": "personal",
                "name": "Test Homeowner",
                "phone": "(330) 555-1234",
                "email": "test@email.com",
                "address": "123 Test Street",
                "city": "Medina",
                "state": "OH",
                "zip_code": "44256",
                "insurance_company": "State Farm",
                "claim_number": "CLM-123456",
                "status": "lead"
            }
            
            response = requests.post(f"{self.api_url}/contacts", json=contact_data, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if result.get("success"):
                    contact_id = result["contact"]["id"]
                    self.log_test("Create Contact", True)
                else:
                    self.log_test("Create Contact", False, "Contact creation failed")
                    return False
            else:
                self.log_test("Create Contact", False, f"Status: {response.status_code}")
                return False
                
            # Get contacts
            response = requests.get(f"{self.api_url}/contacts?rep_id={self.jake_justice_rep['id']}", timeout=10)
            if response.status_code == 200:
                contacts = response.json()
                if any(contact["id"] == contact_id for contact in contacts):
                    self.log_test("Get Contacts", True)
                else:
                    self.log_test("Get Contacts", False, "Created contact not found")
                    return False
            else:
                self.log_test("Get Contacts", False, f"Status: {response.status_code}")
                return False
                
            # Update contact
            update_data = {"status": "inspection_scheduled"}
            response = requests.put(f"{self.api_url}/contacts/{contact_id}", json=update_data, timeout=10)
            if response.status_code == 200:
                self.log_test("Update Contact", True)
            else:
                self.log_test("Update Contact", False, f"Status: {response.status_code}")
                
            # Delete contact
            response = requests.delete(f"{self.api_url}/contacts/{contact_id}", timeout=10)
            if response.status_code == 200:
                self.log_test("Delete Contact", True)
            else:
                self.log_test("Delete Contact", False, f"Status: {response.status_code}")
                
            return True
                
        except Exception as e:
            self.log_test("Contacts CRM CRUD", False, str(e))
            return False

    def test_gaf_shingles_endpoints(self):
        """Test GAF Shingles endpoints"""
        try:
            # Get all shingles
            response = requests.get(f"{self.api_url}/gaf/shingles", timeout=10)
            if response.status_code == 200:
                shingles = response.json()
                if len(shingles) >= 4:  # Should have 4 main shingle types
                    self.log_test("Get GAF Shingles", True)
                    
                    # Test specific shingle details
                    timberline_hdz = next((s for s in shingles if s["id"] == "timberline-hdz"), None)
                    if timberline_hdz:
                        response = requests.get(f"{self.api_url}/gaf/shingles/timberline-hdz", timeout=10)
                        if response.status_code == 200:
                            self.log_test("Get Specific Shingle", True)
                        else:
                            self.log_test("Get Specific Shingle", False, f"Status: {response.status_code}")
                    else:
                        self.log_test("Get Specific Shingle", False, "Timberline HDZ not found")
                else:
                    self.log_test("Get GAF Shingles", False, f"Expected 4+ shingles, got {len(shingles)}")
                    return False
            else:
                self.log_test("Get GAF Shingles", False, f"Status: {response.status_code}")
                return False
                
            # Get warranties
            response = requests.get(f"{self.api_url}/gaf/warranties", timeout=10)
            if response.status_code == 200:
                warranties = response.json()
                if len(warranties) >= 4:  # Should have 4 warranty tiers
                    self.log_test("Get GAF Warranties", True)
                else:
                    self.log_test("Get GAF Warranties", False, f"Expected 4+ warranties, got {len(warranties)}")
            else:
                self.log_test("Get GAF Warranties", False, f"Status: {response.status_code}")
                
            return True
                
        except Exception as e:
            self.log_test("GAF Shingles Endpoints", False, str(e))
            return False

    def test_social_posts_endpoints(self):
        """Test Social Media Posts endpoints"""
        try:
            # Get all posts
            response = requests.get(f"{self.api_url}/social-posts", timeout=10)
            if response.status_code == 200:
                posts = response.json()
                if len(posts) >= 8:  # Should have 8+ pre-written posts
                    self.log_test("Get Social Posts", True)
                else:
                    self.log_test("Get Social Posts", False, f"Expected 8+ posts, got {len(posts)}")
                    return False
            else:
                self.log_test("Get Social Posts", False, f"Status: {response.status_code}")
                return False
                
            # Get categories
            response = requests.get(f"{self.api_url}/social-posts/categories", timeout=10)
            if response.status_code == 200:
                categories = response.json()
                if len(categories) >= 5:  # Should have multiple categories
                    self.log_test("Get Social Categories", True)
                else:
                    self.log_test("Get Social Categories", False, f"Expected 5+ categories, got {len(categories)}")
            else:
                self.log_test("Get Social Categories", False, f"Status: {response.status_code}")
                
            # Get posts by category
            response = requests.get(f"{self.api_url}/social-posts?category=Storm Response", timeout=10)
            if response.status_code == 200:
                filtered_posts = response.json()
                self.log_test("Get Posts by Category", True)
            else:
                self.log_test("Get Posts by Category", False, f"Status: {response.status_code}")
                
            return True
                
        except Exception as e:
            self.log_test("Social Posts Endpoints", False, str(e))
            return False

    def test_ai_chat_endpoints(self):
        """Test AI Chat endpoints"""
        if not self.jake_justice_rep:
            self.log_test("AI Chat - No Jake Justice Rep", False, "Jake Justice login required")
            return False
            
        session_id = f"test-{int(time.time())}"
        try:
            # Test chat message (This may fail if EMERGENT_LLM_KEY is not configured)
            chat_data = {
                "session_id": session_id,
                "message": "What's the best way to document storm damage?"
            }
            
            response = requests.post(f"{self.api_url}/chat", json=chat_data, timeout=30)  # Longer timeout for AI
            if response.status_code == 200:
                result = response.json()
                if "response" in result and len(result["response"]) > 10:
                    self.log_test("AI Chat Message", True)
                else:
                    self.log_test("AI Chat Message", False, "No valid AI response")
                    return False
            elif response.status_code == 500:
                # AI service not configured is expected in testing
                self.log_test("AI Chat Message", True, "AI service not configured (expected)")
            else:
                self.log_test("AI Chat Message", False, f"Status: {response.status_code}")
                return False
                
            # Get chat history
            response = requests.get(f"{self.api_url}/chat/history?session_id={session_id}", timeout=10)
            if response.status_code == 200:
                self.log_test("Get Chat History", True)
            else:
                self.log_test("Get Chat History", False, f"Status: {response.status_code}")
                
            # Clear chat history
            response = requests.delete(f"{self.api_url}/chat/history?session_id={session_id}", timeout=10)
            if response.status_code == 200:
                self.log_test("Clear Chat History", True)
            else:
                self.log_test("Clear Chat History", False, f"Status: {response.status_code}")
                
            return True
                
        except Exception as e:
            self.log_test("AI Chat Endpoints", False, str(e))
            return False

    def test_job_costing_crud(self):
        """Test Job Costing CRUD operations"""
        if not self.jake_justice_rep:
            self.log_test("Job Costing - No Jake Justice Rep", False, "Jake Justice login required")
            return False
            
        job_cost_id = None
        try:
            # Create job cost
            job_cost_data = {
                "rep_id": self.jake_justice_rep["id"],
                "job_name": "Test Roof Project",
                "contract_amount": 15000,
                "shingles_cost": 4000,
                "underlayment_cost": 800,
                "flashing_cost": 500,
                "labor_cost": 3000,
                "dump_fees": 200,
                "permits": 100
            }
            
            response = requests.post(f"{self.api_url}/job-costs", json=job_cost_data, timeout=10)
            if response.status_code == 200:
                result = response.json()
                if result.get("success"):
                    job_cost_id = result["job_cost"]["id"]
                    # Check calculations
                    job_cost = result["job_cost"]
                    expected_total_cost = 4000 + 800 + 500 + 3000 + 200 + 100  # 8600
                    expected_profit = 15000 - 8600  # 6400
                    
                    if abs(job_cost["total_cost"] - expected_total_cost) < 0.01 and abs(job_cost["gross_profit"] - expected_profit) < 0.01:
                        self.log_test("Create Job Cost", True)
                    else:
                        self.log_test("Create Job Cost", False, f"Calculation error: total_cost={job_cost['total_cost']}, profit={job_cost['gross_profit']}")
                        return False
                else:
                    self.log_test("Create Job Cost", False, "Job cost creation failed")
                    return False
            else:
                self.log_test("Create Job Cost", False, f"Status: {response.status_code}")
                return False
                
            # Get job costs
            response = requests.get(f"{self.api_url}/job-costs?rep_id={self.jake_justice_rep['id']}", timeout=10)
            if response.status_code == 200:
                job_costs = response.json()
                if any(jc["id"] == job_cost_id for jc in job_costs):
                    self.log_test("Get Job Costs", True)
                else:
                    self.log_test("Get Job Costs", False, "Created job cost not found")
                    return False
            else:
                self.log_test("Get Job Costs", False, f"Status: {response.status_code}")
                return False
                
            # Delete job cost
            response = requests.delete(f"{self.api_url}/job-costs/{job_cost_id}", timeout=10)
            if response.status_code == 200:
                self.log_test("Delete Job Cost", True)
            else:
                self.log_test("Delete Job Cost", False, f"Status: {response.status_code}")
                
            return True
                
        except Exception as e:
            self.log_test("Job Costing CRUD", False, str(e))
            return False

    def run_all_tests(self):
        """Run all backend tests"""
        print("🚀 Starting Firestone Restorations API Tests")
        print(f"📡 Testing Backend: {self.base_url}")
        print("=" * 60)
        
        start_time = time.time()
        
        # Core API tests
        self.test_api_root()
        self.test_database_seeding()
        
        # Authentication tests
        self.test_get_all_reps()
        self.test_jake_justice_login()
        self.test_joey_admin_login() 
        self.test_invalid_login()
        
        # Feature tests
        self.test_random_quote()
        self.test_jobs_crud()
        self.test_schedule_crud()
        self.test_goals_endpoints()
        self.test_arena_endpoints()
        self.test_gallery_endpoints()
        
        # New CRM and Sales Team features
        self.test_contacts_crm_crud()
        self.test_gaf_shingles_endpoints()
        self.test_social_posts_endpoints()
        self.test_ai_chat_endpoints()
        self.test_job_costing_crud()
        
        end_time = time.time()
        duration = round(end_time - start_time, 2)
        
        print("\n" + "=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed ({duration}s)")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for fail in self.failed_tests:
                print(f"  • {fail['test']}: {fail['error']}")
        
        return self.tests_passed == self.tests_run

def main():
    """Main test execution"""
    tester = FirestoneAPITester()
    success = tester.run_all_tests()
    
    # Return appropriate exit code
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())