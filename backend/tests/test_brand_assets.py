"""
Brand Assets API Tests
Tests for logo, image, and archived post management
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data for brand asset creation
TEST_ASSET_BASE64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="


class TestBrandAssetsAPI:
    """Brand Assets CRUD API tests"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test session"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        self.created_asset_ids = []
        yield
        # Cleanup: Delete test assets
        for asset_id in self.created_asset_ids:
            try:
                self.session.delete(f"{BASE_URL}/api/brand-assets/{asset_id}")
            except:
                pass
    
    def test_get_all_assets_empty(self):
        """Test GET /api/brand-assets returns grouped structure"""
        response = self.session.get(f"{BASE_URL}/api/brand-assets")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Verify grouped structure
        assert "logos" in data, "Response should have 'logos' key"
        assert "images" in data, "Response should have 'images' key"
        assert "archived" in data, "Response should have 'archived' key"
        assert isinstance(data["logos"], list), "logos should be a list"
        assert isinstance(data["images"], list), "images should be a list"
        assert isinstance(data["archived"], list), "archived should be a list"
        print(f"PASS: GET /api/brand-assets returns correct structure")
    
    def test_create_logo_asset(self):
        """Test POST /api/brand-assets creates a logo"""
        asset_data = {
            "name": f"TEST_logo_{uuid.uuid4().hex[:8]}.png",
            "type": "logos",
            "data": TEST_ASSET_BASE64,
            "mimeType": "image/png",
            "size": 68,
            "tags": ["test", "logo"]
        }
        
        response = self.session.post(f"{BASE_URL}/api/brand-assets", json=asset_data)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Verify response structure
        assert "id" in data, "Response should have 'id'"
        assert data["name"] == asset_data["name"], "Name should match"
        assert data["type"] == "logos", "Type should be 'logos'"
        assert data["mimeType"] == "image/png", "MimeType should match"
        assert "uploadedAt" in data, "Response should have 'uploadedAt'"
        
        self.created_asset_ids.append(data["id"])
        print(f"PASS: Created logo asset with id: {data['id']}")
    
    def test_create_image_asset(self):
        """Test POST /api/brand-assets creates an image"""
        asset_data = {
            "name": f"TEST_image_{uuid.uuid4().hex[:8]}.png",
            "type": "images",
            "data": TEST_ASSET_BASE64,
            "mimeType": "image/png",
            "size": 68,
            "tags": ["test", "brand"]
        }
        
        response = self.session.post(f"{BASE_URL}/api/brand-assets", json=asset_data)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        assert data["type"] == "images", "Type should be 'images'"
        self.created_asset_ids.append(data["id"])
        print(f"PASS: Created image asset with id: {data['id']}")
    
    def test_create_and_get_asset(self):
        """Test creating an asset and verifying it appears in GET"""
        # Create asset
        asset_data = {
            "name": f"TEST_verify_{uuid.uuid4().hex[:8]}.png",
            "type": "logos",
            "data": TEST_ASSET_BASE64,
            "mimeType": "image/png",
            "size": 68,
            "tags": ["verify"]
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/brand-assets", json=asset_data)
        assert create_response.status_code == 200
        created = create_response.json()
        asset_id = created["id"]
        self.created_asset_ids.append(asset_id)
        
        # Get single asset by ID
        get_response = self.session.get(f"{BASE_URL}/api/brand-assets/{asset_id}")
        assert get_response.status_code == 200, f"Expected 200, got {get_response.status_code}"
        fetched = get_response.json()
        
        assert fetched["id"] == asset_id, "Asset ID should match"
        assert fetched["name"] == asset_data["name"], "Asset name should match"
        print(f"PASS: Created asset appears in GET by ID")
        
        # Verify asset appears in grouped GET
        all_response = self.session.get(f"{BASE_URL}/api/brand-assets")
        assert all_response.status_code == 200
        all_data = all_response.json()
        
        logo_ids = [a["id"] for a in all_data["logos"]]
        assert asset_id in logo_ids, "Created asset should appear in logos list"
        print(f"PASS: Created asset appears in grouped GET")
    
    def test_get_nonexistent_asset(self):
        """Test GET /api/brand-assets/{id} with non-existent ID"""
        response = self.session.get(f"{BASE_URL}/api/brand-assets/nonexistent-id-12345")
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"PASS: Non-existent asset returns 404")
    
    def test_archive_asset(self):
        """Test POST /api/brand-assets/{id}/archive"""
        # Create asset first
        asset_data = {
            "name": f"TEST_archive_{uuid.uuid4().hex[:8]}.png",
            "type": "logos",
            "data": TEST_ASSET_BASE64,
            "mimeType": "image/png",
            "size": 68,
            "tags": []
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/brand-assets", json=asset_data)
        assert create_response.status_code == 200
        asset_id = create_response.json()["id"]
        self.created_asset_ids.append(asset_id)
        
        # Archive the asset
        archive_response = self.session.post(f"{BASE_URL}/api/brand-assets/{asset_id}/archive")
        assert archive_response.status_code == 200, f"Expected 200, got {archive_response.status_code}"
        archived = archive_response.json()
        
        assert archived["type"] == "archived", "Type should be 'archived'"
        assert archived["originalFolder"] == "logos", "Original folder should be preserved"
        assert "archivedAt" in archived, "Should have archivedAt timestamp"
        print(f"PASS: Asset archived successfully")
        
        # Verify it moved to archived group
        all_response = self.session.get(f"{BASE_URL}/api/brand-assets")
        all_data = all_response.json()
        
        archived_ids = [a["id"] for a in all_data["archived"]]
        logo_ids = [a["id"] for a in all_data["logos"]]
        
        assert asset_id in archived_ids, "Asset should be in archived list"
        assert asset_id not in logo_ids, "Asset should not be in logos list anymore"
        print(f"PASS: Asset moved from logos to archived")
    
    def test_restore_asset(self):
        """Test POST /api/brand-assets/{id}/restore"""
        # Create asset
        asset_data = {
            "name": f"TEST_restore_{uuid.uuid4().hex[:8]}.png",
            "type": "images",
            "data": TEST_ASSET_BASE64,
            "mimeType": "image/png",
            "size": 68,
            "tags": []
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/brand-assets", json=asset_data)
        assert create_response.status_code == 200
        asset_id = create_response.json()["id"]
        self.created_asset_ids.append(asset_id)
        
        # Archive the asset
        archive_response = self.session.post(f"{BASE_URL}/api/brand-assets/{asset_id}/archive")
        assert archive_response.status_code == 200
        
        # Restore the asset
        restore_response = self.session.post(f"{BASE_URL}/api/brand-assets/{asset_id}/restore")
        assert restore_response.status_code == 200, f"Expected 200, got {restore_response.status_code}"
        restored = restore_response.json()
        
        assert restored["type"] == "images", "Type should be restored to original 'images'"
        assert restored.get("archivedAt") is None, "archivedAt should be null after restore"
        print(f"PASS: Asset restored successfully")
        
        # Verify it moved back to images group
        all_response = self.session.get(f"{BASE_URL}/api/brand-assets")
        all_data = all_response.json()
        
        image_ids = [a["id"] for a in all_data["images"]]
        archived_ids = [a["id"] for a in all_data["archived"]]
        
        assert asset_id in image_ids, "Asset should be back in images list"
        assert asset_id not in archived_ids, "Asset should not be in archived list"
        print(f"PASS: Asset moved from archived back to images")
    
    def test_delete_asset(self):
        """Test DELETE /api/brand-assets/{id}"""
        # Create asset
        asset_data = {
            "name": f"TEST_delete_{uuid.uuid4().hex[:8]}.png",
            "type": "logos",
            "data": TEST_ASSET_BASE64,
            "mimeType": "image/png",
            "size": 68,
            "tags": []
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/brand-assets", json=asset_data)
        assert create_response.status_code == 200
        asset_id = create_response.json()["id"]
        
        # Delete the asset
        delete_response = self.session.delete(f"{BASE_URL}/api/brand-assets/{asset_id}")
        assert delete_response.status_code == 200, f"Expected 200, got {delete_response.status_code}"
        delete_data = delete_response.json()
        
        assert delete_data.get("deleted") == True, "Response should confirm deletion"
        assert delete_data.get("id") == asset_id, "Response should include asset ID"
        print(f"PASS: Asset deleted successfully")
        
        # Verify it's gone
        get_response = self.session.get(f"{BASE_URL}/api/brand-assets/{asset_id}")
        assert get_response.status_code == 404, "Deleted asset should return 404"
        print(f"PASS: Deleted asset returns 404")
    
    def test_delete_nonexistent_asset(self):
        """Test DELETE /api/brand-assets/{id} with non-existent ID"""
        response = self.session.delete(f"{BASE_URL}/api/brand-assets/nonexistent-id-12345")
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"PASS: Deleting non-existent asset returns 404")
    
    def test_archive_nonexistent_asset(self):
        """Test POST /api/brand-assets/{id}/archive with non-existent ID"""
        response = self.session.post(f"{BASE_URL}/api/brand-assets/nonexistent-id-12345/archive")
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"PASS: Archiving non-existent asset returns 404")
    
    def test_restore_nonexistent_asset(self):
        """Test POST /api/brand-assets/{id}/restore with non-existent ID"""
        response = self.session.post(f"{BASE_URL}/api/brand-assets/nonexistent-id-12345/restore")
        
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"PASS: Restoring non-existent asset returns 404")
    
    def test_full_crud_workflow(self):
        """Test complete Create -> Read -> Archive -> Restore -> Delete workflow"""
        # 1. CREATE
        asset_data = {
            "name": f"TEST_workflow_{uuid.uuid4().hex[:8]}.png",
            "type": "logos",
            "data": TEST_ASSET_BASE64,
            "mimeType": "image/png",
            "size": 68,
            "tags": ["workflow", "test"]
        }
        
        create_response = self.session.post(f"{BASE_URL}/api/brand-assets", json=asset_data)
        assert create_response.status_code == 200
        asset = create_response.json()
        asset_id = asset["id"]
        print(f"Step 1 PASS: Created asset {asset_id}")
        
        # 2. READ
        read_response = self.session.get(f"{BASE_URL}/api/brand-assets/{asset_id}")
        assert read_response.status_code == 200
        assert read_response.json()["name"] == asset_data["name"]
        print(f"Step 2 PASS: Read asset by ID")
        
        # 3. ARCHIVE
        archive_response = self.session.post(f"{BASE_URL}/api/brand-assets/{asset_id}/archive")
        assert archive_response.status_code == 200
        assert archive_response.json()["type"] == "archived"
        print(f"Step 3 PASS: Archived asset")
        
        # 4. RESTORE
        restore_response = self.session.post(f"{BASE_URL}/api/brand-assets/{asset_id}/restore")
        assert restore_response.status_code == 200
        assert restore_response.json()["type"] == "logos"
        print(f"Step 4 PASS: Restored asset")
        
        # 5. DELETE
        delete_response = self.session.delete(f"{BASE_URL}/api/brand-assets/{asset_id}")
        assert delete_response.status_code == 200
        
        # Verify deleted
        verify_response = self.session.get(f"{BASE_URL}/api/brand-assets/{asset_id}")
        assert verify_response.status_code == 404
        print(f"Step 5 PASS: Deleted asset and verified")
        
        print(f"FULL WORKFLOW PASS: All CRUD operations successful")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
