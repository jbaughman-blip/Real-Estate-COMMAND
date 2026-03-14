import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  FileText, Plus, Trash2, Edit2, Send, Eye, Download, Copy, Link2,
  ChevronLeft, ChevronRight, User, MapPin, Phone, Mail, Home, Package,
  Shield, Star, Sparkles, PenTool, Check, X, Loader2, RefreshCw,
  ExternalLink, Clock, CheckCircle, DollarSign, Calendar, MessageSquare
} from "lucide-react";

const tierConfig = {
  good: { icon: Package, color: "bg-emerald-500", text: "text-emerald-400" },
  better: { icon: Star, color: "bg-blue-500", text: "text-blue-400" },
  best: { icon: Sparkles, color: "bg-amber-500", text: "text-amber-400" }
};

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

const statusConfig = {
  draft: { color: "bg-zinc-500", label: "Draft" },
  sent: { color: "bg-blue-500", label: "Sent" },
  viewed: { color: "bg-purple-500", label: "Viewed" },
  signed: { color: "bg-green-500", label: "Signed" },
  paid: { color: "bg-emerald-500", label: "Paid" }
};

const ProposalBuilder = ({ contact, API, currentUser, onClose, onRefresh }) => {
  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [config, setConfig] = useState(null);
  const [existingProposals, setExistingProposals] = useState([]);
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Form data
  const [formData, setFormData] = useState({
    customer_name: contact?.name || "",
    customer_email: contact?.email || "",
    customer_phone: contact?.phone || "",
    customer_address: contact?.address || "",
    project_description: "",
    roof_sqft: 2500,
    roof_pitch: "6/12",
    selected_package_id: null,
    selected_upgrade_ids: [],
    expires_days: 14
  });

  // Roof diagram canvas
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState("#ff6b00");
  const [brushSize, setBrushSize] = useState(3);

  // Fetch config and existing proposals
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [configRes, proposalsRes] = await Promise.all([
        axios.get(`${API}/proposals/config`),
        axios.get(`${API}/proposals?contact_id=${contact?.id}`)
      ]);
      setConfig(configRes.data);
      setExistingProposals(proposalsRes.data || []);
      
      // Set default package
      if (configRes.data.packages?.length > 0 && !formData.selected_package_id) {
        setFormData(prev => ({ ...prev, selected_package_id: configRes.data.packages[1]?.id }));
      }
    } catch (e) {
      console.error("Error fetching data:", e);
    }
    setIsLoading(false);
  }, [API, contact?.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Canvas drawing
  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw generic roof outline
    ctx.strokeStyle = "#333";
    ctx.lineWidth = 2;
    ctx.beginPath();
    // Simple house shape
    ctx.moveTo(100, 200);
    ctx.lineTo(100, 350);
    ctx.lineTo(500, 350);
    ctx.lineTo(500, 200);
    ctx.lineTo(300, 80);
    ctx.lineTo(100, 200);
    ctx.stroke();
    
    // Ridge line
    ctx.beginPath();
    ctx.moveTo(300, 80);
    ctx.lineTo(300, 200);
    ctx.stroke();
    
    // Add labels
    ctx.font = "12px sans-serif";
    ctx.fillStyle = "#666";
    ctx.fillText("Ridge", 280, 70);
    ctx.fillText("Decking", 250, 150);
    ctx.fillText("Shingles", 150, 280);
    ctx.fillText("Eave", 100, 370);
  }, []);

  useEffect(() => {
    if (step === 2 && canvasRef.current) {
      initCanvas();
    }
  }, [step, initCanvas]);

  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
    const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
    const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.strokeStyle = brushColor;
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  // Calculate totals
  const calculateTotals = () => {
    if (!config || !formData.selected_package_id) return { base: 0, upgrades: 0, total: 0, pitchMultiplier: 1 };
    
    const pkg = config.packages?.find(p => p.id === formData.selected_package_id);
    if (!pkg) return { base: 0, upgrades: 0, total: 0, pitchMultiplier: 1 };
    
    // Get pitch multiplier
    const pitchData = ROOF_PITCH_OPTIONS.find(p => p.pitch === formData.roof_pitch) || ROOF_PITCH_OPTIONS[2];
    const pitchMultiplier = pitchData.multiplier;
    
    // Apply pitch multiplier to base price
    const base = Math.round(pkg.price_per_sqft * formData.roof_sqft * pitchMultiplier);
    
    let upgradesTotal = 0;
    formData.selected_upgrade_ids.forEach(upgId => {
      const upg = config.upgrades?.find(u => u.id === upgId);
      if (upg) {
        if (upg.price_type === "flat") upgradesTotal += upg.price;
        else if (upg.price_type === "per_sqft") upgradesTotal += upg.price * formData.roof_sqft;
      }
    });
    
    return { base, upgrades: upgradesTotal, total: base + upgradesTotal, pitchMultiplier };
  };

  const totals = calculateTotals();

  // Create proposal
  const createProposal = async () => {
    setIsLoading(true);
    try {
      const canvasData = canvasRef.current?.toDataURL("image/png");
      
      const res = await axios.post(`${API}/proposals`, {
        contact_id: contact?.id,
        rep_id: currentUser?.id,
        rep_name: currentUser?.name,
        ...formData,
        packages: config.packages,
        upgrades: config.upgrades,
        terms_text: config.terms,
        base_price: totals.base,
        upgrades_total: totals.upgrades,
        total_price: totals.total
      });
      
      toast.success("Proposal created!");
      setSelectedProposal(res.data.proposal);
      setStep(3); // Go to send step
      fetchData();
    } catch (e) {
      toast.error("Error creating proposal");
    }
    setIsLoading(false);
  };

  // Send proposal
  const sendProposal = async (proposalId, sendEmail = true, sendSms = false) => {
    setIsSending(true);
    try {
      const res = await axios.post(`${API}/proposals/${proposalId}/send?send_email=${sendEmail}&send_sms=${sendSms}`);
      toast.success("Proposal sent!");
      if (res.data.url) {
        navigator.clipboard.writeText(res.data.url);
        toast.info("Link copied to clipboard!");
      }
      fetchData();
    } catch (e) {
      toast.error("Error sending proposal");
    }
    setIsSending(false);
  };

  // Copy link
  const copyLink = (proposal) => {
    const url = `${window.location.origin}/proposal/${proposal.id}?token=${proposal.access_token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied!");
  };

  const steps = [
    { title: "Customer Info", icon: User },
    { title: "Package", icon: Package },
    { title: "Upgrades", icon: Plus },
    { title: "Review & Send", icon: Send }
  ];

  if (isLoading && !config) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-firestone-orange" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-heading text-xl font-bold flex items-center gap-2">
          <FileText className="w-6 h-6 text-firestone-orange" />
          Digital Proposal
        </h3>
        <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Existing Proposals */}
      {existingProposals.length > 0 && step === 0 && (
        <div className="bg-zinc-800/50 rounded-xl p-4">
          <h4 className="font-semibold text-sm mb-3">Existing Proposals for {contact?.name}</h4>
          <div className="space-y-2">
            {existingProposals.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${statusConfig[p.status]?.color}`} />
                  <div>
                    <p className="text-sm font-medium">${p.total_price?.toLocaleString()}</p>
                    <p className="text-xs text-zinc-500">
                      {new Date(p.created_at).toLocaleDateString()} • {statusConfig[p.status]?.label}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.open(`/proposal/${p.id}?token=${p.access_token}`, "_blank")}
                    className="p-1.5 hover:bg-zinc-700 rounded"
                    title="View"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {p.status === "draft" && (
                    <button
                      onClick={() => sendProposal(p.id, true, false)}
                      className="p-1.5 hover:bg-zinc-700 rounded text-blue-400"
                      title="Send"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => copyLink(p)}
                    className="p-1.5 hover:bg-zinc-700 rounded"
                    title="Copy Link"
                  >
                    <Link2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step Progress */}
      <div className="flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={i} className="flex items-center">
            <div
              onClick={() => i < step && setStep(i)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                i === step
                  ? "bg-firestone-orange text-white"
                  : i < step
                  ? "bg-green-500/20 text-green-400"
                  : "bg-zinc-800 text-zinc-500"
              }`}
            >
              {i < step ? <Check className="w-3 h-3" /> : <s.icon className="w-3 h-3" />}
              <span className="hidden sm:inline">{s.title}</span>
            </div>
            {i < steps.length - 1 && (
              <ChevronRight className="w-4 h-4 text-zinc-600 mx-1" />
            )}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* Step 0: Customer Info */}
        {step === 0 && (
          <motion.div
            key="step0"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Customer Name *</label>
                <input
                  type="text"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Address *</label>
                <input
                  type="text"
                  value={formData.customer_address}
                  onChange={(e) => setFormData({ ...formData, customer_address: e.target.value })}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Email</label>
                <input
                  type="email"
                  value={formData.customer_email}
                  onChange={(e) => setFormData({ ...formData, customer_email: e.target.value })}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Phone</label>
                <input
                  type="tel"
                  value={formData.customer_phone}
                  onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Roof Size (sq ft) *</label>
              <input
                type="number"
                value={formData.roof_sqft}
                onChange={(e) => setFormData({ ...formData, roof_sqft: parseFloat(e.target.value) || 0 })}
                className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
              />
            </div>
            
            {/* Roof Pitch Selection */}
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Roof Pitch *</label>
              <p className="text-xs text-zinc-600 mb-2">Steeper pitches require additional labor</p>
              <div className="grid grid-cols-4 gap-2">
                {ROOF_PITCH_OPTIONS.map(option => (
                  <button
                    key={option.pitch}
                    type="button"
                    onClick={() => setFormData({ ...formData, roof_pitch: option.pitch })}
                    className={`p-2 rounded-lg border text-center transition-all ${
                      formData.roof_pitch === option.pitch
                        ? "bg-firestone-orange/20 border-firestone-orange text-white"
                        : "bg-zinc-800 border-zinc-700 text-zinc-400 hover:border-zinc-600"
                    }`}
                  >
                    <p className="font-bold text-sm">{option.pitch}</p>
                    <p className="text-xs">
                      {option.multiplier === 1 ? "Base" : `+${Math.round((option.multiplier - 1) * 100)}%`}
                    </p>
                  </button>
                ))}
              </div>
            </div>
            
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Project Description</label>
              <textarea
                value={formData.project_description}
                onChange={(e) => setFormData({ ...formData, project_description: e.target.value })}
                rows={2}
                className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none resize-none"
                placeholder="Any special notes about the project..."
              />
            </div>
          </motion.div>
        )}

        {/* Step 1: Package Selection */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <p className="text-sm text-zinc-400">Select the default package (customer can change)</p>
            <div className="grid gap-3">
              {config?.packages?.map((pkg) => {
                const tier = tierConfig[pkg.tier];
                const TierIcon = tier?.icon || Package;
                const isSelected = formData.selected_package_id === pkg.id;
                const price = pkg.price_per_sqft * formData.roof_sqft;
                
                return (
                  <div
                    key={pkg.id}
                    onClick={() => setFormData({ ...formData, selected_package_id: pkg.id })}
                    className={`p-4 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? "bg-firestone-orange/10 border-firestone-orange"
                        : "bg-zinc-800/50 border-zinc-700 hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg ${tier?.color} flex items-center justify-center`}>
                          <TierIcon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="font-semibold">{pkg.name}</p>
                          <p className="text-xs text-zinc-500">{pkg.shingle_type}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">${price.toLocaleString()}</p>
                        <p className="text-xs text-zinc-500">${pkg.price_per_sqft}/sq ft</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Step 2: Upgrades */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <p className="text-sm text-zinc-400">Pre-select upgrades to recommend (customer can modify)</p>
            <div className="space-y-2">
              {config?.upgrades?.filter(u => u.price_type !== "calculator").map((upg) => {
                const isSelected = formData.selected_upgrade_ids.includes(upg.id);
                let price = upg.price;
                if (upg.price_type === "per_sqft") price = upg.price * formData.roof_sqft;
                
                return (
                  <div
                    key={upg.id}
                    onClick={() => {
                      if (isSelected) {
                        setFormData({
                          ...formData,
                          selected_upgrade_ids: formData.selected_upgrade_ids.filter(id => id !== upg.id)
                        });
                      } else {
                        setFormData({
                          ...formData,
                          selected_upgrade_ids: [...formData.selected_upgrade_ids, upg.id]
                        });
                      }
                    }}
                    className={`p-3 rounded-lg cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? "bg-firestone-orange/10 border border-firestone-orange"
                        : "bg-zinc-800/50 border border-zinc-700 hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-6 h-6 rounded flex items-center justify-center ${
                        isSelected ? "bg-firestone-orange" : "bg-zinc-700"
                      }`}>
                        {isSelected ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{upg.name}</p>
                        <p className="text-xs text-zinc-500">{upg.description}</p>
                      </div>
                    </div>
                    <p className="font-semibold">+${price.toLocaleString()}</p>
                  </div>
                );
              })}
            </div>
            
            {/* Pricing Summary */}
            <div className="bg-zinc-800/50 rounded-xl p-4 mt-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Base Package</span>
                  <span>${totals.base.toLocaleString()}</span>
                </div>
                {formData.selected_upgrade_ids.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Upgrades</span>
                    <span>+${totals.upgrades.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-zinc-700 font-bold">
                  <span>Proposal Total</span>
                  <span className="text-firestone-orange">${totals.total.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 3: Review & Send */}
        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            {selectedProposal ? (
              <>
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4 flex items-center gap-3">
                  <CheckCircle className="w-6 h-6 text-green-400" />
                  <div>
                    <p className="font-semibold">Proposal Created!</p>
                    <p className="text-sm text-zinc-400">Ready to send to customer</p>
                  </div>
                </div>

                <div className="bg-zinc-800/50 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Customer</span>
                    <span className="font-medium">{selectedProposal.customer_name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Total</span>
                    <span className="font-bold text-firestone-orange">${selectedProposal.total_price?.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Expires</span>
                    <span className="text-sm">{new Date(selectedProposal.expires_at).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => sendProposal(selectedProposal.id, true, false)}
                    disabled={isSending || !selectedProposal.customer_email}
                    className="py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-medium flex items-center justify-center gap-2"
                  >
                    {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                    Send via Email
                  </button>
                  <button
                    onClick={() => sendProposal(selectedProposal.id, false, true)}
                    disabled={isSending || !selectedProposal.customer_phone}
                    className="py-3 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl font-medium flex items-center justify-center gap-2"
                  >
                    {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />}
                    Send via SMS
                  </button>
                </div>

                <button
                  onClick={() => copyLink(selectedProposal)}
                  className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-medium flex items-center justify-center gap-2"
                >
                  <Link2 className="w-4 h-4" />
                  Copy Shareable Link
                </button>

                <button
                  onClick={() => window.open(`/proposal/${selectedProposal.id}?token=${selectedProposal.access_token}`, "_blank")}
                  className="w-full py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-medium flex items-center justify-center gap-2"
                >
                  <Eye className="w-4 h-4" />
                  Preview Customer View
                </button>
              </>
            ) : (
              <>
                <div className="bg-zinc-800/50 rounded-xl p-4 space-y-3">
                  <h4 className="font-semibold">Proposal Summary</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-zinc-500">Customer</p>
                      <p className="font-medium">{formData.customer_name}</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Address</p>
                      <p className="font-medium">{formData.customer_address}</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Roof Size</p>
                      <p className="font-medium">{formData.roof_sqft.toLocaleString()} sq ft</p>
                    </div>
                    <div>
                      <p className="text-zinc-500">Package</p>
                      <p className="font-medium">
                        {config?.packages?.find(p => p.id === formData.selected_package_id)?.name}
                      </p>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-zinc-700">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">Total Price</span>
                      <span className="text-2xl font-bold text-firestone-orange">${totals.total.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Link Expires In</label>
                  <select
                    value={formData.expires_days}
                    onChange={(e) => setFormData({ ...formData, expires_days: parseInt(e.target.value) })}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  >
                    <option value="7">7 days</option>
                    <option value="14">14 days</option>
                    <option value="30">30 days</option>
                  </select>
                </div>

                <button
                  onClick={createProposal}
                  disabled={isLoading}
                  className="w-full py-4 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-semibold flex items-center justify-center gap-2"
                >
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileText className="w-5 h-5" />}
                  Create Proposal
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation */}
      {step < 3 && (
        <div className="flex gap-3 pt-4">
          {step > 0 && (
            <button
              onClick={() => setStep(step - 1)}
              className="flex-1 py-3 bg-zinc-800 text-white rounded-xl font-medium flex items-center justify-center gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </button>
          )}
          <button
            onClick={() => setStep(step + 1)}
            disabled={
              (step === 0 && (!formData.customer_name || !formData.customer_address || !formData.roof_sqft)) ||
              (step === 1 && !formData.selected_package_id)
            }
            className="flex-1 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber disabled:opacity-50 text-white rounded-xl font-medium flex items-center justify-center gap-2"
          >
            {step === 2 ? "Review" : "Continue"}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export default ProposalBuilder;
