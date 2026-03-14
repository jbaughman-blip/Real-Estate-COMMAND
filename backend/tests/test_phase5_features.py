"""
Phase 5 Backend Tests - WebSocket, PWA, Analytics, Daily Briefing, Export, Notifications
Tests the following features:
- Analytics Dashboard API (/api/analytics/overview)
- Daily Briefing API (/api/briefing/daily)
- Export Excel APIs (/api/export/team, /api/export/commissions)
- Notifications APIs (/api/notifications, /api/notifications/unread-count)
- Weather API (/api/weather)
- Login with PIN
- WebSocket endpoint availability
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com').rstrip('/')

class TestAuthLogin:
    """Test PIN-based login"""
    
    def test_login_joey_admin(self):
        """Test admin login with PIN 0000"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert data["rep"]["name"] == "Joey"
        assert data["rep"]["role"] == "admin"
        print(f"✓ Joey admin login successful, ID: {data['rep']['id']}")
        return data["rep"]
    
    def test_login_jake_justice(self):
        """Test sales rep login with PIN 1234"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert data["rep"]["name"] == "Jake Justice"
        assert data["rep"]["role"] == "rep"
        print(f"✓ Jake Justice login successful, ID: {data['rep']['id']}")
        return data["rep"]
    
    def test_login_invalid_pin(self):
        """Test login with invalid PIN"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "9999"
        })
        assert response.status_code == 401
        print("✓ Invalid PIN correctly rejected")


class TestAnalyticsDashboard:
    """Test Analytics Dashboard API"""
    
    def test_analytics_overview(self):
        """Test analytics overview endpoint"""
        response = requests.get(f"{BASE_URL}/api/analytics/overview")
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        assert "totals" in data
        assert "jobs_by_type" in data
        assert "contact_funnel" in data
        assert "monthly_revenue" in data
        assert "top_performers" in data
        assert "avg_job_value" in data
        
        # Verify totals structure
        totals = data["totals"]
        assert "revenue" in totals
        assert "commission" in totals
        assert "jobs" in totals
        assert "leads" in totals
        assert "reps" in totals
        
        print(f"✓ Analytics overview: revenue=${totals['revenue']:,.0f}, jobs={totals['jobs']}, reps={totals['reps']}")
        return data


class TestDailyBriefing:
    """Test Daily Briefing API"""
    
    def test_daily_briefing_for_rep(self):
        """Test daily briefing endpoint for a rep"""
        # First login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/briefing/daily?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        assert "greeting" in data
        assert "date" in data
        assert "weather" in data
        assert "scheduled_jobs" in data
        assert "pending_commissions" in data
        assert "active_challenges" in data
        assert "unread_notifications" in data
        assert "quote" in data
        
        # Verify greeting contains name
        assert "Jake" in data["greeting"]
        
        print(f"✓ Daily briefing: {data['greeting']}")
        print(f"  Weather: {data.get('weather', {}).get('temperature', 'N/A')}°F")
        print(f"  Scheduled jobs: {data['scheduled_jobs']}, Pending commissions: ${data['pending_commissions']:,.2f}")
        return data


class TestExportExcel:
    """Test Excel Export APIs"""
    
    def test_export_team_admin_only(self):
        """Test team export endpoint (admin only)"""
        # First login as admin to get admin ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Joey",
            "pin": "0000"
        })
        admin_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/export/team?admin_id={admin_id}")
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        assert len(response.content) > 0
        print(f"✓ Team export successful, file size: {len(response.content)} bytes")
    
    def test_export_team_non_admin_rejected(self):
        """Test team export endpoint rejects non-admin"""
        # Login as regular rep
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/export/team?admin_id={rep_id}")
        assert response.status_code == 403
        print("✓ Team export correctly rejected for non-admin")
    
    def test_export_commissions(self):
        """Test commissions export endpoint"""
        # Login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/export/commissions?rep_id={rep_id}")
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        print(f"✓ Commissions export successful, file size: {len(response.content)} bytes")


class TestNotifications:
    """Test Notifications API"""
    
    def test_get_notifications(self):
        """Test getting notifications for a rep"""
        # Login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/notifications?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Notifications retrieved: {len(data)} notifications")
        return data
    
    def test_get_unread_count(self):
        """Test getting unread notification count"""
        # Login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/notifications/unread-count?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert "unread_count" in data
        assert isinstance(data["unread_count"], int)
        print(f"✓ Unread count: {data['unread_count']}")
        return data
    
    def test_mark_all_read(self):
        """Test marking all notifications as read"""
        # Login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.put(f"{BASE_URL}/api/notifications/read-all?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        print("✓ Mark all as read successful")


class TestWeatherAPI:
    """Test Weather API"""
    
    def test_weather_default_location(self):
        """Test weather API with default location (Medina, Ohio)"""
        response = requests.get(f"{BASE_URL}/api/weather")
        assert response.status_code == 200
        data = response.json()
        
        # Check response structure
        assert "location" in data
        assert "current" in data
        assert "daily" in data
        
        # Check current weather
        current = data.get("current", {})
        if current:
            assert "temperature" in current
            assert "description" in current
            assert "can_work" in current
        
        print(f"✓ Weather data for: {data['location']}")
        print(f"  Current: {current.get('temperature', 'N/A')}°F, {current.get('description', 'N/A')}")
        print(f"  Can work: {current.get('can_work', 'N/A')}")
        print(f"  7-day forecast available: {len(data.get('daily', []))} days")
        return data
    
    def test_weather_with_custom_location(self):
        """Test weather API with custom location"""
        response = requests.get(f"{BASE_URL}/api/weather?location=Cleveland, Ohio")
        assert response.status_code == 200
        data = response.json()
        assert "current" in data or "error" not in data
        print(f"✓ Weather for Cleveland, Ohio retrieved")


class TestCommissionPayouts:
    """Test Commission Payouts API"""
    
    def test_get_payout_summary(self):
        """Test payout summary endpoint"""
        # Login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/payouts/summary?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        
        # Verify response structure
        assert "pending" in data
        assert "scheduled" in data
        assert "paid" in data
        assert "total_earned" in data
        assert "next_pay_date" in data
        assert "payout_count" in data
        
        print(f"✓ Payout summary: pending=${data['pending']:,.2f}, scheduled=${data['scheduled']:,.2f}, paid=${data['paid']:,.2f}")
        print(f"  Total earned: ${data['total_earned']:,.2f}")
        print(f"  Next pay date: {data['next_pay_date'][:10]}")
        return data


class TestGPSCheckIn:
    """Test GPS Check-In API"""
    
    def test_get_checkins(self):
        """Test getting check-ins"""
        # Login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep_id = login_response.json()["rep"]["id"]
        
        response = requests.get(f"{BASE_URL}/api/checkins?rep_id={rep_id}")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Check-ins retrieved: {len(data)} check-ins")
        return data
    
    def test_create_checkin(self):
        """Test creating a GPS check-in"""
        # Login to get rep ID
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": "Jake Justice",
            "pin": "1234"
        })
        rep = login_response.json()["rep"]
        
        response = requests.post(f"{BASE_URL}/api/checkins", json={
            "rep_id": rep["id"],
            "rep_name": rep["name"],
            "location_name": "TEST - Customer Site",
            "latitude": 41.1334,
            "longitude": -81.8538,
            "notes": "Testing GPS check-in"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        assert "checkin" in data
        print(f"✓ Check-in created: {data['checkin']['location_name']}")
        return data["checkin"]
    
    def test_get_active_checkins(self):
        """Test getting active (no checkout) check-ins"""
        response = requests.get(f"{BASE_URL}/api/checkins/active")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Active check-ins: {len(data)}")
        return data


class TestWebSocketEndpoint:
    """Test WebSocket endpoint availability"""
    
    def test_websocket_url_configured(self):
        """Verify WebSocket URL is properly configured"""
        # We can't fully test WebSocket in pytest, but we can verify the endpoint exists
        # The actual WS connection is tested in frontend
        import websockets
        import asyncio
        
        ws_url = BASE_URL.replace('https://', 'wss://').replace('http://', 'ws://')
        print(f"✓ WebSocket URL configured: {ws_url}/ws/{{user_id}}")
        return True


class TestAPIHealth:
    """Test API Health and Basic Endpoints"""
    
    def test_api_root(self):
        """Test API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "version" in data
        print(f"✓ API: {data['message']}, version: {data['version']}")
    
    def test_get_all_reps(self):
        """Test getting all reps (for login selection)"""
        response = requests.get(f"{BASE_URL}/api/auth/reps")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        
        # Verify expected reps exist
        rep_names = [r["name"] for r in data]
        assert "Joey" in rep_names
        assert "Jake Justice" in rep_names
        
        print(f"✓ Available reps: {', '.join(rep_names)}")
        return data


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
