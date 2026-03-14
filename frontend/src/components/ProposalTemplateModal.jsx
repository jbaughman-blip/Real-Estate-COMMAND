import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, FileText, Award, Shield, ChevronRight, Check, Home,
  Download, Send, Plus, Minus, Edit2, Package, DollarSign, ClipboardList
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import SignatureCanvas from "react-signature-canvas";

// Default scope of work items for each tier
const defaultScopeOfWork = {
  good: {
    tearOff: "Complete tear-off of existing roofing material down to decking",
    deckingInspection: "Visual inspection of roof decking; repair of damaged/rotted sections (up to 2 sheets included)",
    iceWaterShield: "Ice & water shield along eaves (6 feet from edge)",
    underlayment: "GAF FeltBuster synthetic underlayment - full coverage",
    dripEdge: "New aluminum drip edge on all eaves and rakes",
    shingleType: "GAF Timberline HDZ Architectural Shingles",
    shingleColor: "To be selected by homeowner from GAF color options",
    ridgeCap: "GAF TimberTex ridge cap shingles",
    pipeBoots: "Standard neoprene pipe boot flashing (up to 5 included)",
    flashing: "Re-use existing step flashing and counter flashing where possible",
    ventilation: "Existing ridge vent inspection and repair as needed",
    cleanup: "Daily cleanup of work area; magnetic nail sweep of property",
    dumpster: "20-yard dumpster for debris removal",
    warranty: "10-Year Workmanship Warranty + GAF 25-Year System Plus Limited Warranty",
    startWindow: "Work to begin within 2-4 weeks of signed contract, weather permitting",
    additionalNotes: ""
  },
  better: {
    tearOff: "Complete tear-off of existing roofing material down to decking",
    deckingInspection: "Full inspection of roof decking; repair of damaged/rotted sections (up to 4 sheets included)",
    iceWaterShield: "Ice & water shield along eaves (6 feet from edge), valleys, and around all penetrations",
    underlayment: "GAF FeltBuster synthetic underlayment - full coverage",
    dripEdge: "New aluminum drip edge on all eaves and rakes",
    shingleType: "GAF Timberline UHDZ Architectural Shingles (Ultra HD)",
    shingleColor: "To be selected by homeowner from GAF color options",
    ridgeCap: "GAF TimberTex ridge cap shingles with enhanced profile",
    pipeBoots: "Premium lead pipe boot flashing - all penetrations",
    flashing: "New step flashing and counter flashing at all wall connections",
    ventilation: "New GAF Cobra ridge vent system for improved attic ventilation",
    cleanup: "Daily cleanup of work area; magnetic nail sweep; landscaping protection",
    dumpster: "30-yard dumpster for debris removal",
    warranty: "25-Year Workmanship Warranty + GAF 50-Year System Plus Limited Warranty",
    startWindow: "Work to begin within 1-3 weeks of signed contract, weather permitting",
    additionalNotes: ""
  },
  best: {
    tearOff: "Complete tear-off of existing roofing material down to decking",
    deckingInspection: "Comprehensive inspection of roof decking; all necessary repairs included (unlimited sheets)",
    iceWaterShield: "Full roof deck ice & water shield coverage (WeatherWatch or StormGuard)",
    underlayment: "GAF Tiger Paw premium synthetic underlayment - full coverage",
    dripEdge: "Premium aluminum drip edge with enhanced protection on all edges",
    shingleType: "GAF Camelot II Designer Shingles (Luxury Profile)",
    shingleColor: "To be selected by homeowner from GAF designer color options",
    ridgeCap: "GAF TimberCrest designer ridge cap shingles",
    pipeBoots: "Premium lead pipe boots with lifetime warranty - all penetrations",
    flashing: "Complete new flashing system - step, counter, valley, and apron flashing",
    ventilation: "Complete attic ventilation system - intake and exhaust balanced for optimal airflow",
    cleanup: "Daily cleanup; landscaping protection; power wash of driveway/walkways after completion",
    dumpster: "30-yard dumpster with extended rental for thorough cleanup",
    warranty: "LIFETIME Workmanship Warranty + GAF Golden Pledge® Limited Warranty",
    startWindow: "Priority scheduling - work to begin within 1-2 weeks of signed contract",
    additionalNotes: "Includes 2 years of annual maintenance inspections at no additional cost"
  }
};

// Scope item labels for display
const scopeLabels = {
  tearOff: "Tear-Off",
  deckingInspection: "Decking Inspection & Repair",
  iceWaterShield: "Ice & Water Shield",
  underlayment: "Synthetic Underlayment",
  dripEdge: "Drip Edge",
  shingleType: "Shingle Type & Brand",
  shingleColor: "Shingle Color",
  ridgeCap: "Ridge Cap",
  pipeBoots: "Pipe Boots",
  flashing: "Flashing",
  ventilation: "Ventilation",
  cleanup: "Cleanup",
  dumpster: "Dumpster/Debris Removal",
  warranty: "Warranty Details",
  startWindow: "Start Window",
  additionalNotes: "Additional Notes"
};

// Package options
const packageOptions = [
  {
    id: "good",
    name: "Good",
    tagline: "Quality Protection",
    pricePerSq: 350,
    shingle: "GAF Timberline HDZ",
    warranty: "10-Year Workmanship + 25-Year Shingle",
    color: "from-zinc-600 to-zinc-700"
  },
  {
    id: "better",
    name: "Better",
    tagline: "Enhanced Protection",
    pricePerSq: 450,
    shingle: "GAF Timberline UHDZ",
    warranty: "25-Year Workmanship + 50-Year Shingle",
    popular: true,
    color: "from-firestone-orange to-firestone-amber"
  },
  {
    id: "best",
    name: "Best",
    tagline: "The Cadillac",
    pricePerSq: 600,
    shingle: "GAF Camelot II",
    warranty: "Lifetime Workmanship + Lifetime Shingle + Silver Pledge INCLUDED",
    color: "from-yellow-500 to-amber-600"
  }
];

// Upgrade add-ons
const upgradeAddons = [
  { id: "gutters", name: "Gutters", description: "6\" seamless aluminum gutters", pricePerLf: 12, unit: "LF" },
  { id: "gutter-guards", name: "Gutter Guards", description: "LeafFilter-style guards", pricePerLf: 18, unit: "LF" },
  { id: "skylight", name: "Skylight Replacement", description: "Velux deck-mount skylight", price: 1200, fixed: true },
];

// Roof pitch options with labor multipliers and visual angles
const roofPitchOptions = [
  { pitch: "3/12", label: "3/12", angle: 14, multiplier: 1.00, category: "Low", description: "Flat/Low slope" },
  { pitch: "4/12", label: "4/12", angle: 18, multiplier: 1.00, category: "Low", description: "Low slope - walkable" },
  { pitch: "5/12", label: "5/12", angle: 23, multiplier: 1.05, category: "Medium", description: "Medium slope - walkable" },
  { pitch: "6/12", label: "6/12", angle: 27, multiplier: 1.10, category: "Medium", description: "Standard residential" },
  { pitch: "7/12", label: "7/12", angle: 30, multiplier: 1.15, category: "Medium", description: "Standard residential" },
  { pitch: "8/12", label: "8/12", angle: 34, multiplier: 1.20, category: "Steep", description: "Steep - safety equipment needed" },
  { pitch: "9/12", label: "9/12", angle: 37, multiplier: 1.30, category: "Steep", description: "Steep slope" },
  { pitch: "10/12", label: "10/12", angle: 40, multiplier: 1.40, category: "Steep", description: "Very steep" },
  { pitch: "11/12", label: "11/12", angle: 43, multiplier: 1.50, category: "Very Steep", description: "Very steep - difficult access" },
  { pitch: "12/12", label: "12/12", angle: 45, multiplier: 1.60, category: "Very Steep", description: "45° angle - maximum difficulty" },
  { pitch: "14/12", label: "14/12", angle: 49, multiplier: 1.75, category: "Extreme", description: "Extremely steep" },
  { pitch: "16/12", label: "16/12", angle: 53, multiplier: 2.00, category: "Extreme", description: "Mansard/specialty roof" },
];

// Visual Roof Pitch Component
const RoofPitchVisual = ({ pitch, isSelected }) => {
  const pitchData = roofPitchOptions.find(p => p.pitch === pitch) || roofPitchOptions[3];
  const angle = pitchData.angle;
  
  return (
    <div className="relative w-full h-16">
      {/* Base line */}
      <div className="absolute bottom-2 left-0 right-0 h-0.5 bg-zinc-600" />
      
      {/* Roof angle line */}
      <svg 
        viewBox="0 0 100 60" 
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="xMidYMax meet"
      >
        {/* House base */}
        <rect x="20" y="45" width="60" height="10" fill={isSelected ? "#f97316" : "#3f3f46"} opacity="0.5" />
        
        {/* Roof */}
        <polygon 
          points={`15,45 50,${45 - Math.tan(angle * Math.PI / 180) * 35} 85,45`}
          fill={isSelected ? "#f97316" : "#52525b"}
          stroke={isSelected ? "#fb923c" : "#71717a"}
          strokeWidth="1"
        />
        
        {/* Pitch indicator */}
        <text x="50" y="20" textAnchor="middle" fill={isSelected ? "#fff" : "#a1a1aa"} fontSize="10" fontWeight="bold">
          {pitch}
        </text>
      </svg>
    </div>
  );
};

const ProposalTemplateModal = ({ isOpen, onClose, contact, API, currentUser }) => {
  const [step, setStep] = useState(1);
  const [selectedPackage, setSelectedPackage] = useState("better");
  const [roofSize, setRoofSize] = useState(25);
  const [roofPitch, setRoofPitch] = useState("6/12");
  const [scopeOfWork, setScopeOfWork] = useState(defaultScopeOfWork.better);
  const [editingScope, setEditingScope] = useState(null);
  const [addons, setAddons] = useState({});
  const [addonQuantities, setAddonQuantities] = useState({ gutters: 150, "gutter-guards": 150 });
  const [customerName, setCustomerName] = useState(contact?.name || "");
  const [signature, setSignature] = useState(null);
  const [signatureType, setSignatureType] = useState("draw");
  const [typedSignature, setTypedSignature] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const sigCanvas = useRef(null);

  useEffect(() => {
    if (contact?.name) {
      setCustomerName(contact.name);
    }
  }, [contact]);

  // Update scope of work when package changes
  useEffect(() => {
    setScopeOfWork({ ...defaultScopeOfWork[selectedPackage] });
  }, [selectedPackage]);

  const selectedPkg = packageOptions.find(p => p.id === selectedPackage);
  const selectedPitchData = roofPitchOptions.find(p => p.pitch === roofPitch) || roofPitchOptions[3];
  
  const calculateTotal = () => {
    // Base price per square
    let baseTotal = selectedPkg.pricePerSq * roofSize;
    
    // Apply pitch multiplier for labor costs
    const pitchAdjustedTotal = baseTotal * selectedPitchData.multiplier;
    
    // Add addon costs
    let addonTotal = 0;
    Object.entries(addons).forEach(([addonId, enabled]) => {
      if (enabled) {
        const addon = upgradeAddons.find(a => a.id === addonId);
        if (addon) {
          if (addon.fixed) {
            addonTotal += addon.price;
          } else {
            addonTotal += addon.pricePerLf * (addonQuantities[addonId] || 0);
          }
        }
      }
    });
    
    return pitchAdjustedTotal + addonTotal;
  };
  
  const getBasePriceBeforePitch = () => {
    return selectedPkg.pricePerSq * roofSize;
  };
  
  const getPitchUpcharge = () => {
    const base = selectedPkg.pricePerSq * roofSize;
    return (base * selectedPitchData.multiplier) - base;
  };

  const clearSignature = () => {
    if (sigCanvas.current) {
      sigCanvas.current.clear();
    }
    setSignature(null);
    setTypedSignature("");
  };

  const updateScopeItem = (key, value) => {
    setScopeOfWork(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    const sig = signatureType === "draw" 
      ? sigCanvas.current?.toDataURL() 
      : typedSignature;
    
    if (!sig || (signatureType === "type" && !typedSignature)) {
      toast.error("Please provide a signature");
      return;
    }

    setIsSubmitting(true);
    try {
      await axios.post(`${API}/proposals`, {
        contact_id: contact.id,
        rep_id: currentUser.id,
        customer_name: customerName,
        package_type: selectedPackage,
        roof_size: roofSize,
        roof_pitch: roofPitch,
        pitch_multiplier: selectedPitchData.multiplier,
        scope_of_work: scopeOfWork,
        addons: Object.entries(addons).filter(([_, v]) => v).map(([k]) => k),
        addon_quantities: addonQuantities,
        subtotal: calculateTotal(),
        tax: calculateTotal() * 0.07,
        total: calculateTotal() * 1.07,
        signature_data: sig,
        signature_type: signatureType,
        status: "signed",
        signed_at: new Date().toISOString(),
      });

      toast.success("Proposal signed and saved!");
      onClose();
    } catch (e) {
      console.error("Error saving proposal:", e);
      toast.error("Failed to save proposal");
    }
    setIsSubmitting(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-zinc-900 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-lg">Create Proposal</h2>
              <p className="text-xs text-zinc-500">Step {step} of 5</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="flex gap-1 p-4 pb-0">
          {[1, 2, 3, 4, 5].map((s) => (
            <div
              key={s}
              className={`flex-1 h-1 rounded-full ${
                s <= step ? "bg-firestone-orange" : "bg-zinc-800"
              }`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Step 1: Cover Page / Customer Info */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center mb-8">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center mx-auto mb-4">
                  <Home className="w-10 h-10 text-white" />
                </div>
                <h3 className="font-heading text-2xl font-bold">FIRESTONE</h3>
                <p className="text-zinc-500">RESTORATIONS</p>
              </div>

              <div className="bg-zinc-800/50 rounded-xl p-6">
                <h4 className="font-heading font-semibold mb-4">Customer Information</h4>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="text-xs text-zinc-500 block mb-1">Customer Name</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-lg"
                      data-testid="proposal-customer-name"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="text-xs text-zinc-500 block mb-1">Property Address</label>
                    <input
                      type="text"
                      value={`${contact?.address || ""}, ${contact?.city || ""}, ${contact?.state || "OH"} ${contact?.zip_code || ""}`}
                      readOnly
                      className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-700 rounded-lg text-zinc-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Roof Size (Squares)</label>
                    <input
                      type="number"
                      value={roofSize}
                      onChange={(e) => setRoofSize(parseInt(e.target.value) || 0)}
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-lg"
                      data-testid="proposal-roof-size"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Date</label>
                    <input
                      type="text"
                      value={new Date().toLocaleDateString()}
                      readOnly
                      className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-700 rounded-lg text-zinc-400"
                    />
                  </div>
                </div>
              </div>

              {/* Roof Pitch Selector */}
              <div className="bg-zinc-800/50 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="font-heading font-semibold">Roof Pitch</h4>
                    <p className="text-xs text-zinc-500">Steeper roofs require additional labor and safety equipment</p>
                  </div>
                  <div className="text-right">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      selectedPitchData.category === "Low" ? "bg-green-500/20 text-green-400" :
                      selectedPitchData.category === "Medium" ? "bg-blue-500/20 text-blue-400" :
                      selectedPitchData.category === "Steep" ? "bg-yellow-500/20 text-yellow-400" :
                      selectedPitchData.category === "Very Steep" ? "bg-orange-500/20 text-orange-400" :
                      "bg-red-500/20 text-red-400"
                    }`}>
                      {selectedPitchData.category}
                    </span>
                  </div>
                </div>

                {/* Visual Pitch Display */}
                <div className="mb-4 p-4 bg-zinc-900 rounded-xl">
                  <div className="flex items-center justify-center gap-6">
                    <div className="text-center">
                      <RoofPitchVisual pitch={roofPitch} isSelected={true} />
                      <p className="text-2xl font-bold text-firestone-orange mt-2">{roofPitch}</p>
                      <p className="text-xs text-zinc-500">{selectedPitchData.angle}° angle</p>
                    </div>
                    <div className="text-left">
                      <p className="text-sm text-zinc-400">{selectedPitchData.description}</p>
                      {selectedPitchData.multiplier > 1 && (
                        <p className="text-sm text-yellow-400 mt-1">
                          +{((selectedPitchData.multiplier - 1) * 100).toFixed(0)}% labor adjustment
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Pitch Selector Grid */}
                <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                  {roofPitchOptions.map((pitch) => (
                    <button
                      key={pitch.pitch}
                      onClick={() => setRoofPitch(pitch.pitch)}
                      className={`p-3 rounded-lg border transition-all ${
                        roofPitch === pitch.pitch
                          ? "bg-firestone-orange/20 border-firestone-orange text-white"
                          : "bg-zinc-900/50 border-zinc-700 hover:border-zinc-500 text-zinc-400"
                      }`}
                      data-testid={`pitch-${pitch.pitch.replace("/", "-")}`}
                    >
                      <div className="text-center">
                        <p className="font-bold text-sm">{pitch.label}</p>
                        <p className="text-xs opacity-70">{pitch.angle}°</p>
                      </div>
                    </button>
                  ))}
                </div>

                {/* Pitch Impact on Price Preview */}
                {selectedPitchData.multiplier > 1 && (
                  <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                    <p className="text-sm text-yellow-400">
                      <strong>Pitch Adjustment:</strong> A {roofPitch} pitch adds approximately{" "}
                      <strong>${(getBasePriceBeforePitch() * (selectedPitchData.multiplier - 1)).toLocaleString()}</strong> to the base price for additional labor and safety requirements.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2: Package Selection */}
          {step === 2 && (
            <div className="space-y-6">
              <h3 className="font-heading text-xl font-bold text-center">Select Your Package</h3>
              <div className="grid md:grid-cols-3 gap-4">
                {packageOptions.map((pkg) => (
                  <button
                    key={pkg.id}
                    onClick={() => setSelectedPackage(pkg.id)}
                    className={`relative text-left p-5 rounded-xl transition-all ${
                      selectedPackage === pkg.id
                        ? "bg-gradient-to-br " + pkg.color + " ring-2 ring-white/20"
                        : "bg-zinc-800/50 hover:bg-zinc-800"
                    }`}
                    data-testid={`package-${pkg.id}`}
                  >
                    {pkg.popular && (
                      <span className="absolute -top-2 left-4 px-2 py-0.5 bg-white text-black text-xs rounded-full">
                        MOST POPULAR
                      </span>
                    )}
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-heading font-bold text-lg">{pkg.name}</h4>
                      {selectedPackage === pkg.id && (
                        <Check className="w-5 h-5" />
                      )}
                    </div>
                    <p className="text-xs text-zinc-300/70 mb-3">{pkg.tagline}</p>
                    <p className="text-2xl font-bold mb-1">${pkg.pricePerSq}</p>
                    <p className="text-xs text-zinc-400">per square</p>
                    <div className="mt-4 pt-4 border-t border-white/10">
                      <p className="text-xs text-zinc-300 mb-2">
                        <Award className="w-3 h-3 inline mr-1" />
                        {pkg.shingle}
                      </p>
                      <p className="text-xs text-zinc-400">{pkg.warranty}</p>
                    </div>
                  </button>
                ))}
              </div>

              {/* Quick Comparison */}
              <div className="bg-zinc-800/30 rounded-xl p-4">
                <p className="text-sm text-center text-zinc-400">
                  <strong className="text-white">{selectedPkg?.name}</strong> selected • 
                  ${(selectedPkg?.pricePerSq * roofSize).toLocaleString()} for {roofSize} squares
                </p>
              </div>
            </div>
          )}

          {/* Step 3: Scope of Work (NEW) */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-heading text-xl font-bold flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-firestone-orange" />
                    Scope of Work
                  </h3>
                  <p className="text-sm text-zinc-500 mt-1">
                    Auto-populated for <span className="text-firestone-orange font-medium">{selectedPkg?.name}</span> package. 
                    Click any item to customize.
                  </p>
                </div>
                <button
                  onClick={() => setScopeOfWork({ ...defaultScopeOfWork[selectedPackage] })}
                  className="text-xs text-zinc-500 hover:text-white px-3 py-1.5 bg-zinc-800 rounded-lg"
                >
                  Reset to Default
                </button>
              </div>

              <div className="space-y-3">
                {Object.entries(scopeLabels).map(([key, label]) => (
                  <div
                    key={key}
                    className={`p-4 rounded-xl border transition-all ${
                      editingScope === key
                        ? "bg-zinc-800 border-firestone-orange"
                        : "bg-zinc-800/50 border-zinc-700 hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <label className="text-xs font-medium text-firestone-orange block mb-1">
                          {label}
                        </label>
                        {editingScope === key ? (
                          <div className="space-y-2">
                            <textarea
                              value={scopeOfWork[key] || ""}
                              onChange={(e) => updateScopeItem(key, e.target.value)}
                              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-600 rounded-lg text-sm resize-none"
                              rows={key === "additionalNotes" ? 4 : 2}
                              autoFocus
                              data-testid={`scope-${key}-input`}
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={() => setEditingScope(null)}
                                className="px-3 py-1.5 bg-firestone-orange text-white rounded text-xs font-medium"
                              >
                                Done
                              </button>
                              <button
                                onClick={() => updateScopeItem(key, defaultScopeOfWork[selectedPackage][key])}
                                className="px-3 py-1.5 bg-zinc-700 text-white rounded text-xs"
                              >
                                Reset
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => setEditingScope(key)}
                            className="text-left w-full group"
                            data-testid={`scope-${key}-edit`}
                          >
                            <p className="text-sm text-zinc-300 group-hover:text-white transition-colors">
                              {scopeOfWork[key] || <span className="text-zinc-500 italic">Click to add...</span>}
                            </p>
                          </button>
                        )}
                      </div>
                      {editingScope !== key && (
                        <button
                          onClick={() => setEditingScope(key)}
                          className="p-1.5 text-zinc-500 hover:text-white hover:bg-zinc-700 rounded"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Scope Summary */}
              <div className="bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/30 rounded-xl p-4">
                <div className="flex items-center gap-2 text-green-400 text-sm">
                  <Check className="w-4 h-4" />
                  <span>All scope items will be included in the customer's proposal document</span>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Add-ons */}
          {step === 4 && (
            <div className="space-y-6">
              <h3 className="font-heading text-xl font-bold text-center">Upgrade Add-ons</h3>
              <div className="space-y-4">
                {upgradeAddons.map((addon) => (
                  <div
                    key={addon.id}
                    className={`p-4 rounded-xl border transition-colors ${
                      addons[addon.id]
                        ? "bg-firestone-orange/10 border-firestone-orange/50"
                        : "bg-zinc-800/50 border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => setAddons({ ...addons, [addon.id]: !addons[addon.id] })}
                          className={`w-6 h-6 rounded-md border-2 flex items-center justify-center ${
                            addons[addon.id]
                              ? "bg-firestone-orange border-firestone-orange"
                              : "border-zinc-600"
                          }`}
                          data-testid={`addon-${addon.id}`}
                        >
                          {addons[addon.id] && <Check className="w-4 h-4 text-white" />}
                        </button>
                        <div>
                          <h4 className="font-medium">{addon.name}</h4>
                          <p className="text-xs text-zinc-500">{addon.description}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        {addon.fixed ? (
                          <p className="font-bold text-firestone-orange">${addon.price}</p>
                        ) : (
                          <>
                            <p className="font-bold text-firestone-orange">${addon.pricePerLf}/{addon.unit}</p>
                            {addons[addon.id] && (
                              <div className="flex items-center gap-2 mt-2">
                                <button
                                  onClick={() => setAddonQuantities({
                                    ...addonQuantities,
                                    [addon.id]: Math.max(0, (addonQuantities[addon.id] || 0) - 10)
                                  })}
                                  className="p-1 bg-zinc-700 rounded"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="text-sm w-16 text-center">{addonQuantities[addon.id]} LF</span>
                                <button
                                  onClick={() => setAddonQuantities({
                                    ...addonQuantities,
                                    [addon.id]: (addonQuantities[addon.id] || 0) + 10
                                  })}
                                  className="p-1 bg-zinc-700 rounded"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* GAF Warranty Info */}
              <div className="bg-gradient-to-r from-yellow-500/10 to-amber-500/10 border border-yellow-500/30 rounded-xl p-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-lg bg-yellow-500/20 flex items-center justify-center shrink-0">
                    <Shield className="w-6 h-6 text-yellow-500" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-heading font-bold">GAF {selectedPackage === "best" ? "Golden Pledge®" : "Silver Pledge™"} Warranty</h4>
                    <p className="text-sm text-zinc-400 mt-1 mb-3">
                      {selectedPackage === "best" 
                        ? "Lifetime non-prorated coverage on shingles, accessories, AND workmanship. The ultimate protection."
                        : "Includes non-prorated coverage on shingles and accessories for the first 10 years, plus workmanship coverage."
                      }
                    </p>
                    <a
                      href="https://www.gaf.com/en-us/roofing-products/warranties"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-yellow-500 hover:text-yellow-400"
                    >
                      <Download className="w-4 h-4" />
                      View Warranty PDF
                    </a>
                  </div>
                </div>
              </div>

              {/* Price Summary */}
              <div className="bg-zinc-800/50 rounded-xl p-5">
                <h4 className="font-heading font-semibold mb-4">Price Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">{selectedPkg?.name} Package ({roofSize} sq @ ${selectedPkg?.pricePerSq}/sq)</span>
                    <span>${getBasePriceBeforePitch().toLocaleString()}</span>
                  </div>
                  {selectedPitchData.multiplier > 1 && (
                    <div className="flex justify-between text-yellow-400">
                      <span>Pitch Adjustment ({roofPitch} pitch +{((selectedPitchData.multiplier - 1) * 100).toFixed(0)}%)</span>
                      <span>+${getPitchUpcharge().toLocaleString()}</span>
                    </div>
                  )}
                  {Object.entries(addons).filter(([_, v]) => v).map(([id]) => {
                    const addon = upgradeAddons.find(a => a.id === id);
                    const price = addon?.fixed ? addon.price : addon.pricePerLf * (addonQuantities[id] || 0);
                    return (
                      <div key={id} className="flex justify-between">
                        <span className="text-zinc-400">{addon?.name}</span>
                        <span>${price.toLocaleString()}</span>
                      </div>
                    );
                  })}
                  <div className="border-t border-zinc-700 pt-2 mt-2">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Subtotal</span>
                      <span>${calculateTotal().toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Tax (7%)</span>
                      <span>${(calculateTotal() * 0.07).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-lg font-bold mt-2">
                      <span>Total</span>
                      <span className="text-firestone-orange">${(calculateTotal() * 1.07).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Signature */}
          {step === 5 && (
            <div className="space-y-6">
              <h3 className="font-heading text-xl font-bold text-center">Sign to Accept</h3>
              
              {/* Signature Type Toggle */}
              <div className="flex gap-2 justify-center">
                <button
                  onClick={() => setSignatureType("draw")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    signatureType === "draw"
                      ? "bg-firestone-orange text-white"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  Draw Signature
                </button>
                <button
                  onClick={() => setSignatureType("type")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    signatureType === "type"
                      ? "bg-firestone-orange text-white"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  Type Name
                </button>
              </div>

              {signatureType === "draw" ? (
                <div className="bg-white rounded-xl p-2">
                  <SignatureCanvas
                    ref={sigCanvas}
                    penColor="black"
                    canvasProps={{
                      className: "w-full h-48 rounded-lg",
                      style: { width: "100%", height: "200px" }
                    }}
                  />
                </div>
              ) : (
                <div>
                  <input
                    type="text"
                    value={typedSignature}
                    onChange={(e) => setTypedSignature(e.target.value)}
                    placeholder="Type your full name"
                    className="w-full px-4 py-4 bg-white text-black rounded-xl text-2xl text-center font-signature"
                    style={{ fontFamily: "'Brush Script MT', cursive" }}
                    data-testid="typed-signature"
                  />
                </div>
              )}

              <button
                onClick={clearSignature}
                className="text-sm text-zinc-500 hover:text-white mx-auto block"
              >
                Clear Signature
              </button>

              <p className="text-xs text-zinc-500 text-center">
                By signing above, I accept this proposal and authorize Firestone Roofing to proceed with the work as described in the Scope of Work.
              </p>

              {/* Final Summary */}
              <div className="bg-gradient-to-r from-firestone-orange/10 to-firestone-amber/10 border border-firestone-orange/30 rounded-xl p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-zinc-400">Total Investment</p>
                    <p className="text-3xl font-bold text-firestone-orange">
                      ${(calculateTotal() * 1.07).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-zinc-400">{selectedPkg?.name} Package</p>
                    <p className="text-sm">{roofSize} squares • {roofPitch} pitch</p>
                    <p className="text-xs text-zinc-500">{selectedPkg?.shingle}</p>
                  </div>
                </div>
              </div>

              {/* Scope Summary Preview */}
              <details className="bg-zinc-800/50 rounded-xl">
                <summary className="p-4 cursor-pointer font-medium flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-firestone-orange" />
                  View Scope of Work Summary
                </summary>
                <div className="px-4 pb-4 space-y-2 text-sm">
                  {Object.entries(scopeOfWork)
                    .filter(([_, value]) => value)
                    .map(([key, value]) => (
                      <div key={key} className="flex gap-2">
                        <span className="text-zinc-500 w-32 shrink-0">{scopeLabels[key]}:</span>
                        <span className="text-zinc-300">{value}</span>
                      </div>
                    ))
                  }
                </div>
              </details>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-between p-4 border-t border-zinc-800">
          <button
            onClick={() => step > 1 && setStep(step - 1)}
            disabled={step === 1}
            className="px-6 py-3 bg-zinc-800 text-white rounded-lg font-medium disabled:opacity-50"
          >
            Back
          </button>
          {step < 5 ? (
            <button
              onClick={() => setStep(step + 1)}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
              data-testid="proposal-continue-btn"
            >
              Continue
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-6 py-3 bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium"
              data-testid="proposal-submit-btn"
            >
              {isSubmitting ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Submit Proposal
                </>
              )}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default ProposalTemplateModal;
