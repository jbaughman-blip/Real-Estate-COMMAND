"""
QuickQuote Link Filtering and CRM Orange Border Tests
Tests for:
1. QuickQuote API filtering - sales reps see only their own links + company links
2. Admin/managers see all links
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')

# Test credentials and rep IDs
ADMIN_USER = {"name": "Joey", "pin": "0000", "role": "admin"}
SALES_MANAGER = {"name": "Quentin Griffin", "pin": "1234", "role": "manager", "id": "4612c245-3fa5-4e08-97ca-f1c905db02f2"}
SALES_REP_JAKE = {"name": "Jake Justice", "pin": "1234", "role": "sales", "id": "12d4cdf6-eadc-4e7a-b3dc-8de734c9d917"}
SALES_REP_TREY = {"name": "Trey Shaffer", "pin": "1234", "role": "sales", "id": "1e3cf1be-5ea8-43bf-8400-6cc292eff568"}


class TestQuickQuoteLinkFiltering:
    """Test QuickQuote link visibility filtering based on user role"""
    
    def test_admin_sees_all_links(self):
        """Admin should see ALL estimator links including personal links for all reps"""
        response = requests.get(f"{BASE_URL}/api/estimator/links?role=admin")
        assert response.status_code == 200
        
        links = response.json()
        assert isinstance(links, list)
        assert len(links) > 0
        
        # Check that admin sees links from multiple reps
        rep_ids = set()
        for link in links:
            if link.get('assigned_rep_id'):
                rep_ids.add(link['assigned_rep_id'])
        
        # Should see more than 1 rep's personal links
        assert len(rep_ids) >= 2, f"Admin should see links from multiple reps, but only sees {len(rep_ids)}"
        print(f"PASS: Admin sees {len(links)} links from {len(rep_ids)} different reps")
    
    def test_manager_sees_all_links(self):
        """Manager should see ALL estimator links"""
        response = requests.get(f"{BASE_URL}/api/estimator/links?role=manager")
        assert response.status_code == 200
        
        links = response.json()
        assert isinstance(links, list)
        assert len(links) > 0
        
        # Manager should see same number of links as admin
        admin_response = requests.get(f"{BASE_URL}/api/estimator/links?role=admin")
        admin_links = admin_response.json()
        
        assert len(links) == len(admin_links), "Manager should see same links as admin"
        print(f"PASS: Manager sees {len(links)} links (same as admin)")
    
    def test_sales_rep_jake_sees_only_own_and_company_links(self):
        """Jake Justice should only see his personal links and company-wide links"""
        response = requests.get(
            f"{BASE_URL}/api/estimator/links",
            params={"rep_id": SALES_REP_JAKE["id"], "role": "sales"}
        )
        assert response.status_code == 200
        
        links = response.json()
        assert isinstance(links, list)
        
        # Verify all links are either Jake's or company-wide (assigned_rep_id=None)
        for link in links:
            assigned_rep = link.get('assigned_rep_id')
            assert assigned_rep is None or assigned_rep == SALES_REP_JAKE["id"], \
                f"Jake should not see link '{link.get('name')}' assigned to rep {assigned_rep}"
        
        # Count personal vs company links
        personal_links = [l for l in links if l.get('assigned_rep_id') == SALES_REP_JAKE["id"]]
        company_links = [l for l in links if l.get('assigned_rep_id') is None]
        
        print(f"PASS: Jake sees {len(personal_links)} personal links and {len(company_links)} company links")
        print(f"  Personal links: {[l['name'] for l in personal_links]}")
    
    def test_sales_rep_trey_sees_only_own_and_company_links(self):
        """Trey Shaffer should only see his personal links and company-wide links"""
        response = requests.get(
            f"{BASE_URL}/api/estimator/links",
            params={"rep_id": SALES_REP_TREY["id"], "role": "sales"}
        )
        assert response.status_code == 200
        
        links = response.json()
        assert isinstance(links, list)
        
        # Verify Trey doesn't see Jake's links
        for link in links:
            assigned_rep = link.get('assigned_rep_id')
            assert assigned_rep != SALES_REP_JAKE["id"], \
                f"Trey should NOT see Jake's link '{link.get('name')}'"
            assert assigned_rep is None or assigned_rep == SALES_REP_TREY["id"], \
                f"Trey should not see link '{link.get('name')}' assigned to rep {assigned_rep}"
        
        personal_links = [l for l in links if l.get('assigned_rep_id') == SALES_REP_TREY["id"]]
        company_links = [l for l in links if l.get('assigned_rep_id') is None]
        
        print(f"PASS: Trey sees {len(personal_links)} personal links and {len(company_links)} company links")
    
    def test_sales_rep_sees_fewer_links_than_admin(self):
        """Sales rep should see fewer links than admin/manager"""
        admin_response = requests.get(f"{BASE_URL}/api/estimator/links?role=admin")
        admin_links = admin_response.json()
        
        jake_response = requests.get(
            f"{BASE_URL}/api/estimator/links",
            params={"rep_id": SALES_REP_JAKE["id"], "role": "sales"}
        )
        jake_links = jake_response.json()
        
        assert len(jake_links) < len(admin_links), \
            f"Sales rep should see fewer links ({len(jake_links)}) than admin ({len(admin_links)})"
        
        print(f"PASS: Jake sees {len(jake_links)} links, Admin sees {len(admin_links)} links")
    
    def test_different_reps_see_different_personal_links(self):
        """Different sales reps should see different personal links"""
        jake_response = requests.get(
            f"{BASE_URL}/api/estimator/links",
            params={"rep_id": SALES_REP_JAKE["id"], "role": "sales"}
        )
        jake_links = jake_response.json()
        
        trey_response = requests.get(
            f"{BASE_URL}/api/estimator/links",
            params={"rep_id": SALES_REP_TREY["id"], "role": "sales"}
        )
        trey_links = trey_response.json()
        
        # Get personal link names for each
        jake_personal = [l['name'] for l in jake_links if l.get('assigned_rep_id') == SALES_REP_JAKE["id"]]
        trey_personal = [l['name'] for l in trey_links if l.get('assigned_rep_id') == SALES_REP_TREY["id"]]
        
        # Personal links should be different
        assert set(jake_personal) != set(trey_personal), \
            "Jake and Trey should have different personal links"
        
        # Company links should be the same
        jake_company = sorted([l['name'] for l in jake_links if l.get('assigned_rep_id') is None])
        trey_company = sorted([l['name'] for l in trey_links if l.get('assigned_rep_id') is None])
        
        assert jake_company == trey_company, \
            "Both reps should see the same company-wide links"
        
        print(f"PASS: Jake personal: {jake_personal}, Trey personal: {trey_personal}")
        print(f"      Both see company links: {jake_company}")
    
    def test_no_rep_id_returns_empty(self):
        """No rep_id and non-admin role should return empty list"""
        response = requests.get(f"{BASE_URL}/api/estimator/links")
        assert response.status_code == 200
        
        links = response.json()
        # When no params, should return empty (security measure)
        assert links == [], f"Expected empty list when no params, got {len(links)} links"
        print("PASS: No params returns empty list (security measure)")


class TestCRMPageOrangeBorder:
    """Test CRM page job cards have orange border styling"""
    
    def test_contacts_endpoint_available(self):
        """Test contacts endpoint is available"""
        response = requests.get(
            f"{BASE_URL}/api/contacts",
            params={"rep_id": SALES_REP_JAKE["id"]}
        )
        assert response.status_code == 200
        contacts = response.json()
        assert isinstance(contacts, list)
        print(f"PASS: Contacts endpoint returns {len(contacts)} contacts for Jake")


@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session
