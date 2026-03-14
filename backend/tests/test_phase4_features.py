"""
Phase 4 Feature Tests - Firestone Restorations
Tests for: Weather API, Commission Payouts, GPS Check-ins, Notifications, Gmail OAuth, PDF Reports
"""

import pytest
import requests
import os
from datetime import datetime, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test users
JAKE_REP_ID = "12d4cdf6-eadc-4e7a-b3dc-8de734c9d917"
JOEY_ADMIN_ID = "62df4d1e-8658-416d-8385-84788f375f1c"

class TestNameCorrections:
    """Test that sales rep names are corrected: Kyle Arrowsmith, Trey Shaffer"""
    
    def test_reps_have_correct_names(self):
        """Verify Kyle Arrowsmith and Trey Shaffer names display correctly"""
        response = requests.get(f"{BASE_URL}/api/auth/reps")
        assert response.status_code == 200
        
        reps = response.json()
        rep_names = [r["name"] for r in reps]
        
        assert "Kyle Arrowsmith" in rep_names, "Kyle Arrowsmith should be in reps list"
        assert "Trey Shaffer" in rep_names, "Trey Shaffer should be in reps list"
        assert "K. Arrowsmith" not in rep_names, "Old name K. Arrowsmith should not exist"
        assert "T. Shaffer" not in rep_names, "Old name T. Shaffer should not exist"


class TestWeatherAPI:
    """Test Weather API with Open-Meteo integration"""
    
    def test_weather_endpoint_returns_data(self):
        """Weather API should return forecast data for Medina, OH"""
        response = requests.get(f"{BASE_URL}/api/weather?location=44256")
        assert response.status_code == 200
        
        data = response.json()
        assert "location" in data
        assert "current" in data
        assert "daily" in data
        
    def test_weather_current_has_required_fields(self):
        """Current weather should have temperature, description, can_work indicator"""
        response = requests.get(f"{BASE_URL}/api/weather?location=44256")
        assert response.status_code == 200
        
        data = response.json()
        current = data.get("current", {})
        
        assert "temperature" in current
        assert "description" in current
        assert "can_work" in current
        assert "icon" in current
        
    def test_weather_daily_has_7_day_forecast(self):
        """Daily forecast should have 7 days"""
        response = requests.get(f"{BASE_URL}/api/weather?location=44256")
        assert response.status_code == 200
        
        data = response.json()
        daily = data.get("daily", [])
        
        assert len(daily) == 7, "Should have 7-day forecast"
        
        # Each day should have required fields
        for day in daily:
            assert "date" in day
            assert "high" in day
            assert "low" in day
            assert "description" in day
            assert "can_work" in day
            assert "icon" in day
            
    def test_weather_has_roofing_advisory(self):
        """Weather should include roofing advisory"""
        response = requests.get(f"{BASE_URL}/api/weather?location=44256")
        assert response.status_code == 200
        
        data = response.json()
        assert "roofing_advisory" in data
        assert data["roofing_advisory"] in ["Good to go!", "Not recommended - check conditions"]


class TestCommissionPayouts:
    """Test Commission Payout Tracker"""
    
    def test_get_payouts_summary(self):
        """Get payout summary should return pending, scheduled, paid totals"""
        response = requests.get(f"{BASE_URL}/api/payouts/summary?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        assert "pending" in data
        assert "scheduled" in data
        assert "paid" in data
        assert "total_earned" in data
        assert "next_pay_date" in data
        assert "payout_count" in data
        
    def test_create_payout_creates_notification(self):
        """Creating a payout should also create a notification"""
        # Create a payout
        payout_data = {
            "rep_id": JAKE_REP_ID,
            "job_id": "pytest-job-001",
            "job_name": "Pytest Job",
            "job_amount": 5000,
            "commission_amount": 2125  # 42.5%
        }
        
        response = requests.post(f"{BASE_URL}/api/payouts", json=payout_data)
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        assert "payout" in data
        assert data["payout"]["status"] == "pending"
        assert data["payout"]["scheduled_pay_date"] is not None
        
        # Verify notification was created
        notif_response = requests.get(f"{BASE_URL}/api/notifications?rep_id={JAKE_REP_ID}")
        assert notif_response.status_code == 200
        
        notifications = notif_response.json()
        pytest_notif = [n for n in notifications if "Pytest Job" in n.get("message", "")]
        assert len(pytest_notif) > 0, "Should have created notification for payout"
        
    def test_payout_summary_calculates_correctly(self):
        """Summary should correctly sum pending, scheduled, paid amounts"""
        response = requests.get(f"{BASE_URL}/api/payouts/summary?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        # Total earned should equal sum of all statuses
        expected_total = data["pending"] + data["scheduled"] + data["paid"]
        assert data["total_earned"] == expected_total
        
    def test_next_pay_date_is_friday(self):
        """Next pay date should be on a Friday"""
        response = requests.get(f"{BASE_URL}/api/payouts/summary?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        next_pay = datetime.fromisoformat(data["next_pay_date"].replace("Z", "+00:00"))
        assert next_pay.weekday() == 4, "Next pay date should be Friday (weekday=4)"


class TestGPSCheckIns:
    """Test GPS Check-In functionality"""
    
    def test_create_checkin(self):
        """Should be able to create a GPS check-in"""
        checkin_data = {
            "rep_id": JAKE_REP_ID,
            "rep_name": "Jake Justice",
            "location_name": "Pytest Location - 999 Test Ave",
            "latitude": 41.13839,
            "longitude": -81.86375
        }
        
        response = requests.post(f"{BASE_URL}/api/checkins", json=checkin_data)
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        assert "checkin" in data
        assert data["checkin"]["check_out_time"] is None  # Not checked out yet
        
        # Store for checkout test
        TestGPSCheckIns.test_checkin_id = data["checkin"]["id"]
        
    def test_checkout(self):
        """Should be able to check out from a location"""
        if not hasattr(TestGPSCheckIns, 'test_checkin_id'):
            pytest.skip("No check-in to checkout from")
            
        response = requests.put(f"{BASE_URL}/api/checkins/{TestGPSCheckIns.test_checkin_id}/checkout")
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        assert "check_out_time" in data
        
    def test_get_checkins_by_rep(self):
        """Should get check-ins filtered by rep"""
        response = requests.get(f"{BASE_URL}/api/checkins?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        checkins = response.json()
        assert isinstance(checkins, list)
        
        # All should belong to the rep
        for checkin in checkins:
            assert checkin["rep_id"] == JAKE_REP_ID
            
    def test_get_active_checkins(self):
        """Should get currently active check-ins"""
        response = requests.get(f"{BASE_URL}/api/checkins/active")
        assert response.status_code == 200
        
        checkins = response.json()
        assert isinstance(checkins, list)
        
        # All should have no checkout time
        for checkin in checkins:
            assert checkin["check_out_time"] is None


class TestNotifications:
    """Test Push Notifications system"""
    
    def test_get_notifications(self):
        """Should get notifications for a rep"""
        response = requests.get(f"{BASE_URL}/api/notifications?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        notifications = response.json()
        assert isinstance(notifications, list)
        
    def test_get_unread_count(self):
        """Should get unread notification count"""
        response = requests.get(f"{BASE_URL}/api/notifications/unread-count?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        assert "unread_count" in data
        assert isinstance(data["unread_count"], int)
        
    def test_mark_notification_read(self):
        """Should be able to mark notification as read"""
        # Get a notification first
        response = requests.get(f"{BASE_URL}/api/notifications?rep_id={JAKE_REP_ID}")
        notifications = response.json()
        
        if not notifications:
            pytest.skip("No notifications to mark as read")
            
        notif_id = notifications[0]["id"]
        
        # Mark as read
        response = requests.put(f"{BASE_URL}/api/notifications/{notif_id}/read")
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        
    def test_mark_all_read(self):
        """Should be able to mark all notifications as read"""
        response = requests.put(f"{BASE_URL}/api/notifications/read-all?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        
        # Verify unread count is 0
        count_response = requests.get(f"{BASE_URL}/api/notifications/unread-count?rep_id={JAKE_REP_ID}")
        count_data = count_response.json()
        assert count_data["unread_count"] == 0


class TestGmailOAuth:
    """Test Gmail OAuth integration endpoints"""
    
    def test_gmail_status_returns_connection_state(self):
        """Gmail status should return connected state"""
        response = requests.get(f"{BASE_URL}/api/gmail/status?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        assert "connected" in data
        assert "email" in data
        
    def test_gmail_auth_url_returns_url(self):
        """Gmail auth endpoint should return OAuth URL"""
        response = requests.get(f"{BASE_URL}/api/gmail/auth-url?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        assert "auth_url" in data
        assert "accounts.google.com" in data["auth_url"]


class TestPDFReports:
    """Test PDF Commission Statement generation"""
    
    def test_commission_statement_returns_pdf(self):
        """Commission statement endpoint should return PDF"""
        response = requests.get(f"{BASE_URL}/api/reports/commission-statement?rep_id={JAKE_REP_ID}")
        assert response.status_code == 200
        
        # Check content type is PDF
        assert "application/pdf" in response.headers.get("content-type", "")
        
        # Check it's actually a PDF by checking magic bytes
        assert response.content[:4] == b'%PDF', "Response should be a valid PDF"
        
    def test_commission_statement_requires_valid_rep(self):
        """Should return 404 for invalid rep ID"""
        response = requests.get(f"{BASE_URL}/api/reports/commission-statement?rep_id=invalid-rep-id")
        assert response.status_code == 404


class TestRealTimeSync:
    """Test real-time sync functionality via polling"""
    
    def test_notifications_poll_returns_fresh_data(self):
        """Notifications endpoint should return current data"""
        # First call
        response1 = requests.get(f"{BASE_URL}/api/notifications/unread-count?rep_id={JAKE_REP_ID}")
        assert response1.status_code == 200
        
        # Second call should also work (simulating polling)
        response2 = requests.get(f"{BASE_URL}/api/notifications/unread-count?rep_id={JAKE_REP_ID}")
        assert response2.status_code == 200


# Cleanup fixtures
@pytest.fixture(scope="session", autouse=True)
def cleanup_test_data():
    """Cleanup test data after all tests complete"""
    yield
    # Note: In production, would clean up TEST_* prefixed data
    pass


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
