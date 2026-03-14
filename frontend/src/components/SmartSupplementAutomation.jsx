import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Zap, Upload, FileText, AlertCircle, CheckCircle2, ChevronDown, ChevronUp,
  Download, Send, Sparkles, Scale, Shield, Code, Camera, Plus, X,
  RefreshCw, BookOpen, Hammer, DollarSign, ClipboardList
} from "lucide-react";
import { toast } from "sonner";

// Priority badge colors
const PRIORITY_COLORS = {
  HIGH: "bg-red-500/20 text-red-400 border-red-500/30",
  MEDIUM: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  LOW: "bg-blue-500/20 text-blue-400 border-blue-500/30"
};

// Supplement Line Item Card
const SupplementItemCard = ({ item, index }) => {
  const [expanded, setExpanded] = useState(false);
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="bg-zinc-800/50 border border-zinc-700 rounded-xl overflow-hidden"
    >
      <div 
        className="p-4 cursor-pointer hover:bg-zinc-800/80 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-xs px-2 py-0.5 bg-firestone-orange/20 text-firestone-orange rounded">
                {item.xactimate_code}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded border ${PRIORITY_COLORS[item.priority] || PRIORITY_COLORS.MEDIUM}`}>
                {item.priority}
              </span>
            </div>
            <p className="font-medium text-white">{item.description}</p>
            <div className="flex items-center gap-4 mt-2 text-sm text-zinc-400">
              <span>{item.quantity} {item.unit}</span>
              <span>@ ${item.unit_price.toFixed(2)}/{item.unit}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-green-400">${item.total.toFixed(2)}</p>
            {expanded ? <ChevronUp className="w-4 h-4 text-zinc-500 mt-2" /> : <ChevronDown className="w-4 h-4 text-zinc-500 mt-2" />}
          </div>
        </div>
      </div>
      
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-zinc-700 overflow-hidden"
          >
            <div className="p-4 space-y-3">
              {/* Justification */}
              <div>
                <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
                  <Scale className="w-3 h-3" />
                  JUSTIFICATION
                </div>
                <p className="text-sm text-zinc-300 leading-relaxed">{item.justification}</p>
              </div>
              
              {/* Code References */}
              {item.code_references?.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
                    <BookOpen className="w-3 h-3" />
                    CODE REFERENCES
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.code_references.map((ref, i) => (
                      <span 
                        key={i} 
                        className="text-xs px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-zinc-300"
                      >
                        {ref}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// Field Condition Input
const FieldConditionInput = ({ condition, index, onUpdate, onRemove, onAddPhoto }) => {
  return (
    <div className="p-3 bg-zinc-800/50 border border-zinc-700 rounded-lg">
      <div className="flex items-start gap-3">
        <div className="flex-1 space-y-2">
          <input
            type="text"
            placeholder="Item (e.g., Ice & Water Shield, Drip Edge)"
            value={condition.item}
            onChange={(e) => onUpdate(index, "item", e.target.value)}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              placeholder="Measurement"
              value={condition.measurement || ""}
              onChange={(e) => onUpdate(index, "measurement", parseFloat(e.target.value) || 0)}
              className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
            />
            <select
              value={condition.unit || ""}
              onChange={(e) => onUpdate(index, "unit", e.target.value)}
              className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
            >
              <option value="">Unit</option>
              <option value="SQ">SQ (Squares)</option>
              <option value="SF">SF (Sq Feet)</option>
              <option value="LF">LF (Linear Ft)</option>
              <option value="EA">EA (Each)</option>
            </select>
          </div>
          <textarea
            placeholder="Damage notes / observations..."
            value={condition.damage_notes}
            onChange={(e) => onUpdate(index, "damage_notes", e.target.value)}
            rows={2}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none resize-none"
          />
        </div>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => onAddPhoto(index)}
            className="p-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg transition-colors"
            title="Add photo"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            onClick={() => onRemove(index)}
            className="p-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      {condition.photo_urls?.length > 0 && (
        <div className="flex gap-2 mt-2">
          {condition.photo_urls.map((url, i) => (
            <img key={i} src={url} alt="" className="w-12 h-12 rounded object-cover" />
          ))}
        </div>
      )}
    </div>
  );
};

// Main Smart Supplement Component
const SmartSupplementAutomation = ({ contact, API, onRefresh }) => {
  const [step, setStep] = useState(1); // 1: Input, 2: Analyzing, 3: Results
  const [insuranceScope, setInsuranceScope] = useState([]);
  const [fieldConditions, setFieldConditions] = useState([
    { item: "", measurement: null, unit: "", damage_notes: "", photo_urls: [] }
  ]);
  const [roofDetails, setRoofDetails] = useState({
    pitch: contact?.roof_pitch || "6/12",
    stories: contact?.stories || 1,
    square_footage: contact?.square_footage || 0,
    shingle_type: contact?.shingle_type || "architectural"
  });
  const [supplementResult, setSupplementResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showLetter, setShowLetter] = useState(false);
  const scopeFileRef = useRef(null);

  // Parse insurance scope PDF
  const handleScopePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post(`${API}/api/supplements/parse-scope-pdf`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      
      if (res.data.items?.length > 0) {
        setInsuranceScope(res.data.items);
        toast.success(`Parsed ${res.data.items_found} line items from scope`);
      } else {
        toast.warning("No line items found in PDF. Please add manually.");
      }
    } catch (err) {
      toast.error("Failed to parse PDF");
    }
    setLoading(false);
  };

  // Add manual scope item
  const addScopeItem = () => {
    setInsuranceScope([...insuranceScope, {
      code: "",
      description: "",
      quantity: 0,
      unit: "SQ",
      unit_price: 0,
      total: 0
    }]);
  };

  const updateScopeItem = (index, field, value) => {
    const updated = [...insuranceScope];
    updated[index][field] = value;
    if (field === "quantity" || field === "unit_price") {
      updated[index].total = updated[index].quantity * updated[index].unit_price;
    }
    setInsuranceScope(updated);
  };

  const removeScopeItem = (index) => {
    setInsuranceScope(insuranceScope.filter((_, i) => i !== index));
  };

  // Field conditions management
  const addFieldCondition = () => {
    setFieldConditions([...fieldConditions, {
      item: "",
      measurement: null,
      unit: "",
      damage_notes: "",
      photo_urls: []
    }]);
  };

  const updateFieldCondition = (index, field, value) => {
    const updated = [...fieldConditions];
    updated[index][field] = value;
    setFieldConditions(updated);
  };

  const removeFieldCondition = (index) => {
    if (fieldConditions.length > 1) {
      setFieldConditions(fieldConditions.filter((_, i) => i !== index));
    }
  };

  // Run AI analysis
  const analyzeSupplements = async () => {
    if (insuranceScope.length === 0) {
      toast.error("Please add insurance scope items first");
      return;
    }

    if (!fieldConditions.some(c => c.item && c.damage_notes)) {
      toast.error("Please add at least one field condition observation");
      return;
    }

    setStep(2);
    setLoading(true);

    try {
      const res = await axios.post(`${API}/api/supplements/analyze`, {
        job_id: contact.id,
        insurance_scope: insuranceScope,
        field_conditions: fieldConditions.filter(c => c.item),
        roof_details: roofDetails
      });

      setSupplementResult(res.data);
      setStep(3);
      toast.success("Supplement analysis complete!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Analysis failed");
      setStep(1);
    }
    setLoading(false);
  };

  // Download letter as text file
  const downloadLetter = () => {
    if (!supplementResult?.letter_content) return;
    
    const blob = new Blob([supplementResult.letter_content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Supplement_Request_${contact.name?.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6" data-testid="smart-supplement-automation">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Smart Supplement Automation</h3>
            <p className="text-sm text-zinc-500">AI-powered supplement generation with code references</p>
          </div>
        </div>
        {step === 3 && (
          <button
            onClick={() => { setStep(1); setSupplementResult(null); }}
            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            New Analysis
          </button>
        )}
      </div>

      {/* Step 1: Input */}
      {step === 1 && (
        <div className="space-y-6">
          {/* Insurance Scope Section */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-firestone-orange" />
                Insurance Approved Scope
              </h4>
              <div className="flex gap-2">
                <button
                  onClick={() => scopeFileRef.current?.click()}
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm flex items-center gap-2"
                >
                  <Upload className="w-4 h-4" />
                  Upload PDF
                </button>
                <button
                  onClick={addScopeItem}
                  className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Item
                </button>
              </div>
            </div>
            <input
              ref={scopeFileRef}
              type="file"
              accept=".pdf"
              onChange={handleScopePdfUpload}
              className="hidden"
            />

            {insuranceScope.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-zinc-700 rounded-lg">
                <FileText className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
                <p className="text-zinc-500 text-sm">Upload the insurance scope PDF or add items manually</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {insuranceScope.map((item, index) => (
                  <div key={index} className="flex items-center gap-2 p-2 bg-zinc-800/50 rounded-lg">
                    <input
                      type="text"
                      placeholder="Code"
                      value={item.code}
                      onChange={(e) => updateScopeItem(index, "code", e.target.value)}
                      className="w-24 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono"
                    />
                    <input
                      type="text"
                      placeholder="Description"
                      value={item.description}
                      onChange={(e) => updateScopeItem(index, "description", e.target.value)}
                      className="flex-1 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-sm"
                    />
                    <input
                      type="number"
                      placeholder="Qty"
                      value={item.quantity || ""}
                      onChange={(e) => updateScopeItem(index, "quantity", parseFloat(e.target.value) || 0)}
                      className="w-16 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-sm text-center"
                    />
                    <select
                      value={item.unit}
                      onChange={(e) => updateScopeItem(index, "unit", e.target.value)}
                      className="w-16 px-1 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs"
                    >
                      <option value="SQ">SQ</option>
                      <option value="SF">SF</option>
                      <option value="LF">LF</option>
                      <option value="EA">EA</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Price"
                      value={item.unit_price || ""}
                      onChange={(e) => updateScopeItem(index, "unit_price", parseFloat(e.target.value) || 0)}
                      className="w-20 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-sm"
                    />
                    <span className="w-20 text-right text-green-400 text-sm font-medium">
                      ${item.total?.toFixed(2) || "0.00"}
                    </span>
                    <button
                      onClick={() => removeScopeItem(index)}
                      className="p-1 hover:bg-red-500/20 text-red-400 rounded"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Field Conditions Section */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium text-white flex items-center gap-2">
                <Hammer className="w-4 h-4 text-firestone-orange" />
                Field Conditions Observed
              </h4>
              <button
                onClick={addFieldCondition}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Add Condition
              </button>
            </div>

            <div className="space-y-3">
              {fieldConditions.map((condition, index) => (
                <FieldConditionInput
                  key={index}
                  condition={condition}
                  index={index}
                  onUpdate={updateFieldCondition}
                  onRemove={removeFieldCondition}
                  onAddPhoto={() => toast.info("Photo upload coming soon")}
                />
              ))}
            </div>
          </div>

          {/* Roof Details */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
            <h4 className="font-medium text-white flex items-center gap-2 mb-4">
              <ClipboardList className="w-4 h-4 text-firestone-orange" />
              Roof Details
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Pitch</label>
                <select
                  value={roofDetails.pitch}
                  onChange={(e) => setRoofDetails({ ...roofDetails, pitch: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm"
                >
                  <option value="4/12">4/12 (Low)</option>
                  <option value="5/12">5/12</option>
                  <option value="6/12">6/12 (Standard)</option>
                  <option value="7/12">7/12 (Steep)</option>
                  <option value="8/12">8/12</option>
                  <option value="9/12">9/12</option>
                  <option value="10/12">10/12 (Very Steep)</option>
                  <option value="12/12">12/12</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Stories</label>
                <select
                  value={roofDetails.stories}
                  onChange={(e) => setRoofDetails({ ...roofDetails, stories: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm"
                >
                  <option value={1}>1 Story</option>
                  <option value={2}>2 Story</option>
                  <option value={3}>3+ Story</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Squares</label>
                <input
                  type="number"
                  value={roofDetails.square_footage || ""}
                  onChange={(e) => setRoofDetails({ ...roofDetails, square_footage: parseFloat(e.target.value) || 0 })}
                  placeholder="e.g., 25"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-500 mb-1">Shingle Type</label>
                <select
                  value={roofDetails.shingle_type}
                  onChange={(e) => setRoofDetails({ ...roofDetails, shingle_type: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm"
                >
                  <option value="3tab">3-Tab</option>
                  <option value="architectural">Architectural</option>
                  <option value="designer">Designer/Premium</option>
                </select>
              </div>
            </div>
          </div>

          {/* Analyze Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={analyzeSupplements}
            disabled={loading}
            className="w-full py-4 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white rounded-xl font-semibold flex items-center justify-center gap-3 disabled:opacity-50 transition-all"
          >
            {loading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Generate Smart Supplement
              </>
            )}
          </motion.button>
        </div>
      )}

      {/* Step 2: Analyzing */}
      {step === 2 && (
        <div className="text-center py-12">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="w-16 h-16 border-4 border-purple-500/30 border-t-purple-500 rounded-full mx-auto mb-6"
          />
          <h3 className="text-xl font-bold text-white mb-2">Analyzing with AI...</h3>
          <p className="text-zinc-500">Comparing scope against field conditions using Claude AI</p>
          <p className="text-sm text-zinc-600 mt-2">Checking RCO codes, IRC requirements, and property claim law...</p>
        </div>
      )}

      {/* Step 3: Results */}
      {step === 3 && supplementResult && (
        <div className="space-y-6">
          {/* Summary Card */}
          <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/10 border border-green-500/30 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-green-500" />
                Supplement Analysis Complete
              </h4>
              <div className="text-right">
                <p className="text-sm text-zinc-400">Total Supplement</p>
                <p className="text-2xl font-bold text-green-400">
                  ${supplementResult.total_supplement_amount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            <p className="text-sm text-zinc-300">{supplementResult.summary}</p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowLetter(!showLetter)}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              {showLetter ? "Hide Letter" : "View Letter"}
            </button>
            <button
              onClick={downloadLetter}
              className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download Letter
            </button>
            <button
              onClick={() => toast.info("Email feature coming soon")}
              className="px-4 py-2 bg-gradient-to-r from-firestone-orange to-amber-500 text-white rounded-lg flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              Send to Adjuster
            </button>
          </div>

          {/* Letter Preview */}
          <AnimatePresence>
            {showLetter && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="bg-white text-black rounded-xl p-6 font-mono text-sm whitespace-pre-wrap max-h-96 overflow-y-auto">
                  {supplementResult.letter_content}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Supplement Items */}
          <div>
            <h4 className="font-medium text-white mb-3 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-firestone-orange" />
              Supplement Line Items ({supplementResult.supplement_items?.length || 0})
            </h4>
            <div className="space-y-3">
              {supplementResult.supplement_items?.map((item, index) => (
                <SupplementItemCard key={index} item={item} index={index} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SmartSupplementAutomation;
