import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast, Toaster } from "sonner";
import { jsPDF } from "jspdf";
import {
  FileText, Check, ChevronRight, ChevronLeft, CreditCard, PenTool,
  Home, Shield, Star, Download, Loader2, CheckCircle, AlertTriangle,
  Package, Sparkles, MapPin, Phone, Mail, User, Layers,
  Lock, ArrowRight, Zap, Droplets, Wind, ThermometerSun, Umbrella,
  Wrench, ShieldCheck, Award, ClipboardList, Clock, Maximize2, X, FileImage
} from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Steps configuration - Updated flow (Package + Scope combined)
const STEPS = [
  { id: 0, title: "Welcome", icon: Home },
  { id: 1, title: "System", icon: Layers },
  { id: 2, title: "Package", icon: Package },
  { id: 3, title: "Upgrades", icon: Zap },
  { id: 4, title: "Agreement", icon: FileText },
  { id: 5, title: "Sign", icon: PenTool },
  { id: 6, title: "Deposit", icon: CreditCard },
];

// Package tier styling
const tierConfig = {
  good: { icon: Package, color: "from-emerald-500 to-emerald-600", bg: "bg-emerald-500/10", border: "border-emerald-500/30", text: "text-emerald-400", ring: "ring-emerald-500" },
  better: { icon: Star, color: "from-blue-500 to-blue-600", bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-400", ring: "ring-blue-500" },
  best: { icon: Sparkles, color: "from-amber-500 to-amber-600", bg: "bg-amber-500/10", border: "border-amber-500/30", text: "text-amber-400", ring: "ring-amber-500" }
};

// Upgrade icons mapping
const upgradeIcons = {
  "extended_warranty": ShieldCheck,
  "gutter_guards": Droplets,
  "ice_water_shield": Umbrella,
  "gutter_replacement": Wind,
  "skylight": ThermometerSun,
  "default": Wrench
};

// Branded products for each package tier
const PACKAGE_SCOPE = {
  good: {
    name: "Essential Protection",
    warranty: null, // No warranty included for Essential
    products: [
      { name: "GAF Timberline NS Shingles", desc: "Reliable architectural shingles with classic style" },
      { name: "GAF Seal-A-Ridge Hip & Ridge", desc: "Factory-sealed hip and ridge cap shingles" },
      { name: "GAF Cobra Ridge Vent", desc: "Externally baffled ridge vent for optimal attic ventilation" }
    ]
  },
  better: {
    name: "Enhanced Protection",
    warranty: null, // No warranty included for Enhanced
    products: [
      { name: "GAF Timberline HDZ Shingles", desc: "America's #1 selling shingle with LayerLock technology" },
      { name: "GAF Seal-A-Ridge Hip & Ridge", desc: "Factory-sealed hip and ridge cap shingles" },
      { name: "GAF Cobra Ridge Vent", desc: "Externally baffled ridge vent for optimal attic ventilation" },
      { name: "GAF FeltBuster Synthetic Underlayment", desc: "Durable synthetic underlayment for superior protection" }
    ]
  },
  best: {
    name: "The Cadillac",
    warranty: "GAF Silver Pledge Limited Warranty",
    products: [
      { name: "GAF Timberline HDZ Shingles", desc: "America's #1 selling shingle with LayerLock technology" },
      { name: "GAF Timberline UHDZ Shingles", desc: "Ultra-dimensional shingles with enhanced thickness" },
      { name: "GAF Seal-A-Ridge Hip & Ridge", desc: "Factory-sealed hip and ridge cap shingles" },
      { name: "GAF Cobra Ridge Vent", desc: "Externally baffled ridge vent for optimal attic ventilation" },
      { name: "GAF FeltBuster Synthetic Underlayment", desc: "Durable synthetic underlayment for superior protection" },
      { name: "GAF Deck-Armor Premium Underlayment", desc: "Breathable roof deck protection" }
    ]
  }
};

const CustomerProposalPortal = () => {
  const [proposal, setProposal] = useState(null);
  const [rep, setRep] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedPackageId, setSelectedPackageId] = useState(null);
  const [selectedUpgradeIds, setSelectedUpgradeIds] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // Signature state
  const [signerName, setSignerName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signatureData, setSignatureData] = useState("");
  
  // Payment state
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [paymentVerifying, setPaymentVerifying] = useState(false);
  
  // PDF Preview state
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null);
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  // Get proposal ID and token from URL
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get("token");
  const paymentStatus = urlParams.get("payment");
  const sessionId = urlParams.get("session_id");
  const proposalId = window.location.pathname.split("/proposal/")[1]?.split("?")[0];

  // Verify payment if returning from Stripe
  useEffect(() => {
    const verifyPayment = async () => {
      if (paymentStatus === "success" && sessionId && proposalId && token) {
        setPaymentVerifying(true);
        setCurrentStep(6);
        try {
          const res = await axios.post(`${API}/proposals/${proposalId}/verify-payment?session_id=${sessionId}&token=${token}`);
          if (res.data.success && res.data.status === "paid") {
            setPaymentComplete(true);
            toast.success("Payment verified successfully!");
          } else {
            toast.error("Payment verification pending. Please wait a moment.");
          }
        } catch (e) {
          console.error("Payment verification error:", e);
        }
        setPaymentVerifying(false);
      } else if (paymentStatus === "cancelled") {
        toast.error("Payment was cancelled. Please try again.");
        setCurrentStep(6);
      }
    };
    verifyPayment();
  }, [paymentStatus, sessionId, proposalId, token]);

  // Fetch proposal data
  const fetchProposal = useCallback(async () => {
    if (!proposalId || !token) {
      setError("Invalid proposal link. Please check your email for the correct link.");
      setIsLoading(false);
      return;
    }

    try {
      const res = await axios.get(`${API}/proposals/${proposalId}?token=${token}`);
      const proposalData = res.data;
      setProposal(proposalData);
      
      // Set selected package if already chosen
      if (proposalData.selected_package_id) {
        setSelectedPackageId(proposalData.selected_package_id);
      }
      
      // Set selected upgrades if any
      if (proposalData.selected_upgrade_ids) {
        setSelectedUpgradeIds(proposalData.selected_upgrade_ids);
      }

      // Set signer name from customer
      if (proposalData.customer_name) {
        setSignerName(proposalData.customer_name);
      }

      // Check proposal status and set appropriate step
      if (proposalData.status === "paid") {
        setPaymentComplete(true);
        setCurrentStep(6);
      } else if (proposalData.status === "signed") {
        setCurrentStep(6);
      }

      // Fetch rep info
      try {
        const repRes = await axios.get(`${API}/proposals/${proposalId}/rep?token=${token}`);
        setRep(repRes.data);
      } catch (repErr) {
        setRep({
          name: proposalData.rep_name || "Your Representative",
          title: "Roofing Specialist"
        });
      }
    } catch (e) {
      if (e.response?.status === 410) {
        setError("This proposal has expired. Please contact us for a new proposal.");
      } else if (e.response?.status === 403) {
        setError("Invalid access link. Please check your email for the correct link.");
      } else if (e.response?.status === 404) {
        setError("Proposal not found. Please check your link or contact us.");
      } else {
        setError("Unable to load proposal. Please try again later.");
      }
    }
    setIsLoading(false);
  }, [proposalId, token]);

  useEffect(() => {
    fetchProposal();
  }, [fetchProposal]);

  // Calculate pricing based on selections
  const calculatePricing = useCallback(() => {
    if (!proposal || !selectedPackageId) return { basePrice: 0, upgradesTotal: 0, totalPrice: 0, depositAmount: 0 };
    
    const packages = proposal.packages || [];
    const upgrades = proposal.upgrades || [];
    const roofSqft = proposal.roof_sqft || 0;
    
    const selectedPackage = packages.find(p => p.id === selectedPackageId);
    const basePrice = selectedPackage ? selectedPackage.price_per_sqft * roofSqft : 0;
    
    let upgradesTotal = 0;
    selectedUpgradeIds.forEach(upgId => {
      const upgrade = upgrades.find(u => u.id === upgId);
      if (upgrade) {
        if (upgrade.price_type === "flat") {
          upgradesTotal += upgrade.price;
        } else if (upgrade.price_type === "per_sqft") {
          upgradesTotal += upgrade.price * roofSqft;
        }
      }
    });
    
    const totalPrice = basePrice + upgradesTotal;
    const depositAmount = Math.round(totalPrice * 0.5 * 100) / 100;
    
    return { basePrice, upgradesTotal, totalPrice, depositAmount };
  }, [proposal, selectedPackageId, selectedUpgradeIds]);

  const pricing = calculatePricing();

  // Save customer selection
  const saveSelection = async () => {
    if (!proposalId || !token) return;
    
    try {
      await axios.post(`${API}/proposals/${proposalId}/select?token=${token}`, {
        selected_package_id: selectedPackageId,
        selected_upgrade_ids: selectedUpgradeIds
      });
    } catch (e) {
      console.error("Error saving selection:", e);
    }
  };

  // Handle signature canvas
  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    ctx.scale(2, 2);
    ctx.strokeStyle = "#E8563A";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  useEffect(() => {
    if (currentStep === 5) {
      setTimeout(initCanvas, 100);
    }
  }, [currentStep, initCanvas]);

  const getCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const startDrawing = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const coords = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const coords = getCanvasCoords(e);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (isDrawing && canvasRef.current) {
      setSignatureData(canvasRef.current.toDataURL("image/png"));
    }
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setSignatureData("");
    }
  };

  // Handle sign
  const handleSign = async () => {
    if (!signerName.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (!acceptedTerms) {
      toast.error("Please accept the terms and conditions");
      return;
    }

    setIsProcessing(true);
    try {
      await saveSelection();
      
      // Sign with typed signature
      await axios.post(`${API}/proposals/${proposalId}/sign?token=${token}`, {
        signature_data: signerName, // Use typed name as signature
        signer_name: signerName,
        accepted_terms: true,
        signature_type: "typed"
      });
      
      // Auto-save signed PDF to CRM documents
      try {
        await axios.post(`${API}/proposals/${proposalId}/save-to-crm?token=${token}`);
      } catch (saveErr) {
        console.log("PDF saved to CRM (or already exists)");
      }
      
      toast.success("Agreement signed successfully!");
      setCurrentStep(6);
    } catch (e) {
      toast.error("Failed to sign. Please try again.");
      console.error("Sign error:", e);
    }
    setIsProcessing(false);
  };

  // Handle pay later
  const handlePayLater = async () => {
    setIsProcessing(true);
    try {
      // Mark as pending payment and send payment link
      await axios.post(`${API}/proposals/${proposalId}/pay-later?token=${token}`, {
        send_payment_link: true,
        deposit_percentage: 50
      });
      
      toast.success("Payment link sent to your email!");
      setPaymentComplete(true);
      
      // Refresh proposal to get updated status
      const res = await axios.get(`${API}/proposals/${proposalId}?token=${token}`);
      setProposal(res.data);
    } catch (e) {
      toast.error("Failed to process. Please try again.");
      console.error("Pay later error:", e);
    }
    setIsProcessing(false);
  };

  // Handle payment
  const handlePayment = async () => {
    setIsProcessing(true);
    try {
      const res = await axios.post(`${API}/proposals/${proposalId}/payment?token=${token}`, {
        deposit_percentage: 50
      });
      
      if (res.data.success && res.data.checkout_url) {
        window.location.href = res.data.checkout_url;
      } else {
        toast.error("Failed to create checkout session");
      }
    } catch (e) {
      toast.error("Payment initialization failed. Please try again.");
      console.error("Payment error:", e);
    }
    setIsProcessing(false);
  };

  // Toggle upgrade selection
  const toggleUpgrade = (upgradeId) => {
    setSelectedUpgradeIds(prev => 
      prev.includes(upgradeId) 
        ? prev.filter(id => id !== upgradeId)
        : [...prev, upgradeId]
    );
  };

  // Get selected package
  const selectedPackage = proposal?.packages?.find(p => p.id === selectedPackageId);
  const selectedPackageTier = selectedPackage?.tier || "better";
  const scopeOfWork = PACKAGE_SCOPE[selectedPackageTier] || PACKAGE_SCOPE.better;

  // Filter upgrades - remove attic fan, chimney cap, and extended warranty
  // Also hide Silver Pledge if "The Cadillac" (best) package is selected (it's included)
  const filteredUpgrades = (proposal?.upgrades || []).filter(upgrade => {
    const name = upgrade.name.toLowerCase();
    // Always filter out attic fan, chimney cap, and extended warranty
    if (name.includes("attic fan") || name.includes("chimney cap") || name.includes("chimney") || name.includes("extended warranty")) {
      return false;
    }
    // Hide Silver Pledge upgrade if "The Cadillac" (best) package is selected
    if (name.includes("silver pledge") && selectedPackageTier === "best") {
      return false;
    }
    return true;
  });

  // Get upgrade icon
  const getUpgradeIcon = (upgrade) => {
    const name = upgrade.name.toLowerCase();
    if (name.includes("warranty")) return upgradeIcons.extended_warranty;
    if (name.includes("gutter guard")) return upgradeIcons.gutter_guards;
    if (name.includes("ice") || name.includes("water shield")) return upgradeIcons.ice_water_shield;
    if (name.includes("gutter")) return upgradeIcons.gutter_replacement;
    if (name.includes("skylight")) return upgradeIcons.skylight;
    return upgradeIcons.default;
  };

  // Generate PDF for preview
  const generatePDF = useCallback(() => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);
    
    // Colors
    const colors = {
      primary: [232, 86, 58],
      dark: [39, 39, 42],
      medium: [113, 113, 122],
      light: [161, 161, 170],
      white: [255, 255, 255],
      success: [34, 197, 94]
    };
    
    const setColor = (color, type = "text") => {
      if (type === "fill") doc.setFillColor(...color);
      else if (type === "draw") doc.setDrawColor(...color);
      else doc.setTextColor(...color);
    };
    
    let y = 20;
    
    // Header
    setColor(colors.dark, "fill");
    doc.rect(0, 0, pageWidth, 50, "F");
    setColor(colors.primary, "fill");
    doc.rect(0, 47, pageWidth, 3, "F");
    
    setColor(colors.primary);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("FIRESTONE", margin, 22);
    setColor(colors.white);
    doc.setFontSize(10);
    doc.text("ROOFING AND RESTORATION", margin, 32);
    
    // Proposal ID
    setColor(colors.light);
    doc.setFontSize(9);
    doc.text(`Proposal #${proposal?.id?.slice(0, 8).toUpperCase() || "DRAFT"}`, pageWidth - margin, 25, { align: "right" });
    doc.text(new Date().toLocaleDateString(), pageWidth - margin, 35, { align: "right" });
    
    y = 65;
    
    // Customer Info
    setColor(colors.dark);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("PREPARED FOR", margin, y);
    y += 8;
    setColor(colors.dark);
    doc.setFontSize(14);
    doc.text(proposal?.customer_name || "Customer", margin, y);
    y += 6;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    setColor(colors.medium);
    doc.text(proposal?.customer_address || "", margin, y);
    
    y += 20;
    
    // Package Details
    setColor(colors.dark, "fill");
    doc.roundedRect(margin, y, contentWidth, 45, 3, 3, "F");
    setColor(colors.primary, "fill");
    doc.rect(margin, y, 4, 45, "F");
    
    setColor(colors.white);
    doc.setFontSize(10);
    doc.text("SELECTED PACKAGE", margin + 12, y + 12);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(selectedPackage?.name?.toUpperCase() || "PACKAGE", margin + 12, y + 26);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`${selectedPackage?.shingle_type || "Shingles"}  •  ${(proposal?.roof_sqft || 0).toLocaleString()} sq ft`, margin + 12, y + 36);
    
    y += 55;
    
    // Scope of Work
    setColor(colors.dark);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("WHAT'S INCLUDED", margin, y);
    y += 8;
    setColor(colors.primary, "draw");
    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 50, y);
    y += 10;
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    scopeOfWork.products.forEach((product, idx) => {
      if (idx % 2 === 0) {
        setColor([245, 245, 245], "fill");
        doc.rect(margin, y - 3, contentWidth, 10, "F");
      }
      
      // Draw checkmark
      setColor(colors.success, "draw");
      doc.setLineWidth(0.8);
      doc.line(margin + 2, y + 2, margin + 4, y + 4);
      doc.line(margin + 4, y + 4, margin + 8, y - 1);
      doc.setLineWidth(0.2);
      
      setColor(colors.dark);
      doc.setFont("helvetica", "bold");
      doc.text(product.name, margin + 12, y + 3);
      
      y += 10;
    });
    
    y += 10;
    
    // Pricing Summary
    setColor(colors.dark, "fill");
    doc.roundedRect(margin, y, contentWidth, 50, 3, 3, "F");
    setColor(colors.primary, "fill");
    doc.rect(margin, y, 4, 50, "F");
    
    setColor(colors.white);
    doc.setFontSize(10);
    doc.text("INVESTMENT SUMMARY", margin + 12, y + 12);
    
    y += 20;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Package Price:", margin + 12, y);
    doc.text(`$${pricing.basePrice.toLocaleString()}`, pageWidth - margin - 12, y, { align: "right" });
    
    if (pricing.upgradesTotal > 0) {
      y += 8;
      doc.text("Upgrades:", margin + 12, y);
      doc.text(`$${pricing.upgradesTotal.toLocaleString()}`, pageWidth - margin - 12, y, { align: "right" });
    }
    
    y += 12;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("TOTAL:", margin + 12, y);
    setColor(colors.primary);
    doc.text(`$${pricing.totalPrice.toLocaleString()}`, pageWidth - margin - 12, y, { align: "right" });
    
    // Footer
    y = pageHeight - 25;
    setColor(colors.medium);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("Thank you for choosing Firestone Roofing and Restoration!", pageWidth / 2, y, { align: "center" });
    y += 5;
    doc.text("(330) 608-7531  |  Info@firestonerestorations.com  |  firestonerestorations.com", pageWidth / 2, y, { align: "center" });
    
    return doc;
  }, [proposal, selectedPackage, scopeOfWork, pricing]);

  // Generate PDF preview URL
  useEffect(() => {
    if (currentStep === 4 && proposal && selectedPackage) {
      try {
        const doc = generatePDF();
        const pdfBlob = doc.output('blob');
        const url = URL.createObjectURL(pdfBlob);
        setPdfPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
      } catch (e) {
        console.error("Error generating PDF preview:", e);
      }
    }
  }, [currentStep, proposal, selectedPackage, generatePDF]);

  // Download PDF
  const downloadPDF = () => {
    const doc = generatePDF();
    doc.save(`Firestone_Proposal_${proposal?.customer_name?.replace(/\s+/g, "_") || "Customer"}.pdf`);
    toast.success("PDF downloaded!");
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center" data-testid="proposal-loading">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-orange-500 animate-spin mx-auto mb-4" />
          <p className="text-zinc-400">Loading your proposal...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center p-4" data-testid="proposal-error">
        <div className="text-center max-w-md">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Proposal Not Available</h1>
          <p className="text-zinc-400 mb-6">{error}</p>
          <a
            href="tel:3305557663"
            className="inline-flex items-center gap-2 px-6 py-3 bg-orange-500 text-white rounded-xl font-medium"
          >
            <Phone className="w-5 h-5" />
            Call Us: (330) 555-ROOF
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" data-testid="proposal-portal">
      <Toaster position="top-center" richColors />
      
      {/* Header */}
      <header className="bg-zinc-900/80 backdrop-blur-lg border-b border-zinc-800 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="logo-bordered inline-block">
            <img 
              src="/fr-logo.png" 
              alt="Firestone Roofing" 
              className="h-10 w-auto object-contain"
            />
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-400">
            <Lock className="w-4 h-4 text-green-500" />
            <span className="hidden sm:inline">Secure Portal</span>
          </div>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="bg-zinc-900/50 border-b border-zinc-800">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-1 overflow-x-auto">
            {STEPS.map((step, index) => {
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id || (step.id === 7 && paymentComplete);
              const StepIcon = step.icon;
              return (
                <div key={step.id} className="flex items-center flex-shrink-0">
                  <div 
                    data-testid={`step-${step.id}`}
                    className={`flex items-center gap-1 px-1.5 py-1 rounded-lg transition-all ${
                      isActive ? 'bg-orange-500 text-white' :
                      isCompleted ? 'bg-green-500/20 text-green-400' :
                      'bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3 h-3" /> : <StepIcon className="w-3 h-3" />}
                    <span className="text-[10px] font-medium hidden lg:inline">{step.title}</span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <ChevronRight className={`w-3 h-3 mx-0.5 flex-shrink-0 ${isCompleted ? 'text-green-400' : 'text-zinc-700'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          
          {/* Step 0: Welcome */}
          {currentStep === 0 && (
            <motion.div
              key="step0"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
              data-testid="step-welcome"
            >
              <div className="bg-gradient-to-br from-orange-500/20 to-amber-500/20 border border-orange-500/30 rounded-3xl p-8 text-center">
                <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-amber-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Home className="w-10 h-10 text-white" />
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold text-white mb-4">
                  Your Roofing Proposal
                </h1>
                <p className="text-xl text-zinc-300 mb-2">
                  Prepared for {proposal?.customer_name}
                </p>
                <p className="text-zinc-400 flex items-center justify-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {proposal?.customer_address}
                </p>
              </div>

              {rep && (
                <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                  <h3 className="text-sm text-zinc-500 uppercase tracking-wider mb-4">Your Roofing Specialist</h3>
                  <div className="flex items-center gap-4">
                    {rep.imageUrl ? (
                      <img src={rep.imageUrl} alt={rep.name} className="w-16 h-16 rounded-xl object-cover" />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
                        <span className="text-2xl font-bold text-white">{rep.name?.charAt(0)}</span>
                      </div>
                    )}
                    <div className="flex-1">
                      <h4 className="font-bold text-lg text-white">{rep.name}</h4>
                      {rep.title && <p className="text-orange-400 text-sm">{rep.title}</p>}
                      <div className="flex flex-wrap gap-3 mt-2 text-sm text-zinc-400">
                        {rep.phone && (
                          <a href={`tel:${rep.phone}`} className="flex items-center gap-1 hover:text-white">
                            <Phone className="w-3 h-3" /> {rep.phone}
                          </a>
                        )}
                        {rep.email && (
                          <a href={`mailto:${rep.email}`} className="flex items-center gap-1 hover:text-white">
                            <Mail className="w-3 h-3" /> {rep.email}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                <h3 className="text-sm text-zinc-500 uppercase tracking-wider mb-4">Project Summary</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-zinc-500 text-sm">Roof Size</p>
                    <p className="text-xl font-bold text-white">{(proposal?.roof_sqft || 0).toLocaleString()} sq ft</p>
                  </div>
                  <div>
                    <p className="text-zinc-500 text-sm">Proposal Date</p>
                    <p className="text-xl font-bold text-white">
                      {proposal?.created_at ? new Date(proposal.created_at).toLocaleDateString() : new Date().toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setCurrentStep(1)}
                data-testid="cta-view-proposal"
                className="w-full flex items-center justify-center gap-3 py-4 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold text-lg hover:shadow-lg hover:shadow-orange-500/30 transition-all"
              >
                View Your Proposal
                <ArrowRight className="w-5 h-5" />
              </button>
            </motion.div>
          )}

          {/* Step 1: Roofing System */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
              data-testid="step-roof"
            >
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-white mb-2">Your New Roofing System</h2>
                <p className="text-zinc-400">Premium materials installed by certified professionals</p>
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl overflow-hidden">
                <img 
                  src="https://customer-assets.emergentagent.com/job_29d9c313-b1e2-4696-a16e-85e1470e572a/artifacts/wjdnnqnv__CAn_you_recreate_this_with_wi_Nano_Banana_Pro_40144.jpeg"
                  alt="Roofing System Components Diagram"
                  className="w-full h-auto"
                />
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                <h3 className="font-semibold text-lg text-white mb-4">What's Included</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {[
                    { name: "1. Leak Barrier", desc: "Self-adhering waterproof membrane" },
                    { name: "2. Felt Underlayment", desc: "Secondary water barrier" },
                    { name: "3. Starter Strips", desc: "Adhesive strip sealing at edges" },
                    { name: "4. Shingles", desc: "Premium architectural shingles" },
                    { name: "5. Accessories", desc: "Pipe boots, flashings, seals" },
                    { name: "6. Attic Ventilation", desc: "Proper airflow system" },
                    { name: "7. Ridge Vent", desc: "Continuous ridge ventilation" },
                    { name: "8. Ridge Caps", desc: "Finished appearance at peaks" }
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 bg-zinc-800/50 rounded-xl">
                      <CheckCircle className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-white">{item.name}</p>
                        <p className="text-sm text-zinc-400">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setCurrentStep(0)}
                  className="flex items-center gap-2 px-6 py-3 bg-zinc-800 text-white rounded-xl font-medium hover:bg-zinc-700"
                >
                  <ChevronLeft className="w-5 h-5" /> Back
                </button>
                <button
                  onClick={() => setCurrentStep(2)}
                  data-testid="cta-select-package"
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold"
                >
                  Select Your Package <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 2: Package Selection + Scope of Work (Combined) */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
              data-testid="step-packages"
            >
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-white mb-2">Choose Your Package</h2>
                <p className="text-zinc-400">Select the protection level that fits your needs</p>
              </div>

              <div className="grid md:grid-cols-3 gap-4">
                {(proposal?.packages || []).map((pkg) => {
                  const config = tierConfig[pkg.tier] || tierConfig.good;
                  const isSelected = selectedPackageId === pkg.id;
                  const Icon = config.icon;
                  const pkgPrice = pkg.price_per_sqft * (proposal?.roof_sqft || 0);
                  
                  return (
                    <button
                      key={pkg.id}
                      onClick={() => setSelectedPackageId(pkg.id)}
                      data-testid={`package-${pkg.tier}`}
                      className={`relative p-6 rounded-2xl border-2 text-left transition-all hover:scale-[1.02] ${
                        isSelected 
                          ? `${config.border} ${config.bg} ring-2 ring-offset-2 ring-offset-zinc-900 ${config.ring}`
                          : 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600'
                      }`}
                    >
                      {pkg.tier === 'better' && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-blue-500 text-white text-xs font-bold rounded-full">
                          RECOMMENDED
                        </div>
                      )}
                      
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${config.color} flex items-center justify-center mb-4`}>
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      
                      <h3 className="text-xl font-bold text-white mb-1">{pkg.name}</h3>
                      <p className="text-sm text-zinc-400 mb-3">{pkg.shingle_type}</p>
                      
                      <div className="mb-3">
                        <span className="text-3xl font-bold text-white">${pkgPrice.toLocaleString()}</span>
                      </div>
                      
                      <div className={`text-sm ${config.text} flex items-center gap-1`}>
                        <Shield className="w-4 h-4" />
                        {pkg.warranty_years}-Year Warranty
                      </div>

                      {isSelected && (
                        <div className="absolute top-4 right-4">
                          <CheckCircle className="w-6 h-6 text-green-400" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Scope of Work - Shows when package is selected */}
              {selectedPackageId && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4 pt-4 border-t border-zinc-800"
                >
                  <div className="text-center">
                    <h3 className="text-xl font-bold text-white mb-1">Scope of Work</h3>
                    <p className="text-zinc-400 text-sm">Premium GAF products included in your {selectedPackage?.name} package</p>
                  </div>

                  {/* Warranty Badge - Only show for The Cadillac */}
                  {scopeOfWork?.warranty && (
                    <div className="bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 rounded-2xl p-4">
                      <div className="flex items-center gap-3">
                        <Award className="w-8 h-8 text-amber-400" />
                        <div>
                          <h4 className="font-bold text-amber-400">{scopeOfWork.warranty}</h4>
                          <p className="text-sm text-zinc-400">Industry-leading protection for your investment</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Products List */}
                  <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                    <h4 className="font-semibold text-lg text-white mb-4 flex items-center gap-2">
                      <ClipboardList className="w-5 h-5 text-orange-400" />
                      Premium Products Included
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {scopeOfWork.products.map((product, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 bg-zinc-800/50 rounded-xl border border-zinc-700">
                          <CheckCircle className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-medium text-white text-sm">{product.name}</p>
                            <p className="text-xs text-zinc-400">{product.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setCurrentStep(1)}
                  className="flex items-center gap-2 px-6 py-3 bg-zinc-800 text-white rounded-xl font-medium hover:bg-zinc-700"
                >
                  <ChevronLeft className="w-5 h-5" /> Back
                </button>
                <button
                  onClick={() => setCurrentStep(3)}
                  disabled={!selectedPackageId}
                  data-testid="cta-view-upgrades"
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  View Upgrades <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Upgrades */}
          {currentStep === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
              data-testid="step-upgrades"
            >
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-white mb-2">Optional Upgrades</h2>
                <p className="text-zinc-400">Enhance your roofing system with these add-ons</p>
              </div>

              {filteredUpgrades.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {filteredUpgrades.map((upgrade) => {
                    const isSelected = selectedUpgradeIds.includes(upgrade.id);
                    const UpgradeIcon = getUpgradeIcon(upgrade);
                    let priceDisplay = "";
                    if (upgrade.price_type === "flat") {
                      priceDisplay = `+$${upgrade.price.toLocaleString()}`;
                    } else if (upgrade.price_type === "per_sqft") {
                      const totalPrice = upgrade.price * (proposal?.roof_sqft || 0);
                      priceDisplay = `+$${totalPrice.toLocaleString()}`;
                    } else {
                      priceDisplay = "Custom pricing";
                    }

                    return (
                      <button
                        key={upgrade.id}
                        onClick={() => toggleUpgrade(upgrade.id)}
                        data-testid={`upgrade-${upgrade.id}`}
                        className={`flex items-start gap-4 p-5 rounded-2xl border-2 text-left transition-all ${
                          isSelected 
                            ? 'border-green-500/50 bg-green-500/10' 
                            : 'border-zinc-700 bg-zinc-900/50 hover:border-zinc-600'
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-green-500' : 'bg-zinc-800'
                        }`}>
                          {isSelected ? (
                            <Check className="w-6 h-6 text-white" />
                          ) : (
                            <UpgradeIcon className="w-6 h-6 text-zinc-400" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <p className="font-bold text-white">{upgrade.name}</p>
                            <span className={`font-bold ${isSelected ? 'text-green-400' : 'text-orange-400'}`}>
                              {priceDisplay}
                            </span>
                          </div>
                          <p className="text-sm text-zinc-400">{upgrade.description}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-zinc-500">
                  <Zap className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No upgrades available for this proposal</p>
                </div>
              )}

              {/* Pricing Summary */}
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-400">{selectedPackage?.name} Package</span>
                    <span className="text-white">${pricing.basePrice.toLocaleString()}</span>
                  </div>
                  {pricing.upgradesTotal > 0 && (
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Selected Upgrades</span>
                      <span className="text-green-400">+${pricing.upgradesTotal.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-3 border-t border-zinc-700">
                    <span className="font-bold text-white">Total Investment</span>
                    <span className="text-2xl font-bold text-orange-500">${pricing.totalPrice.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setCurrentStep(2)}
                  className="flex items-center gap-2 px-6 py-3 bg-zinc-800 text-white rounded-xl font-medium hover:bg-zinc-700"
                >
                  <ChevronLeft className="w-5 h-5" /> Back
                </button>
                <button
                  onClick={() => {
                    saveSelection();
                    setCurrentStep(4);
                  }}
                  data-testid="cta-review-agreement"
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold"
                >
                  Review Agreement <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 4: Agreement */}
          {currentStep === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
              data-testid="step-agreement"
            >
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-white mb-2">Review Your Proposal</h2>
                <p className="text-zinc-400">Review the document below before signing</p>
              </div>

              {/* PDF Preview Section */}
              <div className="bg-zinc-800/50 rounded-2xl p-4 border border-zinc-700">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center">
                      <FileImage className="w-5 h-5 text-orange-500" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">Proposal Document</h3>
                      <p className="text-sm text-zinc-400">PDF Preview</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowPdfPreview(true)}
                      className="flex items-center gap-2 px-3 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg text-sm transition-colors"
                    >
                      <Maximize2 className="w-4 h-4" />
                      Fullscreen
                    </button>
                    <button
                      onClick={downloadPDF}
                      className="flex items-center gap-2 px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </button>
                  </div>
                </div>
                
                {/* Embedded PDF Preview */}
                <div className="relative bg-zinc-900 rounded-lg overflow-hidden border border-zinc-700" style={{ height: "450px" }}>
                  {pdfPreviewUrl ? (
                    <iframe
                      src={`${pdfPreviewUrl}#view=FitH&toolbar=1&navpanes=0`}
                      className="w-full h-full"
                      title="Proposal PDF Preview"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full text-zinc-500">
                      <Loader2 className="w-6 h-6 animate-spin mr-2" />
                      Generating preview...
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Summary Card */}
              <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-zinc-400">Package</p>
                    <p className="font-semibold text-white">{selectedPackage?.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-zinc-400">Total Investment</p>
                    <p className="font-bold text-xl text-orange-500">${pricing.totalPrice.toLocaleString()}</p>
                  </div>
                </div>
              </div>

              {/* Terms Acceptance */}
              <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                <p className="text-sm text-zinc-400 mb-2">By proceeding, you acknowledge that you have reviewed the proposal document above.</p>
                <div className="flex items-center gap-3 text-sm text-zinc-300">
                  <Check className="w-4 h-4 text-green-500" />
                  <span>50% deposit due upon signing. Balance due upon completion.</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setCurrentStep(3)}
                  className="flex items-center gap-2 px-6 py-3 bg-zinc-800 text-white rounded-xl font-medium hover:bg-zinc-700"
                >
                  <ChevronLeft className="w-5 h-5" /> Back
                </button>
                <button
                  onClick={() => setCurrentStep(5)}
                  data-testid="cta-proceed-sign"
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold"
                >
                  Proceed to Sign <PenTool className="w-5 h-5" />
                </button>
              </div>

              {/* Fullscreen PDF Modal */}
              {showPdfPreview && (
                <div className="fixed inset-0 bg-black/90 z-50 flex flex-col">
                  <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                    <h3 className="text-lg font-semibold text-white">Proposal Document</h3>
                    <div className="flex gap-2">
                      <button
                        onClick={downloadPDF}
                        className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg"
                      >
                        <Download className="w-4 h-4" />
                        Download PDF
                      </button>
                      <button
                        onClick={() => setShowPdfPreview(false)}
                        className="p-2 hover:bg-zinc-800 rounded-lg"
                      >
                        <X className="w-6 h-6 text-white" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 p-4 overflow-auto">
                    {pdfPreviewUrl ? (
                      <iframe
                        src={`${pdfPreviewUrl}#view=FitH&toolbar=1&navpanes=1&scrollbar=1`}
                        className="w-full h-full rounded-lg bg-white"
                        title="Proposal PDF Fullscreen"
                        style={{ minHeight: "calc(100vh - 100px)" }}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-zinc-500">
                        <Loader2 className="w-8 h-8 animate-spin" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* Step 5: Sign */}
          {currentStep === 5 && (
            <motion.div
              key="step5"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
              data-testid="step-sign"
            >
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold text-white mb-2">Sign Your Agreement</h2>
                <p className="text-zinc-400">Type your full legal name below to sign electronically</p>
              </div>

              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                <div className="bg-zinc-800/50 rounded-xl p-4 mb-6">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-400">Package</span>
                    <span className="font-bold text-white">{selectedPackage?.name}</span>
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-zinc-400">Total</span>
                    <span className="font-bold text-orange-500">${pricing.totalPrice.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center mt-2">
                    <span className="text-zinc-400">Deposit (50%)</span>
                    <span className="font-bold text-white">${pricing.depositAmount.toLocaleString()}</span>
                  </div>
                </div>

                <div className="mb-6">
                  <label className="block text-sm text-zinc-400 mb-2">Your Full Legal Name (This will be your signature)</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="text"
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="John Smith"
                      data-testid="signer-name-input"
                      className="w-full pl-12 pr-4 py-4 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-orange-500 focus:outline-none text-lg"
                    />
                  </div>
                </div>

                {/* Typed Signature Preview */}
                {signerName.trim() && (
                  <div className="mb-6 p-4 bg-white rounded-xl border-2 border-dashed border-zinc-600">
                    <p className="text-xs text-zinc-500 mb-2">Your Electronic Signature:</p>
                    <p className="text-2xl font-signature text-zinc-900 italic">{signerName}</p>
                  </div>
                )}

                <label className="flex items-start gap-3 p-4 bg-zinc-800/50 rounded-xl cursor-pointer mb-6">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    data-testid="accept-terms-checkbox"
                    className="w-5 h-5 mt-0.5 rounded border-zinc-600 text-orange-500 focus:ring-orange-500"
                  />
                  <span className="text-sm text-zinc-300">
                    I have read and agree to the terms and conditions{scopeOfWork?.warranty ? ` including the ${scopeOfWork.warranty} terms` : ""}. By typing my name above, I acknowledge this constitutes my legal electronic signature.
                  </span>
                </label>

                <button
                  onClick={handleSign}
                  disabled={!signerName.trim() || !acceptedTerms || isProcessing}
                  data-testid="sign-agreement-btn"
                  className={`w-full flex items-center justify-center gap-3 py-4 rounded-xl font-semibold text-lg transition-all ${
                    signerName.trim() && acceptedTerms && !isProcessing
                      ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:shadow-lg'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Signing...
                    </>
                  ) : (
                    <>
                      <PenTool className="w-5 h-5" />
                      Sign Agreement
                    </>
                  )}
                </button>
              </div>

              <button
                onClick={() => setCurrentStep(4)}
                className="flex items-center gap-2 px-6 py-3 bg-zinc-800 text-white rounded-xl font-medium hover:bg-zinc-700"
              >
                <ChevronLeft className="w-5 h-5" /> Back to Agreement
              </button>
            </motion.div>
          )}

          {/* Step 6: Payment */}
          {currentStep === 6 && (
            <motion.div
              key="step6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
              data-testid="step-payment"
            >
              {paymentVerifying ? (
                <div className="text-center py-12">
                  <Loader2 className="w-16 h-16 text-orange-500 animate-spin mx-auto mb-4" />
                  <h2 className="text-2xl font-bold text-white mb-2">Verifying Payment...</h2>
                  <p className="text-zinc-400">Please wait while we confirm your payment.</p>
                </div>
              ) : !paymentComplete ? (
                <>
                  <div className="text-center mb-6">
                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h2 className="text-2xl font-bold text-white mb-2">Agreement Signed!</h2>
                    <p className="text-zinc-400">Now let's secure your project with the deposit</p>
                  </div>

                  <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-green-400 font-medium flex items-center gap-2">
                        <CheckCircle className="w-5 h-5" />
                        Electronically Signed
                      </span>
                      <span className="text-zinc-400 text-sm">{new Date().toLocaleDateString()}</span>
                    </div>
                    <p className="text-xl font-signature text-white italic">{signerName}</p>
                  </div>

                  <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                    <h3 className="font-semibold text-lg text-white mb-4">Deposit Payment</h3>
                    
                    <div className="bg-zinc-800/50 rounded-xl p-4 mb-6">
                      <div className="flex justify-between items-center">
                        <span className="text-zinc-400">Contract Total</span>
                        <span className="text-white">${pricing.totalPrice.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center mt-2 pt-2 border-t border-zinc-700">
                        <span className="font-bold text-white">50% Deposit Due Now</span>
                        <span className="text-2xl font-bold text-orange-500">${pricing.depositAmount.toLocaleString()}</span>
                      </div>
                    </div>

                    <button
                      onClick={handlePayment}
                      disabled={isProcessing}
                      data-testid="pay-deposit-btn"
                      className="w-full flex items-center justify-center gap-3 py-4 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold text-lg"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Preparing checkout...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-5 h-5" />
                          Pay ${pricing.depositAmount.toLocaleString()} Deposit Now
                        </>
                      )}
                    </button>

                    <div className="relative my-4">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-zinc-700" />
                      </div>
                      <div className="relative flex justify-center text-sm">
                        <span className="px-3 bg-zinc-900 text-zinc-500">or</span>
                      </div>
                    </div>

                    <button
                      onClick={handlePayLater}
                      disabled={isProcessing}
                      data-testid="pay-later-btn"
                      className="w-full flex items-center justify-center gap-3 py-4 bg-zinc-800 text-white rounded-xl font-semibold text-lg hover:bg-zinc-700 transition-colors border border-zinc-700"
                    >
                      <Clock className="w-5 h-5" />
                      Pay Later
                    </button>

                    <p className="text-center text-xs text-zinc-500 mt-4 flex items-center justify-center gap-2">
                      <Lock className="w-3 h-3" />
                      Secured by Stripe. Your payment info is encrypted.
                    </p>
                  </div>
                </>
              ) : (
                <div className="text-center py-12" data-testid="payment-success">
                  <div className="w-24 h-24 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle className="w-12 h-12 text-green-500" />
                  </div>
                  <h2 className="text-3xl font-bold text-white mb-4">You're All Set!</h2>
                  <p className="text-xl text-zinc-300 mb-2">Your roofing project is confirmed.</p>
                  <p className="text-zinc-400 mb-8">
                    {proposal?.payment_status === "pending" 
                      ? "A payment link has been sent to your email. Pay at your convenience."
                      : `We've sent a confirmation email to ${proposal?.customer_email}`
                    }
                  </p>

                  {/* Download PDF */}
                  <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 max-w-md mx-auto mb-6">
                    <h3 className="font-semibold text-white mb-4 flex items-center justify-center gap-2">
                      <Download className="w-5 h-5 text-orange-400" />
                      Your Signed Agreement
                    </h3>
                    <a
                      href={`${API}/proposals/${proposalId}/pdf?token=${token}`}
                      download
                      className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold"
                    >
                      <Download className="w-5 h-5" />
                      Download PDF
                    </a>
                  </div>

                  <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 max-w-md mx-auto mb-8">
                    <h3 className="font-semibold text-white mb-4">What's Next?</h3>
                    <div className="space-y-3 text-left">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-white">1</span>
                        </div>
                        <p className="text-zinc-300">Our team will contact you within 24 hours to schedule your installation</p>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-white">2</span>
                        </div>
                        <p className="text-zinc-300">Materials will be ordered and delivered before your installation date</p>
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-white">3</span>
                        </div>
                        <p className="text-zinc-300">Your new roof will be installed in 1-3 days</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <a
                      href={`tel:${rep?.phone || '3305557663'}`}
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-zinc-800 text-white rounded-xl font-medium"
                    >
                      <Phone className="w-5 h-5" />
                      Call Us
                    </a>
                    <a
                      href={`${API}/proposals/${proposalId}/pdf?token=${token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-medium"
                    >
                      <Download className="w-5 h-5" />
                      Download Contract
                    </a>
                  </div>
                </div>
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      <footer className="border-t border-zinc-800 py-6 mt-12">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-zinc-500">
          <p>Firestone Roofing | Licensed & Insured | GAF Certified</p>
          <p className="mt-1">(330) 555-ROOF | info@firestoneroofing.com</p>
        </div>
      </footer>

      <style>{`
        .font-signature {
          font-family: 'Brush Script MT', 'Segoe Script', cursive;
        }
      `}</style>
    </div>
  );
};

export default CustomerProposalPortal;
