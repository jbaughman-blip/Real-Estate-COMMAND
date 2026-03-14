import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  FileText, Plus, Download, Send, Check, X, Clock, DollarSign,
  User, MapPin, Mail, Phone, Trash2, Eye, RefreshCw, Loader2
} from "lucide-react";

const InvoicesPage = ({ currentUser, API }) => {
  const [invoices, setInvoices] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [viewInvoice, setViewInvoice] = useState(null);
  
  // Create form state
  const [selectedContact, setSelectedContact] = useState("");
  const [lineItems, setLineItems] = useState([{ description: "", quantity: 1, unit_price: 0 }]);
  const [taxRate, setTaxRate] = useState(0);
  const [notes, setNotes] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [invoicesRes, contactsRes] = await Promise.all([
        axios.get(`${API}/invoices?rep_id=${currentUser.id}`),
        axios.get(`${API}/contacts?rep_id=${currentUser.id}`)
      ]);
      setInvoices(invoicesRes.data);
      setContacts(contactsRes.data);
    } catch (e) {
      console.error("Error fetching data:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const addLineItem = () => {
    setLineItems([...lineItems, { description: "", quantity: 1, unit_price: 0 }]);
  };

  const removeLineItem = (index) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const updateLineItem = (index, field, value) => {
    const updated = [...lineItems];
    updated[index][field] = field === "description" ? value : parseFloat(value) || 0;
    setLineItems(updated);
  };

  const calculateTotal = () => {
    const subtotal = lineItems.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
    const tax = subtotal * (taxRate / 100);
    return { subtotal, tax, total: subtotal + tax };
  };

  const handleCreateInvoice = async () => {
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
      await axios.post(`${API}/invoices`, {
        rep_id: currentUser.id,
        contact_id: selectedContact,
        line_items: lineItems,
        tax_rate: taxRate,
        notes: notes
      });
      toast.success("Invoice created!");
      setShowCreate(false);
      setSelectedContact("");
      setLineItems([{ description: "", quantity: 1, unit_price: 0 }]);
      setTaxRate(0);
      setNotes("");
      fetchData();
    } catch (e) {
      toast.error("Failed to create invoice");
    }
    setIsCreating(false);
  };

  const updateStatus = async (invoiceId, newStatus) => {
    try {
      await axios.put(`${API}/invoices/${invoiceId}/status`, { status: newStatus });
      toast.success(`Invoice marked as ${newStatus}`);
      fetchData();
    } catch (e) {
      toast.error("Failed to update status");
    }
  };

  const downloadPDF = (invoiceId) => {
    window.open(`${API}/invoices/${invoiceId}/pdf`, '_blank');
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "draft": return "bg-zinc-500/20 text-zinc-400";
      case "sent": return "bg-blue-500/20 text-blue-400";
      case "paid": return "bg-green-500/20 text-green-400";
      case "cancelled": return "bg-red-500/20 text-red-400";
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
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="invoices-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <FileText className="w-8 h-8 text-firestone-orange" />
            Invoices
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Create and manage customer invoices</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchData}
            className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
            data-testid="create-invoice-btn"
          >
            <Plus className="w-4 h-4" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold">{invoices.length}</p>
          <p className="text-xs text-zinc-500">Total Invoices</p>
        </div>
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold text-blue-400">
            {invoices.filter(i => i.status === "sent").length}
          </p>
          <p className="text-xs text-zinc-500">Pending Payment</p>
        </div>
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold text-green-400">
            ${invoices.filter(i => i.status === "paid").reduce((sum, i) => sum + i.total, 0).toLocaleString()}
          </p>
          <p className="text-xs text-zinc-500">Paid</p>
        </div>
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold text-yellow-400">
            ${invoices.filter(i => i.status === "sent").reduce((sum, i) => sum + i.total, 0).toLocaleString()}
          </p>
          <p className="text-xs text-zinc-500">Outstanding</p>
        </div>
      </div>

      {/* Invoice List */}
      <div className="space-y-3">
        {invoices.length === 0 ? (
          <div className="glass-card rounded-xl p-12 text-center">
            <FileText className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
            <h3 className="font-heading text-lg font-semibold mb-2">No Invoices Yet</h3>
            <p className="text-zinc-500 text-sm mb-4">Create your first invoice to get started</p>
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
            >
              Create Invoice
            </button>
          </div>
        ) : (
          invoices.map(invoice => (
            <motion.div
              key={invoice.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-xl p-4 hover:border-firestone-orange/30 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
                    <FileText className="w-6 h-6 text-firestone-orange" />
                  </div>
                  <div>
                    <p className="font-heading font-semibold">{invoice.invoice_number}</p>
                    <p className="text-sm text-zinc-400">{invoice.customer_name}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-heading text-lg font-bold">${invoice.total.toLocaleString()}</p>
                    <p className="text-xs text-zinc-500">
                      Due: {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                  
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(invoice.status)}`}>
                    {invoice.status}
                  </span>
                  
                  <div className="flex gap-1">
                    <button
                      onClick={() => downloadPDF(invoice.id)}
                      className="p-2 hover:bg-zinc-800 rounded-lg"
                      title="Download PDF"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    {invoice.status === "draft" && (
                      <button
                        onClick={() => updateStatus(invoice.id, "sent")}
                        className="p-2 hover:bg-blue-500/20 rounded-lg text-blue-400"
                        title="Mark as Sent"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                    {invoice.status === "sent" && (
                      <button
                        onClick={() => updateStatus(invoice.id, "paid")}
                        className="p-2 hover:bg-green-500/20 rounded-lg text-green-400"
                        title="Mark as Paid"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Create Invoice Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-card rounded-xl"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h2 className="font-heading font-semibold">Create Invoice</h2>
              <button onClick={() => setShowCreate(false)} className="p-2 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Contact Selection */}
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Customer</label>
                <select
                  value={selectedContact}
                  onChange={(e) => setSelectedContact(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                >
                  <option value="">Select a contact...</option>
                  {contacts.map(contact => (
                    <option key={contact.id} value={contact.id}>{contact.name} - {contact.address}</option>
                  ))}
                </select>
              </div>

              {/* Line Items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm text-zinc-400">Line Items</label>
                  <button
                    onClick={addLineItem}
                    className="text-xs text-firestone-orange hover:underline"
                  >
                    + Add Item
                  </button>
                </div>
                <div className="space-y-2">
                  {lineItems.map((item, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Description"
                        value={item.description}
                        onChange={(e) => updateLineItem(index, "description", e.target.value)}
                        className="flex-1 px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
                      />
                      <input
                        type="number"
                        placeholder="Qty"
                        value={item.quantity}
                        onChange={(e) => updateLineItem(index, "quantity", e.target.value)}
                        className="w-20 px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm text-center"
                      />
                      <input
                        type="number"
                        placeholder="Price"
                        value={item.unit_price}
                        onChange={(e) => updateLineItem(index, "unit_price", e.target.value)}
                        className="w-28 px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
                      />
                      {lineItems.length > 1 && (
                        <button
                          onClick={() => removeLineItem(index)}
                          className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Tax Rate */}
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  value={taxRate}
                  onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                  className="w-32 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional notes..."
                  rows={2}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg resize-none"
                />
              </div>

              {/* Totals */}
              <div className="bg-zinc-900/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Subtotal</span>
                  <span>${totals.subtotal.toLocaleString()}</span>
                </div>
                {taxRate > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">Tax ({taxRate}%)</span>
                    <span>${totals.tax.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-heading font-bold text-lg border-t border-zinc-800 pt-2">
                  <span>Total</span>
                  <span className="text-firestone-orange">${totals.total.toLocaleString()}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateInvoice}
                  disabled={isCreating}
                  className="flex-1 py-3 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Create Invoice
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default InvoicesPage;
