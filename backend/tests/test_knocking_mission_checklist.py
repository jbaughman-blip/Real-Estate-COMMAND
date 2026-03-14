"""
Test Suite for Door Knocking, Daily Mission Log, and Inspection Checklist APIs
Tests the new sales tracking features:
1. Door Knocking - GPS tracking, status buttons (Inspected, Come Back Later, New Roof, Not Interested)
2. Daily Mission Log - Goals (Doors Knocked, Leads Generated, Appointments Set, Miles Driven) and activity tracking  
3. Inspection Checklist - Categories (Shingles, Flashing, etc.), status buttons, customization
"""
import pytest
import requests
import os
import uuid
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')
API_URL = f"{BASE_URL}/api"

# Test user credentials
TEST_REP_ID = f"test_rep_{uuid.uuid4().hex[:8]}"
TEST_REP_NAME = "Test Sales Rep"
TODAY = datetime.now().strftime("%Y-%m-%d")


class TestKnockingAPI:
    """Door Knocking API tests"""
    
    created_house_id = None
    
    def test_get_houses_empty(self):
        """GET /api/knocking/houses returns empty list for new rep"""
        response = requests.get(f"{API_URL}/knocking/houses?rep_id={TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "houses" in data
        assert isinstance(data["houses"], list)
        print(f"✓ GET /api/knocking/houses returns houses list")
    
    def test_create_house_inspected(self):
        """POST /api/knocking/houses creates house with 'inspected' status"""
        payload = {
            "address": "123 Test Street, Austin, TX 78701",
            "status": "inspected",
            "notes": "Test inspection - good condition",
            "rep_id": TEST_REP_ID,
            "rep_name": TEST_REP_NAME,
            "location": {"lat": 30.2672, "lng": -97.7431}
        }
        response = requests.post(f"{API_URL}/knocking/houses", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert "house" in data
        assert data["house"]["status"] == "inspected"
        assert data["house"]["address"] == payload["address"]
        assert "id" in data["house"]
        assert "knocked_at" in data["house"]
        TestKnockingAPI.created_house_id = data["house"]["id"]
        print(f"✓ POST /api/knocking/houses - status 'inspected' works")
    
    def test_create_house_come_back(self):
        """POST /api/knocking/houses creates house with 'come_back' status"""
        payload = {
            "address": "456 Test Avenue, Austin, TX 78702",
            "status": "come_back",
            "notes": "Nobody home, leave card",
            "rep_id": TEST_REP_ID,
            "rep_name": TEST_REP_NAME,
            "location": {"lat": 30.2682, "lng": -97.7441}
        }
        response = requests.post(f"{API_URL}/knocking/houses", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["house"]["status"] == "come_back"
        print(f"✓ POST /api/knocking/houses - status 'come_back' works")
    
    def test_create_house_new_roof(self):
        """POST /api/knocking/houses creates house with 'new_roof' status"""
        payload = {
            "address": "789 Test Blvd, Austin, TX 78703",
            "status": "new_roof",
            "notes": "Recently replaced roof",
            "rep_id": TEST_REP_ID,
            "rep_name": TEST_REP_NAME,
            "location": None
        }
        response = requests.post(f"{API_URL}/knocking/houses", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["house"]["status"] == "new_roof"
        print(f"✓ POST /api/knocking/houses - status 'new_roof' works")
    
    def test_create_house_not_interested(self):
        """POST /api/knocking/houses creates house with 'not_interested' status"""
        payload = {
            "address": "101 Test Lane, Austin, TX 78704",
            "status": "not_interested",
            "notes": "Not interested at this time",
            "rep_id": TEST_REP_ID,
            "rep_name": TEST_REP_NAME,
            "location": {"lat": 30.2692, "lng": -97.7451}
        }
        response = requests.post(f"{API_URL}/knocking/houses", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["house"]["status"] == "not_interested"
        print(f"✓ POST /api/knocking/houses - status 'not_interested' works")
    
    def test_get_houses_after_creation(self):
        """GET /api/knocking/houses returns all created houses"""
        response = requests.get(f"{API_URL}/knocking/houses?rep_id={TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert len(data["houses"]) >= 4
        print(f"✓ GET /api/knocking/houses returns {len(data['houses'])} houses")
    
    def test_update_house_status(self):
        """PUT /api/knocking/houses/{id} updates house status"""
        if not TestKnockingAPI.created_house_id:
            pytest.skip("No house created to update")
        
        payload = {"status": "come_back", "notes": "Updated - callback requested"}
        response = requests.put(
            f"{API_URL}/knocking/houses/{TestKnockingAPI.created_house_id}",
            json=payload
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print(f"✓ PUT /api/knocking/houses/{TestKnockingAPI.created_house_id} - status updated")
    
    def test_get_knocking_stats(self):
        """GET /api/knocking/stats/{rep_id} returns stats"""
        response = requests.get(f"{API_URL}/knocking/stats/{TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "today" in data
        assert "all_time" in data
        assert "total" in data["today"]
        print(f"✓ GET /api/knocking/stats/{TEST_REP_ID} - today total: {data['today']['total']}, all_time: {data['all_time']}")
    
    def test_delete_house(self):
        """DELETE /api/knocking/houses/{id} removes house"""
        if not TestKnockingAPI.created_house_id:
            pytest.skip("No house created to delete")
        
        response = requests.delete(f"{API_URL}/knocking/houses/{TestKnockingAPI.created_house_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print(f"✓ DELETE /api/knocking/houses/{TestKnockingAPI.created_house_id} - house deleted")


class TestMissionLogAPI:
    """Daily Mission Log API tests"""
    
    def test_get_mission_log_empty(self):
        """GET /api/mission-log/{rep_id}/{date} returns null for new log"""
        response = requests.get(f"{API_URL}/mission-log/{TEST_REP_ID}/{TODAY}")
        assert response.status_code == 200
        data = response.json()
        assert "log" in data
        print(f"✓ GET /api/mission-log/{TEST_REP_ID}/{TODAY} returns log state")
    
    def test_update_mission_log_goals(self):
        """PUT /api/mission-log/{rep_id}/{date} updates goals"""
        payload = {
            "goals": {
                "doors_knocked": {"target": 50, "current": 15},
                "leads_generated": {"target": 5, "current": 2},
                "appointments_set": {"target": 3, "current": 1},
                "miles_driven": {"target": 30, "current": 12}
            }
        }
        response = requests.put(f"{API_URL}/mission-log/{TEST_REP_ID}/{TODAY}", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print(f"✓ PUT /api/mission-log/{TEST_REP_ID}/{TODAY} - goals updated")
    
    def test_verify_goals_persisted(self):
        """GET /api/mission-log/{rep_id}/{date} verifies goals were persisted"""
        response = requests.get(f"{API_URL}/mission-log/{TEST_REP_ID}/{TODAY}")
        assert response.status_code == 200
        data = response.json()
        assert data["log"] is not None
        assert "goals" in data["log"]
        assert data["log"]["goals"]["doors_knocked"]["current"] == 15
        assert data["log"]["goals"]["leads_generated"]["current"] == 2
        print(f"✓ Goals persisted: doors_knocked=15, leads_generated=2")
    
    def test_update_mission_log_activities(self):
        """PUT /api/mission-log/{rep_id}/{date} adds activities"""
        payload = {
            "activities": [
                {
                    "id": str(uuid.uuid4()),
                    "type": "knocking",
                    "notes": "Morning canvassing session",
                    "duration": 120,
                    "timestamp": datetime.now().isoformat()
                },
                {
                    "id": str(uuid.uuid4()),
                    "type": "phone_calls",
                    "notes": "Follow-up calls",
                    "duration": 45,
                    "timestamp": datetime.now().isoformat()
                }
            ]
        }
        response = requests.put(f"{API_URL}/mission-log/{TEST_REP_ID}/{TODAY}", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print(f"✓ PUT /api/mission-log - activities logged")
    
    def test_get_mission_stats(self):
        """GET /api/mission-log/{rep_id}/stats returns streak and weekly data"""
        response = requests.get(f"{API_URL}/mission-log/{TEST_REP_ID}/stats")
        assert response.status_code == 200
        data = response.json()
        assert "streak" in data
        assert "weekly" in data
        assert isinstance(data["weekly"], list)
        print(f"✓ GET /api/mission-log/{TEST_REP_ID}/stats - streak: {data['streak']}, weekly data: {len(data['weekly'])} days")
    
    def test_get_mission_history(self):
        """GET /api/mission-log/{rep_id}/history returns log history"""
        response = requests.get(f"{API_URL}/mission-log/{TEST_REP_ID}/history?limit=10")
        assert response.status_code == 200
        data = response.json()
        assert "logs" in data
        assert isinstance(data["logs"], list)
        print(f"✓ GET /api/mission-log/{TEST_REP_ID}/history - {len(data['logs'])} logs")


class TestChecklistAPI:
    """Inspection Checklist API tests"""
    
    created_inspection_id = None
    
    def test_get_template_default(self):
        """GET /api/checklist/template returns null for default template"""
        response = requests.get(f"{API_URL}/checklist/template?rep_id={TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "template" in data
        print(f"✓ GET /api/checklist/template - returns template state")
    
    def test_save_custom_template(self):
        """POST /api/checklist/template saves custom template"""
        payload = {
            "rep_id": TEST_REP_ID,
            "template": [
                {
                    "category": "Shingles",
                    "items": [
                        {"id": "shingles_missing", "label": "Missing shingles", "required": True},
                        {"id": "shingles_curling", "label": "Curling or buckling", "required": True},
                        {"id": "custom_item", "label": "Custom check item", "required": False}
                    ]
                },
                {
                    "category": "Flashing",
                    "items": [
                        {"id": "flashing_chimney", "label": "Chimney flashing condition", "required": True}
                    ]
                }
            ]
        }
        response = requests.post(f"{API_URL}/checklist/template", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print(f"✓ POST /api/checklist/template - custom template saved")
    
    def test_verify_template_persisted(self):
        """GET /api/checklist/template verifies template was saved"""
        response = requests.get(f"{API_URL}/checklist/template?rep_id={TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert data["template"] is not None
        assert len(data["template"]) == 2
        assert data["template"][0]["category"] == "Shingles"
        print(f"✓ Custom template persisted with {len(data['template'])} categories")
    
    def test_get_inspections_empty(self):
        """GET /api/checklist/inspections returns empty list initially"""
        response = requests.get(f"{API_URL}/checklist/inspections?rep_id={TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert "inspections" in data
        assert isinstance(data["inspections"], list)
        print(f"✓ GET /api/checklist/inspections returns inspections list")
    
    def test_save_inspection(self):
        """POST /api/checklist/inspections saves inspection data"""
        payload = {
            "rep_id": TEST_REP_ID,
            "rep_name": TEST_REP_NAME,
            "customer_name": "John Smith",
            "address": "123 Test Street, Austin, TX 78701",
            "checklist_data": {
                "shingles_missing": {"status": "good", "notes": "No issues"},
                "shingles_curling": {"status": "fair", "notes": "Minor curling on south side"},
                "flashing_chimney": {"status": "damaged", "notes": "Needs replacement"}
            },
            "photos": {
                "shingles_curling": ["base64_photo_data_here"],
                "flashing_chimney": ["base64_photo_data_1", "base64_photo_data_2"]
            },
            "completion_percentage": 75
        }
        response = requests.post(f"{API_URL}/checklist/inspections", json=payload)
        assert response.status_code == 200
        data = response.json()
        assert "inspection" in data
        assert data["inspection"]["customer_name"] == "John Smith"
        assert data["inspection"]["completion_percentage"] == 75
        assert "id" in data["inspection"]
        TestChecklistAPI.created_inspection_id = data["inspection"]["id"]
        print(f"✓ POST /api/checklist/inspections - inspection saved with id: {TestChecklistAPI.created_inspection_id}")
    
    def test_get_inspection_detail(self):
        """GET /api/checklist/inspections/{id} returns full inspection"""
        if not TestChecklistAPI.created_inspection_id:
            pytest.skip("No inspection created")
        
        response = requests.get(f"{API_URL}/checklist/inspections/{TestChecklistAPI.created_inspection_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["customer_name"] == "John Smith"
        assert "checklist_data" in data
        assert data["checklist_data"]["shingles_missing"]["status"] == "good"
        assert data["checklist_data"]["flashing_chimney"]["status"] == "damaged"
        print(f"✓ GET /api/checklist/inspections/{TestChecklistAPI.created_inspection_id} - full inspection retrieved")
    
    def test_get_inspections_list(self):
        """GET /api/checklist/inspections returns list with created inspection"""
        response = requests.get(f"{API_URL}/checklist/inspections?rep_id={TEST_REP_ID}")
        assert response.status_code == 200
        data = response.json()
        assert len(data["inspections"]) >= 1
        print(f"✓ GET /api/checklist/inspections returns {len(data['inspections'])} inspections")
    
    def test_delete_inspection(self):
        """DELETE /api/checklist/inspections/{id} removes inspection"""
        if not TestChecklistAPI.created_inspection_id:
            pytest.skip("No inspection created to delete")
        
        response = requests.delete(f"{API_URL}/checklist/inspections/{TestChecklistAPI.created_inspection_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print(f"✓ DELETE /api/checklist/inspections/{TestChecklistAPI.created_inspection_id} - inspection deleted")


# Cleanup test data
@pytest.fixture(scope="module", autouse=True)
def cleanup_test_data():
    """Cleanup test data after all tests complete"""
    yield
    # Clean up knocked houses
    try:
        response = requests.get(f"{API_URL}/knocking/houses?rep_id={TEST_REP_ID}")
        if response.status_code == 200:
            houses = response.json().get("houses", [])
            for house in houses:
                requests.delete(f"{API_URL}/knocking/houses/{house['id']}")
            print(f"Cleaned up {len(houses)} test houses")
    except Exception as e:
        print(f"Cleanup error: {e}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
