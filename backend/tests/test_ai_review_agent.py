"""
AI Review Request Agent - Backend API Tests
Tests for the AI-powered automated review request system
"""

import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')

# Test contact for review requests
TEST_CONTACT_ID = None

class TestAIReviewAgentStatus:
    """Status endpoint tests - returns config, stats, and service status"""
    
    def test_status_endpoint_returns_200(self):
        """Status endpoint should return 200 with config and stats"""
        response = requests.get(f"{BASE_URL}/api/ai-review/status")
        assert response.status_code == 200
        data = response.json()
        
        # Verify config structure
        assert "config" in data
        config = data["config"]
        assert "enabled" in config
        assert "auto_request_enabled" in config
        assert "delay_days" in config
        assert "follow_up_days" in config
        assert "max_requests_per_job" in config
        assert "send_via_sms" in config
        assert "send_via_email" in config
        assert "google_review_url" in config
        assert "company_name" in config
        
        # Verify stats structure
        assert "stats" in data
        stats = data["stats"]
        assert "requests_this_month" in stats
        assert "reviews_received" in stats
        assert "pending_followups" in stats
        assert "eligible_jobs" in stats
        assert "response_rate" in stats
        assert "total_requests" in stats
        
        # Verify service status flags
        assert "twilio_configured" in data
        assert "ai_configured" in data
        assert "ready" in data
        
        print(f"Status endpoint returned: config={bool(data['config'])}, stats={data['stats']}, ready={data['ready']}")


class TestAIReviewAgentConfig:
    """Config endpoint tests - allows updating settings"""
    
    def test_update_config_success(self):
        """Should successfully update config settings"""
        new_config = {
            "enabled": True,
            "auto_request_enabled": True,
            "delay_days": 3,
            "follow_up_days": 5,
            "max_requests_per_job": 2,
            "send_via_sms": True,
            "send_via_email": True,
            "google_review_url": "https://g.page/test-review-url",
            "company_name": "Test Roofing Company"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai-review/config",
            json=new_config
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["success"] == True
        assert "config" in data
        assert data["config"]["delay_days"] == 3
        assert data["config"]["follow_up_days"] == 5
        assert data["config"]["max_requests_per_job"] == 2
        assert data["config"]["google_review_url"] == "https://g.page/test-review-url"
        
        print(f"Config updated successfully: {data['config']}")
        
        # Verify config was persisted via status endpoint
        status_response = requests.get(f"{BASE_URL}/api/ai-review/status")
        assert status_response.status_code == 200
        status_data = status_response.json()
        assert status_data["config"]["delay_days"] == 3
        print("Config persistence verified via status endpoint")


class TestAIReviewAgentEligibleJobs:
    """Eligible jobs endpoint tests - returns completed jobs eligible for review requests"""
    
    def test_eligible_jobs_returns_list(self):
        """Should return list of eligible jobs"""
        global TEST_CONTACT_ID
        
        response = requests.get(f"{BASE_URL}/api/ai-review/eligible-jobs")
        assert response.status_code == 200
        data = response.json()
        
        assert "jobs" in data
        assert "total" in data
        assert isinstance(data["jobs"], list)
        assert data["total"] == len(data["jobs"])
        
        # If there are eligible jobs, verify structure
        if len(data["jobs"]) > 0:
            job = data["jobs"][0]
            TEST_CONTACT_ID = job.get("id")
            assert "id" in job
            assert "name" in job
            assert "status" in job
            # Status should be completed/complete/closed/approved
            assert job["status"] in ["completed", "complete", "closed", "approved"]
            print(f"Found {data['total']} eligible jobs. First job: {job['name']}")
        else:
            print("No eligible jobs found (expected if no completed jobs exist)")
    
    def test_eligible_jobs_with_limit(self):
        """Should respect limit parameter"""
        response = requests.get(f"{BASE_URL}/api/ai-review/eligible-jobs?limit=5")
        assert response.status_code == 200
        data = response.json()
        
        assert len(data["jobs"]) <= 5
        print(f"Limit parameter working: returned {len(data['jobs'])} jobs with limit=5")


class TestAIReviewAgentPreview:
    """Preview message endpoint tests - AI-generated personalized messages"""
    
    def test_preview_message_sms(self):
        """Should generate SMS preview message"""
        global TEST_CONTACT_ID
        
        if not TEST_CONTACT_ID:
            # Get a contact ID first
            eligible = requests.get(f"{BASE_URL}/api/ai-review/eligible-jobs")
            if eligible.status_code == 200 and eligible.json()["jobs"]:
                TEST_CONTACT_ID = eligible.json()["jobs"][0]["id"]
            else:
                pytest.skip("No eligible jobs to test preview")
        
        response = requests.get(
            f"{BASE_URL}/api/ai-review/preview-message",
            params={"contact_id": TEST_CONTACT_ID, "channel": "sms"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "channel" in data
        assert data["channel"] == "sms"
        assert "message" in data
        assert len(data["message"]) > 0
        assert "contact_name" in data
        assert "contact_id" in data
        
        # SMS should be relatively short
        print(f"SMS preview generated ({len(data['message'])} chars): {data['message'][:100]}...")
    
    def test_preview_message_email(self):
        """Should generate email preview message"""
        global TEST_CONTACT_ID
        
        if not TEST_CONTACT_ID:
            pytest.skip("No contact ID available for preview test")
        
        response = requests.get(
            f"{BASE_URL}/api/ai-review/preview-message",
            params={"contact_id": TEST_CONTACT_ID, "channel": "email"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["channel"] == "email"
        assert len(data["message"]) > 0
        # Email should generally be longer than SMS
        print(f"Email preview generated ({len(data['message'])} chars)")
    
    def test_preview_message_invalid_contact(self):
        """Should return 404 for invalid contact"""
        response = requests.get(
            f"{BASE_URL}/api/ai-review/preview-message",
            params={"contact_id": "invalid-contact-id", "channel": "sms"}
        )
        assert response.status_code == 404


class TestAIReviewAgentSend:
    """Send review request endpoint tests"""
    
    def test_send_review_request_sms(self):
        """Should send review request via SMS (mocked)"""
        global TEST_CONTACT_ID
        
        if not TEST_CONTACT_ID:
            pytest.skip("No contact ID available for send test")
        
        response = requests.post(
            f"{BASE_URL}/api/ai-review/send",
            json={"contact_id": TEST_CONTACT_ID, "channel": "sms"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["success"] == True
        assert "results" in data
        assert "message" in data
        # SMS result will be null/mock since Twilio not configured
        print(f"Send SMS result: {data}")
    
    def test_send_review_request_email(self):
        """Should send review request via email (mocked)"""
        global TEST_CONTACT_ID
        
        if not TEST_CONTACT_ID:
            pytest.skip("No contact ID available for send test")
        
        response = requests.post(
            f"{BASE_URL}/api/ai-review/send",
            json={"contact_id": TEST_CONTACT_ID, "channel": "email"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["success"] == True
        print(f"Send email result: {data}")
    
    def test_send_review_request_both(self):
        """Should send review request via both channels"""
        global TEST_CONTACT_ID
        
        if not TEST_CONTACT_ID:
            pytest.skip("No contact ID available for send test")
        
        response = requests.post(
            f"{BASE_URL}/api/ai-review/send",
            json={"contact_id": TEST_CONTACT_ID, "channel": "both"}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["success"] == True
        assert "sms" in data["results"]
        assert "email" in data["results"]
        print(f"Send both channels result: {data}")
    
    def test_send_invalid_contact(self):
        """Should return 404 for invalid contact"""
        response = requests.post(
            f"{BASE_URL}/api/ai-review/send",
            json={"contact_id": "invalid-contact-id", "channel": "sms"}
        )
        assert response.status_code == 404


class TestAIReviewAgentRequests:
    """Review requests endpoint tests - returns sent review requests"""
    
    def test_get_requests_returns_list(self):
        """Should return list of sent requests"""
        response = requests.get(f"{BASE_URL}/api/ai-review/requests")
        assert response.status_code == 200
        data = response.json()
        
        assert "requests" in data
        assert isinstance(data["requests"], list)
        
        if len(data["requests"]) > 0:
            req = data["requests"][0]
            assert "contact_id" in req
            assert "contact_name" in req
            assert "channel" in req
            assert "status" in req
            assert "created_at" in req
            print(f"Found {len(data['requests'])} sent requests")
        else:
            print("No sent requests found yet")
    
    def test_get_requests_with_status_filter(self):
        """Should filter requests by status"""
        response = requests.get(f"{BASE_URL}/api/ai-review/requests?status=pending")
        assert response.status_code == 200
        data = response.json()
        
        for req in data["requests"]:
            assert req["status"] == "pending"
        print(f"Status filter working: found {len(data['requests'])} pending requests")


class TestAIReviewAgentMarkReviewed:
    """Mark reviewed endpoint tests - updates request status"""
    
    def test_mark_as_reviewed(self):
        """Should mark a request as reviewed"""
        global TEST_CONTACT_ID
        
        if not TEST_CONTACT_ID:
            pytest.skip("No contact ID available for mark reviewed test")
        
        response = requests.post(
            f"{BASE_URL}/api/ai-review/requests/{TEST_CONTACT_ID}/mark-reviewed"
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data["success"] == True
        assert data["status"] == "reviewed"
        
        # Verify status changed
        requests_response = requests.get(f"{BASE_URL}/api/ai-review/requests")
        requests_data = requests_response.json()
        
        matching_req = next(
            (r for r in requests_data["requests"] if r["contact_id"] == TEST_CONTACT_ID),
            None
        )
        if matching_req:
            assert matching_req["status"] == "reviewed"
            print(f"Marked {TEST_CONTACT_ID} as reviewed")
    
    def test_mark_reviewed_invalid_contact(self):
        """Should return 404 for non-existent request"""
        response = requests.post(
            f"{BASE_URL}/api/ai-review/requests/invalid-contact-id/mark-reviewed"
        )
        assert response.status_code == 404


class TestAIReviewAgentAnalytics:
    """Analytics endpoint tests"""
    
    def test_analytics_returns_data(self):
        """Should return analytics data"""
        response = requests.get(f"{BASE_URL}/api/ai-review/analytics")
        assert response.status_code == 200
        data = response.json()
        
        assert "period_days" in data
        assert "requests_sent" in data
        assert "reviews_received" in data
        assert "response_rate" in data
        assert "sms_requests" in data
        assert "email_requests" in data
        assert "pending" in data
        
        print(f"Analytics: {data}")
    
    def test_analytics_with_days_param(self):
        """Should accept days parameter"""
        response = requests.get(f"{BASE_URL}/api/ai-review/analytics?days=7")
        assert response.status_code == 200
        data = response.json()
        
        assert data["period_days"] == 7
        print(f"Analytics for 7 days: {data}")


class TestAIReviewAgentBulkSend:
    """Bulk send endpoint tests"""
    
    def test_bulk_send_empty_list(self):
        """Should handle empty contact list"""
        response = requests.post(
            f"{BASE_URL}/api/ai-review/send-bulk",
            json=[]
        )
        assert response.status_code == 200
        data = response.json()
        
        assert "results" in data
        assert "total_sent" in data
        print(f"Bulk send with empty list: {data}")


# Cleanup/Reset test data
class TestCleanup:
    """Reset config to defaults after tests"""
    
    def test_reset_config(self):
        """Reset config to default values"""
        default_config = {
            "enabled": True,
            "auto_request_enabled": True,
            "delay_days": 2,
            "follow_up_days": 3,
            "max_requests_per_job": 3,
            "send_via_sms": True,
            "send_via_email": True,
            "google_review_url": "",
            "company_name": "Firestone Roofing and Restoration"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai-review/config",
            json=default_config
        )
        assert response.status_code == 200
        print("Config reset to defaults")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
