import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  DollarSign, Clock, CheckCircle2, Calendar, TrendingUp,
  Download, RefreshCw, ChevronRight, Wallet
} from "lucide-react";

const PayoutsPage = ({ currentUser, API }) => {
  const [payouts, setPayouts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");

  const fetchData = useCallback(async () => {
    try {
      const [payoutsRes, summaryRes] = await Promise.all([
        axios.get(`${API}/payouts?rep_id=${currentUser.id}`),
        axios.get(`${API}/payouts/summary?rep_id=${currentUser.id}`)
      ]);
      setPayouts(payoutsRes.data);
      setSummary(summaryRes.data);
    } catch (e) {
      console.error("Error fetching payouts:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredPayouts = payouts.filter(p => 
    activeTab === "all" || p.status === activeTab
  );

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  const getNextPayDate = () => {
    if (!summary?.next_pay_date) return "Calculating...";
    const date = new Date(summary.next_pay_date);
    const now = new Date();
    const diff = Math.ceil((date - now) / (1000 * 60 * 60 * 24));
    return `${date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })} (${diff} days)`;
  };

  const downloadStatement = async () => {
    try {
      window.open(`${API}/reports/commission-statement?rep_id=${currentUser.id}`, '_blank');
    } catch (e) {
      console.error("Error downloading statement:", e);
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="payouts-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Wallet className="w-8 h-8 text-firestone-orange" />
            Commission Payouts
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Track your earnings and upcoming payments</p>
        </div>
        <button
          onClick={downloadStatement}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-medium text-sm transition-colors"
          data-testid="download-statement-btn"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </button>
      </div>

      {/* Next Pay Date Banner */}
      {summary && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-firestone-orange/20 to-firestone-amber/10 border border-firestone-orange/30 rounded-xl p-5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-firestone-orange/20 flex items-center justify-center">
                <Calendar className="w-6 h-6 text-firestone-orange" />
              </div>
              <div>
                <p className="text-sm text-zinc-400">Next Pay Date</p>
                <p className="font-heading text-xl font-bold">{getNextPayDate()}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-zinc-400">Scheduled Amount</p>
              <p className="font-heading text-2xl font-bold text-firestone-amber">
                ${((summary.pending || 0) + (summary.scheduled || 0)).toLocaleString(undefined, {minimumFractionDigits: 2})}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card p-5 cursor-pointer hover:border-yellow-500/50" onClick={() => setActiveTab("pending")}>
          <Clock className="w-5 h-5 text-yellow-500 mb-2" />
          <p className="text-2xl font-heading font-bold">${summary?.pending?.toLocaleString() || 0}</p>
          <p className="text-xs text-zinc-500">Pending ({summary?.payout_count?.pending || 0})</p>
        </div>
        <div className="stat-card p-5 cursor-pointer hover:border-blue-500/50" onClick={() => setActiveTab("scheduled")}>
          <Calendar className="w-5 h-5 text-blue-500 mb-2" />
          <p className="text-2xl font-heading font-bold">${summary?.scheduled?.toLocaleString() || 0}</p>
          <p className="text-xs text-zinc-500">Scheduled ({summary?.payout_count?.scheduled || 0})</p>
        </div>
        <div className="stat-card p-5 cursor-pointer hover:border-green-500/50" onClick={() => setActiveTab("paid")}>
          <CheckCircle2 className="w-5 h-5 text-green-500 mb-2" />
          <p className="text-2xl font-heading font-bold">${summary?.paid?.toLocaleString() || 0}</p>
          <p className="text-xs text-zinc-500">Paid ({summary?.payout_count?.paid || 0})</p>
        </div>
        <div className="stat-card p-5" onClick={() => setActiveTab("all")}>
          <TrendingUp className="w-5 h-5 text-firestone-orange mb-2" />
          <p className="text-2xl font-heading font-bold">${summary?.total_earned?.toLocaleString() || 0}</p>
          <p className="text-xs text-zinc-500">Total Earned</p>
        </div>
      </div>

      {/* Tab Filter */}
      <div className="flex gap-2">
        {[
          { id: "all", label: "All" },
          { id: "pending", label: "Pending" },
          { id: "scheduled", label: "Scheduled" },
          { id: "paid", label: "Paid" }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.id
                ? "bg-firestone-orange text-white"
                : "bg-zinc-800 text-zinc-400 hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Payout List */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="font-heading font-semibold mb-4">Payout History</h3>
        
        {filteredPayouts.length === 0 ? (
          <div className="text-center py-10">
            <DollarSign className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No payouts found</p>
            <p className="text-zinc-600 text-sm">Complete jobs to start earning commissions</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPayouts.map((payout, index) => (
              <motion.div
                key={payout.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`flex items-center justify-between p-4 rounded-xl ${
                  payout.status === "paid" 
                    ? "bg-green-500/10 border border-green-500/20" 
                    : payout.status === "scheduled"
                    ? "bg-blue-500/10 border border-blue-500/20"
                    : "bg-zinc-900/50"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    payout.status === "paid" ? "bg-green-500/20" : 
                    payout.status === "scheduled" ? "bg-blue-500/20" : "bg-yellow-500/20"
                  }`}>
                    {payout.status === "paid" ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    ) : payout.status === "scheduled" ? (
                      <Calendar className="w-5 h-5 text-blue-500" />
                    ) : (
                      <Clock className="w-5 h-5 text-yellow-500" />
                    )}
                  </div>
                  <div>
                    <p className="font-medium">{payout.job_name}</p>
                    <div className="flex items-center gap-3 text-xs text-zinc-500">
                      <span>Job: ${payout.job_amount?.toLocaleString()}</span>
                      <span>•</span>
                      <span>Earned: {formatDate(payout.earned_date)}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-heading text-lg font-bold text-firestone-orange">
                    +${payout.commission_amount?.toLocaleString(undefined, {minimumFractionDigits: 2})}
                  </p>
                  <p className={`text-xs ${
                    payout.status === "paid" ? "text-green-400" : 
                    payout.status === "scheduled" ? "text-blue-400" : "text-yellow-400"
                  }`}>
                    {payout.status === "paid" ? `Paid ${formatDate(payout.paid_date)}` :
                     payout.status === "scheduled" ? `Pay date: ${formatDate(payout.scheduled_pay_date)}` :
                     "Processing"}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Payout Info */}
      <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
        <h3 className="font-heading font-semibold mb-2">How Payouts Work</h3>
        <ul className="text-sm text-zinc-400 space-y-1">
          <li>• Commissions are calculated at 42.5% (15/50/50 split)</li>
          <li>• Pending commissions are processed bi-weekly on Fridays</li>
          <li>• Direct deposit typically arrives within 1-2 business days</li>
          <li>• Download your statement anytime for your records</li>
        </ul>
      </div>
    </div>
  );
};

export default PayoutsPage;
