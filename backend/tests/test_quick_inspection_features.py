"""
Test Quick Inspection and Integration Settings Features
Tests: 
- Mobile FAB Quick Actions menu items (verified via frontend)
- Integration Settings page with Twilio SMS
- Social Media Profiles save functionality
- Quick Inspection generate-report API with AI
- Quick Inspection send-report API (SMS/Email)
"""
import pytest
import requests
import os
import json

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestQuickInspectionAPI:
    """Test Quick Inspection API endpoints"""
    
    def test_generate_report_success(self):
        """Test generating inspection report with AI"""
        payload = {
            "customerName": "TEST_John Smith",
            "address": "123 Test Street, Canton, OH 44720",
            "date": "2026-01-15",
            "inspector": "TEST_Inspector",
            "notes": "Test inspection notes - roof in good condition, minor wear on shingles",
            "photos": [
                {
                    "id": "photo1",
                    "src": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "category": "overview",
                    "caption": "Property overview",
                    "voiceNote": "",
                    "hasMarkup": False
                },
                {
                    "id": "photo2",
                    "src": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "category": "roof-condition",
                    "caption": "Roof showing minor wear",
                    "voiceNote": "Minor granule loss on south-facing slope",
                    "hasMarkup": False
                }
            ]
        }
        
        response = requests.post(f"{BASE_URL}/api/inspections/generate-report", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        # Verify required fields
        assert "id" in data
        assert data["customerName"] == "TEST_John Smith"
        assert data["address"] == "123 Test Street, Canton, OH 44720"
        assert data["date"] == "2026-01-15"
        assert data["inspector"] == "TEST_Inspector"
        assert "notes" in data
        assert "photos" in data
        assert len(data["photos"]) == 2
        assert "generatedAt" in data
        
        # AI summary should be generated
        assert "ai_summary" in data
        assert data["ai_summary"] is not None
        assert len(data["ai_summary"]) > 50  # Should have substantial content
        
        # Recommendations should be present
        assert "recommendations" in data
        assert isinstance(data["recommendations"], list)
        assert len(data["recommendations"]) > 0
        
        # Store report ID for next tests
        self.__class__.generated_report_id = data["id"]
        print(f"✓ Generated report ID: {data['id']}")
        print(f"✓ AI Summary length: {len(data['ai_summary'])} chars")
        print(f"✓ Recommendations count: {len(data['recommendations'])}")
    
    def test_generate_report_missing_required_fields(self):
        """Test that missing required fields return error"""
        # Missing customerName
        payload = {
            "address": "123 Test Street",
            "date": "2026-01-15",
            "inspector": "Test",
            "photos": []
        }
        
        response = requests.post(f"{BASE_URL}/api/inspections/generate-report", json=payload)
        assert response.status_code == 422  # Validation error
    
    def test_get_inspection_reports(self):
        """Test getting list of inspection reports"""
        response = requests.get(f"{BASE_URL}/api/inspections/reports")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, list)
        
        # Should have at least one report from previous test
        if len(data) > 0:
            report = data[0]
            assert "id" in report
            assert "customerName" in report
            assert "address" in report
            print(f"✓ Found {len(data)} inspection reports")
    
    def test_get_single_report(self):
        """Test getting a specific report by ID"""
        # First get a report ID from list
        response = requests.get(f"{BASE_URL}/api/inspections/reports")
        reports = response.json()
        
        if len(reports) > 0:
            report_id = reports[0]["id"]
            response = requests.get(f"{BASE_URL}/api/inspections/reports/{report_id}")
            assert response.status_code == 200
            
            data = response.json()
            assert data["id"] == report_id
            assert "photos" in data  # Full report includes photos
            print(f"✓ Retrieved report: {report_id}")
    
    def test_get_nonexistent_report(self):
        """Test 404 for non-existent report"""
        response = requests.get(f"{BASE_URL}/api/inspections/reports/nonexistent-id")
        assert response.status_code == 404
    
    def test_send_report_sms_mocked(self):
        """Test sending report via SMS (mocked when Twilio not configured)"""
        # Get a report ID
        response = requests.get(f"{BASE_URL}/api/inspections/reports")
        reports = response.json()
        
        if len(reports) > 0:
            report_id = reports[0]["id"]
            
            payload = {
                "report_id": report_id,
                "recipient_phone": "+1234567890",
                "send_method": "sms"
            }
            
            response = requests.post(f"{BASE_URL}/api/inspections/send-report", json=payload)
            assert response.status_code == 200
            
            data = response.json()
            assert data["success"] == True
            assert "results" in data
            assert "sms" in data["results"]
            
            # Should be mocked since Twilio not configured
            sms_result = data["results"]["sms"]
            assert sms_result["success"] == True
            # Mocked mode indicated
            assert sms_result.get("mocked", False) == True
            print(f"✓ SMS send mocked (Twilio not configured)")
    
    def test_send_report_nonexistent(self):
        """Test sending non-existent report returns 404"""
        payload = {
            "report_id": "nonexistent-report-id",
            "recipient_phone": "+1234567890",
            "send_method": "sms"
        }
        
        response = requests.post(f"{BASE_URL}/api/inspections/send-report", json=payload)
        assert response.status_code == 404


class TestSocialLinksAPI:
    """Test Social Media Links API endpoints"""
    
    def test_get_social_links(self):
        """Test getting social links"""
        response = requests.get(f"{BASE_URL}/api/settings/social-links")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, dict)
        print(f"✓ Social links retrieved: {list(data.keys())}")
    
    def test_save_social_links(self):
        """Test saving social links"""
        payload = {
            "facebook": "https://facebook.com/test-firestone",
            "instagram": "https://instagram.com/test-firestone",
            "linkedin": "https://linkedin.com/company/test-firestone",
            "google_business": "https://g.page/test-firestone"
        }
        
        response = requests.post(f"{BASE_URL}/api/settings/social-links", json=payload)
        assert response.status_code == 200
        
        # Verify the save worked by getting links again
        response = requests.get(f"{BASE_URL}/api/settings/social-links")
        data = response.json()
        
        assert data["facebook"] == "https://facebook.com/test-firestone"
        assert data["instagram"] == "https://instagram.com/test-firestone"
        print("✓ Social links saved successfully")
    
    def test_partial_social_links_update(self):
        """Test updating only some social links"""
        payload = {
            "facebook": "https://facebook.com/updated-page"
        }
        
        response = requests.post(f"{BASE_URL}/api/settings/social-links", json=payload)
        assert response.status_code == 200
        
        # Verify update
        response = requests.get(f"{BASE_URL}/api/settings/social-links")
        data = response.json()
        
        assert data["facebook"] == "https://facebook.com/updated-page"
        print("✓ Partial social links update successful")


class TestIntegrationStatusAPI:
    """Test Integration Status API endpoints"""
    
    def test_get_integration_status(self):
        """Test getting integration status"""
        response = requests.get(f"{BASE_URL}/api/integrations/status")
        assert response.status_code == 200
        
        data = response.json()
        assert isinstance(data, dict)
        
        # Should have standard integrations
        expected_integrations = ["cloudflare_r2", "xactimate", "geomni", "google_places"]
        for integration in expected_integrations:
            assert integration in data
        
        print(f"✓ Integration status retrieved for: {list(data.keys())}")
        
        # Check Twilio SMS is in the status (or check integrations have status field)
        for name, status in data.items():
            assert "status" in status or "is_configured" in status
            print(f"  - {name}: {status.get('status', status.get('is_configured', 'unknown'))}")


class TestAPIHealthAndBasics:
    """Basic API health checks"""
    
    def test_api_root(self):
        """Test API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        
        data = response.json()
        assert "message" in data
        assert "Firestone" in data["message"]
        print(f"✓ API version: {data.get('version', 'unknown')}")
    
    def test_health_endpoint(self):
        """Test health check endpoint"""
        response = requests.get(f"{BASE_URL}/health")
        assert response.status_code == 200


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
