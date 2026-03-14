"""
Invoice History & Aging Report API Tests
Testing endpoints for invoice history, summary, aging reports, and invoice actions
"""
import pytest
import requests
import os
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestInvoiceHistoryAPIs:
    """Test Invoice History page API endpoints"""

    def test_invoice_history_all_endpoint(self):
        """Test GET /api/invoices/history/all returns invoice list"""
        response = requests.get(f"{BASE_URL}/api/invoices/history/all")
        assert response.status_code == 200
        
        data = response.json()
        assert "invoices" in data
        assert "total" in data
        assert "limit" in data
        assert "skip" in data
        assert isinstance(data["invoices"], list)
        print(f"✓ Found {data['total']} invoices")

    def test_invoice_history_summary_endpoint(self):
        """Test GET /api/invoices/history/summary returns stats"""
        response = requests.get(f"{BASE_URL}/api/invoices/history/summary")
        assert response.status_code == 200
        
        data = response.json()
        assert "by_status" in data
        assert "by_type" in data
        assert "this_month" in data
        assert "total_invoices" in data
        
        # Verify status categories
        statuses = ["draft", "sent", "signed", "paid", "void"]
        for status in statuses:
            assert status in data["by_status"], f"Missing status: {status}"
            assert "count" in data["by_status"][status]
            assert "total" in data["by_status"][status]
        
        # Verify type categories
        assert "insurance" in data["by_type"]
        assert "customer" in data["by_type"]
        
        # Verify this_month stats
        assert "count" in data["this_month"]
        assert "total" in data["this_month"]
        assert "paid" in data["this_month"]
        
        print(f"✓ Summary shows {data['total_invoices']} total invoices")
        print(f"  By status: {data['by_status']}")

    def test_invoice_aging_report_endpoint(self):
        """Test GET /api/invoices/history/aging-report returns aging buckets"""
        response = requests.get(f"{BASE_URL}/api/invoices/history/aging-report")
        assert response.status_code == 200
        
        data = response.json()
        assert "aging" in data
        assert "total_outstanding" in data
        assert "total_invoices" in data
        assert "generated_at" in data
        
        # Verify aging buckets exist
        buckets = ["0-30", "31-60", "61-90", "90+"]
        for bucket in buckets:
            assert bucket in data["aging"], f"Missing aging bucket: {bucket}"
            assert "count" in data["aging"][bucket]
            assert "amount" in data["aging"][bucket]
            assert "invoices" in data["aging"][bucket]
        
        print(f"✓ Aging report shows ${data['total_outstanding']} outstanding")
        bucket_info = [f"{b}: {data['aging'][b]['count']}" for b in buckets]
        print(f"  Buckets: {bucket_info}")

    def test_invoice_history_filter_by_status(self):
        """Test filtering invoices by status"""
        response = requests.get(f"{BASE_URL}/api/invoices/history/all", params={"status": "paid"})
        assert response.status_code == 200
        
        data = response.json()
        # All returned invoices should be paid
        for invoice in data["invoices"]:
            assert invoice["status"] == "paid", f"Expected status paid, got {invoice['status']}"
        
        print(f"✓ Status filter works - {len(data['invoices'])} paid invoices")

    def test_invoice_history_filter_by_type(self):
        """Test filtering invoices by type"""
        for inv_type in ["insurance", "customer"]:
            response = requests.get(f"{BASE_URL}/api/invoices/history/all", params={"invoice_type": inv_type})
            assert response.status_code == 200
            
            data = response.json()
            # All returned invoices should match type
            for invoice in data["invoices"]:
                if invoice.get("invoice_type"):
                    assert invoice["invoice_type"] == inv_type
            
            print(f"✓ Type filter '{inv_type}' works - {len(data['invoices'])} invoices")

    def test_invoice_history_pagination(self):
        """Test pagination parameters work"""
        response = requests.get(f"{BASE_URL}/api/invoices/history/all", params={"limit": 5, "skip": 0})
        assert response.status_code == 200
        
        data = response.json()
        assert data["limit"] == 5
        assert data["skip"] == 0
        assert len(data["invoices"]) <= 5
        
        print(f"✓ Pagination works - limit={data['limit']}, skip={data['skip']}")

    def test_invoice_fields_complete(self):
        """Test that invoice objects have all expected fields"""
        response = requests.get(f"{BASE_URL}/api/invoices/history/all")
        assert response.status_code == 200
        
        data = response.json()
        if data["invoices"]:
            invoice = data["invoices"][0]
            
            # Core fields
            assert "id" in invoice, "Missing 'id' field"
            assert "invoice_number" in invoice, "Missing 'invoice_number' field"
            assert "status" in invoice, "Missing 'status' field"
            assert "created_at" in invoice, "Missing 'created_at' field"
            
            # Enriched fields from history/all endpoint
            assert "customer_name" in invoice, "Missing 'customer_name' field"
            assert "days_outstanding" in invoice, "Missing 'days_outstanding' field"
            assert "aging_bucket" in invoice, "Missing 'aging_bucket' field"
            
            print(f"✓ Invoice has all expected fields")
            print(f"  Sample: {invoice['invoice_number']} - {invoice['status']} - {invoice['aging_bucket']}")
        else:
            print("⚠ No invoices to verify fields")


class TestInvoiceActionsAPIs:
    """Test invoice action endpoints (mark paid, void, etc)"""

    @pytest.fixture
    def existing_invoice_id(self):
        """Get an existing invoice ID for testing"""
        response = requests.get(f"{BASE_URL}/api/invoices/history/all")
        if response.status_code == 200 and response.json()["invoices"]:
            return response.json()["invoices"][0]["id"]
        return None

    def test_mark_paid_endpoint_exists(self, existing_invoice_id):
        """Test that mark-paid endpoint exists and validates"""
        if not existing_invoice_id:
            pytest.skip("No existing invoice to test")
        
        # Try with a fake invoice ID to test endpoint exists
        response = requests.post(f"{BASE_URL}/api/invoices/invalid-id-12345/mark-paid")
        # Should return 400 (invalid format), 422 (validation), or 404 (not found), not 500
        assert response.status_code in [400, 404, 422], f"Unexpected status: {response.status_code}"
        print(f"✓ mark-paid endpoint exists and validates input")

    def test_status_update_endpoint_exists(self, existing_invoice_id):
        """Test that status update endpoint exists"""
        if not existing_invoice_id:
            pytest.skip("No existing invoice to test")
        
        # Test with invalid status - FastAPI may return 400 or 422 depending on validation order
        response = requests.put(f"{BASE_URL}/api/invoices/{existing_invoice_id}/status?status=invalid")
        assert response.status_code in [400, 422], f"Expected 400/422 for invalid status, got {response.status_code}"
        
        data = response.json()
        assert "detail" in data or "error" in data or "message" in data
        print(f"✓ status update endpoint validates input")

    def test_invoice_html_endpoint(self, existing_invoice_id):
        """Test getting invoice HTML for preview"""
        if not existing_invoice_id:
            pytest.skip("No existing invoice to test")
        
        response = requests.get(f"{BASE_URL}/api/invoices/{existing_invoice_id}/html")
        assert response.status_code == 200
        
        data = response.json()
        assert "html" in data
        assert "<html>" in data["html"].lower() or "<!doctype" in data["html"].lower()
        print(f"✓ Invoice HTML endpoint returns valid HTML")

    def test_resend_endpoint_exists(self, existing_invoice_id):
        """Test that resend endpoint exists"""
        if not existing_invoice_id:
            pytest.skip("No existing invoice to test")
        
        # Test endpoint without email (should fail validation)
        response = requests.post(f"{BASE_URL}/api/invoices/{existing_invoice_id}/resend")
        # Should return 422 (missing required param) not 500
        assert response.status_code in [422, 400], f"Expected 422 for missing email, got {response.status_code}"
        print(f"✓ resend endpoint exists and validates input")


class TestInvoiceCreation:
    """Test invoice creation and CRUD operations"""

    @pytest.fixture
    def test_job_id(self):
        """Get a test job/contact ID"""
        # Try to get an existing contact
        response = requests.get(f"{BASE_URL}/api/contacts")
        if response.status_code == 200 and response.json():
            contacts = response.json()
            if isinstance(contacts, list) and len(contacts) > 0:
                return contacts[0].get("id")
        return None

    def test_create_invoice_endpoint_exists(self, test_job_id):
        """Test that invoice creation endpoint exists"""
        if not test_job_id:
            pytest.skip("No test job available")
        
        # Try to create invoice without required fields - should fail validation not 500
        response = requests.post(f"{BASE_URL}/api/invoices/create", json={})
        assert response.status_code in [422, 400], f"Expected validation error, got {response.status_code}"
        print(f"✓ Invoice creation endpoint exists and validates input")

    def test_xactimate_codes_search(self):
        """Test Xactimate codes search endpoint"""
        response = requests.get(f"{BASE_URL}/api/invoices/codes/search", params={"q": "roof"})
        assert response.status_code == 200
        
        data = response.json()
        assert "results" in data
        assert "total" in data
        print(f"✓ Xactimate codes search works - {data['total']} results for 'roof'")

    def test_xactimate_code_lookup(self):
        """Test looking up a specific Xactimate code"""
        response = requests.get(f"{BASE_URL}/api/invoices/codes/lookup/RFING")
        assert response.status_code == 200
        
        data = response.json()
        assert "found" in data
        assert "code" in data
        print(f"✓ Xactimate code lookup works - code RFING found: {data['found']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
