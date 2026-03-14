import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import {
  FileText, ChevronLeft, ChevronRight, User, MapPin, Phone, Mail,
  Package, Shield, Star, Sparkles, PenTool, Check, X, Loader2, Download,
  Eye, DollarSign, Layers, Plus, Minus, CheckCircle, Zap, Droplets, Wind, Thermometer,
  Box, Building2, Edit2, Save, RotateCcw, Trash2, ArrowUp, Settings, FileImage, Maximize2,
  Copy, Send, Link, ExternalLink, Wrench, Calculator
} from "lucide-react";
import FinancingCalculator from "./FinancingCalculator";

// ==================== CONSTANTS ====================

const FIRESTONE_ORANGE = "#E8563A";
const FIRESTONE_AMBER = "#F59E0B";

// Package line items - consistent rows across all tiers
const DEFAULT_PACKAGE_ROWS = [
  {
    id: "shingles",
    label: "Shingles",
    good: { product: "GAF Timberline NS", description: "Standard architectural shingles" },
    better: { product: "GAF Timberline HDZ", description: "High-definition with LayerLock technology", upgraded: true },
    best: { product: "GAF Timberline UHDZ", description: "Ultra HD with dual-layer protection", upgraded: true }
  },
  {
    id: "hip_ridge",
    label: "Hip & Ridge",
    good: { product: "Cut from field shingles", description: "Standard cap method" },
    better: { product: "Seal-A-Ridge®", description: "Factory-made ridge caps with sealant", upgraded: true },
    best: { product: "TimberTex® Premium", description: "Double-thick artisan ridge caps", upgraded: true }
  },
  {
    id: "underlayment",
    label: "Underlayment",
    good: { product: "Standard synthetic underlayment", description: "Basic moisture barrier" },
    better: { product: "Premium synthetic underlayment", description: "Enhanced tear resistance & UV protection", upgraded: true },
    best: { product: "Premium synthetic underlayment", description: "Enhanced tear resistance & UV protection" }
  },
  {
    id: "ice_water",
    label: "Ice & Water Shield",
    good: { product: "Standard ice guard (eaves only)", description: "Code-minimum protection" },
    better: { product: "Enhanced barrier (eaves + valleys)", description: "Added protection at vulnerable areas", upgraded: true },
    best: { product: "Full-coverage StormGuard®", description: "Complete roof deck protection", upgraded: true }
  },
  {
    id: "ventilation",
    label: "Ventilation",
    good: { product: "Basic ventilation check", description: "Inspection of existing system" },
    better: { product: "Improved ventilation system", description: "Ridge vent + balanced intake", upgraded: true },
    best: { product: "Complete ventilation system", description: "Optimized airflow + power options", upgraded: true }
  },
  {
    id: "warranty",
    label: "Warranty",
    good: { product: "10-Year Workmanship", description: "Standard labor warranty" },
    better: { product: "25-Year Workmanship", description: "Extended labor protection", upgraded: true },
    best: { product: "Lifetime + GAF Golden Pledge", description: "Maximum coverage + manufacturer backing", upgraded: true }
  }
];

// Default package configuration
const DEFAULT_PACKAGES = {
  good: {
    id: "pkg_good",
    name: "Essential Protection",
    pricePerSquare: 280,
    icon: Package,
    color: "from-emerald-500 to-emerald-600",
    bgColor: "bg-emerald-500/10",
    borderColor: "border-emerald-500",
    textColor: "text-emerald-400"
  },
  better: {
    id: "pkg_better",
    name: "Enhanced Protection",
    pricePerSquare: 350,
    icon: Star,
    color: "from-blue-500 to-blue-600",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500",
    textColor: "text-blue-400",
    recommended: true
  },
  best: {
    id: "pkg_best",
    name: "The Cadillac",
    pricePerSquare: 450,
    icon: Sparkles,
    color: "from-amber-500 to-amber-600",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500",
    textColor: "text-amber-400"
  }
};

// Legacy PACKAGE_TIERS for compatibility
const PACKAGE_TIERS = {
  good: { ...DEFAULT_PACKAGES.good, tier: "good", warranty: "10-Year Workmanship", shingleType: "GAF Timberline NS" },
  better: { ...DEFAULT_PACKAGES.better, tier: "better", warranty: "25-Year Workmanship", shingleType: "GAF Timberline HDZ" },
  best: { ...DEFAULT_PACKAGES.best, tier: "best", warranty: "Lifetime + Golden Pledge", shingleType: "GAF Timberline UHDZ" }
};

// Roof layer components
const ROOF_LAYERS = [
  {
    id: "shingles",
    name: "Shingles",
    description: "Primary weather protection",
    icon: Layers,
    zIndex: 7,
    options: [
      { id: "standard", name: "GAF Timberline NS", price: 0, description: "Standard architectural" },
      { id: "hdz", name: "GAF Timberline HDZ", price: 25, description: "High Definition with LayerLock" },
      { id: "uhdz", name: "GAF Timberline UHDZ", price: 55, description: "Ultra HD with dual layer" }
    ]
  },
  {
    id: "underlayment",
    name: "Underlayment",
    description: "Secondary moisture barrier",
    icon: Shield,
    zIndex: 6,
    options: [
      { id: "felt", name: "Felt Paper (15 lb)", price: -10, description: "Traditional option" },
      { id: "synthetic_standard", name: "Synthetic Standard", price: 0, description: "Basic synthetic" },
      { id: "synthetic_premium", name: "Synthetic Premium", price: 15, description: "Tiger Paw or equivalent" }
    ]
  },
  {
    id: "iceWater",
    name: "Ice & Water Shield",
    description: "Leak barrier protection",
    icon: Droplets,
    zIndex: 5,
    options: [
      { id: "eaves_only", name: "Eaves Only (3 ft)", price: 0, description: "Code minimum" },
      { id: "valleys_eaves", name: "Valleys + Eaves", price: 8, description: "Enhanced protection" },
      { id: "full_roof", name: "Full Roof Coverage", price: 35, description: "Maximum protection" }
    ]
  },
  {
    id: "ventilation",
    name: "Ventilation",
    description: "Airflow system",
    icon: Wind,
    zIndex: 4,
    options: [
      { id: "basic", name: "Static Vents", price: 0, description: "Standard passive" },
      { id: "enhanced", name: "Ridge Vent", price: 12, description: "Continuous ridge" },
      { id: "premium", name: "Ridge + Power Vent", price: 25, description: "Active + passive" }
    ]
  },
  {
    id: "flashing",
    name: "Flashing",
    description: "Penetration sealing",
    icon: Box,
    zIndex: 3,
    options: [
      { id: "standard", name: "Standard Aluminum", price: 0, description: "Basic flashing" },
      { id: "premium", name: "Premium + Boot Covers", price: 15, description: "Enhanced sealing" },
      { id: "premium_plus", name: "Premium + Lead Boots", price: 30, description: "Maximum durability" }
    ]
  },
  {
    id: "dripEdge",
    name: "Drip Edge",
    description: "Edge water control",
    icon: Thermometer,
    zIndex: 2,
    options: [
      { id: "aluminum", name: "Aluminum (natural)", price: 0, description: "Standard" },
      { id: "aluminum_painted", name: "Aluminum (painted)", price: 5, description: "Color matched" },
      { id: "steel_painted", name: "Steel (painted)", price: 12, description: "Heavy duty" }
    ]
  },
  {
    id: "starterStrip",
    name: "Starter Strip",
    description: "Edge adhesion",
    icon: Zap,
    zIndex: 1,
    options: [
      { id: "standard", name: "Standard Starter", price: 0, description: "Basic adhesion" },
      { id: "pro_start", name: "Pro-Start", price: 5, description: "Enhanced seal" },
      { id: "weather_blocker", name: "WeatherBlocker", price: 10, description: "Premium seal" }
    ]
  }
];

// Add-on options
const ADDON_OPTIONS = [
  { id: "gutter_guards", name: "Gutter Guards", price: 12, unit: "per linear ft", icon: Droplets, description: "Prevent debris buildup" },
  { id: "gutter_replace", name: "Gutter Replacement", price: 18, unit: "per linear ft", icon: Building2, description: "New seamless gutters" },
  { id: "skylight_replace", name: "Skylight Replacement", price: 850, unit: "each", icon: Star, description: "New VELUX skylight" },
  { id: "fascia_repair", name: "Fascia Board Repair", price: 15, unit: "per linear ft", icon: Layers, description: "Replace damaged boards" },
  { id: "soffit_repair", name: "Soffit Repair", price: 12, unit: "per linear ft", icon: Layers, description: "Replace damaged soffit" },
  { id: "silver_pledge_warranty", name: "GAF Silver Pledge Warranty", price: 500, unit: "flat", icon: Shield, description: "Enhanced warranty protection" }
];

// Roof pitch options with labor multipliers
const ROOF_PITCH_OPTIONS = [
  { pitch: "4/12", label: "4/12 (Low)", multiplier: 1.00 },
  { pitch: "5/12", label: "5/12 (Walkable)", multiplier: 1.05 },
  { pitch: "6/12", label: "6/12 (Standard)", multiplier: 1.10 },
  { pitch: "7/12", label: "7/12 (Standard)", multiplier: 1.15 },
  { pitch: "8/12", label: "8/12 (Steep)", multiplier: 1.20 },
  { pitch: "9/12", label: "9/12 (Steep)", multiplier: 1.30 },
  { pitch: "10/12", label: "10/12 (Very Steep)", multiplier: 1.40 },
  { pitch: "12/12", label: "12/12 (45°)", multiplier: 1.60 },
];

// Wizard steps
const WIZARD_STEPS = [
  { id: 0, title: "Customer", icon: User },
  { id: 1, title: "Package", icon: Package },
  { id: 2, title: "Add-Ons", icon: Plus },
  { id: 3, title: "Financing", icon: Calculator },
  { id: 4, title: "Review", icon: FileText },
  { id: 5, title: "E-Sign", icon: PenTool }
];

// ==================== MAIN COMPONENT ====================

const DigitalProposalWizard = ({ contact, API, currentUser, onClose, onRefresh }) => {
  // Step state
  const [currentStep, setCurrentStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [proposalId, setProposalId] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [customerLink, setCustomerLink] = useState(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [proposalSigned, setProposalSigned] = useState(false);
  const [logoDataUrl, setLogoDataUrl] = useState(null);

  // Pre-load logo for PDF generation
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        // Fill with white background first (in case of transparency issues)
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        setLogoDataUrl(canvas.toDataURL("image/png", 1.0));
      } catch (e) {
        console.warn("Could not convert logo to data URL:", e);
      }
    };
    img.onerror = () => {
      console.warn("Could not load logo image");
    };
    // Try the main logo first
    img.src = "/fr-logo.png";
  }, []);

  // Form data
  const [customerInfo, setCustomerInfo] = useState({
    name: contact?.name || "",
    email: contact?.email || "",
    phone: contact?.phone || "",
    address: contact?.address || "",
    roofSquares: 25,
    roofPitch: "6/12",
    projectNotes: ""
  });

  // Package selection and editing
  const [selectedPackage, setSelectedPackage] = useState("better");
  const [isEditingPackages, setIsEditingPackages] = useState(false);
  const [packageRows, setPackageRows] = useState(() => {
    // Load saved templates from localStorage or use defaults
    const saved = localStorage.getItem("firestone_package_templates");
    return saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(DEFAULT_PACKAGE_ROWS));
  });
  const [packagePrices, setPackagePrices] = useState(() => {
    const saved = localStorage.getItem("firestone_package_prices");
    return saved ? JSON.parse(saved) : { good: 280, better: 350, best: 450 };
  });
  const [packageNames, setPackageNames] = useState(() => {
    const saved = localStorage.getItem("firestone_package_names");
    return saved ? JSON.parse(saved) : { 
      good: "Essential Protection", 
      better: "Enhanced Protection", 
      best: "The Cadillac" 
    };
  });
  
  // Material selections per layer
  const [layerSelections, setLayerSelections] = useState({});
  
  // Add-ons
  const [addons, setAddons] = useState({});
  
  // Editable Add-ons
  const [isEditingAddons, setIsEditingAddons] = useState(false);
  const [customAddons, setCustomAddons] = useState(() => {
    const saved = localStorage.getItem("firestone_custom_addons");
    return saved ? JSON.parse(saved) : ADDON_OPTIONS.map(a => ({ ...a, icon: a.icon.name || "Wrench" }));
  });

  // Financing Options
  const [selectedFinancingPlans, setSelectedFinancingPlans] = useState([]);
  const [downPayment, setDownPayment] = useState(0);

  // Signature - Typed (no canvas)
  const [signerName, setSignerName] = useState(contact?.name || "");
  const [signatureDate, setSignatureDate] = useState(new Date().toISOString().split('T')[0]);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Save package templates
  const savePackageTemplates = () => {
    localStorage.setItem("firestone_package_templates", JSON.stringify(packageRows));
    localStorage.setItem("firestone_package_prices", JSON.stringify(packagePrices));
    localStorage.setItem("firestone_package_names", JSON.stringify(packageNames));
    toast.success("Package templates saved as default!");
    setIsEditingPackages(false);
  };

  // Save custom add-ons
  const saveCustomAddons = () => {
    localStorage.setItem("firestone_custom_addons", JSON.stringify(customAddons));
    toast.success("Add-ons saved as default!");
    setIsEditingAddons(false);
  };

  // Add new custom add-on
  const addNewAddon = () => {
    const newAddon = {
      id: `custom_${Date.now()}`,
      name: "New Add-on",
      price: 0,
      unit: "each",
      icon: "Wrench",
      description: "Description"
    };
    setCustomAddons([...customAddons, newAddon]);
  };

  // Remove custom add-on
  const removeAddon = (addonId) => {
    setCustomAddons(customAddons.filter(a => a.id !== addonId));
    // Also remove from selected addons
    const newAddons = { ...addons };
    delete newAddons[addonId];
    setAddons(newAddons);
  };

  // Reset add-ons to defaults
  const resetAddonsToDefault = () => {
    const defaults = ADDON_OPTIONS.map(a => ({ ...a, icon: a.icon.name || "Wrench" }));
    setCustomAddons(defaults);
    localStorage.removeItem("firestone_custom_addons");
    toast.success("Reset to default add-ons");
  };

  // Get icon component from name
  const getAddonIcon = (iconName) => {
    const icons = { Droplets, Building2, Star, Wind, Layers, Shield, Wrench, Plus, Package, DollarSign };
    return icons[iconName] || Wrench;
  };

  // Reset to defaults
  const resetPackagesToDefault = () => {
    setPackageRows(JSON.parse(JSON.stringify(DEFAULT_PACKAGE_ROWS)));
    setPackagePrices({ good: 280, better: 350, best: 450 });
    setPackageNames({ good: "Essential Protection", better: "Enhanced Protection", best: "The Cadillac" });
    toast.success("Reset to default packages");
  };

  // Add new row
  const addPackageRow = () => {
    const newRow = {
      id: `custom_${Date.now()}`,
      label: "New Item",
      good: { product: "Standard option", description: "Description" },
      better: { product: "Enhanced option", description: "Better description", upgraded: false },
      best: { product: "Premium option", description: "Best description", upgraded: false }
    };
    setPackageRows([...packageRows, newRow]);
  };

  // Remove row
  const removePackageRow = (rowId) => {
    setPackageRows(packageRows.filter(r => r.id !== rowId));
  };

  // Update row
  const updatePackageRow = (rowId, tier, field, value) => {
    setPackageRows(packageRows.map(row => {
      if (row.id === rowId) {
        if (field === 'label') {
          return { ...row, label: value };
        }
        return {
          ...row,
          [tier]: { ...row[tier], [field]: value }
        };
      }
      return row;
    }));
  };

  // Initialize layer selections based on package
  useEffect(() => {
    // No longer using defaultMaterials from old structure
  }, [selectedPackage]);

  // ==================== PRICING CALCULATIONS ====================

  const calculatePricing = useCallback(() => {
    const squares = customerInfo.roofSquares || 25;
    const pricePerSquare = packagePrices[selectedPackage] || 350;
    
    // Get pitch multiplier
    const pitchData = ROOF_PITCH_OPTIONS.find(p => p.pitch === customerInfo.roofPitch) || ROOF_PITCH_OPTIONS[2];
    const pitchMultiplier = pitchData.multiplier;
    
    // Base package price with pitch adjustment
    let basePrice = Math.round(pricePerSquare * squares * pitchMultiplier);
    
    // Layer upgrades/downgrades
    let layerAdjustments = 0;
    ROOF_LAYERS.forEach(layer => {
      const selectedOption = layer.options.find(o => o.id === layerSelections[layer.id]);
      if (selectedOption) {
        layerAdjustments += selectedOption.price * squares;
      }
    });
    
    // Add-ons
    let addonsTotal = 0;
    Object.entries(addons).forEach(([addonId, quantity]) => {
      if (quantity > 0) {
        const addon = customAddons.find(a => a.id === addonId);
        if (addon) {
          addonsTotal += addon.price * quantity;
        }
      }
    });
    
    const subtotal = basePrice + layerAdjustments + addonsTotal;
    const tax = 0; // No tax on construction
    const total = subtotal + tax;
    
    return {
      squares,
      basePrice,
      layerAdjustments,
      addonsTotal,
      subtotal,
      tax,
      total,
      pricePerSquare,
      pitchMultiplier,
      pitchLabel: pitchData.label,
      adjustedPricePerSquare: Math.round((basePrice + layerAdjustments) / squares)
    };
  }, [selectedPackage, customerInfo.roofSquares, customerInfo.roofPitch, layerSelections, addons, packagePrices, customAddons]);

  const pricing = calculatePricing();

  // Get current package info
  const getCurrentPackageInfo = () => ({
    name: packageNames[selectedPackage],
    pricePerSquare: packagePrices[selectedPackage],
    warranty: packageRows.find(r => r.id === 'warranty')?.[selectedPackage]?.product || 'Standard Warranty',
    shingleType: packageRows.find(r => r.id === 'shingles')?.[selectedPackage]?.product || 'GAF Shingles'
  });

  // ==================== PDF GENERATION ====================

  const generatePDF = useCallback(() => {
    const doc = new jsPDF();
    const pkgInfo = getCurrentPackageInfo();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 15;
    const contentWidth = pageWidth - (margin * 2);
    const bottomMargin = 30; // Space for footer
    let y = 0;
    
    // Color palette
    const colors = {
      primary: [232, 86, 58],      // Firestone orange
      dark: [24, 24, 27],          // Dark zinc
      medium: [63, 63, 70],        // Zinc-700
      light: [161, 161, 170],      // Zinc-400
      white: [255, 255, 255],
      success: [34, 197, 94],      // Green
      accent: [245, 158, 11]       // Amber
    };
    
    // Helper functions
    const setColor = (color, type = "text") => {
      if (type === "fill") doc.setFillColor(...color);
      else if (type === "draw") doc.setDrawColor(...color);
      else doc.setTextColor(...color);
    };
    
    const drawRoundedRect = (x, y, w, h, r, style = "F") => {
      doc.roundedRect(x, y, w, h, r, r, style);
    };
    
    // Check if we need a new page
    const checkPageBreak = (neededHeight) => {
      if (y + neededHeight > pageHeight - bottomMargin) {
        doc.addPage();
        y = 20;
        return true;
      }
      return false;
    };
    
    // Add page footer
    const addFooter = () => {
      const footerY = pageHeight - 20;
      setColor(colors.light);
      doc.setFontSize(7);
      doc.text("(330) 608-7531 | Info@firestonerestorations.com | firestonerestorations.com", pageWidth / 2, footerY, { align: "center" });
      doc.text(`Page ${doc.internal.getNumberOfPages()}`, pageWidth - margin, footerY, { align: "right" });
    };
    
    // ===== PAGE 1: COVER & SUMMARY =====
    
    // Header background
    setColor(colors.dark, "fill");
    doc.rect(0, 0, pageWidth, 50, "F");
    setColor(colors.primary, "fill");
    doc.rect(0, 47, pageWidth, 3, "F");
    
    // Logo/Company Name
    setColor(colors.primary);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("FIRESTONE", margin, 20);
    setColor(colors.white);
    doc.setFontSize(9);
    doc.text("ROOFING AND RESTORATION", margin, 28);
    setColor(colors.light);
    doc.setFontSize(8);
    doc.text("Professional Roofing Solutions | NE Ohio", margin, 38);
    
    // Proposal badge
    setColor(colors.medium, "fill");
    drawRoundedRect(pageWidth - 65, 12, 50, 28, 3);
    setColor(colors.white);
    doc.setFontSize(7);
    doc.text("PROPOSAL", pageWidth - 60, 20);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(`#${proposalId?.slice(0, 8).toUpperCase() || "DRAFT"}`, pageWidth - 60, 28);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text(new Date().toLocaleDateString(), pageWidth - 60, 35);
    
    y = 60;
    
    // Customer info card
    setColor(colors.dark, "fill");
    drawRoundedRect(margin, y, contentWidth, 35, 3);
    setColor(colors.primary, "fill");
    doc.rect(margin, y, 3, 35, "F");
    
    setColor(colors.light);
    doc.setFontSize(8);
    doc.text("PREPARED FOR", margin + 10, y + 8);
    setColor(colors.white);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(customerInfo.name, margin + 10, y + 17);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(customerInfo.address, margin + 10, y + 25);
    doc.setFontSize(8);
    setColor(colors.light);
    doc.text(`${customerInfo.email} | ${customerInfo.phone}`, margin + 10, y + 31);
    
    y += 42;
    
    // Selected Package highlight
    setColor(colors.primary, "fill");
    drawRoundedRect(margin, y, contentWidth, 40, 3);
    setColor(colors.white);
    doc.setFontSize(9);
    doc.text("SELECTED PACKAGE", margin + 10, y + 10);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text(pkgInfo.name.toUpperCase(), margin + 10, y + 23);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(`${pkgInfo.shingleType} • ${pkgInfo.warranty}`, margin + 10, y + 32);
    
    // Price badge
    setColor(colors.dark, "fill");
    drawRoundedRect(pageWidth - 65, y + 8, 50, 25, 3);
    setColor(colors.white);
    doc.setFontSize(7);
    doc.text("TOTAL", pageWidth - 60, y + 16);
    setColor(colors.accent);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`$${pricing.total.toLocaleString()}`, pageWidth - 60, y + 26);
    
    y += 48;
    
    // Project Details
    setColor(colors.dark);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("PROJECT DETAILS", margin, y);
    y += 5;
    setColor(colors.primary, "draw");
    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 35, y);
    y += 8;
    
    const details = [
      ["Roof Size", `${customerInfo.roofSquares} squares`],
      ["Roof Pitch", customerInfo.roofPitch],
      ["Shingle Type", pkgInfo.shingleType],
      ["Warranty", pkgInfo.warranty]
    ];
    
    setColor(colors.dark);
    doc.setFontSize(8);
    details.forEach((item, i) => {
      const xPos = i % 2 === 0 ? margin : margin + contentWidth / 2;
      if (i === 2) y += 10;
      doc.setFont("helvetica", "normal");
      setColor(colors.light);
      doc.text(item[0], xPos, y);
      setColor(colors.dark);
      doc.setFont("helvetica", "bold");
      doc.text(item[1], xPos, y + 4);
    });
    
    y += 15;
    
    // Package Components
    setColor(colors.dark);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("WHAT'S INCLUDED", margin, y);
    y += 5;
    setColor(colors.primary, "draw");
    doc.line(margin, y, margin + 35, y);
    y += 6;
    
    packageRows.forEach((row, idx) => {
      const item = row[selectedPackage];
      if (item) {
        checkPageBreak(8);
        
        if (idx % 2 === 0) {
          setColor([245, 245, 245], "fill");
          doc.rect(margin, y - 2, contentWidth, 8, "F");
        }
        
        // Checkmark
        setColor(colors.success, "draw");
        doc.setLineWidth(0.6);
        doc.line(margin + 2, y + 1, margin + 3.5, y + 2.5);
        doc.line(margin + 3.5, y + 2.5, margin + 6, y - 0.5);
        doc.setLineWidth(0.2);
        
        setColor(colors.dark);
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.text(row.label, margin + 9, y + 2);
        doc.setFont("helvetica", "normal");
        setColor(colors.medium);
        doc.text(item.product, margin + 50, y + 2);
        
        y += 8;
      }
    });
    
    y += 6;
    
    // Pricing Summary
    checkPageBreak(40);
    setColor(colors.dark, "fill");
    drawRoundedRect(margin, y, contentWidth, 38, 3);
    
    setColor(colors.white);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("INVESTMENT SUMMARY", margin + 8, y + 10);
    
    let priceY = y + 17;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    
    doc.text(`Base Package (${pricing.squares} sq × $${pricing.pricePerSquare})`, margin + 8, priceY);
    doc.text(`$${pricing.basePrice.toLocaleString()}`, pageWidth - margin - 8, priceY, { align: "right" });
    priceY += 6;
    
    if (pricing.addonsTotal > 0) {
      doc.text("Add-ons", margin + 8, priceY);
      doc.text(`+$${pricing.addonsTotal.toLocaleString()}`, pageWidth - margin - 8, priceY, { align: "right" });
      priceY += 6;
    }
    
    setColor(colors.primary, "draw");
    doc.setLineWidth(0.3);
    doc.line(margin + 8, priceY - 1, pageWidth - margin - 8, priceY - 1);
    
    setColor(colors.accent);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("TOTAL", margin + 8, priceY + 5);
    doc.text(`$${pricing.total.toLocaleString()}`, pageWidth - margin - 8, priceY + 5, { align: "right" });
    
    addFooter();
    
    // ===== PAGE 2: TERMS & SIGNATURE =====
    doc.addPage();
    
    // Header
    setColor(colors.dark, "fill");
    doc.rect(0, 0, pageWidth, 30, "F");
    setColor(colors.primary, "fill");
    doc.rect(0, 27, pageWidth, 3, "F");
    
    setColor(colors.primary);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("FIRESTONE", margin, 15);
    setColor(colors.white);
    doc.setFontSize(8);
    doc.text("ROOFING AND RESTORATION", margin, 22);
    
    setColor(colors.light);
    doc.setFontSize(8);
    doc.text(`Proposal #${proposalId?.slice(0, 8).toUpperCase() || "DRAFT"}`, pageWidth - margin, 18, { align: "right" });
    
    y = 40;
    
    // Terms & Conditions
    setColor(colors.dark);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("TERMS & CONDITIONS", margin, y);
    y += 4;
    setColor(colors.primary, "draw");
    doc.setLineWidth(0.5);
    doc.line(margin, y, margin + 45, y);
    y += 8;
    
    const terms = [
      { title: "Payment Terms", text: "50% deposit due upon signing. Balance due upon completion." },
      { title: "Project Timeline", text: "Work to begin within 2-4 weeks of signed contract, weather permitting." },
      { title: "Permits", text: "All necessary permits included. Contractor handles applications." },
      { title: "Warranty", text: "Workmanship warranty as specified. Manufacturer warranties registered upon completion." },
      { title: "Change Orders", text: "Any changes require written approval and may affect pricing." },
      { title: "Cancellation", text: "Cancel within 3 business days of signing for full refund." },
      { title: "Insurance", text: "Contractor maintains full liability and workers compensation coverage." }
    ];
    
    terms.forEach((term, idx) => {
      checkPageBreak(12);
      setColor(colors.dark);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text(`${idx + 1}. ${term.title}`, margin, y);
      y += 4;
      doc.setFont("helvetica", "normal");
      setColor(colors.medium);
      const lines = doc.splitTextToSize(term.text, contentWidth - 8);
      doc.text(lines, margin + 4, y);
      y += lines.length * 3.5 + 3;
    });
    
    y += 8;
    
    // Authorization Section
    checkPageBreak(50);
    setColor(colors.dark, "fill");
    drawRoundedRect(margin, y, contentWidth, signerName && acceptedTerms ? 45 : 35, 3);
    setColor(colors.primary, "fill");
    doc.rect(margin, y, 3, signerName && acceptedTerms ? 45 : 35, "F");
    
    setColor(colors.white);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("AUTHORIZATION", margin + 10, y + 10);
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("By signing below, I authorize the work and agree to the terms above.", margin + 10, y + 18);
    
    if (signerName && acceptedTerms) {
      y += 25;
      setColor(colors.primary);
      doc.setFontSize(14);
      doc.setFont("helvetica", "bolditalic");
      doc.text(signerName, margin + 10, y);
      
      setColor(colors.primary, "draw");
      doc.setLineWidth(0.4);
      const sigWidth = doc.getTextWidth(signerName);
      doc.line(margin + 10, y + 2, margin + 10 + sigWidth + 5, y + 2);
      
      y += 6;
      setColor(colors.light);
      doc.setFontSize(7);
      doc.setFont("helvetica", "normal");
      doc.text(`Electronically signed on ${signatureDate}`, margin + 10, y);
    } else {
      y += 25;
      setColor(colors.light);
      doc.setFontSize(8);
      doc.text("Signature: ____________________________  Date: ____________", margin + 10, y);
    }
    
    addFooter();
    
    return doc;
  }, [selectedPackage, customerInfo, addons, pricing, proposalId, signerName, acceptedTerms, signatureDate, packageRows, packageNames, packagePrices, getCurrentPackageInfo]);

  const downloadPDF = async () => {
    const doc = generatePDF();
    const fileName = `Firestone_Proposal_${customerInfo.name.replace(/\s+/g, "_")}.pdf`;
    
    // Also save to documents collection if we have a contact
    if (contact?.id) {
      try {
        const pdfBlob = doc.output('blob');
        const reader = new FileReader();
        reader.onload = async (event) => {
          const base64 = event.target.result;
          await axios.post(`${API}/documents`, {
            contact_id: contact.id,
            file_data: base64,
            file_name: fileName,
            file_type: 'application/pdf',
            doc_type: 'contract',
            rep_id: currentUser?.id,
          });
        };
        reader.readAsDataURL(pdfBlob);
      } catch (e) {
        console.warn("Could not save to documents:", e);
      }
    }
    
    doc.save(fileName);
    toast.success("PDF downloaded and saved to Documents!");
  };

  // Generate PDF preview URL
  const pdfPreviewUrl = useMemo(() => {
    try {
      const doc = generatePDF();
      return doc.output("bloburl");
    } catch (e) {
      return null;
    }
  }, [generatePDF]);

  // State for fullscreen preview modal
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  // ==================== SAVE & SUBMIT ====================

  const saveProposal = async (status = "draft") => {
    setIsSaving(true);
    try {
      const pkg = PACKAGE_TIERS[selectedPackage];
      
      const proposalData = {
        contact_id: contact?.id,
        rep_id: currentUser?.id || currentUser?.name,
        rep_name: currentUser?.name,
        customer_name: customerInfo.name,
        customer_email: customerInfo.email,
        customer_phone: customerInfo.phone,
        customer_address: customerInfo.address,
        project_description: customerInfo.projectNotes,
        roof_sqft: customerInfo.roofSquares * 100, // Convert squares to sqft
        packages: Object.values(PACKAGE_TIERS).map(p => ({
          id: p.id,
          name: p.name,
          tier: p.tier,
          shingle_type: p.shingleType,
          price_per_sqft: p.pricePerSquare / 100, // Convert to sqft price
          description: p.description,
          features: p.features,
          warranty_years: p.tier === "good" ? 10 : p.tier === "better" ? 25 : 50
        })),
        selected_package_id: pkg.id,
        upgrades: customAddons.map(a => ({
          id: a.id,
          name: a.name,
          price: a.price,
          price_type: a.unit === "flat" ? "flat" : "per_unit",
          description: a.description
        })),
        selected_upgrade_ids: Object.entries(addons)
          .filter(([_, qty]) => qty > 0)
          .map(([id, _]) => id),
        base_price: pricing.basePrice + pricing.layerAdjustments,
        upgrades_total: pricing.addonsTotal,
        total_price: pricing.total,
        layer_selections: layerSelections,
        addons_quantities: addons,
        status,
        expires_days: 14
      };
      
      if (proposalId) {
        await axios.put(`${API}/proposals/${proposalId}`, proposalData);
        toast.success("Proposal updated!");
      } else {
        const res = await axios.post(`${API}/proposals`, proposalData);
        const newProposalId = res.data.proposal?.id;
        const newAccessToken = res.data.proposal?.access_token;
        setProposalId(newProposalId);
        setAccessToken(newAccessToken);
        // Generate customer link
        const baseUrl = window.location.origin;
        setCustomerLink(`${baseUrl}/proposal/${newProposalId}?token=${newAccessToken}`);
        toast.success("Proposal created!");
      }
      
      return true;
    } catch (e) {
      console.error("Error saving proposal:", e);
      toast.error("Failed to save proposal");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  // Copy customer link to clipboard
  const copyCustomerLink = async () => {
    if (!customerLink) {
      toast.error("Please save the proposal first");
      return;
    }
    try {
      await navigator.clipboard.writeText(customerLink);
      setLinkCopied(true);
      toast.success("Link copied to clipboard!");
      setTimeout(() => setLinkCopied(false), 3000);
    } catch (e) {
      toast.error("Failed to copy link");
    }
  };

  // Send proposal link via email
  const sendProposalEmail = async () => {
    if (!proposalId) {
      // Save the proposal first
      const saved = await saveProposal("sent");
      if (!saved) return;
    }
    
    setIsSendingEmail(true);
    try {
      const res = await axios.post(`${API}/proposals/${proposalId}/send?send_email=true&send_sms=false`);
      if (res.data.email_sent) {
        toast.success(`Proposal sent to ${customerInfo.email}!`);
      } else {
        // Still provide the link even if email didn't send
        toast.info("Email not configured. Copy the link to share manually.");
      }
    } catch (e) {
      console.error("Error sending proposal:", e);
      toast.error("Failed to send email. Copy the link to share manually.");
    } finally {
      setIsSendingEmail(false);
    }
  };

  const submitSignature = async () => {
    if (!acceptedTerms || !signerName.trim()) {
      toast.error("Please complete all signature requirements");
      return;
    }
    
    setIsSaving(true);
    try {
      // First save the proposal as signed
      const saved = await saveProposal("signed");
      
      // Then submit signature data (typed signature, no canvas)
      if (proposalId) {
        await axios.post(`${API}/proposals/${proposalId}/sign?token=${accessToken}`, {
          signature_data: `TYPED:${signerName}`, // Indicate typed signature
          signer_name: signerName,
          signature_date: signatureDate,
          accepted_terms: true
        });
      }
      
      // Generate customer link after signing
      if (proposalId && accessToken) {
        const baseUrl = window.location.origin;
        setCustomerLink(`${baseUrl}/proposal/${proposalId}?token=${accessToken}`);
      }
      
      setProposalSigned(true);
      toast.success("Proposal signed! Now send it to your customer.");
    } catch (e) {
      console.error("Error submitting signature:", e);
      toast.error("Failed to submit signature");
    } finally {
      setIsSaving(false);
    }
  };

  // ==================== NAVIGATION ====================

  const canProceed = () => {
    switch (currentStep) {
      case 0: // Customer
        return customerInfo.name && customerInfo.address && customerInfo.roofSquares > 0;
      case 1: // Package
        return !!selectedPackage;
      case 2: // Add-ons
        return true;
      case 3: // Financing
        return true; // Financing is optional
      case 4: // Review
        return true;
      case 5: // E-Sign - just needs typed name and acceptance
        return acceptedTerms && signerName.trim().length > 0;
      default:
        return false;
    }
  };

  const nextStep = () => {
    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  // ==================== RENDER ====================

  return (
    <div className="min-h-[500px] flex flex-col" data-testid="digital-proposal-wizard">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-heading font-bold text-lg">Digital Proposal</h2>
            <p className="text-xs text-zinc-500">for {customerInfo.name || "New Customer"}</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center gap-1 mb-6 overflow-x-auto pb-2">
        {WIZARD_STEPS.map((step, index) => (
          <div key={step.id} className="flex items-center">
            <button
              onClick={() => setCurrentStep(index)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                currentStep === index
                  ? "bg-firestone-orange text-white"
                  : currentStep > index
                  ? "bg-green-500/20 text-green-400"
                  : "bg-zinc-800 text-zinc-500"
              }`}
              data-testid={`step-${step.id}`}
            >
              {currentStep > index ? (
                <Check className="w-4 h-4" />
              ) : (
                <step.icon className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">{step.title}</span>
            </button>
            {index < WIZARD_STEPS.length - 1 && (
              <ChevronRight className="w-4 h-4 text-zinc-600 mx-1" />
            )}
          </div>
        ))}
      </div>

      {/* Step Content */}
      <div className="flex-1 overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {/* Step 0: Customer Information */}
            {currentStep === 0 && (
              <div className="space-y-4" data-testid="step-customer">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Customer Name *</label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <input
                        type="text"
                        value={customerInfo.name}
                        onChange={(e) => setCustomerInfo({ ...customerInfo, name: e.target.value })}
                        className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                        placeholder="John Smith"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Address *</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <input
                        type="text"
                        value={customerInfo.address}
                        onChange={(e) => setCustomerInfo({ ...customerInfo, address: e.target.value })}
                        className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                        placeholder="123 Main Street, City, OH"
                      />
                    </div>
                  </div>
                </div>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <input
                        type="email"
                        value={customerInfo.email}
                        onChange={(e) => setCustomerInfo({ ...customerInfo, email: e.target.value })}
                        className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                        placeholder="customer@email.com"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Phone</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <input
                        type="tel"
                        value={customerInfo.phone}
                        onChange={(e) => setCustomerInfo({ ...customerInfo, phone: e.target.value })}
                        className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                        placeholder="(330) 555-1234"
                      />
                    </div>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Roof Size (Squares) *</label>
                  <p className="text-xs text-zinc-500 mb-2">1 square = 100 sq ft</p>
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={customerInfo.roofSquares}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, roofSquares: parseInt(e.target.value) })}
                      className="flex-1 accent-firestone-orange"
                    />
                    <div className="w-24 px-4 py-2 bg-zinc-800 rounded-xl text-center font-bold">
                      {customerInfo.roofSquares} sq
                    </div>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">= {(customerInfo.roofSquares * 100).toLocaleString()} sq ft</p>
                </div>
                
                {/* Roof Pitch Selection */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Roof Pitch *</label>
                  <p className="text-xs text-zinc-500 mb-2">Steeper pitches require additional labor</p>
                  <div className="grid grid-cols-4 gap-2">
                    {ROOF_PITCH_OPTIONS.map(option => (
                      <button
                        key={option.pitch}
                        type="button"
                        onClick={() => setCustomerInfo({ ...customerInfo, roofPitch: option.pitch })}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          customerInfo.roofPitch === option.pitch
                            ? "bg-firestone-orange/20 border-firestone-orange text-white"
                            : "bg-zinc-800 border-zinc-700 text-zinc-400 hover:border-zinc-600"
                        }`}
                      >
                        <p className="font-bold text-sm">{option.pitch}</p>
                        <p className="text-xs mt-0.5">
                          {option.multiplier === 1 ? "Base" : `+${Math.round((option.multiplier - 1) * 100)}%`}
                        </p>
                      </button>
                    ))}
                  </div>
                  {customerInfo.roofPitch && (
                    <p className="text-xs text-firestone-orange mt-2">
                      {ROOF_PITCH_OPTIONS.find(p => p.pitch === customerInfo.roofPitch)?.label} - 
                      {" "}{Math.round((ROOF_PITCH_OPTIONS.find(p => p.pitch === customerInfo.roofPitch)?.multiplier - 1) * 100)}% labor adjustment
                    </p>
                  )}
                </div>
                
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Project Notes</label>
                  <textarea
                    value={customerInfo.projectNotes}
                    onChange={(e) => setCustomerInfo({ ...customerInfo, projectNotes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none resize-none"
                    placeholder="Any special requirements or notes..."
                  />
                </div>
              </div>
            )}

            {/* Step 1: Package Selection - Horizontal Comparison */}
            {currentStep === 1 && (
              <div className="space-y-4" data-testid="step-package">
                {/* Edit Mode Toggle */}
                <div className="flex items-center justify-between">
                  <p className="text-zinc-400 text-sm">Compare packages side-by-side. Click to select.</p>
                  <button
                    onClick={() => setIsEditingPackages(!isEditingPackages)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                      isEditingPackages 
                        ? "bg-firestone-orange text-white" 
                        : "bg-zinc-800 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {isEditingPackages ? <X className="w-4 h-4" /> : <Settings className="w-4 h-4" />}
                    {isEditingPackages ? "Done Editing" : "Edit Packages"}
                  </button>
                </div>

                {/* Package Headers */}
                <div className="grid grid-cols-4 gap-2">
                  <div className="p-2" /> {/* Empty cell for row labels */}
                  {["good", "better", "best"].map((tier) => {
                    const pkg = DEFAULT_PACKAGES[tier];
                    const isSelected = selectedPackage === tier;
                    return (
                      <button
                        key={tier}
                        onClick={() => !isEditingPackages && setSelectedPackage(tier)}
                        className={`p-3 rounded-xl text-center transition-all ${
                          isSelected 
                            ? `${pkg.bgColor} border-2 ${pkg.borderColor}` 
                            : "bg-zinc-800/50 border-2 border-zinc-700 hover:border-zinc-600"
                        } ${isEditingPackages ? "cursor-default" : "cursor-pointer"}`}
                      >
                        {pkg.recommended && (
                          <span className="inline-block px-2 py-0.5 bg-blue-500 text-white text-[10px] font-bold rounded-full mb-1">
                            ★ RECOMMENDED
                          </span>
                        )}
                        {isEditingPackages ? (
                          <input
                            type="text"
                            value={packageNames[tier]}
                            onChange={(e) => setPackageNames({ ...packageNames, [tier]: e.target.value })}
                            className="w-full text-center font-bold bg-transparent border-b border-zinc-600 focus:border-firestone-orange focus:outline-none"
                            onClick={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <h3 className="font-bold text-sm">{packageNames[tier]}</h3>
                        )}
                        <div className="flex items-center justify-center gap-1 mt-1">
                          {isEditingPackages ? (
                            <>
                              <span className="text-zinc-500">$</span>
                              <input
                                type="number"
                                value={packagePrices[tier]}
                                onChange={(e) => setPackagePrices({ ...packagePrices, [tier]: parseInt(e.target.value) || 0 })}
                                className="w-16 text-center font-bold text-lg bg-transparent border-b border-zinc-600 focus:border-firestone-orange focus:outline-none"
                                onClick={(e) => e.stopPropagation()}
                              />
                            </>
                          ) : (
                            <span className={`text-xl font-bold ${pkg.textColor}`}>${packagePrices[tier]}</span>
                          )}
                          <span className="text-xs text-zinc-500">/sq</span>
                        </div>
                        {/* Live Subtotal when editing - helpful for Insurance jobs */}
                        {isEditingPackages && customerInfo.roofSquares > 0 && (
                          <div className="mt-2 px-2 py-1 bg-green-500/20 rounded-lg">
                            <span className="text-xs text-zinc-400">Subtotal: </span>
                            <span className="text-sm font-bold text-green-400">
                              ${(packagePrices[tier] * customerInfo.roofSquares).toLocaleString()}
                            </span>
                          </div>
                        )}
                        {isSelected && !isEditingPackages && (
                          <div className="mt-2">
                            <Check className={`w-5 h-5 mx-auto ${pkg.textColor}`} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Package Rows - All Products Visible */}
                <div className="bg-zinc-900/50 rounded-xl overflow-hidden">
                  {packageRows.map((row, rowIndex) => (
                    <div 
                      key={row.id} 
                      className={`grid grid-cols-4 gap-2 p-2 ${rowIndex % 2 === 0 ? "bg-zinc-800/30" : ""}`}
                    >
                      {/* Row Label */}
                      <div className="flex items-center gap-2 p-2">
                        {isEditingPackages ? (
                          <div className="flex items-center gap-1 w-full">
                            <input
                              type="text"
                              value={row.label}
                              onChange={(e) => updatePackageRow(row.id, null, 'label', e.target.value)}
                              className="flex-1 px-2 py-1 text-sm font-medium bg-zinc-800 border border-zinc-700 rounded focus:border-firestone-orange focus:outline-none"
                            />
                            <button
                              onClick={() => removePackageRow(row.id)}
                              className="p-1 text-red-400 hover:bg-red-500/20 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm font-medium text-zinc-300">{row.label}</span>
                        )}
                      </div>

                      {/* Tier Cells */}
                      {["good", "better", "best"].map((tier) => {
                        const item = row[tier];
                        const isSelected = selectedPackage === tier;
                        const pkg = DEFAULT_PACKAGES[tier];
                        
                        return (
                          <div 
                            key={tier}
                            className={`p-2 rounded-lg transition-all ${
                              isSelected ? `${pkg.bgColor} border ${pkg.borderColor}` : ""
                            }`}
                          >
                            {isEditingPackages ? (
                              <div className="space-y-1">
                                <input
                                  type="text"
                                  value={item.product}
                                  onChange={(e) => updatePackageRow(row.id, tier, 'product', e.target.value)}
                                  className="w-full px-2 py-1 text-xs bg-zinc-800 border border-zinc-700 rounded focus:border-firestone-orange focus:outline-none"
                                />
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) => updatePackageRow(row.id, tier, 'description', e.target.value)}
                                  className="w-full px-2 py-0.5 text-[10px] text-zinc-500 bg-zinc-800/50 border border-zinc-700/50 rounded focus:border-firestone-orange focus:outline-none"
                                />
                                {tier !== "good" && (
                                  <label className="flex items-center gap-1 text-[10px] text-zinc-500 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={item.upgraded || false}
                                      onChange={(e) => updatePackageRow(row.id, tier, 'upgraded', e.target.checked)}
                                      className="w-3 h-3 rounded border-zinc-600 bg-zinc-800 text-firestone-orange focus:ring-0"
                                    />
                                    Mark as upgrade
                                  </label>
                                )}
                              </div>
                            ) : (
                              <>
                                <div className="flex items-start gap-1">
                                  {item.upgraded && (
                                    <ArrowUp className="w-3 h-3 text-green-400 shrink-0 mt-0.5" />
                                  )}
                                  <p className={`text-xs font-medium ${item.upgraded ? "text-green-400" : "text-white"}`}>
                                    {item.product}
                                  </p>
                                </div>
                                <p className="text-[10px] text-zinc-500 mt-0.5 leading-tight">
                                  {item.description}
                                </p>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}

                  {/* Add Row Button (Edit Mode) */}
                  {isEditingPackages && (
                    <button
                      onClick={addPackageRow}
                      className="w-full p-2 text-sm text-zinc-500 hover:text-white hover:bg-zinc-800 flex items-center justify-center gap-2 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add Item
                    </button>
                  )}
                </div>

                {/* Edit Mode Actions */}
                {isEditingPackages && (
                  <div className="flex items-center justify-between p-3 bg-zinc-800/50 rounded-xl">
                    <button
                      onClick={resetPackagesToDefault}
                      className="flex items-center gap-2 px-3 py-1.5 text-sm text-zinc-400 hover:text-white"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reset to Defaults
                    </button>
                    <button
                      onClick={savePackageTemplates}
                      className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                    >
                      <Save className="w-4 h-4" />
                      Save as Default Template
                    </button>
                  </div>
                )}

                {/* Price Summary */}
                <div className="grid grid-cols-4 gap-2 p-3 bg-zinc-800/50 rounded-xl">
                  <div className="p-2">
                    <span className="text-sm text-zinc-400">Estimated Total</span>
                    <p className="text-xs text-zinc-500">{customerInfo.roofSquares} squares</p>
                  </div>
                  {["good", "better", "best"].map((tier) => {
                    const total = packagePrices[tier] * customerInfo.roofSquares;
                    const isSelected = selectedPackage === tier;
                    const pkg = DEFAULT_PACKAGES[tier];
                    return (
                      <div 
                        key={tier} 
                        className={`p-2 rounded-lg text-center ${isSelected ? pkg.bgColor : ""}`}
                      >
                        <p className={`text-xl font-bold ${isSelected ? pkg.textColor : "text-zinc-400"}`}>
                          ${total.toLocaleString()}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 2: Add-Ons */}
            {currentStep === 2 && (
              <div className="space-y-4" data-testid="step-addons">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-zinc-400 text-sm">Add optional services and upgrades to your project.</p>
                  <button
                    onClick={() => setIsEditingAddons(!isEditingAddons)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-all ${
                      isEditingAddons 
                        ? "bg-red-500/20 text-red-400 border border-red-500/30" 
                        : "bg-zinc-800 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {isEditingAddons ? <X className="w-4 h-4" /> : <Settings className="w-4 h-4" />}
                    {isEditingAddons ? "Done Editing" : "Edit Add-ons"}
                  </button>
                </div>
                
                <div className="grid md:grid-cols-2 gap-3">
                  {customAddons.map((addon, index) => {
                    const IconComponent = getAddonIcon(addon.icon);
                    return (
                      <div
                        key={addon.id}
                        className={`p-4 rounded-xl border transition-all ${
                          addons[addon.id] > 0
                            ? "bg-firestone-orange/10 border-firestone-orange/50"
                            : "bg-zinc-800/50 border-zinc-700"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            addons[addon.id] > 0 ? "bg-firestone-orange" : "bg-zinc-700"
                          }`}>
                            <IconComponent className="w-5 h-5 text-white" />
                          </div>
                          
                          <div className="flex-1 min-w-0">
                            {isEditingAddons ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={addon.name}
                                  onChange={(e) => {
                                    const updated = [...customAddons];
                                    updated[index].name = e.target.value;
                                    setCustomAddons(updated);
                                  }}
                                  className="w-full px-2 py-1 bg-zinc-900 border border-zinc-600 rounded text-sm font-medium focus:border-firestone-orange focus:outline-none"
                                  placeholder="Name"
                                />
                                <input
                                  type="text"
                                  value={addon.description}
                                  onChange={(e) => {
                                    const updated = [...customAddons];
                                    updated[index].description = e.target.value;
                                    setCustomAddons(updated);
                                  }}
                                  className="w-full px-2 py-1 bg-zinc-900 border border-zinc-600 rounded text-xs focus:border-firestone-orange focus:outline-none"
                                  placeholder="Description"
                                />
                                <div className="flex gap-2">
                                  <div className="flex-1">
                                    <input
                                      type="number"
                                      value={addon.price}
                                      onChange={(e) => {
                                        const updated = [...customAddons];
                                        updated[index].price = parseFloat(e.target.value) || 0;
                                        setCustomAddons(updated);
                                      }}
                                      className="w-full px-2 py-1 bg-zinc-900 border border-zinc-600 rounded text-sm focus:border-firestone-orange focus:outline-none"
                                      placeholder="Price"
                                    />
                                  </div>
                                  <select
                                    value={addon.unit}
                                    onChange={(e) => {
                                      const updated = [...customAddons];
                                      updated[index].unit = e.target.value;
                                      setCustomAddons(updated);
                                    }}
                                    className="px-2 py-1 bg-zinc-900 border border-zinc-600 rounded text-xs focus:border-firestone-orange focus:outline-none"
                                  >
                                    <option value="each">each</option>
                                    <option value="per linear ft">per linear ft</option>
                                    <option value="per sq ft">per sq ft</option>
                                    <option value="flat">flat</option>
                                  </select>
                                </div>
                              </div>
                            ) : (
                              <>
                                <h4 className="font-medium text-sm">{addon.name}</h4>
                                <p className="text-xs text-zinc-500">{addon.description}</p>
                                <p className="text-sm font-bold text-firestone-orange mt-1">
                                  ${addon.price} {addon.unit}
                                </p>
                              </>
                            )}
                          </div>
                          
                          {isEditingAddons ? (
                            <button
                              onClick={() => removeAddon(addon.id)}
                              className="w-8 h-8 rounded-lg bg-red-500/20 hover:bg-red-500/30 flex items-center justify-center text-red-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setAddons({ ...addons, [addon.id]: Math.max(0, (addons[addon.id] || 0) - 1) })}
                                className="w-8 h-8 rounded-lg bg-zinc-700 hover:bg-zinc-600 flex items-center justify-center"
                                disabled={!addons[addon.id]}
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <span className="w-8 text-center font-bold">{addons[addon.id] || 0}</span>
                              <button
                                onClick={() => setAddons({ ...addons, [addon.id]: (addons[addon.id] || 0) + 1 })}
                                className="w-8 h-8 rounded-lg bg-zinc-700 hover:bg-zinc-600 flex items-center justify-center"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Edit Add-ons Actions */}
                {isEditingAddons && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      onClick={addNewAddon}
                      className="flex items-center gap-2 px-4 py-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 text-sm"
                    >
                      <Plus className="w-4 h-4" />
                      Add New Item
                    </button>
                    <button
                      onClick={saveCustomAddons}
                      className="flex items-center gap-2 px-4 py-2 bg-firestone-orange text-white rounded-lg hover:bg-firestone-orange/80 text-sm"
                    >
                      <Save className="w-4 h-4" />
                      Save as Default
                    </button>
                    <button
                      onClick={resetAddonsToDefault}
                      className="flex items-center gap-2 px-4 py-2 bg-zinc-700 text-zinc-300 rounded-lg hover:bg-zinc-600 text-sm"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Reset to Default
                    </button>
                  </div>
                )}
                
                {/* Add-ons Summary */}
                {pricing.addonsTotal > 0 && (
                  <div className="p-4 bg-zinc-800/50 rounded-xl">
                    <div className="flex justify-between items-center">
                      <span className="text-zinc-400">Add-ons Total</span>
                      <span className="text-xl font-bold text-firestone-orange">
                        +${pricing.addonsTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Financing Options */}
            {currentStep === 3 && (
              <div className="space-y-4" data-testid="step-financing">
                <FinancingCalculator
                  projectTotal={pricing.total}
                  selectedPlans={selectedFinancingPlans}
                  onPlansChange={setSelectedFinancingPlans}
                  downPayment={downPayment}
                  onDownPaymentChange={setDownPayment}
                  maxSelections={3}
                />
              </div>
            )}

            {/* Step 4: Review & PDF Preview */}
            {currentStep === 4 && (
              <div className="space-y-4" data-testid="step-review">
                {/* PDF Preview Section */}
                <div className="bg-zinc-800/50 rounded-xl p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="font-medium text-sm flex items-center gap-2">
                      <FileImage className="w-4 h-4 text-firestone-orange" />
                      PDF Preview
                      <span className="text-xs text-zinc-500 font-normal ml-2">This is what your customer will receive</span>
                    </h4>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowPdfPreview(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-xs font-medium"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        Fullscreen
                      </button>
                      <button
                        onClick={downloadPDF}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg text-xs font-medium"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </div>
                  </div>
                  
                  {/* Embedded PDF Preview */}
                  <div className="relative bg-zinc-900 rounded-lg overflow-hidden border border-zinc-700" style={{ height: "650px" }}>
                    {pdfPreviewUrl ? (
                      <iframe
                        src={`${pdfPreviewUrl}#view=FitH&toolbar=1&navpanes=1`}
                        className="w-full h-full"
                        title="Proposal PDF Preview"
                        style={{ minHeight: "100%" }}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-zinc-500">
                        <Loader2 className="w-6 h-6 animate-spin mr-2" />
                        Generating preview...
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Summary Cards */}
                <div className="grid md:grid-cols-3 gap-3">
                  {/* Customer */}
                  <div className="bg-zinc-800/50 rounded-xl p-3">
                    <h5 className="text-xs text-zinc-500 mb-1 flex items-center gap-1">
                      <User className="w-3 h-3" /> Customer
                    </h5>
                    <p className="font-medium text-sm truncate">{customerInfo.name}</p>
                    <p className="text-xs text-zinc-400 truncate">{customerInfo.address}</p>
                  </div>
                  
                  {/* Package */}
                  <div className="bg-zinc-800/50 rounded-xl p-3">
                    <h5 className="text-xs text-zinc-500 mb-1 flex items-center gap-1">
                      <Package className="w-3 h-3" /> Package
                    </h5>
                    <p className="font-medium text-sm">{PACKAGE_TIERS[selectedPackage].name}</p>
                    <p className="text-xs text-zinc-400">{customerInfo.roofSquares} sq @ {customerInfo.roofPitch}</p>
                  </div>
                  
                  {/* Total */}
                  <div className="bg-firestone-orange/10 border border-firestone-orange/30 rounded-xl p-3">
                    <h5 className="text-xs text-firestone-orange/70 mb-1 flex items-center gap-1">
                      <DollarSign className="w-3 h-3" /> Total Investment
                    </h5>
                    <p className="font-bold text-xl text-firestone-orange">${pricing.total.toLocaleString()}</p>
                  </div>
                </div>
                
                {/* Actions */}
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => saveProposal("draft")}
                    disabled={isSaving}
                    className="flex items-center gap-2 px-4 py-2.5 bg-zinc-700 hover:bg-zinc-600 rounded-xl font-medium disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Draft
                  </button>
                </div>
              </div>
            )}

            {/* Fullscreen PDF Preview Modal */}
            <AnimatePresence>
              {showPdfPreview && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black/95 z-[60] flex flex-col"
                >
                  {/* Modal Header */}
                  <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                    <div className="flex items-center gap-3">
                      <FileImage className="w-5 h-5 text-firestone-orange" />
                      <div>
                        <h3 className="font-medium">Proposal Preview</h3>
                        <p className="text-xs text-zinc-500">Firestone_Proposal_{customerInfo.name.replace(/\s+/g, "_")}.pdf</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={downloadPDF}
                        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg text-sm font-medium"
                      >
                        <Download className="w-4 h-4" />
                        Download PDF
                      </button>
                      <button
                        onClick={() => setShowPdfPreview(false)}
                        className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  
                  {/* PDF Viewer */}
                  <div className="flex-1 p-4 overflow-auto">
                    {pdfPreviewUrl ? (
                      <iframe
                        src={`${pdfPreviewUrl}#view=FitH&toolbar=1&navpanes=1&scrollbar=1`}
                        className="w-full h-full rounded-lg bg-white"
                        title="Proposal PDF Preview Fullscreen"
                        style={{ minHeight: "calc(100vh - 120px)" }}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-zinc-500">
                        <Loader2 className="w-8 h-8 animate-spin mr-3" />
                        Generating preview...
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Step 5: E-Signature (Typed) */}
            {currentStep === 5 && (
              <div className="space-y-6" data-testid="step-signature">
                {/* Scope of Work Summary */}
                <div className="bg-zinc-800/50 rounded-xl p-4">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-firestone-orange" />
                    Scope of Work Summary
                  </h4>
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-zinc-500">Package</p>
                      <p className="font-medium">{PACKAGE_TIERS[selectedPackage].name}</p>
                      <p className="text-zinc-400 text-xs">{PACKAGE_TIERS[selectedPackage].shingleType}</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Roof Size</p>
                      <p className="font-medium">{customerInfo.roofSquares} squares ({(customerInfo.roofSquares * 100).toLocaleString()} sq ft)</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Warranty</p>
                      <p className="font-medium">{PACKAGE_TIERS[selectedPackage].warranty}</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Total Investment</p>
                      <p className="font-bold text-firestone-orange text-lg">${pricing.total.toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                {/* Financing Options Summary */}
                {selectedFinancingPlans.length > 0 && (
                  <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/30 rounded-xl p-4">
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-green-400" />
                      Selected Financing Options
                    </h4>
                    <div className="space-y-3">
                      {selectedFinancingPlans.map((plan, idx) => {
                        const financeAmount = pricing.total - downPayment;
                        const monthlyPayment = financeAmount * plan.paymentFactor;
                        return (
                          <div key={plan.id} className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                            <div className="flex items-center gap-3">
                              <span className="w-6 h-6 rounded-full bg-green-500/20 text-green-400 text-sm font-bold flex items-center justify-center">
                                {idx + 1}
                              </span>
                              <div>
                                <p className="font-medium text-white">{plan.termLabel}</p>
                                <p className="text-xs text-zinc-500">{plan.apr}% APR • {plan.categoryName}</p>
                              </div>
                            </div>
                            <p className="text-lg font-bold text-green-400">${monthlyPayment.toFixed(0)}/mo</p>
                          </div>
                        );
                      })}
                      {downPayment > 0 && (
                        <div className="flex justify-between text-sm pt-2 border-t border-zinc-700">
                          <span className="text-zinc-400">Down Payment</span>
                          <span className="text-white font-medium">${downPayment.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Terms & Conditions */}
                <div className="bg-zinc-800/50 rounded-xl p-4">
                  <h4 className="font-medium mb-3">Terms & Conditions</h4>
                  <div className="h-40 overflow-y-auto text-xs text-zinc-400 bg-zinc-900 rounded-lg p-3 mb-4">
                    <p className="mb-2"><strong>ROOFING CONTRACT TERMS AND CONDITIONS</strong></p>
                    <p className="mb-2">1. SCOPE OF WORK: Contractor agrees to perform the roofing work as described in this proposal, including removal of existing roofing materials, installation of new roofing system as specified, and cleanup of work area.</p>
                    <p className="mb-2">2. MATERIALS: All materials will be as specified in the selected package unless otherwise agreed in writing. Material substitutions require written approval.</p>
                    <p className="mb-2">3. WARRANTY: Workmanship warranty as specified in selected package. Manufacturer warranties apply to materials and will be registered upon completion.</p>
                    <p className="mb-2">4. PAYMENT TERMS: 50% deposit due upon signing. Balance due upon completion and final inspection approval.</p>
                    <p className="mb-2">5. PERMITS: Contractor will obtain all necessary permits. Permit costs included in price. Customer responsible for HOA approvals if applicable.</p>
                    <p className="mb-2">6. TIMELINE: Work to begin within 2-4 weeks of signed contract, weather permitting. Typical installation: 1-3 days depending on roof size.</p>
                    <p className="mb-2">7. INSURANCE: Contractor maintains full liability and workers compensation insurance. Certificates available upon request.</p>
                    <p className="mb-2">8. CHANGE ORDERS: Any changes to scope must be agreed in writing and may affect pricing and timeline.</p>
                    <p className="mb-2">9. CANCELLATION: Customer may cancel within 3 business days of signing for full refund of deposit.</p>
                    <p>10. ACCEPTANCE: By signing below, customer accepts all terms and authorizes work to proceed as described.</p>
                  </div>
                </div>

                {/* Agreement Checkbox */}
                <label className="flex items-start gap-3 cursor-pointer p-4 bg-zinc-800/30 rounded-xl border border-zinc-700 hover:border-zinc-600 transition-colors">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 w-5 h-5 rounded border-zinc-600 bg-zinc-800 text-firestone-orange focus:ring-firestone-orange focus:ring-offset-0"
                  />
                  <span className="text-sm">
                    <strong>I agree to the scope of work and terms outlined in this proposal.</strong>
                    <br />
                    <span className="text-zinc-400">By checking this box, I acknowledge that I have reviewed and understand all terms and conditions.</span>
                  </span>
                </label>

                {/* Signature Fields */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-400 mb-2">Type Your Full Name to Sign *</label>
                    <input
                      type="text"
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none text-lg"
                      placeholder="John Smith"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-2">Date *</label>
                    <input
                      type="date"
                      value={signatureDate}
                      onChange={(e) => setSignatureDate(e.target.value)}
                      className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                </div>

                {/* Live Signature Preview */}
                <div className="bg-zinc-900 rounded-xl p-6 border border-zinc-700">
                  <p className="text-xs text-zinc-500 mb-3 uppercase tracking-wider">Signature Preview</p>
                  <div className="min-h-[60px] flex flex-col justify-center">
                    {signerName.trim() ? (
                      <>
                        <p 
                          className="text-3xl text-firestone-orange"
                          style={{ 
                            fontFamily: "'Brush Script MT', 'Segoe Script', 'Bradley Hand', cursive",
                            fontStyle: "italic"
                          }}
                        >
                          {signerName}
                        </p>
                        <div className="w-64 h-px bg-zinc-600 mt-1" />
                        <p className="text-xs text-zinc-500 mt-2">
                          Electronically signed on {new Date(signatureDate).toLocaleDateString('en-US', { 
                            weekday: 'long', 
                            year: 'numeric', 
                            month: 'long', 
                            day: 'numeric' 
                          })}
                        </p>
                      </>
                    ) : (
                      <p className="text-zinc-600 italic">Type your name above to see signature preview</p>
                    )}
                  </div>
                </div>

                {/* Final Summary */}
                <div className="p-4 bg-gradient-to-r from-firestone-orange/20 to-firestone-amber/20 border border-firestone-orange/30 rounded-xl">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle className={`w-6 h-6 ${acceptedTerms && signerName.trim() ? "text-green-400" : "text-zinc-600"}`} />
                      <div>
                        <p className="font-medium">Total: ${pricing.total.toLocaleString()}</p>
                        <p className="text-sm text-zinc-400">Deposit due upon signing: ${(pricing.total * 0.5).toLocaleString()} (50%)</p>
                      </div>
                    </div>
                    {acceptedTerms && signerName.trim() && !proposalSigned && (
                      <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-xs font-medium">
                        Ready to Sign
                      </span>
                    )}
                  </div>
                </div>

                {/* SEND TO CUSTOMER SECTION - Shows after signing */}
                {proposalSigned && customerLink && (
                  <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/30 rounded-xl p-4 mt-4">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle className="w-5 h-5 text-green-400" />
                      <h4 className="font-semibold text-green-400">Proposal Signed! Send to Customer</h4>
                    </div>
                    
                    <div className="space-y-3">
                      {/* Customer Link Display */}
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2.5 text-sm text-zinc-300 truncate">
                          <Link className="w-4 h-4 inline mr-2 text-zinc-500" />
                          {customerLink}
                        </div>
                        <button
                          onClick={copyCustomerLink}
                          data-testid="copy-customer-link"
                          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all ${
                            linkCopied 
                              ? 'bg-green-500 text-white' 
                              : 'bg-zinc-700 hover:bg-zinc-600 text-white'
                          }`}
                        >
                          {linkCopied ? (
                            <>
                              <Check className="w-4 h-4" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex flex-wrap gap-2">
                        {customerInfo.email && (
                          <button
                            onClick={sendProposalEmail}
                            disabled={isSendingEmail}
                            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-green-500/30 disabled:opacity-50"
                          >
                            {isSendingEmail ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Mail className="w-4 h-4" />
                            )}
                            Email to {customerInfo.email}
                          </button>
                        )}
                        <a
                          href={customerLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-700 hover:bg-zinc-600 text-white rounded-xl font-medium"
                        >
                          <ExternalLink className="w-4 h-4" />
                          Preview Link
                        </a>
                        <button
                          onClick={() => {
                            onRefresh?.();
                            onClose?.();
                          }}
                          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-700 hover:bg-zinc-600 text-white rounded-xl font-medium"
                        >
                          Done
                        </button>
                      </div>
                      
                      <p className="text-xs text-zinc-500">
                        Share this link with your customer. They can view the proposal, select their package, sign electronically, and pay the deposit online.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between pt-4 mt-4 border-t border-zinc-800">
        <button
          onClick={currentStep === 0 ? onClose : prevStep}
          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium"
        >
          <ChevronLeft className="w-4 h-4" />
          {currentStep === 0 ? "Cancel" : "Back"}
        </button>
        
        {/* Price Display */}
        <div className="text-center hidden sm:block">
          <p className="text-xs text-zinc-500">Total</p>
          <p className="text-xl font-bold text-firestone-orange">${pricing.total.toLocaleString()}</p>
        </div>
        
        {proposalSigned ? (
          <button
            onClick={() => {
              onRefresh?.();
              onClose?.();
            }}
            className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-medium"
          >
            <CheckCircle className="w-4 h-4" />
            Done
          </button>
        ) : currentStep < 5 ? (
          <button
            onClick={nextStep}
            disabled={!canProceed()}
            className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {currentStep === 4 ? (
              <>
                <PenTool className="w-4 h-4" />
                Continue to Sign
              </>
            ) : (
              <>
                Continue
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        ) : (
          <button
            onClick={submitSignature}
            disabled={!canProceed() || isSaving}
            className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <PenTool className="w-4 h-4" />
            )}
            Sign & Submit
          </button>
        )}
      </div>
    </div>
  );
};

export default DigitalProposalWizard;
