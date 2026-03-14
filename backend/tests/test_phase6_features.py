"""
Phase 6 Testing - Firestone Restorations Sales App
Tests for: Batch Emails, VAPID Push, APScheduler, Invoices, Customer Portal, 
Analytics Date Filters, Daily Leaderboard Snapshot
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data
ADMIN_NAME = "Joey"
ADMIN_PIN = "0000"
REP_NAME = "Jake Justice"
REP_PIN = "1234"


class TestAuth:
    """Authentication tests to get admin and rep IDs"""
    
    def test_admin_login(self):
        """Login as admin to get admin_id"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": ADMIN_NAME,
            "pin": ADMIN_PIN
        })
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        assert data["rep"]["role"] == "admin"
        pytest.admin_id = data["rep"]["id"]
        print(f"Admin login successful: {data['rep']['name']} (ID: {pytest.admin_id})")

    def test_rep_login(self):
        """Login as sales rep to get rep_id"""
        res = requests.post(f"{BASE_URL}/api/auth/login", json={
            "name": REP_NAME,
            "pin": REP_PIN
        })
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        pytest.rep_id = data["rep"]["id"]
        print(f"Rep login successful: {data['rep']['name']} (ID: {pytest.rep_id})")


class TestVAPIDPushNotifications:
    """Push Notifications with VAPID keys tests"""
    
    def test_get_vapid_public_key(self):
        """API: /api/push/vapid-key returns VAPID public key"""
        res = requests.get(f"{BASE_URL}/api/push/vapid-key")
        assert res.status_code == 200
        data = res.json()
        assert "publicKey" in data
        assert len(data["publicKey"]) > 20  # Base64 encoded key should be reasonably long
        print(f"VAPID public key received: {data['publicKey'][:30]}...")
    
    def test_push_subscribe(self):
        """Test push subscription endpoint"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.post(f"{BASE_URL}/api/push/subscribe", json={
            "rep_id": pytest.rep_id,
            "endpoint": "https://test.push.example.com/test-endpoint",
            "keys": {
                "p256dh": "test_p256dh_key",
                "auth": "test_auth_key"
            }
        })
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        print("Push subscription created successfully")
    
    def test_push_unsubscribe(self):
        """Test push unsubscription endpoint"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.delete(f"{BASE_URL}/api/push/unsubscribe?rep_id={pytest.rep_id}")
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        print("Push unsubscription successful")


class TestSchedulerTriggers:
    """APScheduler manual trigger tests (admin only)"""
    
    def test_trigger_briefing_admin(self):
        """API: /api/scheduler/trigger-briefing works for admin"""
        if not hasattr(pytest, 'admin_id'):
            pytest.skip("Admin ID not available")
        
        res = requests.post(f"{BASE_URL}/api/scheduler/trigger-briefing?admin_id={pytest.admin_id}")
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        assert "briefing" in data.get("message", "").lower()
        print("Morning briefing triggered successfully")
    
    def test_trigger_briefing_non_admin_fails(self):
        """Non-admin cannot trigger briefing"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.post(f"{BASE_URL}/api/scheduler/trigger-briefing?admin_id={pytest.rep_id}")
        assert res.status_code == 403
        print("Non-admin briefing trigger correctly rejected")
    
    def test_trigger_leaderboard_admin(self):
        """API: /api/scheduler/trigger-leaderboard posts to trash talk"""
        if not hasattr(pytest, 'admin_id'):
            pytest.skip("Admin ID not available")
        
        res = requests.post(f"{BASE_URL}/api/scheduler/trigger-leaderboard?admin_id={pytest.admin_id}")
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        assert "leaderboard" in data.get("message", "").lower()
        print("Leaderboard snapshot posted successfully")
        
        # Verify it's in trash talk
        time.sleep(0.5)  # Small delay
        talk_res = requests.get(f"{BASE_URL}/api/arena/trashtalk")
        assert talk_res.status_code == 200
        talks = talk_res.json()
        # Check for system leaderboard post
        leaderboard_posts = [t for t in talks if "Leaderboard Bot" in t.get("rep_name", "")]
        assert len(leaderboard_posts) > 0, "Leaderboard snapshot should appear in trash talk"
        print(f"Found {len(leaderboard_posts)} leaderboard posts in trash talk")
    
    def test_trigger_leaderboard_non_admin_fails(self):
        """Non-admin cannot trigger leaderboard"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.post(f"{BASE_URL}/api/scheduler/trigger-leaderboard?admin_id={pytest.rep_id}")
        assert res.status_code == 403
        print("Non-admin leaderboard trigger correctly rejected")


class TestInvoices:
    """Invoice CRUD and PDF generation tests"""
    
    @pytest.fixture(autouse=True)
    def setup_contact(self):
        """Ensure we have a contact for invoice tests"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        # Create test contact if needed
        res = requests.post(f"{BASE_URL}/api/contacts", json={
            "rep_id": pytest.rep_id,
            "name": "TEST_Invoice_Customer",
            "address": "123 Test St, Medina, OH 44256",
            "email": "invoice-test@example.com",
            "phone": "330-555-1234",
            "status": "approved"
        })
        if res.status_code == 200:
            pytest.test_contact_id = res.json()["contact"]["id"]
        else:
            # Get existing contacts
            contacts_res = requests.get(f"{BASE_URL}/api/contacts?rep_id={pytest.rep_id}")
            contacts = contacts_res.json()
            if contacts:
                pytest.test_contact_id = contacts[0]["id"]
    
    def test_get_invoices_empty(self):
        """Get invoices list"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.get(f"{BASE_URL}/api/invoices?rep_id={pytest.rep_id}")
        assert res.status_code == 200
        assert isinstance(res.json(), list)
        print(f"Found {len(res.json())} existing invoices")
    
    def test_create_invoice(self):
        """Create a new invoice with line items and tax"""
        if not hasattr(pytest, 'test_contact_id'):
            pytest.skip("Test contact not available")
        
        res = requests.post(f"{BASE_URL}/api/invoices", json={
            "rep_id": pytest.rep_id,
            "contact_id": pytest.test_contact_id,
            "line_items": [
                {"description": "GAF Timberline HDZ Shingles", "quantity": 30, "unit_price": 110.00},
                {"description": "Underlayment", "quantity": 30, "unit_price": 25.00},
                {"description": "Labor", "quantity": 1, "unit_price": 3500.00}
            ],
            "tax_rate": 7.5,
            "notes": "TEST Invoice - Payment due within 30 days"
        })
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        
        invoice = data["invoice"]
        pytest.test_invoice_id = invoice["id"]
        
        # Verify calculations
        expected_subtotal = (30 * 110) + (30 * 25) + (1 * 3500)  # 3300 + 750 + 3500 = 7550
        expected_tax = expected_subtotal * 0.075  # 566.25
        expected_total = expected_subtotal + expected_tax  # 8116.25
        
        assert invoice["subtotal"] == expected_subtotal
        assert abs(invoice["tax_amount"] - expected_tax) < 0.01
        assert abs(invoice["total"] - expected_total) < 0.01
        assert invoice["status"] == "draft"
        assert "INV-" in invoice["invoice_number"]
        
        print(f"Invoice created: {invoice['invoice_number']} - Total: ${invoice['total']:,.2f}")
    
    def test_get_single_invoice(self):
        """Get specific invoice by ID"""
        if not hasattr(pytest, 'test_invoice_id'):
            pytest.skip("Test invoice not created")
        
        res = requests.get(f"{BASE_URL}/api/invoices/{pytest.test_invoice_id}")
        assert res.status_code == 200
        invoice = res.json()
        assert invoice["id"] == pytest.test_invoice_id
        print(f"Retrieved invoice: {invoice['invoice_number']}")
    
    def test_update_invoice_status_to_sent(self):
        """Update invoice status to sent"""
        if not hasattr(pytest, 'test_invoice_id'):
            pytest.skip("Test invoice not created")
        
        res = requests.put(f"{BASE_URL}/api/invoices/{pytest.test_invoice_id}/status", 
                          json={"status": "sent"})
        assert res.status_code == 200
        
        # Verify
        get_res = requests.get(f"{BASE_URL}/api/invoices/{pytest.test_invoice_id}")
        assert get_res.json()["status"] == "sent"
        print("Invoice status updated to 'sent'")
    
    def test_update_invoice_status_to_paid(self):
        """Update invoice status to paid"""
        if not hasattr(pytest, 'test_invoice_id'):
            pytest.skip("Test invoice not created")
        
        res = requests.put(f"{BASE_URL}/api/invoices/{pytest.test_invoice_id}/status", 
                          json={"status": "paid"})
        assert res.status_code == 200
        
        # Verify paid_date is set
        get_res = requests.get(f"{BASE_URL}/api/invoices/{pytest.test_invoice_id}")
        invoice = get_res.json()
        assert invoice["status"] == "paid"
        assert invoice.get("paid_date") is not None
        print(f"Invoice marked as paid on {invoice['paid_date'][:10]}")
    
    def test_invoice_pdf_download(self):
        """Invoice PDF download endpoint returns PDF"""
        if not hasattr(pytest, 'test_invoice_id'):
            pytest.skip("Test invoice not created")
        
        res = requests.get(f"{BASE_URL}/api/invoices/{pytest.test_invoice_id}/pdf")
        assert res.status_code == 200
        assert res.headers.get("content-type") == "application/pdf"
        assert len(res.content) > 1000  # PDF should have some content
        print(f"PDF downloaded: {len(res.content)} bytes")
    
    def test_invalid_invoice_status(self):
        """Invalid invoice status should fail"""
        if not hasattr(pytest, 'test_invoice_id'):
            pytest.skip("Test invoice not created")
        
        res = requests.put(f"{BASE_URL}/api/invoices/{pytest.test_invoice_id}/status", 
                          json={"status": "invalid_status"})
        assert res.status_code == 400
        print("Invalid status correctly rejected")


class TestCustomerPortal:
    """Customer Portal link generation and access tests"""
    
    def test_generate_portal_link(self):
        """API: /api/portal/generate-link generates portal tokens"""
        if not hasattr(pytest, 'test_contact_id'):
            # Try to get any contact
            res = requests.get(f"{BASE_URL}/api/contacts?rep_id={pytest.rep_id}")
            if res.status_code == 200 and res.json():
                pytest.test_contact_id = res.json()[0]["id"]
            else:
                pytest.skip("No contacts available")
        
        res = requests.post(f"{BASE_URL}/api/portal/generate-link?contact_id={pytest.test_contact_id}")
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        assert "portal_url" in data
        assert "token" in data
        pytest.portal_token = data["token"]
        print(f"Portal link generated: {data['portal_url']}")
    
    def test_get_portal_data(self):
        """Access portal data with valid token"""
        if not hasattr(pytest, 'portal_token'):
            pytest.skip("Portal token not available")
        
        res = requests.get(f"{BASE_URL}/api/portal/{pytest.portal_token}")
        assert res.status_code == 200
        data = res.json()
        assert "customer" in data
        assert "name" in data["customer"]
        assert "address" in data["customer"]
        print(f"Portal data retrieved for: {data['customer']['name']}")
    
    def test_portal_invalid_token(self):
        """Invalid token should return 404"""
        res = requests.get(f"{BASE_URL}/api/portal/invalid-token-12345")
        assert res.status_code == 404
        print("Invalid portal token correctly rejected")


class TestAnalyticsDateFilters:
    """Analytics Dashboard date filters tests"""
    
    def test_analytics_no_filters(self):
        """Get analytics without filters (overview)"""
        res = requests.get(f"{BASE_URL}/api/analytics/overview")
        assert res.status_code == 200
        data = res.json()
        assert "totals" in data or "monthly_revenue" in data
        print(f"Analytics overview retrieved")
    
    def test_analytics_filtered_endpoint(self):
        """API: /api/analytics/filtered with date filters"""
        res = requests.get(f"{BASE_URL}/api/analytics/filtered?start_date=2024-01-01&end_date=2026-12-31")
        assert res.status_code == 200
        data = res.json()
        assert "date_range" in data
        assert "totals" in data
        assert data["date_range"]["start"] == "2024-01-01"
        assert data["date_range"]["end"] == "2026-12-31"
        print(f"Filtered analytics: Revenue ${data['totals'].get('revenue', 0):,.2f}")
    
    def test_analytics_filtered_with_rep(self):
        """Analytics filtered by rep_id"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.get(f"{BASE_URL}/api/analytics/filtered?rep_id={pytest.rep_id}")
        assert res.status_code == 200
        data = res.json()
        assert data["rep_filter"] == pytest.rep_id
        print(f"Rep-filtered analytics retrieved")
    
    def test_export_filtered_excel(self):
        """Export Excel with date filters applied"""
        res = requests.get(f"{BASE_URL}/api/export/filtered?start_date=2024-01-01&end_date=2026-12-31")
        assert res.status_code == 200
        assert "spreadsheet" in res.headers.get("content-type", "")
        assert len(res.content) > 500
        print(f"Filtered Excel exported: {len(res.content)} bytes")


class TestBatchEmail:
    """Batch email sending tests"""
    
    def test_batch_email_send(self):
        """Send batch email to contacts"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        # Get contacts with email
        contacts_res = requests.get(f"{BASE_URL}/api/contacts?rep_id={pytest.rep_id}")
        contacts = contacts_res.json()
        contacts_with_email = [c for c in contacts if c.get("email")]
        
        if not contacts_with_email:
            pytest.skip("No contacts with email available")
        
        contact_ids = [c["id"] for c in contacts_with_email[:3]]  # Max 3 contacts
        
        res = requests.post(f"{BASE_URL}/api/emails/batch", json={
            "rep_id": pytest.rep_id,
            "contact_ids": contact_ids,
            "subject": "TEST - Firestone Restorations Follow-up",
            "body": "Hi [NAME],\n\nI wanted to follow up about your property at [ADDRESS].\n\nBest regards,\nFirestone Restorations"
        })
        assert res.status_code == 200
        data = res.json()
        assert "sent" in data
        assert "failed" in data
        assert "skipped" in data
        assert "details" in data
        print(f"Batch email results: Sent={data['sent']}, Skipped={data['skipped']}, Failed={data['failed']}")
    
    def test_batch_email_no_contacts(self):
        """Batch email with no contacts should fail"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.post(f"{BASE_URL}/api/emails/batch", json={
            "rep_id": pytest.rep_id,
            "contact_ids": ["nonexistent-contact-id"],
            "subject": "Test",
            "body": "Test message"
        })
        # Should either return 404 or success with 0 sent
        assert res.status_code in [200, 404]
        print("Empty contacts handled correctly")
    
    def test_email_logs(self):
        """Get email logs"""
        if not hasattr(pytest, 'rep_id'):
            pytest.skip("Rep ID not available")
        
        res = requests.get(f"{BASE_URL}/api/emails/logs?rep_id={pytest.rep_id}")
        assert res.status_code == 200
        logs = res.json()
        assert isinstance(logs, list)
        print(f"Found {len(logs)} email logs")


class TestDocuments:
    """Document creation for customer portal tests"""
    
    def test_create_document(self):
        """Create document for signing"""
        if not hasattr(pytest, 'test_contact_id'):
            pytest.skip("Test contact not available")
        
        res = requests.post(f"{BASE_URL}/api/documents", json={
            "contact_id": pytest.test_contact_id,
            "document_type": "contract",
            "document_name": "TEST Roofing Contract 2026"
        })
        assert res.status_code == 200
        data = res.json()
        assert data.get("success") is True
        pytest.test_document_id = data["document"]["id"]
        print(f"Document created: {data['document']['document_name']}")
    
    def test_get_documents(self):
        """Get documents for contact"""
        if not hasattr(pytest, 'test_contact_id'):
            pytest.skip("Test contact not available")
        
        res = requests.get(f"{BASE_URL}/api/documents?contact_id={pytest.test_contact_id}")
        assert res.status_code == 200
        docs = res.json()
        assert isinstance(docs, list)
        print(f"Found {len(docs)} documents for contact")


class TestCleanup:
    """Cleanup test data"""
    
    def test_cleanup_test_invoice(self):
        """Note: Invoices don't have delete endpoint - manual cleanup may be needed"""
        print("Test invoices preserved for UI testing")
    
    def test_cleanup_test_contact(self):
        """Cleanup test contact if created"""
        if hasattr(pytest, 'test_contact_id'):
            # Check if it's our test contact
            res = requests.get(f"{BASE_URL}/api/contacts/{pytest.test_contact_id}")
            if res.status_code == 200:
                contact = res.json()
                if contact.get("name", "").startswith("TEST_"):
                    del_res = requests.delete(f"{BASE_URL}/api/contacts/{pytest.test_contact_id}")
                    if del_res.status_code == 200:
                        print("Test contact cleaned up")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
