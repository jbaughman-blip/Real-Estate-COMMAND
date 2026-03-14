import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  FileText, DollarSign, Clock, CheckCircle2, XCircle, Send, AlertTriangle,
  Filter, Search, ChevronDown, ChevronUp, Eye, RotateCcw, CreditCard,
  TrendingUp, Calendar, Building2, User, RefreshCw, Download, Mail,
  PieChart, BarChart3, ArrowUpRight, ArrowDownRight
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

// Status badge component
const StatusBadge = ({ status }) => {
  const styles = {
    draft: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
    sent: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    signed: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    paid: "bg-green-500/20 text-green-400 border-green-500/30",
    void: "bg-red-500/20 text-red-400 border-red-500/30"
  };

  const icons = {
    draft: FileText,
    sent: Send,
    signed: CheckCircle2,
    paid: CreditCard,
    void: XCircle
  };

  const Icon = icons[status] || FileText;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${styles[status] || styles.draft}`}>
      <Icon className="w-3 h-3" />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
};

// Aging badge component
const AgingBadge = ({ bucket, daysOld }) => {
  const styles = {
    "0-30": "bg-green-500/20 text-green-400",
    "31-60": "bg-yellow-500/20 text-yellow-400",
    "61-90": "bg-orange-500/20 text-orange-400",
    "90+": "bg-red-500/20 text-red-400"
  };

  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[bucket]}`}>
      {daysOld} days
    </span>
  );
};

// Summary Card Component
const SummaryCard = ({ title, value, subvalue, icon: Icon, color, trend }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4"
  >
    <div className="flex items-start justify-between">
      <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      {trend && (
        <div className={`flex items-center gap-1 text-xs ${trend > 0 ? 'text-green-400' : 'text-red-400'}`}>
          {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
          {Math.abs(trend)}%
        </div>
      )}
    </div>
    <p className="text-2xl font-bold text-white mt-3">{value}</p>
    <p className="text-sm text-zinc-500">{title}</p>
    {subvalue && <p className="text-xs text-zinc-600 mt-1">{subvalue}</p>}
  </motion.div>
);

// Aging Chart Component
const AgingChart = ({ aging }) => {
  const buckets = ["0-30", "31-60", "61-90", "90+"];
  const colors = {
    "0-30": "bg-green-500",
    "31-60": "bg-yellow-500",
    "61-90": "bg-orange-500",
    "90+": "bg-red-500"
  };
  
  const maxAmount = Math.max(...buckets.map(b => aging[b]?.amount || 0));

  return (
    <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
      <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
        <BarChart3 className="w-4 h-4 text-purple-400" />
        Aging Report
      </h3>
      <div className="space-y-3">
        {buckets.map(bucket => {
          const data = aging[bucket] || { count: 0, amount: 0 };
          const percentage = maxAmount > 0 ? (data.amount / maxAmount) * 100 : 0;
          
          return (
            <div key={bucket}>
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="text-zinc-400">{bucket} days</span>
                <span className="text-white font-medium">${data.amount.toLocaleString()}</span>
              </div>
              <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percentage}%` }}
                  transition={{ duration: 0.5, delay: 0.1 }}
                  className={`h-full ${colors[bucket]} rounded-full`}
                />
              </div>
              <p className="text-xs text-zinc-600 mt-0.5">{data.count} invoice{data.count !== 1 ? 's' : ''}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Invoice Row Component
const InvoiceRow = ({ invoice, onAction }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      layout
      className="bg-zinc-900/40 border border-zinc-800 rounded-xl overflow-hidden"
    >
      <div 
        className="p-4 cursor-pointer hover:bg-zinc-800/30 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              invoice.invoice_type === "insurance" ? "bg-blue-500/20" : "bg-purple-500/20"
            }`}>
              {invoice.invoice_type === "insurance" ? (
                <Building2 className="w-5 h-5 text-blue-400" />
              ) : (
                <User className="w-5 h-5 text-purple-400" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm text-purple-400">{invoice.invoice_number}</span>
                <StatusBadge status={invoice.status} />
              </div>
              <p className="text-white font-medium">{invoice.customer_name}</p>
              <p className="text-xs text-zinc-500">{invoice.address}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-lg font-bold text-white">${invoice.total_amount?.toLocaleString()}</p>
              <AgingBadge bucket={invoice.aging_bucket} daysOld={invoice.days_outstanding} />
            </div>
            {expanded ? <ChevronUp className="w-5 h-5 text-zinc-500" /> : <ChevronDown className="w-5 h-5 text-zinc-500" />}
          </div>
        </div>
      </div>
      
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-zinc-800 overflow-hidden"
          >
            <div className="p-4 grid grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-zinc-500">Created</p>
                <p className="text-sm text-white">{new Date(invoice.created_at).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Type</p>
                <p className="text-sm text-white capitalize">{invoice.invoice_type}</p>
              </div>
              {invoice.claim_number && (
                <div>
                  <p className="text-xs text-zinc-500">Claim #</p>
                  <p className="text-sm text-white">{invoice.claim_number}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-zinc-500">Amount Paid</p>
                <p className="text-sm text-green-400">${(invoice.amount_paid || 0).toLocaleString()}</p>
              </div>
            </div>
            
            <div className="px-4 pb-4 flex gap-2">
              <button
                onClick={() => onAction("view", invoice)}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                View
              </button>
              {invoice.status !== "paid" && invoice.status !== "void" && (
                <>
                  <button
                    onClick={() => onAction("resend", invoice)}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm flex items-center gap-2"
                  >
                    <Mail className="w-4 h-4" />
                    Resend
                  </button>
                  <button
                    onClick={() => onAction("markPaid", invoice)}
                    className="px-3 py-1.5 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg text-sm flex items-center gap-2"
                  >
                    <CreditCard className="w-4 h-4" />
                    Mark Paid
                  </button>
                  <button
                    onClick={() => onAction("void", invoice)}
                    className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg text-sm flex items-center gap-2"
                  >
                    <XCircle className="w-4 h-4" />
                    Void
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// Main Invoice History Page
const InvoiceHistoryPage = () => {
  const [invoices, setInvoices] = useState([]);
  const [summary, setSummary] = useState(null);
  const [agingReport, setAgingReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: "", type: "" });
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [invoicesRes, summaryRes, agingRes] = await Promise.all([
        axios.get(`${API}/api/invoices/history/all`, {
          params: { status: filter.status || undefined, invoice_type: filter.type || undefined }
        }),
        axios.get(`${API}/api/invoices/history/summary`),
        axios.get(`${API}/api/invoices/history/aging-report`)
      ]);
      
      setInvoices(invoicesRes.data.invoices || []);
      setSummary(summaryRes.data);
      setAgingReport(agingRes.data);
    } catch (err) {
      toast.error("Failed to load invoice data");
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [filter]);

  // Handle actions
  const handleAction = async (action, invoice) => {
    try {
      switch (action) {
        case "view":
          // Open invoice preview in new tab
          const html = await axios.get(`${API}/api/invoices/${invoice.id}/html`);
          const win = window.open("", "_blank");
          win.document.write(html.data.html);
          win.document.close();
          break;
          
        case "resend":
          const email = prompt("Enter email address to resend invoice:");
          if (email) {
            await axios.post(`${API}/api/invoices/${invoice.id}/resend?email_to=${encodeURIComponent(email)}`);
            toast.success("Invoice resent!");
          }
          break;
          
        case "markPaid":
          if (confirm("Mark this invoice as paid?")) {
            await axios.post(`${API}/api/invoices/${invoice.id}/mark-paid`);
            toast.success("Invoice marked as paid");
            fetchData();
          }
          break;
          
        case "void":
          if (confirm("Are you sure you want to void this invoice?")) {
            await axios.put(`${API}/api/invoices/${invoice.id}/status?status=void`);
            toast.success("Invoice voided");
            fetchData();
          }
          break;
      }
    } catch (err) {
      toast.error("Action failed");
    }
  };

  // Filter invoices by search
  const filteredInvoices = invoices.filter(inv => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      inv.invoice_number?.toLowerCase().includes(q) ||
      inv.customer_name?.toLowerCase().includes(q) ||
      inv.address?.toLowerCase().includes(q) ||
      inv.claim_number?.toLowerCase().includes(q)
    );
  });

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="invoice-history-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Invoice History</h1>
          <p className="text-zinc-500">Track payments, aging, and outstanding balances</p>
        </div>
        <button
          onClick={fetchData}
          data-testid="refresh-btn"
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="summary-cards">
          <SummaryCard
            title="Total Outstanding"
            value={`$${agingReport?.total_outstanding?.toLocaleString() || 0}`}
            subvalue={`${agingReport?.total_invoices || 0} invoices`}
            icon={DollarSign}
            color="bg-gradient-to-br from-red-500 to-orange-600"
          />
          <SummaryCard
            title="Paid This Month"
            value={`$${summary.this_month?.paid?.toLocaleString() || 0}`}
            subvalue={`of $${summary.this_month?.total?.toLocaleString() || 0} invoiced`}
            icon={CreditCard}
            color="bg-gradient-to-br from-green-500 to-emerald-600"
          />
          <SummaryCard
            title="Invoices Sent"
            value={summary.by_status?.sent?.count || 0}
            subvalue={`$${summary.by_status?.sent?.total?.toLocaleString() || 0}`}
            icon={Send}
            color="bg-gradient-to-br from-blue-500 to-cyan-600"
          />
          <SummaryCard
            title="Awaiting Signature"
            value={summary.by_status?.signed?.count || 0}
            subvalue={`$${summary.by_status?.signed?.total?.toLocaleString() || 0}`}
            icon={FileText}
            color="bg-gradient-to-br from-purple-500 to-indigo-600"
          />
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Invoice List */}
        <div className="lg:col-span-2 space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search invoices..."
                data-testid="invoice-search-input"
                className="w-full pl-10 pr-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
              />
            </div>
            <select
              value={filter.status}
              onChange={(e) => setFilter({ ...filter, status: e.target.value })}
              data-testid="status-filter-select"
              className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="signed">Signed</option>
              <option value="paid">Paid</option>
              <option value="void">Void</option>
            </select>
            <select
              value={filter.type}
              onChange={(e) => setFilter({ ...filter, type: e.target.value })}
              data-testid="type-filter-select"
              className="px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm focus:border-purple-500 focus:outline-none"
            >
              <option value="">All Types</option>
              <option value="insurance">Insurance</option>
              <option value="customer">Customer</option>
            </select>
          </div>

          {/* Invoice List */}
          <div className="space-y-3" data-testid="invoice-list">
            {filteredInvoices.length === 0 ? (
              <div className="text-center py-12 bg-zinc-900/40 border border-zinc-800 rounded-xl">
                <FileText className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
                <p className="text-zinc-500">No invoices found</p>
                <p className="text-xs text-zinc-600 mt-1">Create your first invoice from the Xactimate tab</p>
              </div>
            ) : (
              filteredInvoices.map(invoice => (
                <InvoiceRow key={invoice.id} invoice={invoice} onAction={handleAction} />
              ))
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Aging Report */}
          {agingReport && <AgingChart aging={agingReport.aging} />}

          {/* Status Breakdown */}
          {summary && (
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
              <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-purple-400" />
                By Status
              </h3>
              <div className="space-y-2">
                {Object.entries(summary.by_status || {}).map(([status, data]) => (
                  <div key={status} className="flex items-center justify-between">
                    <StatusBadge status={status} />
                    <div className="text-right">
                      <span className="text-white font-medium">{data.count}</span>
                      <span className="text-xs text-zinc-500 ml-2">${data.total?.toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
            <h3 className="font-semibold text-white mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <button
                onClick={() => setFilter({ status: "", type: "" })}
                className="w-full py-2 px-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm text-left flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4 text-zinc-400" />
                Reset Filters
              </button>
              <button
                onClick={() => {
                  const csv = filteredInvoices.map(inv => 
                    `${inv.invoice_number},${inv.customer_name},${inv.total_amount},${inv.status},${inv.days_outstanding}`
                  ).join('\n');
                  const blob = new Blob([`Invoice #,Customer,Amount,Status,Days Old\n${csv}`], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'invoices.csv';
                  a.click();
                }}
                className="w-full py-2 px-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm text-left flex items-center gap-2"
              >
                <Download className="w-4 h-4 text-zinc-400" />
                Export to CSV
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InvoiceHistoryPage;
