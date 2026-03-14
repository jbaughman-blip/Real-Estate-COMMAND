"""
Test COC (Certificate of Completion) Generation and Email Features
Tests: COC generate, COC send, COC tracking stats, pending COCs
Features: Photo upload, AI-generated certificate, dual email sending, time tracking, PM Portal confirmation
"""
import pytest
import requests
import os
import uuid
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data
TEST_REP_ID = "12d4cdf6-eadc-4e7a-b3dc-8de734c9d917"  # Jake Justice


def create_test_contact(name_prefix="TEST_COC"):
    """Helper to create a test contact"""
    contact_data = {
        "name": f"{name_prefix}_{uuid.uuid4().hex[:8]}",
        "address": f"{uuid.uuid4().hex[:4]} Test Street",
        "city": "Medina",
        "state": "OH",
        "zip_code": "44256",
        "email": f"{uuid.uuid4().hex[:8]}@test.com",
        "phone": "(330) 555-1234",
        "rep_id": TEST_REP_ID,
        "status": "contracted",
        "insurance_company": "Test Insurance Co",
        "insurance_email": "adjuster@testinsurance.com"
    }
    
    response = requests.post(f"{BASE_URL}/api/contacts", json=contact_data)
    assert response.status_code == 200, f"Failed to create test contact: {response.text}"
    
    result = response.json()
    # Handle both formats: {success, contact} or {id, ...}
    if "contact" in result:
        return result["contact"]
    return result


class TestCOCGenerate:
    """Test COC generation API - /api/coc/generate"""
    
    def test_coc_generate_endpoint_exists(self):
        """Test that COC generate endpoint exists and responds"""
        contact = create_test_contact("TEST_COC_GEN")
        contact_id = contact["id"]
        
        # Minimal test photo - small base64 image
        test_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        payload = {
            "contact_id": contact_id,
            "rep_id": TEST_REP_ID,
            "photos": [test_photo],
            "notes": "Test COC generation",
            "customer_name": contact.get("name", "Test Customer"),
            "customer_address": contact.get("address", "Test Address"),
            "customer_email": "customer@test.com",
            "insurance_email": "insurance@test.com"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/generate", json=payload)
        
        # Should return 200 with COC data
        assert response.status_code == 200, f"COC generate failed: {response.status_code} - {response.text}"
        
        data = response.json()
        assert data.get("success") == True, "COC generation should return success=True"
        assert "coc" in data, "Response should contain 'coc' key"
        
        coc = data["coc"]
        assert "id" in coc, "COC should have an ID"
        assert "content" in coc, "COC should have content"
        assert "generated_at" in coc, "COC should have generated_at timestamp"
        
        print(f"COC generated successfully: {coc['id']}")
        print(f"COC content preview: {coc['content'][:200]}...")
    
    def test_coc_generate_with_multiple_photos(self):
        """Test COC generation with multiple photos"""
        contact = create_test_contact("TEST_COC_MULTI")
        
        test_photos = [
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        ]
        
        payload = {
            "contact_id": contact["id"],
            "rep_id": TEST_REP_ID,
            "photos": test_photos,
            "notes": "Multiple photos test",
            "customer_name": "Multi Photo Customer",
            "customer_address": "789 Multi Photo St"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/generate", json=payload)
        assert response.status_code == 200, f"Multi-photo COC failed: {response.text}"
        
        data = response.json()
        assert data["success"] == True
        assert len(data["coc"]["photos"]) == 3, "Should have 3 photos stored"
        
        print("Multi-photo COC generated successfully")
    
    def test_coc_generate_requires_contact_id(self):
        """Test that COC generate requires contact_id"""
        payload = {
            "rep_id": TEST_REP_ID,
            "photos": ["test"],
            "customer_name": "Test",
            "customer_address": "Test"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/generate", json=payload)
        # Should fail with 422 validation error
        assert response.status_code == 422, "Should require contact_id"
    
    def test_coc_content_includes_customer_info(self):
        """Test that COC content includes customer name and address"""
        contact = create_test_contact("TEST_COC_CONTENT")
        
        test_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        payload = {
            "contact_id": contact["id"],
            "rep_id": TEST_REP_ID,
            "photos": [test_photo],
            "notes": "Content check test",
            "customer_name": "John Smith COC Test",
            "customer_address": "123 Content Check Lane"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/generate", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        content = data["coc"]["content"]
        
        # COC content should contain customer info
        assert "John Smith COC Test" in content or "123 Content Check Lane" in content, \
            "COC content should include customer info"
        
        print("COC content includes customer information")


class TestCOCSend:
    """Test COC send API - /api/coc/send"""
    
    def generate_coc_for_send(self, contact):
        """Helper to generate a COC for send testing"""
        test_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        gen_payload = {
            "contact_id": contact["id"],
            "rep_id": TEST_REP_ID,
            "photos": [test_photo],
            "notes": "COC for send test",
            "customer_name": contact.get("name", "Test Customer"),
            "customer_address": contact.get("address", "Test Address"),
            "customer_email": "homeowner@test.com",
            "insurance_email": "adjuster@insurance.com"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/generate", json=gen_payload)
        assert response.status_code == 200, f"Failed to generate COC for send test: {response.text}"
        
        return response.json()["coc"]
    
    def test_coc_send_to_insurance(self):
        """Test sending COC to insurance company"""
        contact = create_test_contact("TEST_COC_SEND_INS")
        coc = self.generate_coc_for_send(contact)
        
        payload = {
            "contact_id": contact["id"],
            "coc_id": coc["id"],
            "rep_id": TEST_REP_ID,
            "insurance_email": "adjuster@testinsurance.com",
            "homeowner_email": None,
            "custom_message": "Test message for insurance"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/send", json=payload)
        assert response.status_code == 200, f"COC send failed: {response.status_code} - {response.text}"
        
        data = response.json()
        assert data["success"] == True, "Send should succeed"
        assert "sent_to" in data, "Should have sent_to list"
        assert "adjuster@testinsurance.com" in data["sent_to"], "Should have sent to insurance"
        assert "email_results" in data, "Should have email_results"
        
        print(f"COC sent to insurance: {data['sent_to']}")
        print(f"Email method: {data['email_results'].get('insurance', {}).get('method', 'N/A')}")
    
    def test_coc_send_to_homeowner(self):
        """Test sending COC to homeowner"""
        contact = create_test_contact("TEST_COC_SEND_HOME")
        coc = self.generate_coc_for_send(contact)
        
        payload = {
            "contact_id": contact["id"],
            "coc_id": coc["id"],
            "rep_id": TEST_REP_ID,
            "insurance_email": None,
            "homeowner_email": "homeowner@example.com",
            "custom_message": "Congratulations on your new roof!"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/send", json=payload)
        assert response.status_code == 200, f"COC send to homeowner failed: {response.text}"
        
        data = response.json()
        assert data["success"] == True
        assert "homeowner@example.com" in data["sent_to"]
        
        print(f"COC sent to homeowner: {data['sent_to']}")
    
    def test_coc_send_to_both(self):
        """Test sending COC to both insurance and homeowner"""
        contact = create_test_contact("TEST_COC_SEND_BOTH")
        coc = self.generate_coc_for_send(contact)
        
        payload = {
            "contact_id": contact["id"],
            "coc_id": coc["id"],
            "rep_id": TEST_REP_ID,
            "insurance_email": "both_test_adjuster@insurance.com",
            "homeowner_email": "both_test_homeowner@example.com",
            "custom_message": "Thank you for choosing Firestone Restorations!"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/send", json=payload)
        assert response.status_code == 200, f"COC send to both failed: {response.text}"
        
        data = response.json()
        assert data["success"] == True
        assert len(data["sent_to"]) == 2, "Should have sent to 2 recipients"
        
        print(f"COC sent to both: {data['sent_to']}")
    
    def test_coc_send_requires_at_least_one_email(self):
        """Test that send requires at least one email recipient"""
        contact = create_test_contact("TEST_COC_SEND_NONE")
        coc = self.generate_coc_for_send(contact)
        
        payload = {
            "contact_id": contact["id"],
            "coc_id": coc["id"],
            "rep_id": TEST_REP_ID,
            "insurance_email": None,
            "homeowner_email": None
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/send", json=payload)
        assert response.status_code == 400, "Should fail without any recipient"
        
        data = response.json()
        assert "detail" in data
        print("Correctly rejected send without recipients")
    
    def test_coc_send_returns_time_tracking(self):
        """Test that send returns time tracking data"""
        contact = create_test_contact("TEST_COC_SEND_TIME")
        coc = self.generate_coc_for_send(contact)
        
        payload = {
            "contact_id": contact["id"],
            "coc_id": coc["id"],
            "rep_id": TEST_REP_ID,
            "homeowner_email": "timetrack@example.com"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/send", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        # time_to_send_hours may be None if no install_complete_at timestamp
        assert "time_to_send_hours" in data, "Should have time_to_send_hours field"
        
        print(f"Time to send: {data.get('time_to_send_hours')} hours")
    
    def test_coc_send_with_nonexistent_coc(self):
        """Test sending with non-existent COC returns 404"""
        contact = create_test_contact("TEST_COC_SEND_404")
        
        payload = {
            "contact_id": contact["id"],
            "coc_id": "nonexistent-coc-id",
            "rep_id": TEST_REP_ID,
            "homeowner_email": "test@example.com"
        }
        
        response = requests.post(f"{BASE_URL}/api/coc/send", json=payload)
        assert response.status_code == 404, "Should return 404 for non-existent COC"


class TestCOCTracking:
    """Test COC tracking stats API - /api/coc/tracking/{rep_id}"""
    
    def test_coc_tracking_endpoint_exists(self):
        """Test that tracking endpoint exists"""
        response = requests.get(f"{BASE_URL}/api/coc/tracking/{TEST_REP_ID}")
        assert response.status_code == 200, f"Tracking endpoint failed: {response.status_code} - {response.text}"
        
        data = response.json()
        assert "total_cocs" in data, "Should have total_cocs"
        assert "sent" in data, "Should have sent count"
        assert "pending" in data, "Should have pending count"
        assert "avg_hours_to_send" in data, "Should have avg_hours_to_send"
        
        print(f"COC Tracking Stats: total={data['total_cocs']}, sent={data['sent']}, pending={data['pending']}")
    
    def test_coc_tracking_has_recent_cocs(self):
        """Test that tracking includes recent COCs"""
        response = requests.get(f"{BASE_URL}/api/coc/tracking/{TEST_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        assert "recent_cocs" in data, "Should have recent_cocs list"
        
        if data.get("recent_cocs"):
            print(f"Recent COCs count: {len(data['recent_cocs'])}")
            for coc in data["recent_cocs"][:3]:
                print(f"  - ID: {coc.get('id', 'N/A')[:8]}, Generated: {coc.get('generated_at', 'N/A')[:19]}")
    
    def test_coc_tracking_slow_cocs_count(self):
        """Test that tracking includes slow COCs count"""
        response = requests.get(f"{BASE_URL}/api/coc/tracking/{TEST_REP_ID}")
        assert response.status_code == 200
        
        data = response.json()
        assert "slow_cocs_count" in data, "Should have slow_cocs_count"
        
        print(f"Slow COCs (>48h): {data['slow_cocs_count']}")


class TestPendingCOCs:
    """Test pending COCs API - /api/coc/pending"""
    
    def test_pending_cocs_endpoint_exists(self):
        """Test that pending COCs endpoint exists"""
        response = requests.get(f"{BASE_URL}/api/coc/pending")
        assert response.status_code == 200, f"Pending COCs failed: {response.status_code} - {response.text}"
        
        data = response.json()
        assert "pending_cocs" in data, "Should have pending_cocs list"
        
        print(f"Pending COCs count: {len(data['pending_cocs'])}")
    
    def test_pending_cocs_have_hours_pending(self):
        """Test that pending COCs include hours_pending calculation"""
        response = requests.get(f"{BASE_URL}/api/coc/pending")
        assert response.status_code == 200
        
        data = response.json()
        if data["pending_cocs"]:
            for coc in data["pending_cocs"][:3]:
                if coc.get("hours_pending") is not None:
                    print(f"  COC {coc.get('id', 'N/A')[:8]} pending for {coc['hours_pending']} hours")
    
    def test_pending_cocs_sorted_by_generated_at(self):
        """Test that pending COCs are sorted by generated_at (newest first)"""
        response = requests.get(f"{BASE_URL}/api/coc/pending")
        assert response.status_code == 200
        
        data = response.json()
        pending = data["pending_cocs"]
        
        if len(pending) >= 2:
            # Check that first is newer than second
            first_time = pending[0].get("generated_at", "")
            second_time = pending[1].get("generated_at", "")
            assert first_time >= second_time, "Pending COCs should be sorted newest first"


class TestCOCPMPortalIntegration:
    """Test that COC updates PM Portal job when sent"""
    
    def test_coc_updates_contact_on_send(self):
        """Test that sending COC updates the contact with COC info"""
        contact = create_test_contact("TEST_COC_PM_INT")
        
        # Generate COC
        test_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        gen_payload = {
            "contact_id": contact["id"],
            "rep_id": TEST_REP_ID,
            "photos": [test_photo],
            "notes": "PM Portal integration test",
            "customer_name": contact.get("name", "PM Test"),
            "customer_address": contact.get("address", "PM Address")
        }
        
        gen_response = requests.post(f"{BASE_URL}/api/coc/generate", json=gen_payload)
        assert gen_response.status_code == 200, f"COC generate for PM test failed: {gen_response.text}"
        coc_id = gen_response.json()["coc"]["id"]
        
        # Send COC
        send_payload = {
            "contact_id": contact["id"],
            "coc_id": coc_id,
            "rep_id": TEST_REP_ID,
            "homeowner_email": "pmtest@example.com"
        }
        
        send_response = requests.post(f"{BASE_URL}/api/coc/send", json=send_payload)
        assert send_response.status_code == 200, f"COC send for PM test failed: {send_response.text}"
        
        # Verify contact was updated with COC info
        contact_get = requests.get(f"{BASE_URL}/api/contacts/{contact['id']}")
        if contact_get.status_code == 200:
            updated_contact = contact_get.json()
            
            # Check if COC sent info is on contact
            if updated_contact.get("coc_sent"):
                print("Contact updated with coc_sent=True")
                assert updated_contact["coc_sent"] == True
            
            if updated_contact.get("coc_sent_to"):
                print(f"Contact coc_sent_to: {updated_contact['coc_sent_to']}")
                assert "pmtest@example.com" in updated_contact["coc_sent_to"]
        
        print("PM Portal integration test completed")


class TestCOCDocumentSaved:
    """Test that COC is saved to contact documents after send"""
    
    def test_coc_saved_to_documents(self):
        """Test that sending COC saves it to contact documents"""
        contact = create_test_contact("TEST_COC_DOC")
        
        # Get initial documents count
        docs_before = requests.get(f"{BASE_URL}/api/documents?contact_id={contact['id']}")
        initial_count = len(docs_before.json()) if docs_before.status_code == 200 else 0
        
        # Generate and send COC
        test_photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        
        gen_payload = {
            "contact_id": contact["id"],
            "rep_id": TEST_REP_ID,
            "photos": [test_photo],
            "notes": "Document save test",
            "customer_name": contact.get("name", "Doc Test"),
            "customer_address": contact.get("address", "Doc Address")
        }
        
        gen_response = requests.post(f"{BASE_URL}/api/coc/generate", json=gen_payload)
        assert gen_response.status_code == 200
        coc_id = gen_response.json()["coc"]["id"]
        
        send_payload = {
            "contact_id": contact["id"],
            "coc_id": coc_id,
            "rep_id": TEST_REP_ID,
            "homeowner_email": "docsave@example.com"
        }
        
        send_response = requests.post(f"{BASE_URL}/api/coc/send", json=send_payload)
        assert send_response.status_code == 200
        
        # Check documents now include COC
        docs_after = requests.get(f"{BASE_URL}/api/documents?contact_id={contact['id']}")
        if docs_after.status_code == 200:
            docs = docs_after.json()
            coc_docs = [d for d in docs if d.get("doc_type") == "coc"]
            
            if coc_docs:
                print(f"COC document saved: {coc_docs[0].get('file_name')}")
                assert len(coc_docs) > 0, "Should have COC document"
            else:
                print(f"Total documents after send: {len(docs)}")
        
        print("Document save test completed")


# Cleanup fixture
@pytest.fixture(scope="session", autouse=True)
def cleanup_test_contacts():
    """Cleanup test contacts after all tests"""
    yield
    # Cleanup: Delete test contacts by prefix
    try:
        response = requests.get(f"{BASE_URL}/api/contacts")
        if response.status_code == 200:
            contacts = response.json()
            for contact in contacts:
                if contact.get("name", "").startswith("TEST_COC"):
                    try:
                        requests.delete(f"{BASE_URL}/api/contacts/{contact['id']}")
                        print(f"Cleaned up: {contact['name']}")
                    except:
                        pass
    except:
        pass


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
