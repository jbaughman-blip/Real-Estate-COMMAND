"""
Tests for Voice-to-Text Notes feature in Job Overview cards
Tests the notes textarea and auto-save functionality via PUT /api/contacts/{id}
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')


class TestContactNotes:
    """Test notes functionality in contacts/CRM"""
    
    @pytest.fixture
    def test_contact_id(self):
        """Get an existing contact ID for testing"""
        # Get Jake Justice's rep_id
        response = requests.get(f"{BASE_URL}/api/auth/reps")
        assert response.status_code == 200
        reps = response.json()
        jake = next((r for r in reps if r['name'] == 'Jake Justice'), None)
        assert jake is not None, "Jake Justice rep not found"
        
        # Get contacts for Jake
        response = requests.get(f"{BASE_URL}/api/contacts?rep_id={jake['id']}")
        assert response.status_code == 200
        contacts = response.json()
        
        if contacts:
            return contacts[0]['id']
        else:
            pytest.skip("No contacts found for testing")
    
    def test_get_contact_has_notes_field(self, test_contact_id):
        """Verify GET /api/contacts/{id} returns notes field"""
        response = requests.get(f"{BASE_URL}/api/contacts/{test_contact_id}")
        assert response.status_code == 200
        
        contact = response.json()
        assert 'notes' in contact, "Contact should have 'notes' field"
        print(f"Contact notes: {contact.get('notes', '')[:100]}...")
    
    def test_update_notes_via_put(self, test_contact_id):
        """Test PUT /api/contacts/{id} updates notes correctly"""
        import uuid
        test_marker = f"pytest-{str(uuid.uuid4())[:8]}"
        
        # Get current contact data
        response = requests.get(f"{BASE_URL}/api/contacts/{test_contact_id}")
        assert response.status_code == 200
        original_notes = response.json().get('notes', '')
        
        # Update notes
        new_notes = f"{original_notes}\nTest note: {test_marker}"
        response = requests.put(
            f"{BASE_URL}/api/contacts/{test_contact_id}",
            json={"notes": new_notes}
        )
        assert response.status_code == 200
        assert response.json().get('success') is True
        
        # Verify update persisted
        response = requests.get(f"{BASE_URL}/api/contacts/{test_contact_id}")
        assert response.status_code == 200
        
        updated_contact = response.json()
        assert test_marker in updated_contact.get('notes', ''), "Notes should contain test marker"
        print(f"Notes updated successfully with marker: {test_marker}")
    
    def test_notes_persist_after_update(self, test_contact_id):
        """Test notes persist correctly after multiple updates"""
        import time
        
        # Update notes multiple times
        for i in range(3):
            timestamp = str(int(time.time()))[-6:]
            new_note = f"Persistence test {i+1} - {timestamp}"
            
            response = requests.put(
                f"{BASE_URL}/api/contacts/{test_contact_id}",
                json={"notes": new_note}
            )
            assert response.status_code == 200
            
            # Verify persistence
            response = requests.get(f"{BASE_URL}/api/contacts/{test_contact_id}")
            assert response.status_code == 200
            assert new_note in response.json().get('notes', ''), f"Note {i+1} should persist"
        
        print("Notes persist correctly across multiple updates")
    
    def test_empty_notes_allowed(self, test_contact_id):
        """Test that empty notes are allowed"""
        # Get original notes
        response = requests.get(f"{BASE_URL}/api/contacts/{test_contact_id}")
        original_notes = response.json().get('notes', '')
        
        # Clear notes
        response = requests.put(
            f"{BASE_URL}/api/contacts/{test_contact_id}",
            json={"notes": ""}
        )
        assert response.status_code == 200
        
        # Verify empty
        response = requests.get(f"{BASE_URL}/api/contacts/{test_contact_id}")
        assert response.json().get('notes') == ""
        
        # Restore original
        requests.put(
            f"{BASE_URL}/api/contacts/{test_contact_id}",
            json={"notes": original_notes}
        )
        print("Empty notes are allowed and can be restored")


class TestContactsEndpoint:
    """Test contacts API endpoints"""
    
    def test_get_contacts_returns_notes(self):
        """Verify GET /api/contacts returns contacts with notes field"""
        # Get Jake Justice's rep_id
        response = requests.get(f"{BASE_URL}/api/auth/reps")
        assert response.status_code == 200
        reps = response.json()
        jake = next((r for r in reps if r['name'] == 'Jake Justice'), None)
        
        if not jake:
            pytest.skip("Jake Justice rep not found")
        
        response = requests.get(f"{BASE_URL}/api/contacts?rep_id={jake['id']}")
        assert response.status_code == 200
        
        contacts = response.json()
        if contacts:
            assert 'notes' in contacts[0], "Contact should have notes field"
            print(f"Found {len(contacts)} contacts with notes field")
        else:
            print("No contacts found (expected for new rep)")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
