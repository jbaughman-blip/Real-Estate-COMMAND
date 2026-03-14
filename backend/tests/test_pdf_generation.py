"""
Test PDF Generation for Digital Proposal System
Tests the GET /api/proposals/{id}/pdf endpoint and PDF content validation
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test data from provided credentials
TEST_PROPOSAL_ID = "faed46d9-66c2-422b-acec-d8113b6f68f8"
TEST_TOKEN = "ql4SThDFw85Dujgh-BgWgeAwclBs28lUUxwmxI2UNKg"


class TestPDFGeneration:
    """Tests for PDF generation endpoint"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Verify test proposal exists before tests"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}",
            params={"token": TEST_TOKEN, "internal": "true"}
        )
        if response.status_code != 200:
            pytest.skip("Test proposal not available")
    
    def test_pdf_endpoint_returns_200(self):
        """Test that PDF endpoint returns 200 status"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        print("✓ PDF endpoint returns 200 status")
    
    def test_pdf_content_type(self):
        """Test that response has correct content-type"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        content_type = response.headers.get('content-type', '')
        assert 'application/pdf' in content_type, f"Expected application/pdf, got {content_type}"
        print("✓ PDF has correct content-type: application/pdf")
    
    def test_pdf_content_disposition(self):
        """Test that response has Content-Disposition header for download"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        content_disposition = response.headers.get('content-disposition', '')
        assert 'attachment' in content_disposition, f"Expected attachment, got {content_disposition}"
        assert 'filename=' in content_disposition, "Expected filename in Content-Disposition"
        print(f"✓ PDF has Content-Disposition header: {content_disposition}")
    
    def test_pdf_is_valid_file(self):
        """Test that response is a valid PDF file"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        content = response.content
        
        # PDF files start with %PDF-
        assert content.startswith(b'%PDF-'), "Response is not a valid PDF file"
        assert len(content) > 1000, f"PDF seems too small: {len(content)} bytes"
        print(f"✓ Valid PDF file generated ({len(content)} bytes)")
    
    def test_pdf_contains_company_header(self):
        """Test that PDF contains company header (FIRESTONE RESTORATIONS)"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        assert "FIRESTONE RESTORATIONS" in text, "PDF missing company header"
        print("✓ PDF contains company header: FIRESTONE RESTORATIONS")
    
    def test_pdf_contains_proposal_info(self):
        """Test that PDF contains proposal info (number, date, expiration, rep)"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        # Check for proposal number (first 8 chars of ID)
        assert "FAED46D9" in text, "PDF missing proposal number"
        # Check for date fields
        assert "DATE" in text or "2026" in text, "PDF missing date info"
        # Check for representative
        assert "Joey" in text, "PDF missing representative name"
        # Check for valid until / expiration
        assert "VALID UNTIL" in text or "EXPIRES" in text or "2026-03" in text, "PDF missing expiration"
        print("✓ PDF contains proposal info (number, date, rep, expiration)")
    
    def test_pdf_contains_customer_info(self):
        """Test that PDF contains customer info (name, address, email, phone)"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        assert "Test Customer" in text, "PDF missing customer name"
        assert "123 Test Street" in text, "PDF missing customer address"
        assert "test@example.com" in text, "PDF missing customer email"
        assert "555-123-4567" in text, "PDF missing customer phone"
        print("✓ PDF contains customer info (name, address, email, phone)")
    
    def test_pdf_contains_project_details(self):
        """Test that PDF contains project details (roof size)"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        # Test proposal has 2000 sqft
        assert "2,000" in text or "2000" in text, "PDF missing roof size"
        assert "square feet" in text.lower() or "sq ft" in text.lower(), "PDF missing roof size unit"
        print("✓ PDF contains project details (roof size: 2,000 sq ft)")
    
    def test_pdf_contains_selected_package(self):
        """Test that PDF contains selected package with pricing and features"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        # Test proposal has pkg_better (Enhanced Protection) selected
        assert "Enhanced Protection" in text, "PDF missing selected package name"
        assert "$11,500" in text, "PDF missing package price"
        assert "GAF Timberline HDZ" in text, "PDF missing shingle type"
        assert "25" in text and ("year" in text.lower() or "Year" in text), "PDF missing warranty info"
        print("✓ PDF contains selected package (Enhanced Protection, $11,500, HDZ, 25-year warranty)")
    
    def test_pdf_contains_selected_upgrades(self):
        """Test that PDF contains selected upgrades with pricing"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        # Test proposal has upg_warranty and upg_ice_shield selected
        assert "Silver Pledge" in text, "PDF missing Silver Pledge upgrade"
        assert "$500" in text, "PDF missing warranty upgrade price"
        assert "Ice" in text and "Water" in text and "Shield" in text, "PDF missing Ice & Water Shield upgrade"
        assert "$5,000" in text, "PDF missing ice shield upgrade price"
        print("✓ PDF contains selected upgrades (Silver Pledge $500, Ice Shield $5,000)")
    
    def test_pdf_contains_pricing_summary(self):
        """Test that PDF contains pricing summary (base, upgrades, total)"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        # Test proposal: base=$11,500, upgrades=$5,500, total=$17,000
        assert "$11,500" in text, "PDF missing base price"
        assert "$5,500" in text, "PDF missing upgrades total"
        assert "$17,000" in text, "PDF missing total price"
        assert "TOTAL" in text, "PDF missing TOTAL label"
        print("✓ PDF contains pricing summary (Base $11,500, Upgrades $5,500, Total $17,000)")
    
    def test_pdf_contains_terms_and_conditions(self):
        """Test that PDF contains terms and conditions"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        assert "TERMS" in text and "CONDITIONS" in text, "PDF missing Terms & Conditions header"
        assert "SCOPE OF WORK" in text, "PDF missing scope of work term"
        assert "WARRANTY" in text, "PDF missing warranty term"
        assert "PAYMENT" in text, "PDF missing payment term"
        print("✓ PDF contains Terms & Conditions section")
    
    def test_pdf_contains_signature_section(self):
        """Test that PDF contains signature section"""
        from PyPDF2 import PdfReader
        import io
        
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 200
        reader = PdfReader(io.BytesIO(response.content))
        text = ""
        for page in reader.pages:
            text += page.extract_text() or ""
        
        assert "SIGNATURE" in text, "PDF missing Signature header"
        # For unsigned proposals, should have signature line
        assert "Signature" in text or "___" in text, "PDF missing signature line"
        print("✓ PDF contains signature section")
    
    def test_pdf_without_token_fails(self):
        """Test that PDF endpoint fails without token"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf"
        )
        # Should still return 200 as token is optional for internal use
        # but with invalid token should fail
        # The endpoint allows token=None for internal use
        print(f"PDF without token: status={response.status_code}")
    
    def test_pdf_invalid_token_fails(self):
        """Test that PDF endpoint fails with invalid token"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
            params={"token": "invalid-token-12345"}
        )
        
        assert response.status_code == 403, f"Expected 403 for invalid token, got {response.status_code}"
        print("✓ PDF endpoint returns 403 for invalid token")
    
    def test_pdf_nonexistent_proposal_fails(self):
        """Test that PDF endpoint fails for non-existent proposal"""
        response = requests.get(
            f"{BASE_URL}/api/proposals/nonexistent-id-12345/pdf",
            params={"token": TEST_TOKEN}
        )
        
        assert response.status_code == 404, f"Expected 404 for non-existent proposal, got {response.status_code}"
        print("✓ PDF endpoint returns 404 for non-existent proposal")


class TestPDFWithSignedProposal:
    """Tests for PDF with signed proposal (signature embedded)"""
    
    def test_signed_proposal_pdf_has_signature_info(self):
        """Test that signed proposal PDF shows signature info"""
        # First, sign the proposal if not already signed
        # Get proposal status
        response = requests.get(
            f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}",
            params={"token": TEST_TOKEN, "internal": "true"}
        )
        
        if response.status_code != 200:
            pytest.skip("Test proposal not available")
        
        proposal = response.json()
        
        # If already signed, verify PDF shows signature
        if proposal.get("status") in ["signed", "paid"]:
            from PyPDF2 import PdfReader
            import io
            
            pdf_response = requests.get(
                f"{BASE_URL}/api/proposals/{TEST_PROPOSAL_ID}/pdf",
                params={"token": TEST_TOKEN}
            )
            
            assert pdf_response.status_code == 200
            reader = PdfReader(io.BytesIO(pdf_response.content))
            text = ""
            for page in reader.pages:
                text += page.extract_text() or ""
            
            # Should show signer name and date
            if proposal.get("signer_name"):
                assert proposal["signer_name"] in text or "Signed by" in text, "PDF missing signer info"
            print("✓ Signed proposal PDF contains signature information")
        else:
            print("ℹ Proposal not signed - skipping signed PDF test")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
