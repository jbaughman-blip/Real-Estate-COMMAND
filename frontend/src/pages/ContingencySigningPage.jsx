import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast, Toaster } from "sonner";
import { jsPDF } from "jspdf";
import {
  FileText, Check, CheckCircle, Shield, Home, Phone, Mail,
  Calendar, Building, AlertTriangle, Download, Loader2, X,
  PenTool, Clock, User, MapPin, FileCheck, ShieldCheck
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL;

const ContingencySigningPage = () => {
  // Extract token from URL path instead of useParams
  const token = window.location.pathname.replace('/sign-agreement/', '');
  const [agreement, setAgreement] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Form state
  const [signerName, setSignerName] = useState("");
  const [checkboxes, setCheckboxes] = useState({
    readAgreement: false,
    cancellationRight: false,
    authorizeRepresentation: false
  });
  
  // Status states
  const [isSigned, setIsSigned] = useState(false);
  const [signatureResult, setSignatureResult] = useState(null);

  useEffect(() => {
    fetchAgreement();
  }, [token]);

  const fetchAgreement = async () => {
    try {
      const res = await fetch(`${API}/api/contingency-agreements/by-token/${token}`);
      const data = await res.json();
      
      if (data.status === "signed") {
        setIsSigned(true);
        setSignatureResult(data);
      } else if (data.status === "voided" || data.status === "expired") {
        setError(data.message);
      } else {
        setAgreement(data);
        setSignerName(data.homeowner_name || "");
      }
    } catch (e) {
      setError("Failed to load agreement. Please try again or contact your sales representative.");
    }
    setIsLoading(false);
  };

  const handleCheckboxChange = (key) => {
    setCheckboxes(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const allCheckboxesChecked = checkboxes.readAgreement && checkboxes.cancellationRight && checkboxes.authorizeRepresentation;
  const canSign = signerName.trim() && allCheckboxesChecked;

  // Load logo for PDF
  const [logoDataUrl, setLogoDataUrl] = useState(null);
  
  useEffect(() => {
    // Pre-load logo for PDF
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      setLogoDataUrl(canvas.toDataURL("image/png"));
    };
    img.src = "/firestone-logo-full.png";
  }, []);

  const generatePDF = (agreementData, signerName, signatureDate) => {
    const doc = new jsPDF();
    const margin = 20;
    let y = margin;
    const lineHeight = 6;
    const pageWidth = doc.internal.pageSize.getWidth();
    const maxWidth = pageWidth - (margin * 2);

    // Header with logo
    doc.setFillColor(51, 51, 51);
    doc.rect(0, 0, pageWidth, 40, 'F');
    
    // Add logo if loaded
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, "PNG", margin, 8, 45, 22);
      } catch (e) {
        console.warn("Could not add logo to PDF:", e);
      }
    }
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Client Authorization Form", margin, 36);
    
    y = 55;
    
    // Document title
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("CLIENT AUTHORIZATION FORM - INSURANCE REPRESENTATION", margin, y);
    y += lineHeight * 2;

    // Homeowner Info Box
    doc.setFillColor(245, 245, 245);
    doc.rect(margin, y, maxWidth, 35, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.rect(margin, y, maxWidth, 35, 'S');
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("HOMEOWNER INFORMATION", margin + 5, y + 8);
    doc.setFont("helvetica", "normal");
    doc.text(`Name: ${agreementData.homeowner_name}`, margin + 5, y + 16);
    doc.text(`Address: ${agreementData.property_address}`, margin + 5, y + 22);
    doc.text(`Phone: ${agreementData.homeowner_phone || 'Not provided'}`, margin + 5, y + 28);
    doc.text(`Email: ${agreementData.homeowner_email || 'Not provided'}`, margin + maxWidth/2, y + 28);
    y += 42;

    // Insurance Info Box
    doc.setFillColor(245, 245, 245);
    doc.rect(margin, y, maxWidth, 28, 'F');
    doc.rect(margin, y, maxWidth, 28, 'S');
    
    doc.setFont("helvetica", "bold");
    doc.text("INSURANCE INFORMATION", margin + 5, y + 8);
    doc.setFont("helvetica", "normal");
    doc.text(`Insurance Company: ${agreementData.insurance_company}`, margin + 5, y + 16);
    doc.text(`Policy Number: ${agreementData.policy_number}`, margin + 5, y + 22);
    doc.text(`Claim Number: ${agreementData.claim_number}`, margin + maxWidth/2, y + 16);
    doc.text(`Date of Loss: ${agreementData.date_of_loss}`, margin + maxWidth/2, y + 22);
    y += 35;

    // Why This Is Necessary section
    doc.setFillColor(255, 245, 235);
    doc.rect(margin, y, maxWidth, 30, 'F');
    doc.setDrawColor(232, 93, 47);
    doc.rect(margin, y, maxWidth, 30, 'S');
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("WHY THIS AUTHORIZATION IS NECESSARY", margin + 5, y + 7);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const whyText = "This authorization allows us to work directly with your insurance company on your behalf. Without it, they cannot discuss your claim with us. Your Protection: If your claim is denied, you owe nothing.";
    const whyLines = doc.splitTextToSize(whyText, maxWidth - 10);
    doc.text(whyLines, margin + 5, y + 14);
    y += 37;

    // Agreement clauses
    doc.setFontSize(10);
    const clauses = [
      { title: "1. AUTHORIZATION TO INSPECT AND DOCUMENT", text: "Homeowner hereby authorizes Firestone Restorations to inspect the property and document any damage related to the insurance claim." },
      { title: "2. AUTHORIZATION TO REPRESENT WITH INSURANCE COMPANY", text: "Homeowner authorizes Firestone Restorations to communicate with the insurance company on their behalf regarding the claim." },
      { title: "3. CONTINGENCY CLAUSE", text: "If the insurance claim is denied and no coverage is provided, the Homeowner owes nothing to Firestone Restorations." },
      { title: "4. COMMITMENT TO HIRE", text: "Upon approval of the insurance claim, Homeowner agrees to hire Firestone Restorations to complete the repair work at the insurance company's approved price." },
      { title: "5. DEDUCTIBLE RESPONSIBILITY", text: "Homeowner is responsible for paying their insurance deductible directly to Firestone Restorations upon completion." },
      { title: "6. NO DEDUCTIBLE WAIVER", text: "Firestone Restorations does not waive, absorb, or pay insurance deductibles." },
      { title: "7. SUPPLEMENT FILING", text: "Firestone Restorations agrees to file any necessary supplements at no additional charge." },
      { title: "8. EXCLUSIVITY", text: "Homeowner agrees to work exclusively with Firestone Restorations on the insured repairs covered by this claim." },
      { title: "9. CANCELLATION RIGHT", text: "Homeowner has the right to cancel within THREE (3) BUSINESS DAYS by providing written notice." },
      { title: "10. CANCELLATION FEE", text: `If canceled after 3 business days, a fee of $${agreementData.cancellation_fee?.toFixed(2) || '500.00'} applies.` }
    ];

    doc.setFontSize(9);
    clauses.forEach(clause => {
      if (y > 260) {
        doc.addPage();
        y = margin;
      }
      doc.setFont("helvetica", "bold");
      doc.text(clause.title, margin, y);
      y += lineHeight;
      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(clause.text, maxWidth);
      doc.text(lines, margin, y);
      y += lines.length * 5 + 4;
    });

    // Signature section
    if (y > 220) {
      doc.addPage();
      y = margin;
    }
    
    y += 10;
    doc.setDrawColor(232, 93, 47);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("ELECTRONIC SIGNATURE", margin, y);
    y += 10;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("By signing below, Homeowner acknowledges reading and agreeing to all terms.", margin, y);
    y += 15;

    // Signature rendering (cursive style)
    doc.setFontSize(18);
    doc.setFont("times", "italic");
    doc.setTextColor(0, 0, 128);
    doc.text(signerName, margin, y);
    y += 5;
    doc.setLineWidth(0.3);
    doc.setDrawColor(0, 0, 0);
    doc.line(margin, y, margin + 80, y);
    y += 5;
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text("Homeowner Signature", margin, y);
    doc.text(`Date: ${signatureDate}`, margin + 100, y);
    
    y += 15;
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(8);
    doc.text("Checkboxes confirmed:", margin, y);
    y += 5;
    doc.text("✓ I have read and understand this agreement", margin + 5, y);
    y += 5;
    doc.text("✓ I understand the 3-day cancellation right", margin + 5, y);
    y += 5;
    doc.text("✓ I authorize Firestone Restorations to represent me with my insurance company", margin + 5, y);

    // Footer
    const footerY = doc.internal.pageSize.getHeight() - 15;
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`Generated: ${new Date().toLocaleString()} | Document ID: ${agreementData.id}`, margin, footerY);

    return doc;
  };

  const handleSign = async () => {
    if (!canSign) return;
    
    setIsProcessing(true);
    try {
      const res = await fetch(`${API}/api/contingency-agreements/by-token/${token}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signer_name: signerName.trim(),
          checkbox_read_agreement: checkboxes.readAgreement,
          checkbox_cancellation_right: checkboxes.cancellationRight,
          checkbox_authorize_representation: checkboxes.authorizeRepresentation
        })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.detail || "Failed to sign agreement");
      }

      const result = await res.json();
      
      // Generate and download PDF
      const pdf = generatePDF(agreement, signerName, result.signature_date);
      const fileName = `Contingency_Agreement_${agreement.homeowner_name.replace(/\s+/g, '_')}.pdf`;
      
      // Also save to documents collection
      if (agreement.contact_id) {
        try {
          const pdfBlob = pdf.output('blob');
          const reader = new FileReader();
          reader.onload = async (event) => {
            const base64 = event.target.result;
            await fetch(`${API}/api/documents`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contact_id: agreement.contact_id,
                file_data: base64,
                file_name: fileName,
                file_type: 'application/pdf',
                doc_type: 'contingency_agreement',
                rep_id: agreement.rep_id,
                signer_name: signerName,
              })
            });
          };
          reader.readAsDataURL(pdfBlob);
        } catch (e) {
          console.warn("Could not save to documents:", e);
        }
      }
      
      pdf.save(fileName);
      
      setIsSigned(true);
      setSignatureResult({
        ...result,
        signer_name: signerName,
        signature_date: result.signature_date
      });
      
      toast.success("Agreement signed successfully!");
    } catch (e) {
      toast.error(e.message || "Failed to sign agreement");
    }
    setIsProcessing(false);
  };

  const downloadPDF = async () => {
    if (agreement && signatureResult) {
      const pdf = generatePDF(agreement, signatureResult.signer_name, signatureResult.signature_date);
      const fileName = `Contingency_Agreement_${agreement?.homeowner_name?.replace(/\s+/g, '_') || 'signed'}.pdf`;
      
      // Also save to documents collection
      if (agreement.contact_id) {
        try {
          const pdfBlob = pdf.output('blob');
          const reader = new FileReader();
          reader.onload = async (event) => {
            const base64 = event.target.result;
            await fetch(`${API}/api/documents`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contact_id: agreement.contact_id,
                file_data: base64,
                file_name: fileName,
                file_type: 'application/pdf',
                doc_type: 'contingency_agreement',
                rep_id: agreement.rep_id,
                signer_name: signatureResult.signer_name,
              })
            });
          };
          reader.readAsDataURL(pdfBlob);
        } catch (e) {
          console.warn("Could not save to documents:", e);
        }
      }
      
      pdf.save(fileName);
      toast.success("PDF saved to Documents!");
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-firestone-orange animate-spin mx-auto mb-4" />
          <p className="text-zinc-400">Loading agreement...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-500/10 flex items-center justify-center">
            <AlertTriangle className="w-10 h-10 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-4">Unable to Load Agreement</h1>
          <p className="text-zinc-400 mb-6">{error}</p>
          <a 
            href="tel:+1234567890"
            className="inline-flex items-center gap-2 px-6 py-3 bg-firestone-orange text-white rounded-xl font-medium"
          >
            <Phone className="w-5 h-5" />
            Contact Support
          </a>
        </div>
      </div>
    );
  }

  // Already signed state
  if (isSigned) {
    return (
      <div className="min-h-screen bg-zinc-950">
        {/* Header */}
        <header className="bg-zinc-900 border-b border-zinc-800">
          <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="logo-bordered inline-block">
                <img 
                  src="/fr-logo.png" 
                  alt="Firestone Roofing" 
                  className="h-10 w-auto object-contain"
                />
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-zinc-500">Insurance Claim Services</span>
            </div>
          </div>
        </header>

        <div className="max-w-2xl mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center"
          >
            <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-green-500/10 flex items-center justify-center">
              <CheckCircle className="w-14 h-14 text-green-500" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-4">Agreement Signed!</h2>
            <p className="text-zinc-400 mb-8">
              Thank you for signing the contingency agreement. A copy has been saved to your records.
            </p>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 mb-8 text-left">
              <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-green-500" />
                Signature Details
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Signed by:</span>
                  <span className="text-white font-signature text-xl italic">{signatureResult?.signer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Date:</span>
                  <span className="text-white">{signatureResult?.signature_date}</span>
                </div>
                {signatureResult?.cancellation_deadline && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Cancellation deadline:</span>
                    <span className="text-yellow-500">{new Date(signatureResult.cancellation_deadline).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={downloadPDF}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium hover:opacity-90 transition-opacity"
            >
              <Download className="w-5 h-5" />
              Download PDF Copy
            </button>

            <p className="text-sm text-zinc-500 mt-8">
              A confirmation has been sent to your email. If you have any questions, please contact your sales representative.
            </p>
          </motion.div>
        </div>

        <style>{`
          .font-signature {
            font-family: 'Brush Script MT', 'Segoe Script', cursive;
          }
        `}</style>
      </div>
    );
  }

  // Main signing page
  return (
    <div className="min-h-screen bg-zinc-950">
      <Toaster position="top-center" richColors />
      
      {/* Header */}
      <header className="bg-zinc-900 border-b border-zinc-800 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="logo-bordered inline-block">
              <img 
                src="/fr-logo.png" 
                alt="Firestone Roofing" 
                className="h-10 w-auto object-contain"
              />
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs text-zinc-500">Insurance Claim Authorization</span>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6 pb-32">
        {/* Property Info Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 mb-6"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-firestone-orange/10 flex items-center justify-center shrink-0">
              <Home className="w-6 h-6 text-firestone-orange" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold text-white mb-1">{agreement?.homeowner_name}</h2>
              <p className="text-zinc-400 flex items-center gap-1 text-sm">
                <MapPin className="w-4 h-4 shrink-0" />
                <span className="truncate">{agreement?.property_address}</span>
              </p>
              {agreement?.homeowner_phone && (
                <p className="text-zinc-500 flex items-center gap-1 text-sm mt-1">
                  <Phone className="w-4 h-4" />
                  {agreement.homeowner_phone}
                </p>
              )}
            </div>
          </div>
        </motion.div>

        {/* Insurance Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 mb-6"
        >
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <Building className="w-5 h-5 text-blue-500" />
            Insurance Details
          </h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-zinc-500">Insurance Company</p>
              <p className="text-white font-medium">{agreement?.insurance_company}</p>
            </div>
            <div>
              <p className="text-zinc-500">Policy Number</p>
              <p className="text-white font-medium">{agreement?.policy_number}</p>
            </div>
            <div>
              <p className="text-zinc-500">Claim Number</p>
              <p className="text-white font-medium">{agreement?.claim_number}</p>
            </div>
            <div>
              <p className="text-zinc-500">Date of Loss</p>
              <p className="text-white font-medium">{agreement?.date_of_loss}</p>
            </div>
          </div>
        </motion.div>

        {/* Agreement Text */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 mb-6"
        >
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-firestone-orange" />
            Client Authorization Form
          </h3>
          
          {/* Why This Is Necessary Section */}
          <div className="bg-firestone-orange/10 border border-firestone-orange/30 rounded-xl p-4 mb-6">
            <h4 className="font-semibold text-firestone-orange mb-2 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              Why This Authorization Is Necessary
            </h4>
            <p className="text-sm text-zinc-300 leading-relaxed">
              This authorization allows Firestone Restorations to work directly with your insurance company on your behalf. 
              Without this document, insurance companies cannot discuss your claim with us, which would prevent us from:
            </p>
            <ul className="text-sm text-zinc-400 mt-2 space-y-1 ml-4 list-disc">
              <li>Meeting with adjusters during property inspections</li>
              <li>Negotiating fair settlements for your repairs</li>
              <li>Filing supplements if additional damage is found</li>
              <li>Advocating for your best interests throughout the claims process</li>
            </ul>
            <p className="text-sm text-zinc-300 mt-3">
              <strong className="text-white">Your Protection:</strong> This is a contingency agreement—if your claim is denied, 
              you owe us nothing. We only get paid when your insurance approves your claim.
            </p>
          </div>
          
          <div className="space-y-4 text-sm">
            <AgreementClause 
              number="1" 
              title="Authorization to Inspect and Document"
              text="You authorize Firestone Restorations to inspect your property and document any damage related to the insurance claim, including photos and measurements."
            />
            <AgreementClause 
              number="2" 
              title="Authorization to Represent with Insurance Company"
              text="You authorize Firestone Restorations to communicate with your insurance company on your behalf, including meeting with adjusters and negotiating settlements."
            />
            <AgreementClause 
              number="3" 
              title="Contingency Clause"
              text="This agreement is contingent on insurance approval. If your claim is denied and no coverage is provided, you owe nothing to Firestone Restorations."
              highlight
            />
            <AgreementClause 
              number="4" 
              title="Commitment to Hire"
              text="Upon approval of your insurance claim, you agree to hire Firestone Restorations to complete the repair work at the insurance company's approved price."
            />
            <AgreementClause 
              number="5" 
              title="Deductible Responsibility"
              text="You are responsible for paying your insurance deductible directly to Firestone Restorations upon project completion."
            />
            <AgreementClause 
              number="6" 
              title="No Deductible Waiver"
              text="Firestone Restorations does not waive, absorb, or pay insurance deductibles. Any such offer may constitute insurance fraud."
              warning
            />
            <AgreementClause 
              number="7" 
              title="Supplement Filing"
              text="If additional damage is discovered during repairs, Firestone Restorations will file supplements with your insurance company at no extra charge."
            />
            <AgreementClause 
              number="8" 
              title="Exclusivity"
              text="While this agreement is active, you agree to work exclusively with Firestone Restorations on the insured repairs."
            />
            <AgreementClause 
              number="9" 
              title="Cancellation Right"
              text="You have the right to cancel this agreement within THREE (3) BUSINESS DAYS of signing by providing written notice via email to service@firestonerestorations.com."
              highlight
            />
            <AgreementClause 
              number="10" 
              title="Cancellation Fee"
              text={`If you cancel after the 3-business-day period or hire another contractor, a cancellation fee of $${agreement?.cancellation_fee?.toFixed(2) || '500.00'} applies.`}
            />
          </div>
        </motion.div>

        {/* Checkboxes */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 mb-6"
        >
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-green-500" />
            Acknowledgements
          </h3>
          
          <div className="space-y-4">
            <CheckboxItem
              checked={checkboxes.readAgreement}
              onChange={() => handleCheckboxChange('readAgreement')}
              label="I have read and understand this agreement"
            />
            <CheckboxItem
              checked={checkboxes.cancellationRight}
              onChange={() => handleCheckboxChange('cancellationRight')}
              label="I understand I have 3 business days to cancel this agreement"
            />
            <CheckboxItem
              checked={checkboxes.authorizeRepresentation}
              onChange={() => handleCheckboxChange('authorizeRepresentation')}
              label="I authorize Firestone Restorations to represent me with my insurance company"
            />
          </div>
        </motion.div>

        {/* Signature Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 mb-6"
        >
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <PenTool className="w-5 h-5 text-firestone-orange" />
            Electronic Signature
          </h3>
          
          <div className="mb-4">
            <label className="block text-sm text-zinc-400 mb-2">Type your full legal name</label>
            <input
              type="text"
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              placeholder="Full Legal Name"
              className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none focus:ring-1 focus:ring-firestone-orange"
              data-testid="signer-name-input"
            />
          </div>

          {signerName.trim() && (
            <div className="mb-4">
              <p className="text-sm text-zinc-500 mb-2">Signature Preview:</p>
              <div className="p-4 bg-zinc-800 rounded-xl border-b-2 border-zinc-600">
                <p className="text-2xl font-signature text-white italic">{signerName}</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-sm text-zinc-500">
            <Calendar className="w-4 h-4" />
            <span>Date: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </motion.div>
      </div>

      {/* Fixed Bottom Sign Button */}
      <div className="fixed bottom-0 left-0 right-0 bg-zinc-900/95 backdrop-blur-lg border-t border-zinc-800 p-4 safe-area-bottom">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={handleSign}
            disabled={!canSign || isProcessing}
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${
              canSign && !isProcessing
                ? "bg-gradient-to-r from-firestone-orange to-firestone-amber text-white hover:opacity-90"
                : "bg-zinc-800 text-zinc-500 cursor-not-allowed"
            }`}
            data-testid="sign-agreement-btn"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <PenTool className="w-5 h-5" />
                Sign Agreement
              </>
            )}
          </button>
          {!allCheckboxesChecked && (
            <p className="text-center text-xs text-zinc-500 mt-2">
              Please check all boxes above to sign
            </p>
          )}
        </div>
      </div>

      <style>{`
        .font-signature {
          font-family: 'Brush Script MT', 'Segoe Script', cursive;
        }
        .safe-area-bottom {
          padding-bottom: max(1rem, env(safe-area-inset-bottom));
        }
      `}</style>
    </div>
  );
};

// Helper Components
const AgreementClause = ({ number, title, text, highlight, warning }) => (
  <div className={`p-3 rounded-lg ${highlight ? 'bg-green-500/10 border border-green-500/30' : warning ? 'bg-yellow-500/10 border border-yellow-500/30' : 'bg-zinc-800/50'}`}>
    <div className="flex items-start gap-3">
      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${highlight ? 'bg-green-500/20 text-green-400' : warning ? 'bg-yellow-500/20 text-yellow-400' : 'bg-zinc-700 text-zinc-400'}`}>
        {number}
      </span>
      <div>
        <p className={`font-medium mb-1 ${highlight ? 'text-green-400' : warning ? 'text-yellow-400' : 'text-white'}`}>{title}</p>
        <p className="text-zinc-400 text-sm leading-relaxed">{text}</p>
      </div>
    </div>
  </div>
);

const CheckboxItem = ({ checked, onChange, label }) => (
  <button
    type="button"
    onClick={onChange}
    className={`w-full flex items-start gap-3 p-4 rounded-xl transition-all text-left ${
      checked ? 'bg-green-500/10 border border-green-500/30' : 'bg-zinc-800/50 border border-zinc-700'
    }`}
  >
    <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
      checked ? 'bg-green-500 border-green-500' : 'border-zinc-600'
    }`}>
      {checked && <Check className="w-4 h-4 text-white" />}
    </div>
    <span className={`text-sm ${checked ? 'text-green-400' : 'text-zinc-300'}`}>{label}</span>
  </button>
);

export default ContingencySigningPage;
