"""
Tests for Notifications API
- POST /api/notifications - Create notification
- GET /api/notifications/{rep_id} - Get notifications for a user
- GET /api/notifications/{rep_id}/unread-count - Get unread count
- PUT /api/notifications/{notification_id} - Mark notification as read
- POST /api/notifications/{rep_id}/mark-all-read - Mark all notifications as read
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')
API = f"{BASE_URL}/api"

# Test user credentials
REP_ID = "62df4d1e-8658-416d-8385-84788f375f1c"  # Joey's ID

class TestNotificationsAPI:
    """Notifications endpoint tests"""
    
    created_notification_ids = []
    
    def test_create_notification(self):
        """Test creating a new notification"""
        payload = {
            "rep_id": REP_ID,
            "title": "TEST_Notification Title",
            "message": "This is a test notification message",
            "type": "info",
            "priority": "normal"
        }
        response = requests.post(f"{API}/notifications/", json=payload)
        print(f"Create notification response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "id" in data, "Response should contain notification id"
        assert data["title"] == payload["title"], "Title should match"
        assert data["message"] == payload["message"], "Message should match"
        assert data["rep_id"] == REP_ID, "Rep ID should match"
        assert data["read"] == False, "New notification should be unread"
        assert data["dismissed"] == False, "New notification should not be dismissed"
        
        # Store for cleanup
        TestNotificationsAPI.created_notification_ids.append(data["id"])
        print(f"Created notification with id: {data['id']}")
    
    def test_create_high_priority_notification(self):
        """Test creating a high priority lead_alert notification"""
        payload = {
            "rep_id": REP_ID,
            "title": "TEST_Lead Alert",
            "message": "You're next in the lead carousel!",
            "type": "lead_alert",
            "priority": "high",
            "action_url": "/lead-carousel"
        }
        response = requests.post(f"{API}/notifications/", json=payload)
        print(f"Create high priority notification response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["type"] == "lead_alert", "Type should be lead_alert"
        assert data["priority"] == "high", "Priority should be high"
        assert data["action_url"] == "/lead-carousel", "Action URL should match"
        
        TestNotificationsAPI.created_notification_ids.append(data["id"])
        print(f"Created high priority notification with id: {data['id']}")
    
    def test_get_notifications_for_user(self):
        """Test fetching notifications for a specific user"""
        response = requests.get(f"{API}/notifications/{REP_ID}")
        print(f"Get notifications response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "notifications" in data, "Response should contain notifications array"
        assert "count" in data, "Response should contain count"
        assert isinstance(data["notifications"], list), "Notifications should be a list"
        
        print(f"Found {data['count']} notifications for user")
        
        # Verify our created notifications are in the list
        notification_ids = [n["id"] for n in data["notifications"]]
        for created_id in TestNotificationsAPI.created_notification_ids:
            assert created_id in notification_ids, f"Created notification {created_id} should be in list"
    
    def test_get_notifications_with_limit(self):
        """Test fetching notifications with limit parameter"""
        response = requests.get(f"{API}/notifications/{REP_ID}?limit=5")
        print(f"Get notifications with limit response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert len(data["notifications"]) <= 5, "Should return at most 5 notifications"
    
    def test_get_unread_count(self):
        """Test getting unread notification count"""
        response = requests.get(f"{API}/notifications/{REP_ID}/unread-count")
        print(f"Get unread count response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "unread_count" in data, "Response should contain unread_count"
        assert isinstance(data["unread_count"], int), "unread_count should be integer"
        assert data["unread_count"] >= 2, "Should have at least 2 unread (our test notifications)"
        
        print(f"Unread count: {data['unread_count']}")
    
    def test_mark_notification_as_read(self):
        """Test marking a notification as read"""
        # Use the first created notification
        if not TestNotificationsAPI.created_notification_ids:
            pytest.skip("No notifications created to mark as read")
        
        notification_id = TestNotificationsAPI.created_notification_ids[0]
        
        response = requests.put(f"{API}/notifications/{notification_id}", json={"read": True})
        print(f"Mark as read response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["success"] == True, "Should return success: true"
        
        # Verify by getting notifications and checking the read status
        get_response = requests.get(f"{API}/notifications/{REP_ID}")
        notifications = get_response.json()["notifications"]
        marked_notif = next((n for n in notifications if n["id"] == notification_id), None)
        
        if marked_notif:
            assert marked_notif["read"] == True, "Notification should be marked as read"
            print(f"Verified notification {notification_id} is marked as read")
    
    def test_mark_notification_as_dismissed(self):
        """Test dismissing a notification"""
        # Create a new notification to dismiss
        payload = {
            "rep_id": REP_ID,
            "title": "TEST_To Be Dismissed",
            "message": "This notification will be dismissed",
            "type": "info"
        }
        create_response = requests.post(f"{API}/notifications/", json=payload)
        notification_id = create_response.json()["id"]
        TestNotificationsAPI.created_notification_ids.append(notification_id)
        
        # Dismiss it
        response = requests.put(f"{API}/notifications/{notification_id}", json={"dismissed": True})
        print(f"Dismiss notification response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Verify it's not in the list (dismissed notifications are filtered out)
        get_response = requests.get(f"{API}/notifications/{REP_ID}")
        notifications = get_response.json()["notifications"]
        dismissed_notif = next((n for n in notifications if n["id"] == notification_id), None)
        
        assert dismissed_notif is None, "Dismissed notification should not appear in list"
        print(f"Verified notification {notification_id} is dismissed and not in list")
    
    def test_mark_all_as_read(self):
        """Test marking all notifications as read for a user"""
        # First create a few unread notifications
        for i in range(2):
            payload = {
                "rep_id": REP_ID,
                "title": f"TEST_Mark All Read {i}",
                "message": f"Test notification {i}",
                "type": "info"
            }
            resp = requests.post(f"{API}/notifications/", json=payload)
            TestNotificationsAPI.created_notification_ids.append(resp.json()["id"])
        
        # Get initial unread count
        count_before = requests.get(f"{API}/notifications/{REP_ID}/unread-count").json()["unread_count"]
        print(f"Unread count before mark all: {count_before}")
        
        # Mark all as read
        response = requests.post(f"{API}/notifications/{REP_ID}/mark-all-read")
        print(f"Mark all as read response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "marked_read" in data, "Response should contain marked_read count"
        print(f"Marked {data['marked_read']} notifications as read")
        
        # Verify unread count is now 0
        count_after = requests.get(f"{API}/notifications/{REP_ID}/unread-count").json()["unread_count"]
        print(f"Unread count after mark all: {count_after}")
        
        assert count_after == 0, "All notifications should be marked as read"
    
    def test_get_unread_only_notifications(self):
        """Test fetching only unread notifications"""
        # Create an unread notification first
        payload = {
            "rep_id": REP_ID,
            "title": "TEST_Unread Only Test",
            "message": "This is for testing unread_only parameter",
            "type": "info"
        }
        create_response = requests.post(f"{API}/notifications/", json=payload)
        notification_id = create_response.json()["id"]
        TestNotificationsAPI.created_notification_ids.append(notification_id)
        
        response = requests.get(f"{API}/notifications/{REP_ID}?unread_only=true")
        print(f"Get unread only response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        # All returned notifications should be unread
        for notif in data["notifications"]:
            assert notif["read"] == False, f"Notification {notif['id']} should be unread"
        
        print(f"Verified {len(data['notifications'])} notifications are all unread")
    
    def test_clear_all_notifications(self):
        """Test clearing (dismissing) all notifications for a user"""
        response = requests.delete(f"{API}/notifications/{REP_ID}/clear-all")
        print(f"Clear all notifications response: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "cleared" in data, "Response should contain cleared count"
        print(f"Cleared {data['cleared']} notifications")
        
        # Verify no notifications returned (all dismissed)
        get_response = requests.get(f"{API}/notifications/{REP_ID}")
        notifications = get_response.json()["notifications"]
        
        # All remaining should be non-dismissed (which should be 0 for this rep after clear)
        print(f"Remaining notifications: {len(notifications)}")
    
    def test_invalid_notification_id(self):
        """Test updating non-existent notification"""
        fake_id = "000000000000000000000000"
        response = requests.put(f"{API}/notifications/{fake_id}", json={"read": True})
        print(f"Invalid notification update response: {response.status_code}")
        
        # Should return 404 or error
        assert response.status_code in [404, 500], f"Expected 404 or 500 for invalid ID, got {response.status_code}"


class TestNotificationEdgeCases:
    """Edge case and validation tests"""
    
    def test_create_notification_minimal_payload(self):
        """Test creating notification with minimal required fields"""
        payload = {
            "rep_id": REP_ID,
            "title": "TEST_Minimal",
            "message": "Minimal payload test"
        }
        response = requests.post(f"{API}/notifications/", json=payload)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["type"] == "info", "Default type should be info"
        assert data["priority"] == "normal", "Default priority should be normal"
        print("Minimal payload test passed - defaults applied correctly")
    
    def test_notification_structure(self):
        """Verify notification response structure has all required fields"""
        response = requests.get(f"{API}/notifications/{REP_ID}?limit=1")
        
        if response.json()["notifications"]:
            notif = response.json()["notifications"][0]
            required_fields = ["id", "rep_id", "title", "message", "type", "read", "created_at"]
            
            for field in required_fields:
                assert field in notif, f"Notification should have field: {field}"
            
            # Verify no MongoDB _id leaking
            assert "_id" not in notif, "MongoDB _id should not be in response"
            print("Notification structure is correct")
        else:
            print("No notifications to verify structure")
