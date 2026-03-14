import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Calculator, Plus, Trash2, Check, DollarSign, TrendingUp,
  Award, BarChart3, PieChart, ChevronDown
} from "lucide-react";
import { Doughnut, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from "chart.js";

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

const CommissionsPage = ({ currentUser, API }) => {
  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showAddJob, setShowAddJob] = useState(false);

  // Calculator state
  const [calcAmount, setCalcAmount] = useState("");

  // New job form
  const [newJob, setNewJob] = useState({
    customer_name: "",
    address: "",
    job_type: "retail",
    amount: "",
  });

  const fetchJobs = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/jobs?rep_id=${currentUser.id}`);
      setJobs(res.data);
    } catch (e) {
      console.error("Error fetching jobs:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const addJob = async () => {
    if (!newJob.customer_name || !newJob.amount) return;
    try {
      await axios.post(`${API}/jobs`, {
        rep_id: currentUser.id,
        ...newJob,
        amount: parseFloat(newJob.amount),
      });
      setNewJob({ customer_name: "", address: "", job_type: "retail", amount: "" });
      setShowAddJob(false);
      fetchJobs();
    } catch (e) {
      console.error("Error adding job:", e);
    }
  };

  const deleteJob = async (jobId) => {
    try {
      await axios.delete(`${API}/jobs/${jobId}`);
      fetchJobs();
    } catch (e) {
      console.error("Error deleting job:", e);
    }
  };

  const completeJob = async (jobId) => {
    try {
      await axios.put(`${API}/jobs/${jobId}/complete`);
      fetchJobs();
    } catch (e) {
      console.error("Error completing job:", e);
    }
  };

  // Calculate stats
  const totalRevenue = jobs.reduce((sum, job) => sum + job.amount, 0);
  const totalCommission = jobs.reduce((sum, job) => sum + job.commission_amount, 0);
  const completedJobs = jobs.filter((j) => j.status === "completed");
  const pendingJobs = jobs.filter((j) => j.status === "pending");
  const retailJobs = jobs.filter((j) => j.job_type === "retail");
  const insuranceJobs = jobs.filter((j) => j.job_type === "insurance");

  // Commission tier - Updated names: Gutter Boy → Roof Rat → The Closer from Hell
  const getTier = (revenue) => {
    if (revenue >= 200000) return { name: "Commander", color: "tier-platinum", bonus: 5000, emoji: "👑" };
    if (revenue >= 150000) return { name: "General", color: "tier-platinum", bonus: 3500, emoji: "⚔️" };
    if (revenue >= 100000) return { name: "Colonel", color: "tier-gold", bonus: 2500, emoji: "🌟" };
    if (revenue >= 75000) return { name: "Major", color: "tier-gold", bonus: 1500, emoji: "🏅" };
    if (revenue >= 50000) return { name: "Captain", color: "tier-silver", bonus: 1000, emoji: "🎖️" };
    if (revenue >= 25000) return { name: "Sergeant", color: "tier-silver", bonus: 500, emoji: "⭐" };
    return { name: "Recruit", color: "tier-bronze", bonus: 0, emoji: "🔰" };
  };

  const currentTier = getTier(totalRevenue);
  const nextTierTarget =
    totalRevenue < 25000 ? 25000 : totalRevenue < 50000 ? 50000 : totalRevenue < 75000 ? 75000 : totalRevenue < 100000 ? 100000 : totalRevenue < 150000 ? 150000 : totalRevenue < 200000 ? 200000 : null;
  const tierProgress = nextTierTarget ? (totalRevenue / nextTierTarget) * 100 : 100;

  // Chart data
  const donutData = {
    labels: ["Retail", "Insurance"],
    datasets: [
      {
        data: [
          retailJobs.reduce((s, j) => s + j.commission_amount, 0),
          insuranceJobs.reduce((s, j) => s + j.commission_amount, 0),
        ],
        backgroundColor: ["#E8563A", "#FF8F00"],
        borderColor: ["#E8563A", "#FF8F00"],
        borderWidth: 0,
      },
    ],
  };

  const barData = {
    labels: ["Completed", "Pending"],
    datasets: [
      {
        label: "Jobs",
        data: [completedJobs.length, pendingJobs.length],
        backgroundColor: ["#E8563A", "#3f3f46"],
        borderRadius: 8,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
    },
  };

  // Calculator - 15/50/50 commission structure
  // 15% overhead, then 50/50 split = 42.5% commission
  const calcCommission = () => {
    const amount = parseFloat(calcAmount) || 0;
    const overheadRate = 0.15;
    const commissionSplit = 0.50;
    const remainingAfterOverhead = 1 - overheadRate;
    const commissionRate = remainingAfterOverhead * commissionSplit; // 0.425
    return amount * commissionRate;
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="commissions-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Calculator className="w-8 h-8 text-firestone-orange" />
            Commissions
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Track your earnings and job progress</p>
        </div>
        <button
          onClick={() => setShowAddJob(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm hover:opacity-90 transition-opacity"
          data-testid="add-job-btn"
        >
          <Plus className="w-4 h-4" />
          Add Job
        </button>
      </div>

      {/* Tier Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`glass-card rounded-xl p-6 relative overflow-hidden`}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl ${currentTier.color} flex items-center justify-center text-2xl`}>
              {currentTier.emoji}
            </div>
            <div>
              <p className="text-xs text-zinc-500 uppercase tracking-wider">Current Tier</p>
              <p className="font-heading text-xl font-bold">{currentTier.name}</p>
            </div>
          </div>
          {currentTier.bonus > 0 && (
            <div className="text-right">
              <p className="text-xs text-zinc-500">Tier Bonus</p>
              <p className="font-heading text-lg font-bold text-green-400">+${currentTier.bonus}</p>
            </div>
          )}
        </div>

        {nextTierTarget && (
          <div>
            <div className="flex justify-between text-xs text-zinc-500 mb-2">
              <span>${totalRevenue.toLocaleString()}</span>
              <span>${nextTierTarget.toLocaleString()}</span>
            </div>
            <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${tierProgress}%` }}
                className="h-full bg-gradient-to-r from-firestone-orange to-firestone-amber"
              />
            </div>
            <p className="text-xs text-zinc-500 mt-2">
              ${(nextTierTarget - totalRevenue).toLocaleString()} to next tier
            </p>
          </div>
        )}

        {/* Commission Structure Info */}
        <div className="mt-4 pt-4 border-t border-zinc-800/50">
          <p className="text-xs text-zinc-500 mb-2">Commission Structure: 15/50/50</p>
          <div className="flex gap-4 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-zinc-600"></div>
              <span className="text-zinc-400">15% Overhead</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-firestone-orange"></div>
              <span className="text-zinc-400">42.5% Your Commission</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-firestone-amber"></div>
              <span className="text-zinc-400">42.5% Company</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card p-5">
          <DollarSign className="w-5 h-5 text-green-500 mb-2" />
          <p className="text-2xl font-heading font-bold">${totalCommission.toLocaleString()}</p>
          <p className="kpi-label">Total Commission</p>
        </div>
        <div className="stat-card p-5">
          <TrendingUp className="w-5 h-5 text-firestone-orange mb-2" />
          <p className="text-2xl font-heading font-bold">${totalRevenue.toLocaleString()}</p>
          <p className="kpi-label">Total Revenue</p>
        </div>
        <div className="stat-card p-5">
          <Check className="w-5 h-5 text-blue-500 mb-2" />
          <p className="text-2xl font-heading font-bold">{completedJobs.length}</p>
          <p className="kpi-label">Completed Jobs</p>
        </div>
        <div className="stat-card p-5">
          <BarChart3 className="w-5 h-5 text-firestone-amber mb-2" />
          <p className="text-2xl font-heading font-bold">{pendingJobs.length}</p>
          <p className="kpi-label">Pending Jobs</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-firestone-orange" />
            Commission by Type
          </h3>
          <div className="h-48">
            <Doughnut data={donutData} options={chartOptions} />
          </div>
          <div className="flex justify-center gap-6 mt-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-firestone-orange rounded-full" />
              <span className="text-sm text-zinc-400">Retail</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-firestone-amber rounded-full" />
              <span className="text-sm text-zinc-400">Insurance</span>
            </div>
          </div>
          <p className="text-xs text-zinc-500 text-center mt-2">All jobs: 42.5% commission (15/50/50 split)</p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-firestone-orange" />
            Job Status
          </h3>
          <div className="h-48">
            <Bar data={barData} options={chartOptions} />
          </div>
        </div>
      </div>

      {/* Calculator */}
      <div className="glass-card rounded-xl overflow-hidden">
        <button
          onClick={() => setShowCalculator(!showCalculator)}
          className="w-full px-5 py-4 flex items-center justify-between hover:bg-zinc-800/30 transition-colors"
          data-testid="calculator-toggle"
        >
          <div className="flex items-center gap-3">
            <Calculator className="w-5 h-5 text-firestone-orange" />
            <span className="font-heading font-semibold">Quick Calculator</span>
          </div>
          <ChevronDown className={`w-5 h-5 text-zinc-500 transition-transform ${showCalculator ? "rotate-180" : ""}`} />
        </button>

        {showCalculator && (
          <div className="px-5 pb-5 border-t border-zinc-800/50">
            <div className="grid md:grid-cols-2 gap-4 pt-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Job Amount</label>
                <input
                  type="number"
                  value={calcAmount}
                  onChange={(e) => setCalcAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  data-testid="calc-amount-input"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Your Commission (42.5%)</label>
                <div className="px-4 py-3 bg-firestone-orange/10 border border-firestone-orange/30 rounded-lg">
                  <p className="font-heading text-xl font-bold text-firestone-orange">
                    ${calcCommission().toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                  </p>
                </div>
              </div>
            </div>
            <p className="text-xs text-zinc-500 mt-3">
              From ${parseFloat(calcAmount || 0).toLocaleString()}: 
              ${(parseFloat(calcAmount || 0) * 0.15).toLocaleString()} overhead (15%) → 
              ${calcCommission().toLocaleString(undefined, {minimumFractionDigits: 2})} to you (42.5%) → 
              ${(parseFloat(calcAmount || 0) * 0.425).toLocaleString(undefined, {minimumFractionDigits: 2})} company profit (42.5%)
            </p>
          </div>
        )}
      </div>

      {/* Job List */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="font-heading font-semibold mb-4">Job Tracker</h3>
        
        {jobs.length === 0 ? (
          <div className="text-center py-10">
            <BarChart3 className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No jobs tracked yet</p>
            <p className="text-zinc-600 text-sm">Add your first job to start tracking</p>
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <motion.div
                key={job.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex items-center justify-between p-4 rounded-xl ${
                  job.status === "completed" ? "bg-green-500/10 border border-green-500/20" : "bg-zinc-900/50"
                }`}
                data-testid={`job-${job.id}`}
              >
                <div>
                  <p className="font-medium">{job.customer_name}</p>
                  <p className="text-sm text-zinc-500">{job.address}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      job.job_type === "retail" ? "bg-firestone-orange/20 text-firestone-orange" : "bg-firestone-amber/20 text-firestone-amber"
                    }`}>
                      {job.job_type}
                    </span>
                    <span className={`text-xs ${job.status === "completed" ? "text-green-400" : "text-zinc-500"}`}>
                      {job.status}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-heading font-bold">${job.amount.toLocaleString()}</p>
                    <p className="text-xs text-green-400">+${job.commission_amount.toLocaleString()}</p>
                  </div>
                  <div className="flex gap-1">
                    {job.status !== "completed" && (
                      <button
                        onClick={() => completeJob(job.id)}
                        className="p-2 hover:bg-green-500/20 rounded-lg text-green-400"
                        data-testid={`complete-job-${job.id}`}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => deleteJob(job.id)}
                      className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                      data-testid={`delete-job-${job.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Add Job Modal */}
      {showAddJob && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-2xl p-6 w-full max-w-md"
          >
            <h3 className="font-heading text-xl font-semibold mb-6">Add New Job</h3>
            
            <div className="space-y-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Customer Name</label>
                <input
                  type="text"
                  value={newJob.customer_name}
                  onChange={(e) => setNewJob({ ...newJob, customer_name: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  placeholder="John Smith"
                  data-testid="new-job-customer"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Address</label>
                <input
                  type="text"
                  value={newJob.address}
                  onChange={(e) => setNewJob({ ...newJob, address: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  placeholder="123 Main St, Medina, OH"
                  data-testid="new-job-address"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Job Type</label>
                <select
                  value={newJob.job_type}
                  onChange={(e) => setNewJob({ ...newJob, job_type: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  data-testid="new-job-type"
                >
                  <option value="retail">Retail (10%)</option>
                  <option value="insurance">Insurance (8%)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Job Amount ($)</label>
                <input
                  type="number"
                  value={newJob.amount}
                  onChange={(e) => setNewJob({ ...newJob, amount: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  placeholder="15000"
                  data-testid="new-job-amount"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAddJob(false)}
                className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                onClick={addJob}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                data-testid="save-job-btn"
              >
                Add Job
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default CommissionsPage;
