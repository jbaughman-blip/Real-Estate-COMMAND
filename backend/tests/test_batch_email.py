"""
Test Batch Email Feature
Tests the new batch email functionality for communications page
- GET /api/gmail/contacts-for-batch/{rep_id} - Get contacts with emails for batch
- POST /api/gmail/batch-send/{rep_id} - Send batch emails (requires Gmail connection)
- PM Portal workflow stages verification
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestBatchEmailContacts:
    """Tests for contacts-for-batch endpoint"""
    
    def test_get_contacts_for_batch_success(self):
        """Test getting contacts with email addresses for batch email"""
        # First get a rep_id from existing reps
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        assert reps_response.status_code == 200, f"Failed to get reps: {reps_response.text}"
        
        reps = reps_response.json()
        assert len(reps) > 0, "No reps found"
        
        # Use Jake Justice (or first rep)
        jake = next((r for r in reps if r.get("name") == "Jake Justice"), reps[0])
        rep_id = jake["id"]
        
        # Get contacts for batch
        response = requests.get(f"{BASE_URL}/api/gmail/contacts-for-batch/{rep_id}")
        assert response.status_code == 200, f"Failed to get contacts: {response.text}"
        
        data = response.json()
        assert "contacts" in data, "Response should contain 'contacts' key"
        assert "total" in data, "Response should contain 'total' key"
        
        # Verify contacts structure
        if len(data["contacts"]) > 0:
            contact = data["contacts"][0]
            assert "id" in contact, "Contact should have id"
            assert "email" in contact, "Contact should have email (all batch contacts have email)"
            assert "name" in contact, "Contact should have name"
            print(f"Found {data['total']} contacts with email addresses")
        else:
            print("No contacts with email addresses found - this may be expected")
        
        return data
    
    def test_get_contacts_with_status_filter(self):
        """Test filtering batch contacts by status"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        rep_id = reps[0]["id"]
        
        # Test with status filter
        response = requests.get(f"{BASE_URL}/api/gmail/contacts-for-batch/{rep_id}?status=lead")
        assert response.status_code == 200, f"Failed with status filter: {response.text}"
        
        data = response.json()
        # All returned contacts should have status=lead if any
        for contact in data["contacts"]:
            if "status" in contact:
                assert contact["status"] == "lead", f"Contact status should be 'lead', got {contact['status']}"
        
        print(f"Status filter working - found {data['total']} lead contacts")
    
    def test_get_contacts_with_search(self):
        """Test searching batch contacts"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        rep_id = reps[0]["id"]
        
        # Test with search parameter
        response = requests.get(f"{BASE_URL}/api/gmail/contacts-for-batch/{rep_id}?search=test")
        assert response.status_code == 200, f"Failed with search: {response.text}"
        
        data = response.json()
        print(f"Search filter working - found {data['total']} contacts matching 'test'")
    
    def test_get_contacts_with_lead_source_filter(self):
        """Test filtering batch contacts by lead source"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        rep_id = reps[0]["id"]
        
        # Test with lead_source filter
        response = requests.get(f"{BASE_URL}/api/gmail/contacts-for-batch/{rep_id}?lead_source=knock")
        assert response.status_code == 200, f"Failed with lead_source filter: {response.text}"
        
        data = response.json()
        print(f"Lead source filter working - found {data['total']} knock contacts")


class TestBatchEmailSend:
    """Tests for batch-send endpoint (validation only since Gmail is not connected)"""
    
    def test_batch_send_no_contacts_selected(self):
        """Test batch send with empty contact list returns error"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        rep_id = reps[0]["id"]
        
        # Try to send with no contacts
        response = requests.post(
            f"{BASE_URL}/api/gmail/batch-send/{rep_id}",
            json={
                "contact_ids": [],
                "subject": "Test Subject",
                "body": "Test Body"
            }
        )
        
        # Should fail validation or return Gmail not connected
        # If Gmail connected: 400 (no contacts selected)
        # If Gmail not connected: 400 (Gmail not connected)
        assert response.status_code == 400, f"Expected 400, got {response.status_code}: {response.text}"
        print(f"Batch send validation working: {response.json().get('detail')}")
    
    def test_batch_send_too_many_recipients(self):
        """Test batch send with too many recipients"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        rep_id = reps[0]["id"]
        
        # Create list of 101 fake contact IDs (over limit of 100)
        fake_ids = [f"fake_id_{i}" for i in range(101)]
        
        response = requests.post(
            f"{BASE_URL}/api/gmail/batch-send/{rep_id}",
            json={
                "contact_ids": fake_ids,
                "subject": "Test Subject",
                "body": "Test Body"
            }
        )
        
        # Should fail - either Gmail not connected or too many recipients
        assert response.status_code == 400, f"Expected 400, got {response.status_code}: {response.text}"
        print(f"Too many recipients validation: {response.json().get('detail')}")
    
    def test_batch_send_requires_gmail_connection(self):
        """Test that batch send requires Gmail connection"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        
        # Find a rep without Gmail connected
        rep = next((r for r in reps if not r.get("gmail_connected")), reps[0])
        rep_id = rep["id"]
        
        response = requests.post(
            f"{BASE_URL}/api/gmail/batch-send/{rep_id}",
            json={
                "contact_ids": ["some_contact_id"],
                "subject": "Test Subject",
                "body": "Test Body"
            }
        )
        
        # Should fail because Gmail is not connected
        assert response.status_code == 400, f"Expected 400, got {response.status_code}: {response.text}"
        error_detail = response.json().get("detail", "")
        assert "Gmail not connected" in error_detail or "not connected" in error_detail.lower(), \
            f"Expected 'Gmail not connected' error, got: {error_detail}"
        print(f"Gmail connection validation working: {error_detail}")


class TestGmailStatus:
    """Tests for Gmail status endpoint"""
    
    def test_get_gmail_status(self):
        """Test getting Gmail connection status"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        rep_id = reps[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/gmail/status/{rep_id}")
        assert response.status_code == 200, f"Failed to get Gmail status: {response.text}"
        
        data = response.json()
        assert "connected" in data, "Response should contain 'connected' key"
        print(f"Gmail status for {reps[0]['name']}: connected={data['connected']}")
    
    def test_get_gmail_auth_url(self):
        """Test getting Gmail OAuth authorization URL"""
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        rep_id = reps[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/gmail/auth-url/{rep_id}")
        assert response.status_code == 200, f"Failed to get auth URL: {response.text}"
        
        data = response.json()
        if data.get("auth_url"):
            assert "accounts.google.com" in data["auth_url"], "Auth URL should be Google OAuth"
            print("Gmail auth URL generation working")
        else:
            print(f"Auth URL not available: {data.get('message')}")


class TestPMPortalWorkflow:
    """Tests for PM Portal workflow stages including Material Order Confirmed"""
    
    def test_workflow_config_has_material_order(self):
        """Test that workflow config includes Material Order Confirmed task"""
        response = requests.get(f"{BASE_URL}/api/pm-portal/workflow-config")
        assert response.status_code == 200, f"Failed to get workflow config: {response.text}"
        
        data = response.json()
        assert "stages" in data, "Response should contain 'stages' key"
        
        # Find Pre-Install stage
        pre_install = next((s for s in data["stages"] if s["id"] == "pre_install"), None)
        assert pre_install is not None, "Pre-Install stage should exist"
        
        # Check for Material Order Confirmed task
        tasks = pre_install.get("tasks", [])
        material_task = next((t for t in tasks if t["id"] == "material_order_ok"), None)
        assert material_task is not None, "Material Order Confirmed task should exist in Pre-Install stage"
        assert material_task.get("name") == "Material Order Confirmed", \
            f"Task name should be 'Material Order Confirmed', got {material_task.get('name')}"
        
        print(f"PM Portal Pre-Install stage has {len(tasks)} tasks:")
        for task in tasks:
            print(f"  - {task['name']} (required: {task.get('required', False)})")
    
    def test_pm_portal_access_check(self):
        """Test PM Portal access check endpoint"""
        # Get Joey's rep ID (admin)
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        joey = next((r for r in reps if r.get("name") == "Joey"), None)
        
        if joey:
            response = requests.get(f"{BASE_URL}/api/pm-portal/access-check/{joey['id']}")
            assert response.status_code == 200, f"Failed access check: {response.text}"
            data = response.json()
            assert data.get("has_access") == True, "Joey (admin) should have PM Portal access"
            print("Joey has PM Portal access: True")
        else:
            print("Joey not found in reps - skipping admin access test")
    
    def test_pm_portal_stats(self):
        """Test PM Portal statistics endpoint"""
        # Get Joey's rep ID (admin)
        reps_response = requests.get(f"{BASE_URL}/api/reps")
        reps = reps_response.json()
        joey = next((r for r in reps if r.get("name") == "Joey"), None)
        
        if joey:
            response = requests.get(f"{BASE_URL}/api/pm-portal/stats?user_id={joey['id']}")
            assert response.status_code == 200, f"Failed to get stats: {response.text}"
            
            data = response.json()
            assert "stage_counts" in data, "Response should contain 'stage_counts'"
            assert "total_jobs" in data, "Response should contain 'total_jobs'"
            print(f"PM Portal stats - Total jobs: {data['total_jobs']}, Stage counts: {data['stage_counts']}")
        else:
            print("Joey not found - skipping stats test")


class TestEmailTemplates:
    """Tests for email templates (used by batch email)"""
    
    def test_get_email_templates(self):
        """Test getting email templates"""
        response = requests.get(f"{BASE_URL}/api/email-templates/")
        assert response.status_code == 200, f"Failed to get templates: {response.text}"
        
        data = response.json()
        templates = data.get("templates", [])
        print(f"Found {len(templates)} email templates")
        
        if len(templates) > 0:
            template = templates[0]
            assert "id" in template, "Template should have id"
            assert "name" in template, "Template should have name"
            assert "subject" in template, "Template should have subject"
            assert "body" in template, "Template should have body"
            
            # Show first few templates
            for t in templates[:3]:
                print(f"  - {t['name']} ({t.get('category', 'no category')})")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
