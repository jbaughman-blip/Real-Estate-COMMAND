import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  FileText, Plus, Download, Send, Check, X, Clock, Eye,
  User, Pen, RefreshCw, Loader2, CreditCard
} from "lucide-react";

const ProposalsPage = ({ currentUser, API }) => {
  const [proposals, setProposals] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showSign, setShowSign] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  
  // Create form
  const [selectedContact, setSelectedContact] = useState("");
  const [packageType, setPackageType] = useState("better");
  const [lineItems, setLineItems] = useState([{ description: "", price: 0 }]);
  const [taxRate, setTaxRate] = useState(0);
  const [notes, setNotes] = useState("");
  
  // Signature canvas
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signedBy, setSignedBy] = useState("");

  const fetchData = useCallback(async () => {
    try {
      const [proposalsRes, contactsRes] = await Promise.all([
        axios.get(`${API}/proposals?rep_id=${currentUser.id}`),
        axios.get(`${API}/contacts?rep_id=${currentUser.id}`)
      ]);
      setProposals(proposalsRes.data);
      setContacts(contactsRes.data);
      
      // Check for package calculation from sessionStorage
      const savedCalc = sessionStorage.getItem('packageCalculation');
      if (savedCalc) {
        const calc = JSON.parse(savedCalc);
        setPackageType(Object.keys(calc.package).find(k => calc.package[k]) || "better");
        setLineItems([
          { description: `${calc.package.name} Package - ${calc.squares} squares`, price: calc.base_price },
          ...calc.addons.map(a => ({ description: a.type.replace("_", " "), price: a.price }))
        ]);
        setTaxRate(7.25);
        sessionStorage.removeItem('packageCalculation');
        setShowCreate(true);
      }
    } catch (e) {
      console.error("Error fetching data:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Canvas drawing functions
  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.lineTo(x, y);
    ctx.strokeStyle = '#E8563A';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { description: "", price: 0 }]);
  };

  const updateLineItem = (index, field, value) => {
    const updated = [...lineItems];
    updated[index][field] = field === "price" ? parseFloat(value) || 0 : value;
    setLineItems(updated);
  };

  const removeLineItem = (index) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const calculateTotal = () => {
    const subtotal = lineItems.reduce((sum, item) => sum + item.price, 0);
    const tax = subtotal * (taxRate / 100);
    return { subtotal, tax, total: subtotal + tax };
  };

  const handleCreate = async () => {
    if (!selectedContact) {
      toast.error("Please select a contact");
      return;
    }
    if (lineItems.length === 0 || !lineItems[0].description) {
      toast.error("Please add at least one line item");
      return;
    }

    setIsCreating(true);
    try {
      await axios.post(`${API}/proposals`, {
        rep_id: currentUser.id,
        contact_id: selectedContact,
        package_type: packageType,
        line_items: lineItems,
        tax_rate: taxRate,
        notes: notes
      });
      toast.success("Proposal created!");
      setShowCreate(false);
      resetForm();
      fetchData();
    } catch (e) {
      toast.error("Failed to create proposal");
    }
    setIsCreating(false);
  };

  const handleSign = async (proposalId) => {
    const canvas = canvasRef.current;
    const signatureData = canvas.toDataURL();
    
    if (!signedBy.trim()) {
      toast.error("Please enter your name");
      return;
    }

    try {
      await axios.post(`${API}/proposals/${proposalId}/sign`, {
        signature: signatureData,
        signed_by: signedBy
      });
      toast.success("Proposal signed successfully!");
      setShowSign(null);
      setSignedBy("");
      fetchData();
    } catch (e) {
      toast.error("Failed to sign proposal");
    }
  };

  const downloadPDF = (proposalId) => {
    window.open(`${API}/proposals/${proposalId}/pdf`, '_blank');
  };

  const createPaymentLink = async (proposal) => {
    try {
      const res = await axios.post(`${API}/payments/create-checkout`, {
        amount: proposal.total,
        proposal_id: proposal.id,
        contact_id: proposal.contact_id,
        rep_id: currentUser.id,
        description: `Proposal ${proposal.proposal_number}`,
        origin_url: window.location.origin
      });
      window.open(res.data.url, '_blank');
    } catch (e) {
      toast.error("Failed to create payment link");
    }
  };

  const resetForm = () => {
    setSelectedContact("");
    setPackageType("better");
    setLineItems([{ description: "", price: 0 }]);
    setTaxRate(0);
    setNotes("");
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "draft": return "bg-zinc-500/20 text-zinc-400";
      case "sent": return "bg-blue-500/20 text-blue-400";
      case "viewed": return "bg-purple-500/20 text-purple-400";
      case "signed": return "bg-green-500/20 text-green-400";
      case "expired": return "bg-red-500/20 text-red-400";
      default: return "bg-zinc-500/20 text-zinc-400";
    }
  };

  const totals = calculateTotal();

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="proposals-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <FileText className="w-8 h-8 text-firestone-orange" />
            Proposals
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Create and manage customer proposals with digital signing</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchData} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg">
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
          >
            <Plus className="w-4 h-4" />
            New Proposal
          </button>
        </div>
      </div>

      {/* Proposal List */}
      <div className="space-y-3">
        {proposals.length === 0 ? (
          <div className="glass-card rounded-xl p-12 text-center">
            <FileText className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
            <h3 className="font-heading text-lg font-semibold mb-2">No Proposals Yet</h3>
            <p className="text-zinc-500 text-sm mb-4">Create your first proposal to get started</p>
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
            >
              Create Proposal
            </button>
          </div>
        ) : (
          proposals.map(proposal => (
            <motion.div
              key={proposal.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-xl p-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
                    <FileText className="w-6 h-6 text-firestone-orange" />
                  </div>
                  <div>
                    <p className="font-heading font-semibold">{proposal.proposal_number}</p>
                    <p className="text-sm text-zinc-400">{proposal.customer_name}</p>
                    <p className="text-xs text-zinc-500 capitalize">{proposal.package_type} Package</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-heading text-lg font-bold">${proposal.total?.toLocaleString()}</p>
                    <p className="text-xs text-zinc-500">
                      Valid until {new Date(proposal.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                  
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(proposal.status)}`}>
                    {proposal.status}
                  </span>
                  
                  <div className="flex gap-1">
                    <button
                      onClick={() => downloadPDF(proposal.id)}
                      className="p-2 hover:bg-zinc-800 rounded-lg"
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {proposal.status !== "signed" && (
                      <button
                        onClick={() => setShowSign(proposal)}
                        className="p-2 hover:bg-green-500/20 rounded-lg text-green-400"
                        title="Sign Proposal"
                      >
                        <Pen className="w-4 h-4" />
                      </button>
                    )}
                    {proposal.status === "signed" && (
                      <button
                        onClick={() => createPaymentLink(proposal)}
                        className="p-2 hover:bg-blue-500/20 rounded-lg text-blue-400"
                        title="Request Payment"
                      >
                        <CreditCard className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              
              {proposal.status === "signed" && (
                <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center gap-2 text-sm text-green-400">
                  <Check className="w-4 h-4" />
                  Signed by {proposal.signed_by} on {new Date(proposal.signed_at).toLocaleDateString()}
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-card rounded-xl"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h2 className="font-heading font-semibold">Create Proposal</h2>
              <button onClick={() => { setShowCreate(false); resetForm(); }} className="p-2 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Customer</label>
                  <select
                    value={selectedContact}
                    onChange={(e) => setSelectedContact(e.target.value)}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                  >
                    <option value="">Select contact...</option>
                    {contacts.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Package</label>
                  <select
                    value={packageType}
                    onChange={(e) => setPackageType(e.target.value)}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                  >
                    <option value="good">Good</option>
                    <option value="better">Better</option>
                    <option value="best">Best</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-sm text-zinc-400">Line Items</label>
                  <button onClick={addLineItem} className="text-xs text-firestone-orange">+ Add Item</button>
                </div>
                {lineItems.map((item, i) => (
                  <div key={i} className="flex gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="Description"
                      value={item.description}
                      onChange={(e) => updateLineItem(i, "description", e.target.value)}
                      className="flex-1 px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
                    />
                    <input
                      type="number"
                      placeholder="Price"
                      value={item.price}
                      onChange={(e) => updateLineItem(i, "price", e.target.value)}
                      className="w-32 px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
                    />
                    {lineItems.length > 1 && (
                      <button onClick={() => removeLineItem(i)} className="p-2 text-red-400">
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-sm text-zinc-400 mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  value={taxRate}
                  onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                  className="w-32 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                />
              </div>

              <div className="bg-zinc-900/50 rounded-lg p-4">
                <div className="flex justify-between text-sm mb-1">
                  <span>Subtotal</span><span>${totals.subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mb-2">
                  <span>Tax</span><span>${totals.tax.toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-lg border-t border-zinc-800 pt-2">
                  <span>Total</span><span className="text-firestone-orange">${totals.total.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button onClick={() => { setShowCreate(false); resetForm(); }} className="flex-1 py-3 bg-zinc-800 rounded-lg">
                  Cancel
                </button>
                <button onClick={handleCreate} disabled={isCreating} className="flex-1 py-3 bg-firestone-orange text-white rounded-lg flex items-center justify-center gap-2">
                  {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Create
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Sign Modal */}
      {showSign && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-lg glass-card rounded-xl"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h2 className="font-heading font-semibold">Sign Proposal</h2>
              <button onClick={() => setShowSign(null)} className="p-2 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-zinc-900/50 rounded-lg p-4">
                <p className="text-sm text-zinc-400">Proposal: {showSign.proposal_number}</p>
                <p className="text-lg font-bold">{showSign.customer_name}</p>
                <p className="text-xl font-heading font-bold text-firestone-orange mt-2">
                  ${showSign.total?.toLocaleString()}
                </p>
              </div>

              <div>
                <label className="block text-sm text-zinc-400 mb-2">Your Name</label>
                <input
                  type="text"
                  value={signedBy}
                  onChange={(e) => setSignedBy(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-sm text-zinc-400">Signature</label>
                  <button onClick={clearSignature} className="text-xs text-firestone-orange">Clear</button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={400}
                  height={150}
                  className="w-full bg-white rounded-lg cursor-crosshair touch-none"
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                />
                <p className="text-xs text-zinc-500 mt-1">Draw your signature above</p>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setShowSign(null)} className="flex-1 py-3 bg-zinc-800 rounded-lg">
                  Cancel
                </button>
                <button
                  onClick={() => handleSign(showSign.id)}
                  className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  Sign & Accept
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default ProposalsPage;
