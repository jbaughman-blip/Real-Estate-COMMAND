"""
Test Suite for Instant Estimator - Roofr-style Lead Generation Tool
Tests public-facing instant roof estimate with automatic lead capture and round-robin assignment.
"""

import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://agent-marketplace-37.preview.emergentagent.com')

# Test slugs
TEST_SLUG = "9u2z8fjp"  # Existing Facebook Spring 2026 link


class TestEstimatorLinksAPI:
    """Test Estimator Links CRUD operations"""
    
    created_link_id = None
    
    def test_get_estimator_links(self):
        """GET /api/estimator/links - List all estimator links"""
        response = requests.get(f"{BASE_URL}/api/estimator/links")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        
        # Verify existing test link is in the list
        link_names = [l.get('name') for l in data]
        assert "Facebook Spring 2026" in link_names, "Test link 'Facebook Spring 2026' not found"
        print(f"✓ GET /api/estimator/links - Found {len(data)} links")
    
    def test_create_estimator_link(self):
        """POST /api/estimator/links - Create a new estimator link"""
        payload = {
            "name": "TEST_Google Ads Summer 2026",
            "source": "google",
            "description": "Pytest test link - can be deleted",
            "custom_heading": "Get Your Instant Roof Quote",
            "custom_subheading": "Quick and accurate estimates",
            "calendar_link": "https://calendly.com/test-firestone",
            "is_active": True
        }
        
        response = requests.post(f"{BASE_URL}/api/estimator/links", json=payload)
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert data.get('name') == payload['name'], "Name mismatch"
        assert data.get('source') == payload['source'], "Source mismatch"
        assert 'slug' in data, "Slug not generated"
        assert 'id' in data, "ID not returned"
        
        # Store for cleanup
        TestEstimatorLinksAPI.created_link_id = data['id']
        print(f"✓ POST /api/estimator/links - Created link with slug: {data['slug']}")
    
    def test_get_single_link(self):
        """GET /api/estimator/links/{id} - Get link by ID or slug"""
        # Test by slug
        response = requests.get(f"{BASE_URL}/api/estimator/links/{TEST_SLUG}")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert data.get('slug') == TEST_SLUG
        assert data.get('name') == "Facebook Spring 2026"
        assert 'stats' in data, "Stats should be present"
        
        # Verify stats structure
        stats = data['stats']
        assert 'views' in stats
        assert 'completed' in stats
        assert 'scheduled' in stats
        print(f"✓ GET /api/estimator/links/{TEST_SLUG} - Stats: Views={stats['views']}, Completed={stats['completed']}")
    
    def test_update_estimator_link(self):
        """PUT /api/estimator/links/{id} - Update an estimator link"""
        if not TestEstimatorLinksAPI.created_link_id:
            pytest.skip("No link created to update")
        
        payload = {
            "name": "TEST_Google Ads Summer 2026 - Updated",
            "source": "google",
            "description": "Updated description",
            "custom_heading": "Updated Heading",
            "custom_subheading": "Updated subheading",
            "calendar_link": "https://calendly.com/test-firestone-updated",
            "is_active": True
        }
        
        response = requests.put(
            f"{BASE_URL}/api/estimator/links/{TestEstimatorLinksAPI.created_link_id}",
            json=payload
        )
        assert response.status_code == 200, f"Failed: {response.text}"
        
        # Verify update
        get_response = requests.get(f"{BASE_URL}/api/estimator/links/{TestEstimatorLinksAPI.created_link_id}")
        assert get_response.status_code == 200
        data = get_response.json()
        assert "Updated" in data.get('name', '')
        print(f"✓ PUT /api/estimator/links/{TestEstimatorLinksAPI.created_link_id} - Link updated")
    
    def test_delete_estimator_link(self):
        """DELETE /api/estimator/links/{id} - Delete an estimator link"""
        if not TestEstimatorLinksAPI.created_link_id:
            pytest.skip("No link created to delete")
        
        response = requests.delete(f"{BASE_URL}/api/estimator/links/{TestEstimatorLinksAPI.created_link_id}")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        # Verify deletion
        get_response = requests.get(f"{BASE_URL}/api/estimator/links/{TestEstimatorLinksAPI.created_link_id}")
        assert get_response.status_code == 404, "Link should be deleted"
        print(f"✓ DELETE /api/estimator/links/{TestEstimatorLinksAPI.created_link_id} - Link deleted")


class TestPricingConfigAPI:
    """Test Pricing Configuration endpoints"""
    
    def test_get_pricing_config(self):
        """GET /api/estimator/config/pricing - Get pricing configuration"""
        response = requests.get(f"{BASE_URL}/api/estimator/config/pricing")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        
        # Verify tier structure
        assert 'tiers' in data, "Tiers should be present"
        tiers = data['tiers']
        assert len(tiers) == 3, "Should have 3 tiers (Good/Better/Best)"
        
        tier_names = [t['name'] for t in tiers]
        assert "Good" in tier_names, "Good tier missing"
        assert "Better" in tier_names, "Better tier missing"
        assert "Best" in tier_names, "Best tier missing"
        
        # Verify multipliers
        assert 'two_story_multiplier' in data, "2-story multiplier missing"
        assert 'three_story_multiplier' in data, "3+ story multiplier missing"
        assert data['two_story_multiplier'] == 1.10, f"2-story multiplier should be 1.10, got {data['two_story_multiplier']}"
        assert data['three_story_multiplier'] == 1.20, f"3+ story multiplier should be 1.20, got {data['three_story_multiplier']}"
        
        print(f"✓ GET /api/estimator/config/pricing - 3 tiers with correct multipliers")
    
    def test_update_pricing_config(self):
        """PUT /api/estimator/config/pricing - Update pricing configuration"""
        # Get current config first
        get_response = requests.get(f"{BASE_URL}/api/estimator/config/pricing")
        original_config = get_response.json()
        
        # Update with new values
        payload = {
            "tiers": [
                {"name": "Good", "price_per_square_min": 285, "price_per_square_max": 325, "description": "Essential Protection"},
                {"name": "Better", "price_per_square_min": 355, "price_per_square_max": 405, "description": "Enhanced Protection"},
                {"name": "Best", "price_per_square_min": 455, "price_per_square_max": 525, "description": "The Cadillac"},
            ],
            "steep_pitch_multiplier": 1.15,
            "two_story_multiplier": 1.10,
            "three_story_multiplier": 1.20
        }
        
        response = requests.put(f"{BASE_URL}/api/estimator/config/pricing", json=payload)
        assert response.status_code == 200, f"Failed: {response.text}"
        
        # Verify update
        verify_response = requests.get(f"{BASE_URL}/api/estimator/config/pricing")
        data = verify_response.json()
        assert data['tiers'][0]['price_per_square_min'] == 285, "Pricing not updated"
        
        # Restore original config
        restore_payload = {
            "tiers": original_config.get('tiers', payload['tiers']),
            "steep_pitch_multiplier": original_config.get('steep_pitch_multiplier', 1.15),
            "two_story_multiplier": original_config.get('two_story_multiplier', 1.10),
            "three_story_multiplier": original_config.get('three_story_multiplier', 1.20)
        }
        requests.put(f"{BASE_URL}/api/estimator/config/pricing", json=restore_payload)
        
        print(f"✓ PUT /api/estimator/config/pricing - Pricing updated and restored")


class TestPublicEstimatorAPI:
    """Test Public-facing Estimator endpoints (no auth required)"""
    
    def test_get_public_estimator(self):
        """GET /api/estimator/public/{slug} - Get public estimator data"""
        response = requests.get(f"{BASE_URL}/api/estimator/public/{TEST_SLUG}")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        
        # Verify link data
        assert 'link' in data, "Link data missing"
        assert data['link']['slug'] == TEST_SLUG
        
        # Verify 6 questions present
        assert 'questions' in data, "Questions missing"
        questions = data['questions']
        assert len(questions) == 6, f"Should have 6 questions, got {len(questions)}"
        
        question_ids = [q['id'] for q in questions]
        expected_questions = ['project_type', 'current_material', 'stories', 'roof_age', 'known_damage', 'timeline']
        for expected in expected_questions:
            assert expected in question_ids, f"Question '{expected}' missing"
        
        # Verify pricing data
        assert 'pricing' in data, "Pricing data missing"
        assert 'tiers' in data['pricing']
        assert 'multipliers' in data['pricing']
        
        print(f"✓ GET /api/estimator/public/{TEST_SLUG} - 6 questions and pricing returned")
    
    def test_track_estimator_start(self):
        """POST /api/estimator/public/{slug}/start - Track estimator start"""
        response = requests.post(f"{BASE_URL}/api/estimator/public/{TEST_SLUG}/start")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        assert data.get('success') == True
        print(f"✓ POST /api/estimator/public/{TEST_SLUG}/start - Start tracked")
    
    def test_submit_estimate_and_verify_multiplier(self):
        """POST /api/estimator/public/{slug}/submit - Submit estimate and verify calculation"""
        # Test with 2-story house (should apply 1.10 multiplier)
        payload = {
            "link_id": "699676a055c494c4bd8f7d15",  # Facebook Spring 2026 link ID
            "name": "TEST_John Doe",
            "email": "test_john@example.com",
            "phone": "5551234567",
            "address": "123 Test Street, Cleveland, OH 44101",
            "home_sqft": 2000,
            "roof_squares": 20,
            "project_type": "full_replacement",
            "current_material": "asphalt_shingles",
            "stories": "2",  # 2-story = 1.10x multiplier
            "roof_age": "20+_years",
            "known_damage": "wear_&_tear",
            "timeline": "1-3_months",
            "notes": "Pytest test submission"
        }
        
        response = requests.post(f"{BASE_URL}/api/estimator/public/{TEST_SLUG}/submit", json=payload)
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        
        # Verify response structure
        assert data.get('success') == True, "Success should be True"
        assert 'estimate_id' in data, "Estimate ID missing"
        assert 'estimate' in data, "Estimate data missing"
        assert 'assigned_rep' in data, "Assigned rep missing"
        
        # Verify estimate calculation with 2-story multiplier
        estimate = data['estimate']
        assert estimate['roof_squares'] == 20, "Roof squares mismatch"
        assert estimate['multiplier'] == 1.10, f"2-story multiplier should be 1.10, got {estimate['multiplier']}"
        
        # Verify 3 package tiers in estimate
        assert 'by_tier' in estimate, "Tier estimates missing"
        assert len(estimate['by_tier']) == 3, "Should have 3 tier estimates"
        
        tier_names = [t['name'] for t in estimate['by_tier']]
        assert "Good" in tier_names, "Good tier missing from estimate"
        assert "Better" in tier_names, "Better tier missing from estimate"
        assert "Best" in tier_names, "Best tier missing from estimate"
        
        # Verify price calculation: roof_squares * price_per_square * multiplier
        # Good tier: 20 * 280 * 1.10 = 6160 (min), 20 * 320 * 1.10 = 7040 (max)
        good_tier = next(t for t in estimate['by_tier'] if t['name'] == 'Good')
        expected_min = int(20 * 280 * 1.10)
        expected_max = int(20 * 320 * 1.10)
        assert good_tier['min'] == expected_min, f"Good tier min should be {expected_min}, got {good_tier['min']}"
        assert good_tier['max'] == expected_max, f"Good tier max should be {expected_max}, got {good_tier['max']}"
        
        # Verify rep assignment (Lead Carousel integration)
        assigned_rep = data['assigned_rep']
        assert 'name' in assigned_rep, "Rep name missing"
        assert 'id' in assigned_rep, "Rep ID missing"
        
        print(f"✓ POST /api/estimator/public/{TEST_SLUG}/submit - Estimate generated")
        print(f"  - Multiplier: {estimate['multiplier']}x (2-story)")
        print(f"  - Good tier: ${good_tier['min']:,} - ${good_tier['max']:,}")
        print(f"  - Assigned rep: {assigned_rep['name']}")
    
    def test_submit_estimate_3_story_multiplier(self):
        """Test 3+ story multiplier (1.20x)"""
        payload = {
            "link_id": "699676a055c494c4bd8f7d15",
            "name": "TEST_Jane Smith",
            "email": "test_jane@example.com",
            "phone": "5559876543",
            "address": "456 Test Ave, Cleveland, OH 44102",
            "home_sqft": 2500,
            "roof_squares": 25,
            "project_type": "insurance_claim",
            "current_material": "tile",
            "stories": "3+",  # 3+ story = 1.20x multiplier
            "roof_age": "10-20_years",
            "known_damage": "storm_damage",
            "timeline": "asap",
            "notes": "Pytest 3+ story test"
        }
        
        response = requests.post(f"{BASE_URL}/api/estimator/public/{TEST_SLUG}/submit", json=payload)
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        estimate = data['estimate']
        
        # Verify 3+ story multiplier
        assert estimate['multiplier'] == 1.20, f"3+ story multiplier should be 1.20, got {estimate['multiplier']}"
        
        # Verify calculation: 25 squares * price * 1.20
        good_tier = next(t for t in estimate['by_tier'] if t['name'] == 'Good')
        expected_min = int(25 * 280 * 1.20)
        expected_max = int(25 * 320 * 1.20)
        assert good_tier['min'] == expected_min, f"Good tier min should be {expected_min}, got {good_tier['min']}"
        
        print(f"✓ 3+ story multiplier test - Multiplier: {estimate['multiplier']}x")
        print(f"  - Good tier: ${good_tier['min']:,} - ${good_tier['max']:,}")


class TestAnalyticsAPI:
    """Test Analytics endpoints"""
    
    def test_get_analytics_overview(self):
        """GET /api/estimator/analytics/overview - Get analytics overview"""
        response = requests.get(f"{BASE_URL}/api/estimator/analytics/overview")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        
        # Verify overview structure
        assert 'total_submissions' in data, "total_submissions missing"
        assert 'total_scheduled' in data, "total_scheduled missing"
        assert 'total_converted' in data, "total_converted missing"
        assert 'schedule_rate' in data, "schedule_rate missing"
        assert 'conversion_rate' in data, "conversion_rate missing"
        assert 'avg_estimate' in data, "avg_estimate missing"
        
        # Verify by_source breakdown
        assert 'by_source' in data, "by_source missing"
        
        # Verify links performance
        assert 'links' in data, "links missing"
        if data['links']:
            link = data['links'][0]
            assert 'views' in link, "Link views missing"
            assert 'completed' in link, "Link completed missing"
            assert 'conversion_rate' in link, "Link conversion_rate missing"
        
        print(f"✓ GET /api/estimator/analytics/overview - Analytics retrieved")
        print(f"  - Total submissions: {data['total_submissions']}")
        print(f"  - Avg estimate: ${data['avg_estimate']:,.0f}")
    
    def test_get_submissions_list(self):
        """GET /api/estimator/analytics/submissions - Get submissions list"""
        response = requests.get(f"{BASE_URL}/api/estimator/analytics/submissions?limit=10")
        assert response.status_code == 200, f"Failed: {response.text}"
        
        data = response.json()
        
        # Verify structure
        assert 'submissions' in data, "submissions missing"
        assert 'total' in data, "total missing"
        assert 'limit' in data, "limit missing"
        
        if data['submissions']:
            submission = data['submissions'][0]
            # Verify submission fields
            assert 'name' in submission, "name missing"
            assert 'email' in submission, "email missing"
            assert 'address' in submission, "address missing"
            assert 'estimate_min' in submission, "estimate_min missing"
            assert 'estimate_max' in submission, "estimate_max missing"
            assert 'assigned_to_name' in submission, "assigned_to_name missing"
        
        print(f"✓ GET /api/estimator/analytics/submissions - {len(data['submissions'])} submissions retrieved")


class TestPublicEstimatorNotFound:
    """Test error handling for non-existent estimator"""
    
    def test_invalid_slug_returns_404(self):
        """GET /api/estimator/public/{invalid_slug} - Should return 404"""
        response = requests.get(f"{BASE_URL}/api/estimator/public/nonexistent123")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print(f"✓ Invalid slug returns 404 correctly")


# Run tests
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
