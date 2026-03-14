import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  FileText, Plus, X, Search, Download, Send, Trash2, Check,
  DollarSign, Building2, User, Calendar, Hash, Shield, PenTool,
  Eye, ChevronDown, ChevronUp, Loader2, Mail, AlertCircle, FileCheck
} from "lucide-react";
import { toast } from "sonner";

// Invoice Line Item Row
const InvoiceLineItem = ({ item, index, onUpdate, onRemove, onCodeLookup }) => {
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const searchRef = useRef(null);

  const handleCodeSearch = async (value) => {
    onUpdate(index, "xactimate_code", value.toUpperCase());
    
    if (value.length >= 2) {
      setSearching(true);
      try {
        const res = await onCodeLookup(value);
        setSearchResults(res.results || []);
      } catch (e) {
        setSearchResults([]);
      }
      setSearching(false);
    } else {
      setSearchResults([]);
    }
  };

  const selectCode = (code) => {
    onUpdate(index, "xactimate_code", code.code);
    onUpdate(index, "description", code.description);
    onUpdate(index, "unit", code.unit);
    onUpdate(index, "unit_price", code.base_price);
    onUpdate(index, "category", code.category);
    setSearchResults([]);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchResults([]);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex items-start gap-2 p-3 bg-zinc-800/50 rounded-lg relative">
      {/* Code Input with Search */}
      <div className="relative w-28" ref={searchRef}>
        <input
          type="text"
          value={item.xactimate_code}
          onChange={(e) => handleCodeSearch(e.target.value)}
          placeholder="Code"
          className="w-full px-2 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-mono uppercase focus:border-purple-500 focus:outline-none"
        />
        {searching && (
          <div className="absolute right-2 top-2">
            <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
          </div>
        )}
        {searchResults.length > 0 && (
          <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl max-h-48 overflow-y-auto">
            {searchResults.map((code, i) => (
              <button
                key={i}
                onClick={() => selectCode(code)}
                className="w-full px-3 py-2 text-left hover:bg-zinc-800 border-b border-zinc-800 last:border-0"
              >
                <span className="font-mono text-purple-400 text-xs">{code.code}</span>
                <p className="text-xs text-zinc-300 truncate">{code.description}</p>
                <span className="text-xs text-zinc-500">${code.base_price}/{code.unit}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Description */}
      <input
        type="text"
        value={item.description}
        onChange={(e) => onUpdate(index, "description", e.target.value)}
        placeholder="Description"
        className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
      />

      {/* Quantity */}
      <input
        type="number"
        value={item.quantity || ""}
        onChange={(e) => {
          const qty = parseFloat(e.target.value) || 0;
          onUpdate(index, "quantity", qty);
          onUpdate(index, "total", qty * item.unit_price);
        }}
        placeholder="Qty"
        className="w-20 px-2 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-center focus:border-purple-500 focus:outline-none"
      />

      {/* Unit */}
      <select
        value={item.unit}
        onChange={(e) => onUpdate(index, "unit", e.target.value)}
        className="w-16 px-1 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs focus:border-purple-500 focus:outline-none"
      >
        <option value="SQ">SQ</option>
        <option value="SF">SF</option>
        <option value="LF">LF</option>
        <option value="EA">EA</option>
      </select>

      {/* Unit Price */}
      <div className="relative w-24">
        <span className="absolute left-2 top-2.5 text-zinc-500 text-sm">$</span>
        <input
          type="number"
          step="0.01"
          value={item.unit_price || ""}
          onChange={(e) => {
            const price = parseFloat(e.target.value) || 0;
            onUpdate(index, "unit_price", price);
            onUpdate(index, "total", item.quantity * price);
          }}
          placeholder="Price"
          className="w-full pl-6 pr-2 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
        />
      </div>

      {/* Total */}
      <div className="w-24 text-right">
        <p className="text-sm font-bold text-purple-400">${(item.total || 0).toFixed(2)}</p>
      </div>

      {/* Remove */}
      <button
        onClick={() => onRemove(index)}
        className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

// Signature Pad Component
const SignaturePad = ({ onSign }) => {
  const [signerName, setSignerName] = useState("");
  const [agreed, setAgreed] = useState(false);

  const handleSign = () => {
    if (!signerName.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (!agreed) {
      toast.error("Please agree to the terms");
      return;
    }
    onSign({
      signer_name: signerName,
      signature_data: signerName, // Using typed name as signature
      signed_at: new Date().toISOString()
    });
  };

  return (
    <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-4">
      <h4 className="font-semibold text-white flex items-center gap-2">
        <PenTool className="w-4 h-4 text-purple-400" />
        Digital Signature
      </h4>
      
      <div>
        <label className="block text-sm text-zinc-400 mb-2">Type your full name to sign</label>
        <input
          type="text"
          value={signerName}
          onChange={(e) => setSignerName(e.target.value)}
          placeholder="John Smith"
          className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg text-lg font-serif italic focus:border-purple-500 focus:outline-none"
        />
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-1 w-4 h-4 rounded border-zinc-600 text-purple-500 focus:ring-purple-500"
        />
        <span className="text-sm text-zinc-400">
          I acknowledge that by typing my name above, I am providing my electronic signature and agree to the invoice terms.
        </span>
      </label>

      <button
        onClick={handleSign}
        disabled={!signerName.trim() || !agreed}
        className="w-full py-3 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
      >
        <PenTool className="w-5 h-5" />
        Sign Invoice
      </button>
    </div>
  );
};

// Main Invoice Builder Component
const XactimateInvoiceBuilder = ({ contact, API, onClose }) => {
  const [invoiceType, setInvoiceType] = useState("insurance");
  const [lineItems, setLineItems] = useState([
    { xactimate_code: "", description: "", quantity: 1, unit: "SQ", unit_price: 0, total: 0, category: "" }
  ]);
  const [claimInfo, setClaimInfo] = useState({
    claim_number: contact?.claim_number || "",
    policy_number: contact?.policy_number || "",
    date_of_loss: contact?.date_of_loss || ""
  });
  const [includeDepreciation, setIncludeDepreciation] = useState(false);
  const [depreciationAmount, setDepreciationAmount] = useState(0);
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("Payment due upon receipt. We accept cash, check, and all major credit cards.");
  
  const [showPreview, setShowPreview] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [currentInvoice, setCurrentInvoice] = useState(null);
  const [showSignature, setShowSignature] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [emailTo, setEmailTo] = useState(invoiceType === "insurance" ? (contact?.adjuster_email || "") : (contact?.email || ""));

  // Update email when type changes
  useEffect(() => {
    setEmailTo(invoiceType === "insurance" ? (contact?.adjuster_email || "") : (contact?.email || ""));
  }, [invoiceType, contact]);

  const subtotal = lineItems.reduce((sum, item) => sum + (item.total || 0), 0);
  const finalTotal = includeDepreciation ? subtotal - depreciationAmount : subtotal;

  // Code lookup function
  const handleCodeLookup = async (query) => {
    const res = await axios.get(`${API}/invoices/codes/search?q=${query}&limit=10`);
    return res.data;
  };

  // Add line item
  const addLineItem = () => {
    setLineItems([...lineItems, {
      xactimate_code: "",
      description: "",
      quantity: 1,
      unit: "SQ",
      unit_price: 0,
      total: 0,
      category: ""
    }]);
  };

  // Update line item
  const updateLineItem = (index, field, value) => {
    const updated = [...lineItems];
    updated[index][field] = value;
    setLineItems(updated);
  };

  // Remove line item
  const removeLineItem = (index) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((_, i) => i !== index));
    }
  };

  // Create invoice
  const createInvoice = async () => {
    if (lineItems.every(item => !item.description)) {
      toast.error("Please add at least one line item");
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(`${API}/invoices/create`, {
        job_id: contact.id,
        invoice_type: invoiceType,
        line_items: lineItems.filter(item => item.description),
        claim_number: claimInfo.claim_number,
        policy_number: claimInfo.policy_number,
        date_of_loss: claimInfo.date_of_loss,
        include_depreciation: includeDepreciation,
        depreciation_amount: depreciationAmount,
        notes,
        terms
      });

      setCurrentInvoice(res.data);
      toast.success(`Invoice ${res.data.invoice_number} created!`);
      
      // Get preview
      const previewRes = await axios.get(`${API}/invoices/${res.data.invoice_id}/html`);
      setPreviewHtml(previewRes.data.html);
      setShowPreview(true);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create invoice");
    }
    setLoading(false);
  };

  // Sign invoice
  const handleSign = async (signatureData) => {
    if (!currentInvoice) return;
    
    try {
      await axios.post(`${API}/invoices/${currentInvoice.invoice_id}/sign`, signatureData);
      toast.success("Invoice signed successfully!");
      setShowSignature(false);
      
      // Refresh preview
      const previewRes = await axios.get(`${API}/invoices/${currentInvoice.invoice_id}/html`);
      setPreviewHtml(previewRes.data.html);
    } catch (err) {
      toast.error("Failed to sign invoice");
    }
  };

  // Send invoice
  const sendInvoice = async () => {
    if (!currentInvoice || !emailTo) {
      toast.error("Please enter an email address");
      return;
    }

    setSending(true);
    try {
      await axios.post(`${API}/invoices/${currentInvoice.invoice_id}/send?email_to=${encodeURIComponent(emailTo)}`);
      toast.success(`Invoice sent to ${emailTo}`);
    } catch (err) {
      toast.error("Failed to send invoice");
    }
    setSending(false);
  };

  // Download as PDF (using print)
  const downloadPdf = () => {
    const printWindow = window.open("", "_blank");
    printWindow.document.write(previewHtml);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.print();
    };
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-zinc-900 rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Xactimate Invoice Builder</h2>
              <p className="text-xs text-zinc-500">{contact?.name} - {contact?.address}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!showPreview ? (
            <>
              {/* Invoice Type Toggle */}
              <div className="flex gap-2">
                <button
                  onClick={() => setInvoiceType("insurance")}
                  className={`flex-1 py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-all ${
                    invoiceType === "insurance"
                      ? "bg-purple-500 text-white"
                      : "bg-zinc-800 text-zinc-400 hover:text-white"
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                  Insurance Claim Invoice
                </button>
                <button
                  onClick={() => setInvoiceType("customer")}
                  className={`flex-1 py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-all ${
                    invoiceType === "customer"
                      ? "bg-purple-500 text-white"
                      : "bg-zinc-800 text-zinc-400 hover:text-white"
                  }`}
                >
                  <User className="w-4 h-4" />
                  Customer Invoice
                </button>
              </div>

              {/* Claim Info (for insurance invoices) */}
              {invoiceType === "insurance" && (
                <div className="bg-zinc-800/50 border border-zinc-700 rounded-xl p-4">
                  <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-purple-400" />
                    Claim Information
                  </h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">Claim Number</label>
                      <div className="relative">
                        <Hash className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
                        <input
                          type="text"
                          value={claimInfo.claim_number}
                          onChange={(e) => setClaimInfo({ ...claimInfo, claim_number: e.target.value })}
                          placeholder="CLM-123456"
                          className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">Policy Number</label>
                      <input
                        type="text"
                        value={claimInfo.policy_number}
                        onChange={(e) => setClaimInfo({ ...claimInfo, policy_number: e.target.value })}
                        placeholder="POL-789012"
                        className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-500 mb-1">Date of Loss</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
                        <input
                          type="date"
                          value={claimInfo.date_of_loss}
                          onChange={(e) => setClaimInfo({ ...claimInfo, date_of_loss: e.target.value })}
                          className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Line Items */}
              <div className="bg-zinc-800/50 border border-zinc-700 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-medium text-white flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-purple-400" />
                    Line Items
                  </h3>
                  <button
                    onClick={addLineItem}
                    className="px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Add Item
                  </button>
                </div>

                {/* Header Row */}
                <div className="flex items-center gap-2 px-3 py-2 text-xs text-zinc-500 uppercase">
                  <span className="w-28">Code</span>
                  <span className="flex-1">Description</span>
                  <span className="w-20 text-center">Qty</span>
                  <span className="w-16 text-center">Unit</span>
                  <span className="w-24 text-center">Price</span>
                  <span className="w-24 text-right">Total</span>
                  <span className="w-10"></span>
                </div>

                {/* Line Items */}
                <div className="space-y-2">
                  {lineItems.map((item, index) => (
                    <InvoiceLineItem
                      key={index}
                      item={item}
                      index={index}
                      onUpdate={updateLineItem}
                      onRemove={removeLineItem}
                      onCodeLookup={handleCodeLookup}
                    />
                  ))}
                </div>

                {/* Totals */}
                <div className="mt-4 pt-4 border-t border-zinc-700 space-y-2">
                  <div className="flex justify-end items-center gap-4">
                    <span className="text-zinc-400">Subtotal (RCV):</span>
                    <span className="w-32 text-right text-lg font-bold text-white">${subtotal.toFixed(2)}</span>
                  </div>
                  
                  {invoiceType === "insurance" && (
                    <div className="flex justify-end items-center gap-4">
                      <label className="flex items-center gap-2 text-zinc-400">
                        <input
                          type="checkbox"
                          checked={includeDepreciation}
                          onChange={(e) => setIncludeDepreciation(e.target.checked)}
                          className="w-4 h-4 rounded border-zinc-600 text-purple-500"
                        />
                        Include Depreciation:
                      </label>
                      {includeDepreciation && (
                        <div className="relative w-32">
                          <span className="absolute left-2 top-2 text-zinc-500">-$</span>
                          <input
                            type="number"
                            value={depreciationAmount || ""}
                            onChange={(e) => setDepreciationAmount(parseFloat(e.target.value) || 0)}
                            className="w-full pl-7 pr-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded-lg text-sm text-red-400 text-right"
                          />
                        </div>
                      )}
                    </div>
                  )}
                  
                  <div className="flex justify-end items-center gap-4 pt-2 border-t border-zinc-700">
                    <span className="text-white font-semibold">
                      {invoiceType === "insurance" && includeDepreciation ? "ACV Total:" : "Total:"}
                    </span>
                    <span className="w-32 text-right text-2xl font-bold text-purple-400">${finalTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Notes & Terms */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Notes</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    placeholder="Additional notes for this invoice..."
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Payment Terms</label>
                  <textarea
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none resize-none"
                  />
                </div>
              </div>
            </>
          ) : (
            /* Preview Mode */
            <div className="space-y-4">
              {/* Preview Actions */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setShowPreview(false)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center gap-2"
                >
                  <ChevronDown className="w-4 h-4 rotate-90" />
                  Back to Edit
                </button>
                
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowSignature(true)}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center gap-2"
                  >
                    <PenTool className="w-4 h-4" />
                    Add Signature
                  </button>
                  <button
                    onClick={downloadPdf}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Download PDF
                  </button>
                </div>
              </div>

              {/* Email Send */}
              <div className="flex items-center gap-3 p-4 bg-zinc-800/50 border border-zinc-700 rounded-xl">
                <Mail className="w-5 h-5 text-purple-400" />
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder={invoiceType === "insurance" ? "Adjuster email..." : "Customer email..."}
                  className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
                />
                <button
                  onClick={sendInvoice}
                  disabled={sending || !emailTo}
                  className="px-4 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-lg flex items-center gap-2 disabled:opacity-50"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Send Invoice
                </button>
              </div>

              {/* Signature Modal */}
              <AnimatePresence>
                {showSignature && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
                    onClick={() => setShowSignature(false)}
                  >
                    <motion.div
                      initial={{ scale: 0.95 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0.95 }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-md"
                    >
                      <SignaturePad onSign={handleSign} />
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Invoice Preview */}
              <div className="bg-white rounded-xl overflow-hidden shadow-2xl">
                <iframe
                  srcDoc={previewHtml}
                  title="Invoice Preview"
                  className="w-full h-[600px] border-0"
                />
              </div>

              {/* Invoice Info */}
              {currentInvoice && (
                <div className="flex items-center justify-between p-3 bg-green-500/10 border border-green-500/30 rounded-xl">
                  <div className="flex items-center gap-2">
                    <FileCheck className="w-5 h-5 text-green-500" />
                    <span className="text-green-400 font-medium">Invoice {currentInvoice.invoice_number} created</span>
                  </div>
                  <span className="text-green-400 font-bold">${currentInvoice.total_amount?.toFixed(2)}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {!showPreview && (
          <div className="p-4 border-t border-zinc-800 flex justify-end gap-3">
            <button
              onClick={onClose}
              className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl"
            >
              Cancel
            </button>
            <button
              onClick={createInvoice}
              disabled={loading || lineItems.every(item => !item.description)}
              className="px-6 py-2.5 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-xl font-medium flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  Preview Invoice
                </>
              )}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default XactimateInvoiceBuilder;
