"""
Schedule Features Testing
Tests for Schedule CRUD operations and email reminder functionality
"""
import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestScheduleAPI:
    """Test Schedule CRUD endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test data"""
        self.test_week_start = datetime.now().strftime("%Y-%m-%d")
        self.test_item_ids = []
    
    def test_get_schedule_empty(self):
        """Test GET /api/schedule returns list (possibly empty)"""
        # Use a far future week to get empty result
        far_future = (datetime.now() + timedelta(days=365)).strftime("%Y-%m-%d")
        response = requests.get(f"{BASE_URL}/api/schedule?week_start={far_future}")
        assert response.status_code == 200
        assert isinstance(response.json(), list)
        print(f"GET /api/schedule (empty week): status={response.status_code}, count={len(response.json())}")
    
    def test_get_schedule_current_week(self):
        """Test GET /api/schedule for current week"""
        # Get monday of current week
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        response = requests.get(f"{BASE_URL}/api/schedule?week_start={week_start}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"GET /api/schedule (current week {week_start}): status={response.status_code}, count={len(data)}")
        
        # Verify item structure if items exist
        if data:
            item = data[0]
            assert "id" in item
            assert "crew" in item
            assert "day" in item
            assert "job_name" in item
            print(f"First item: crew={item.get('crew')}, day={item.get('day')}, job={item.get('job_name')}")
    
    def test_get_schedule_without_week_filter(self):
        """Test GET /api/schedule without week_start returns all items"""
        response = requests.get(f"{BASE_URL}/api/schedule")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"GET /api/schedule (no filter): status={response.status_code}, count={len(data)}")
    
    def test_create_schedule_item(self):
        """Test POST /api/schedule creates new schedule item"""
        # Get monday of current week
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        payload = {
            "crew": 1,
            "day": "Mon",
            "job_name": "TEST_Schedule_Item",
            "job_type": "new",
            "address": "123 Test Street, Medina, OH",
            "notes": "Test notes for schedule item",
            "week_start": week_start,
            "contact_id": None,
            "contact_name": "Test Customer",
            "contact_email": "test@example.com",
            "contact_phone": "555-1234",
            "scheduled_time": "9:00 AM"
        }
        
        response = requests.post(f"{BASE_URL}/api/schedule", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        assert "item" in data
        
        item = data["item"]
        assert item["job_name"] == "TEST_Schedule_Item"
        assert item["crew"] == 1
        assert item["day"] == "Mon"
        assert item["job_type"] == "new"
        assert item["address"] == "123 Test Street, Medina, OH"
        assert item["scheduled_time"] == "9:00 AM"
        assert "id" in item
        
        # Store item id for cleanup
        self.test_item_ids.append(item["id"])
        print(f"POST /api/schedule: status={response.status_code}, id={item['id']}, job={item['job_name']}")
        
        return item["id"]
    
    def test_create_schedule_item_minimal(self):
        """Test POST /api/schedule with minimal required fields"""
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        payload = {
            "crew": 2,
            "day": "Tue",
            "job_name": "TEST_Minimal_Item",
            "job_type": "repair",
            "address": "456 Minimal St",
            "week_start": week_start
        }
        
        response = requests.post(f"{BASE_URL}/api/schedule", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        
        item = data["item"]
        assert item["crew"] == 2
        assert item["day"] == "Tue"
        assert item["job_type"] == "repair"
        
        self.test_item_ids.append(item["id"])
        print(f"POST /api/schedule (minimal): status={response.status_code}, id={item['id']}")
        
        return item["id"]
    
    def test_update_schedule_item_crew(self):
        """Test PUT /api/schedule/{item_id} - update crew (drag-drop)"""
        # First create an item
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        create_payload = {
            "crew": 1,
            "day": "Wed",
            "job_name": "TEST_Update_Crew",
            "job_type": "new",
            "address": "789 Update St",
            "week_start": week_start
        }
        
        create_res = requests.post(f"{BASE_URL}/api/schedule", json=create_payload)
        assert create_res.status_code == 200
        item_id = create_res.json()["item"]["id"]
        self.test_item_ids.append(item_id)
        
        # Now update crew (simulating drag-drop)
        update_payload = {"crew": 3}
        update_res = requests.put(f"{BASE_URL}/api/schedule/{item_id}", json=update_payload)
        assert update_res.status_code == 200
        data = update_res.json()
        assert data.get("success") == True
        assert data["item"]["crew"] == 3
        print(f"PUT /api/schedule/{item_id} (crew update): status={update_res.status_code}, new_crew=3")
    
    def test_update_schedule_item_day(self):
        """Test PUT /api/schedule/{item_id} - update day (drag-drop)"""
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        create_payload = {
            "crew": 2,
            "day": "Mon",
            "job_name": "TEST_Update_Day",
            "job_type": "repair",
            "address": "321 Day Change Ave",
            "week_start": week_start
        }
        
        create_res = requests.post(f"{BASE_URL}/api/schedule", json=create_payload)
        assert create_res.status_code == 200
        item_id = create_res.json()["item"]["id"]
        self.test_item_ids.append(item_id)
        
        # Update day
        update_payload = {"day": "Fri"}
        update_res = requests.put(f"{BASE_URL}/api/schedule/{item_id}", json=update_payload)
        assert update_res.status_code == 200
        data = update_res.json()
        assert data["item"]["day"] == "Fri"
        print(f"PUT /api/schedule/{item_id} (day update): status={update_res.status_code}, new_day=Fri")
    
    def test_update_schedule_item_crew_and_day(self):
        """Test PUT /api/schedule/{item_id} - update both crew and day (drag-drop between cells)"""
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        create_payload = {
            "crew": 1,
            "day": "Mon",
            "job_name": "TEST_Move_Both",
            "job_type": "insurance",
            "address": "555 Move St",
            "week_start": week_start
        }
        
        create_res = requests.post(f"{BASE_URL}/api/schedule", json=create_payload)
        assert create_res.status_code == 200
        item_id = create_res.json()["item"]["id"]
        self.test_item_ids.append(item_id)
        
        # Update both crew and day
        update_payload = {"crew": 4, "day": "Thu"}
        update_res = requests.put(f"{BASE_URL}/api/schedule/{item_id}", json=update_payload)
        assert update_res.status_code == 200
        data = update_res.json()
        assert data["item"]["crew"] == 4
        assert data["item"]["day"] == "Thu"
        print(f"PUT /api/schedule/{item_id} (crew+day): status={update_res.status_code}, crew=4, day=Thu")
    
    def test_update_schedule_item_nonexistent(self):
        """Test PUT /api/schedule/{item_id} with nonexistent ID returns 404"""
        update_payload = {"crew": 2}
        response = requests.put(f"{BASE_URL}/api/schedule/nonexistent-id-12345", json=update_payload)
        assert response.status_code == 404
        print(f"PUT /api/schedule/nonexistent (404 expected): status={response.status_code}")
    
    def test_update_schedule_item_empty_payload(self):
        """Test PUT /api/schedule/{item_id} with empty payload returns 400"""
        # First create an item
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        create_payload = {
            "crew": 1,
            "day": "Mon",
            "job_name": "TEST_Empty_Update",
            "job_type": "new",
            "address": "Empty St",
            "week_start": week_start
        }
        
        create_res = requests.post(f"{BASE_URL}/api/schedule", json=create_payload)
        item_id = create_res.json()["item"]["id"]
        self.test_item_ids.append(item_id)
        
        # Try to update with empty payload - all optional fields set to None
        update_payload = {}
        response = requests.put(f"{BASE_URL}/api/schedule/{item_id}", json=update_payload)
        assert response.status_code == 400
        print(f"PUT /api/schedule (empty payload, 400 expected): status={response.status_code}")
    
    def test_delete_schedule_item(self):
        """Test DELETE /api/schedule/{item_id}"""
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        # Create item to delete
        create_payload = {
            "crew": 5,
            "day": "Sat",
            "job_name": "TEST_Delete_Me",
            "job_type": "repair",
            "address": "999 Delete St",
            "week_start": week_start
        }
        
        create_res = requests.post(f"{BASE_URL}/api/schedule", json=create_payload)
        assert create_res.status_code == 200
        item_id = create_res.json()["item"]["id"]
        
        # Delete the item
        delete_res = requests.delete(f"{BASE_URL}/api/schedule/{item_id}")
        assert delete_res.status_code == 200
        data = delete_res.json()
        assert data.get("success") == True
        print(f"DELETE /api/schedule/{item_id}: status={delete_res.status_code}")
        
        # Verify item is deleted by trying to update it
        verify_res = requests.put(f"{BASE_URL}/api/schedule/{item_id}", json={"crew": 1})
        assert verify_res.status_code == 404
        print(f"Verify deletion (404 expected): status={verify_res.status_code}")
    
    def test_delete_schedule_item_nonexistent(self):
        """Test DELETE /api/schedule/{item_id} with nonexistent ID returns 404"""
        response = requests.delete(f"{BASE_URL}/api/schedule/nonexistent-delete-12345")
        assert response.status_code == 404
        print(f"DELETE /api/schedule/nonexistent (404 expected): status={response.status_code}")
    
    def test_create_schedule_with_contact_linking(self):
        """Test POST /api/schedule with contact linking data"""
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        payload = {
            "crew": 3,
            "day": "Wed",
            "job_name": "TEST_Contact_Link",
            "job_type": "insurance",
            "address": "123 Contact Link Dr",
            "week_start": week_start,
            "contact_id": "test-contact-123",
            "contact_name": "John Doe",
            "contact_email": "john.doe@example.com",
            "contact_phone": "555-123-4567",
            "scheduled_time": "10:30 AM",
            "notes": "Customer appointment linked from CRM"
        }
        
        response = requests.post(f"{BASE_URL}/api/schedule", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        
        item = data["item"]
        assert item["contact_id"] == "test-contact-123"
        assert item["contact_name"] == "John Doe"
        assert item["contact_email"] == "john.doe@example.com"
        assert item["contact_phone"] == "555-123-4567"
        
        self.test_item_ids.append(item["id"])
        print(f"POST /api/schedule (with contact): status={response.status_code}, contact={item['contact_name']}")


class TestScheduleReminder:
    """Test Schedule Email Reminder endpoint"""
    
    def test_send_reminder_no_email(self):
        """Test POST /api/schedule/{item_id}/send-reminder with no contact email returns 400"""
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        # Create item without email
        create_payload = {
            "crew": 1,
            "day": "Mon",
            "job_name": "TEST_No_Email_Reminder",
            "job_type": "new",
            "address": "No Email St",
            "week_start": week_start,
            "contact_email": None
        }
        
        create_res = requests.post(f"{BASE_URL}/api/schedule", json=create_payload)
        assert create_res.status_code == 200
        item_id = create_res.json()["item"]["id"]
        
        # Try to send reminder (should fail - no email)
        reminder_res = requests.post(f"{BASE_URL}/api/schedule/{item_id}/send-reminder")
        assert reminder_res.status_code == 400
        assert "No contact email" in reminder_res.json().get("detail", "")
        print(f"POST /api/schedule/{item_id}/send-reminder (no email, 400 expected): status={reminder_res.status_code}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/schedule/{item_id}")
    
    def test_send_reminder_nonexistent_item(self):
        """Test POST /api/schedule/{item_id}/send-reminder with nonexistent ID returns 404"""
        response = requests.post(f"{BASE_URL}/api/schedule/nonexistent-reminder-12345/send-reminder")
        assert response.status_code == 404
        print(f"POST /api/schedule/nonexistent/send-reminder (404 expected): status={response.status_code}")
    
    def test_send_reminder_gmail_not_connected(self):
        """Test POST /api/schedule/{item_id}/send-reminder when Gmail not connected returns 400"""
        today = datetime.now()
        monday = today - timedelta(days=today.weekday())
        week_start = monday.strftime("%Y-%m-%d")
        
        # Create item WITH email
        create_payload = {
            "crew": 1,
            "day": "Tue",
            "job_name": "TEST_Gmail_Not_Connected",
            "job_type": "new",
            "address": "Gmail Test St",
            "week_start": week_start,
            "contact_email": "test@example.com",
            "contact_name": "Test Person"
        }
        
        create_res = requests.post(f"{BASE_URL}/api/schedule", json=create_payload)
        assert create_res.status_code == 200
        item_id = create_res.json()["item"]["id"]
        
        # Try to send reminder (should fail - Gmail not connected)
        reminder_res = requests.post(f"{BASE_URL}/api/schedule/{item_id}/send-reminder")
        # Expected: 400 (Gmail not connected) or 500 (if it tries to send but fails)
        assert reminder_res.status_code in [400, 500]
        detail = reminder_res.json().get("detail", "")
        # Should indicate Gmail issue
        assert "Gmail" in detail or "gmail" in detail.lower() or "Failed" in detail
        print(f"POST /api/schedule/{item_id}/send-reminder (gmail not connected): status={reminder_res.status_code}, detail={detail}")
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/schedule/{item_id}")


class TestWeatherAPI:
    """Test Weather API endpoint for Schedule page"""
    
    def test_get_weather_default_location(self):
        """Test GET /api/weather with default location"""
        response = requests.get(f"{BASE_URL}/api/weather?location=44256")
        assert response.status_code == 200
        data = response.json()
        
        # Check response structure
        if "error" not in data:
            assert "location" in data or "current" in data
            print(f"GET /api/weather: status={response.status_code}, location={data.get('location', 'N/A')}")
            
            # Check for daily forecast
            if "daily" in data:
                assert isinstance(data["daily"], list)
                print(f"Daily forecast count: {len(data['daily'])}")
        else:
            print(f"GET /api/weather: status={response.status_code}, error={data.get('error')}")
    
    def test_get_weather_custom_location(self):
        """Test GET /api/weather with custom location"""
        response = requests.get(f"{BASE_URL}/api/weather?location=Medina,OH")
        assert response.status_code == 200
        data = response.json()
        print(f"GET /api/weather (Medina,OH): status={response.status_code}")


class TestContactsForSchedule:
    """Test contacts endpoint used by Schedule page for contact search"""
    
    def test_get_contacts_for_schedule_search(self):
        """Test GET /api/contacts returns contacts for schedule search"""
        # First we need a rep_id - let's use the login to get one
        login_res = requests.post(f"{BASE_URL}/api/auth/login", json={"name": "Joey", "pin": "0000"})
        assert login_res.status_code == 200
        rep_id = login_res.json()["rep"]["id"]
        
        # Get contacts
        response = requests.get(f"{BASE_URL}/api/contacts?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"GET /api/contacts (for schedule search): status={response.status_code}, count={len(data)}")
        
        # Verify contact structure if contacts exist
        if data:
            contact = data[0]
            assert "name" in contact
            assert "address" in contact
            print(f"First contact: {contact.get('name')}, {contact.get('address')}")


# Cleanup fixture to run after all tests
@pytest.fixture(scope="module", autouse=True)
def cleanup_test_data():
    """Cleanup TEST_ prefixed schedule items after tests"""
    yield
    # After tests complete, delete all test items
    response = requests.get(f"{BASE_URL}/api/schedule")
    if response.status_code == 200:
        items = response.json()
        for item in items:
            if item.get("job_name", "").startswith("TEST_"):
                requests.delete(f"{BASE_URL}/api/schedule/{item['id']}")
                print(f"Cleaned up test item: {item['id']}")
