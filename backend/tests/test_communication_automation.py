"""
Test Communication Automation Module
Tests for automated communication sequences for new leads.
Endpoints tested:
- GET /api/communication-automation/sequences
- GET /api/communication-automation/templates
- GET /api/communication-automation/stats
- PUT /api/communication-automation/sequences/{id}
- PUT /api/communication-automation/sequences/{id}/toggle
- PUT /api/communication-automation/templates/{key}
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')


class TestCommunicationAutomationSequences:
    """Tests for automation sequences endpoints"""
    
    def test_get_sequences(self):
        """Test GET /api/communication-automation/sequences returns default sequence"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/sequences")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) >= 1, "Should have at least one default sequence"
        
        # Verify default sequence structure
        sequence = data[0]
        assert "id" in sequence, "Sequence should have id"
        assert "name" in sequence, "Sequence should have name"
        assert "trigger" in sequence, "Sequence should have trigger"
        assert "steps" in sequence, "Sequence should have steps"
        assert "is_active" in sequence, "Sequence should have is_active"
        
        # Verify it's the new_lead sequence
        assert sequence["trigger"] == "new_lead", "Default sequence should be for new_lead trigger"
        assert sequence["name"] == "New Lead Automation", "Default sequence name should be 'New Lead Automation'"
    
    def test_sequence_has_6_steps(self):
        """Test that default sequence has all 6 automation steps"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/sequences")
        assert response.status_code == 200
        
        data = response.json()
        sequence = data[0]
        steps = sequence.get("steps", [])
        
        assert len(steps) == 6, f"Expected 6 steps, got {len(steps)}"
        
        # Verify step structure
        expected_steps = [
            {"step_number": 1, "delay_minutes": 0, "recipient": "lead", "message_type": "email"},
            {"step_number": 2, "delay_minutes": 30, "recipient": "rep", "message_type": "notification"},
            {"step_number": 3, "delay_minutes": 120, "recipient": "lead", "message_type": "email"},
            {"step_number": 4, "delay_minutes": 1440, "recipient": "manager", "message_type": "escalation"},
            {"step_number": 5, "delay_minutes": 4320, "recipient": "lead", "message_type": "email"},
            {"step_number": 6, "delay_minutes": 10080, "recipient": "lead", "message_type": "email"},
        ]
        
        for i, expected in enumerate(expected_steps):
            actual = steps[i]
            assert actual["step_number"] == expected["step_number"], f"Step {i+1} number mismatch"
            assert actual["delay_minutes"] == expected["delay_minutes"], f"Step {i+1} delay mismatch"
            assert actual["recipient"] == expected["recipient"], f"Step {i+1} recipient mismatch"
            assert actual["message_type"] == expected["message_type"], f"Step {i+1} message_type mismatch"
            assert "is_active" in actual, f"Step {i+1} should have is_active"
            assert "template_key" in actual, f"Step {i+1} should have template_key"
    
    def test_toggle_sequence(self):
        """Test PUT /api/communication-automation/sequences/{id}/toggle"""
        # First get the sequence id
        response = requests.get(f"{BASE_URL}/api/communication-automation/sequences")
        assert response.status_code == 200
        sequence_id = response.json()[0]["id"]
        original_status = response.json()[0]["is_active"]
        
        # Toggle the sequence
        toggle_response = requests.put(f"{BASE_URL}/api/communication-automation/sequences/{sequence_id}/toggle")
        assert toggle_response.status_code == 200, f"Expected 200, got {toggle_response.status_code}"
        
        data = toggle_response.json()
        assert data["success"] is True
        assert data["is_active"] == (not original_status), "is_active should be toggled"
        
        # Toggle back to original state
        requests.put(f"{BASE_URL}/api/communication-automation/sequences/{sequence_id}/toggle")
    
    def test_update_sequence_step_timing(self):
        """Test PUT /api/communication-automation/sequences/{id} to update step timing"""
        # Get sequence
        response = requests.get(f"{BASE_URL}/api/communication-automation/sequences")
        assert response.status_code == 200
        sequence = response.json()[0]
        sequence_id = sequence["id"]
        original_steps = sequence["steps"]
        
        # Update step 2 timing from 30 to 60 minutes
        updated_steps = [step.copy() for step in original_steps]
        updated_steps[1]["delay_minutes"] = 60
        
        update_response = requests.put(
            f"{BASE_URL}/api/communication-automation/sequences/{sequence_id}",
            json={"steps": updated_steps}
        )
        assert update_response.status_code == 200, f"Expected 200, got {update_response.status_code}"
        
        # Verify update
        verify_response = requests.get(f"{BASE_URL}/api/communication-automation/sequences")
        updated_sequence = verify_response.json()[0]
        assert updated_sequence["steps"][1]["delay_minutes"] == 60, "Step 2 timing should be updated to 60"
        
        # Restore original timing
        requests.put(
            f"{BASE_URL}/api/communication-automation/sequences/{sequence_id}",
            json={"steps": original_steps}
        )


class TestCommunicationAutomationTemplates:
    """Tests for automation templates endpoints"""
    
    def test_get_templates(self):
        """Test GET /api/communication-automation/templates returns all templates"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/templates")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) >= 6, f"Expected at least 6 templates, got {len(data)}"
        
        # Verify expected template keys exist
        template_keys = [t["key"] for t in data]
        expected_keys = [
            "welcome_sms", "welcome_email", "rep_reminder",
            "followup_2hr", "manager_escalation", "value_content", "final_followup"
        ]
        
        for key in expected_keys:
            assert key in template_keys, f"Template '{key}' should exist"
    
    def test_template_structure(self):
        """Test that each template has required fields"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/templates")
        assert response.status_code == 200
        
        templates = response.json()
        for template in templates:
            assert "key" in template, "Template should have key"
            assert "name" in template, "Template should have name"
            assert "body" in template, "Template should have body"
            assert "variables" in template, "Template should have variables"
            assert isinstance(template["variables"], list), "Variables should be a list"
    
    def test_get_single_template(self):
        """Test GET /api/communication-automation/templates/{key}"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/templates/welcome_email")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        template = response.json()
        assert template["key"] == "welcome_email"
        assert template["name"] == "Welcome Email"
        assert "subject" in template
        assert "body" in template
        assert "{lead_name}" in template["body"], "Template should contain lead_name variable"
    
    def test_update_template(self):
        """Test PUT /api/communication-automation/templates/{key}"""
        # Get original template
        response = requests.get(f"{BASE_URL}/api/communication-automation/templates/welcome_sms")
        assert response.status_code == 200
        original_template = response.json()
        original_body = original_template["body"]
        
        # Update template body
        new_body = original_body + " [TEST UPDATE]"
        update_response = requests.put(
            f"{BASE_URL}/api/communication-automation/templates/welcome_sms",
            json={"body": new_body}
        )
        assert update_response.status_code == 200, f"Expected 200, got {update_response.status_code}"
        
        # Verify update
        verify_response = requests.get(f"{BASE_URL}/api/communication-automation/templates/welcome_sms")
        assert "[TEST UPDATE]" in verify_response.json()["body"]
        
        # Restore original
        requests.put(
            f"{BASE_URL}/api/communication-automation/templates/welcome_sms",
            json={"body": original_body}
        )
    
    def test_template_not_found(self):
        """Test GET /api/communication-automation/templates/{key} with invalid key"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/templates/invalid_template_key")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"


class TestCommunicationAutomationStats:
    """Tests for automation statistics endpoint"""
    
    def test_get_stats(self):
        """Test GET /api/communication-automation/stats"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/stats")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        stats = response.json()
        
        # Verify all required stats fields
        required_fields = [
            "active_automations",
            "completed_this_month",
            "leads_contacted_this_month",
            "communications_today",
            "communications_this_week",
            "step_breakdown",
            "conversion_rate"
        ]
        
        for field in required_fields:
            assert field in stats, f"Stats should have {field}"
        
        # Verify data types
        assert isinstance(stats["active_automations"], int), "active_automations should be int"
        assert isinstance(stats["completed_this_month"], int), "completed_this_month should be int"
        assert isinstance(stats["leads_contacted_this_month"], int), "leads_contacted_this_month should be int"
        assert isinstance(stats["communications_today"], int), "communications_today should be int"
        assert isinstance(stats["communications_this_week"], int), "communications_this_week should be int"
        assert isinstance(stats["step_breakdown"], list), "step_breakdown should be list"
        assert isinstance(stats["conversion_rate"], (int, float)), "conversion_rate should be numeric"


class TestCommunicationAutomationTrigger:
    """Tests for automation trigger and control endpoints"""
    
    def test_trigger_new_lead_validation(self):
        """Test POST /api/communication-automation/trigger/new-lead validation"""
        # Test missing required fields
        response = requests.post(
            f"{BASE_URL}/api/communication-automation/trigger/new-lead",
            json={}
        )
        assert response.status_code == 400, f"Expected 400 for missing fields, got {response.status_code}"
    
    def test_get_automation_status_nonexistent(self):
        """Test GET /api/communication-automation/status/{lead_id} for nonexistent lead"""
        response = requests.get(f"{BASE_URL}/api/communication-automation/status/nonexistent_lead_123")
        assert response.status_code == 200, f"Expected 200 (empty list), got {response.status_code}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) == 0, "Should return empty list for nonexistent lead"
    
    def test_stop_automation_nonexistent(self):
        """Test POST /api/communication-automation/stop/{lead_id} for nonexistent lead"""
        response = requests.post(
            f"{BASE_URL}/api/communication-automation/stop/nonexistent_lead_456",
            json={"reason": "Test stop"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert data["success"] is True
        assert "No active automation found" in data["message"]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
