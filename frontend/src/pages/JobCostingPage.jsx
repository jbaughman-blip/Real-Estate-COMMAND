import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  DollarSign, Plus, Trash2, TrendingUp, TrendingDown,
  Calculator, PieChart, X, ChevronDown
} from "lucide-react";
import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { toast } from "sonner";

ChartJS.register(ArcElement, Tooltip, Legend);

const JobCostingPage = ({ currentUser, API }) => {
  const [jobCosts, setJobCosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    job_name: "",
    contract_amount: "",
    shingles_cost: "",
    underlayment_cost: "",
    flashing_cost: "",
    vents_cost: "",
    other_materials_cost: "",
    labor_cost: "",
    dump_fees: "",
    insurance_overhead: "",
    other_overhead: "",
  });

  const fetchJobCosts = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/job-costs?rep_id=${currentUser.id}`);
      setJobCosts(res.data);
    } catch (e) {
      console.error("Error fetching job costs:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchJobCosts();
  }, [fetchJobCosts]);

  const resetForm = () => {
    setFormData({
      job_name: "",
      contract_amount: "",
      shingles_cost: "",
      underlayment_cost: "",
      flashing_cost: "",
      vents_cost: "",
      other_materials_cost: "",
      labor_cost: "",
      dump_fees: "",
      insurance_overhead: "",
      other_overhead: "",
    });
  };

  const calculateTotals = () => {
    const materials = (parseFloat(formData.shingles_cost) || 0) +
      (parseFloat(formData.underlayment_cost) || 0) +
      (parseFloat(formData.flashing_cost) || 0) +
      (parseFloat(formData.vents_cost) || 0) +
      (parseFloat(formData.other_materials_cost) || 0);

    const labor = parseFloat(formData.labor_cost) || 0;

    const overhead = (parseFloat(formData.dump_fees) || 0) +
      (parseFloat(formData.insurance_overhead) || 0) +
      (parseFloat(formData.other_overhead) || 0);

    const totalCost = materials + labor + overhead;
    const contractAmount = parseFloat(formData.contract_amount) || 0;
    const grossProfit = contractAmount - totalCost;
    const profitMargin = contractAmount > 0 ? (grossProfit / contractAmount) * 100 : 0;

    return { materials, labor, overhead, totalCost, grossProfit, profitMargin };
  };

  const handleSubmit = async () => {
    if (!formData.job_name || !formData.contract_amount) {
      toast.error("Job name and contract amount are required");
      return;
    }

    try {
      await axios.post(`${API}/job-costs`, {
        rep_id: currentUser.id,
        job_name: formData.job_name,
        contract_amount: parseFloat(formData.contract_amount) || 0,
        shingles_cost: parseFloat(formData.shingles_cost) || 0,
        underlayment_cost: parseFloat(formData.underlayment_cost) || 0,
        flashing_cost: parseFloat(formData.flashing_cost) || 0,
        vents_cost: parseFloat(formData.vents_cost) || 0,
        other_materials_cost: parseFloat(formData.other_materials_cost) || 0,
        labor_cost: parseFloat(formData.labor_cost) || 0,
        dump_fees: parseFloat(formData.dump_fees) || 0,
        insurance_overhead: parseFloat(formData.insurance_overhead) || 0,
        other_overhead: parseFloat(formData.other_overhead) || 0,
      });
      toast.success("Job cost added");
      setShowAddModal(false);
      resetForm();
      fetchJobCosts();
    } catch (e) {
      toast.error("Failed to save job cost");
    }
  };

  const deleteJobCost = async (costId) => {
    if (!window.confirm("Delete this job cost entry?")) return;
    try {
      await axios.delete(`${API}/job-costs/${costId}`);
      toast.success("Job cost deleted");
      fetchJobCosts();
    } catch (e) {
      toast.error("Failed to delete");
    }
  };

  // Calculate averages
  const avgProfitMargin = jobCosts.length > 0
    ? jobCosts.reduce((sum, job) => sum + job.profit_margin, 0) / jobCosts.length
    : 0;
  const totalRevenue = jobCosts.reduce((sum, job) => sum + job.contract_amount, 0);
  const totalProfit = jobCosts.reduce((sum, job) => sum + job.gross_profit, 0);

  const totals = calculateTotals();

  // Chart data for form preview
  const previewChartData = {
    labels: ["Materials", "Labor", "Overhead", "Profit"],
    datasets: [{
      data: [totals.materials, totals.labor, totals.overhead, Math.max(0, totals.grossProfit)],
      backgroundColor: ["#E8563A", "#FF8F00", "#3f3f46", "#22c55e"],
      borderWidth: 0,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="job-costing-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <DollarSign className="w-8 h-8 text-firestone-orange" />
            Job Costing
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Track profit & loss per job</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm"
          data-testid="add-job-cost-btn"
        >
          <Plus className="w-4 h-4" />
          Add Job
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card p-5">
          <Calculator className="w-5 h-5 text-firestone-orange mb-2" />
          <p className="text-2xl font-heading font-bold">{jobCosts.length}</p>
          <p className="text-xs text-zinc-500">Jobs Tracked</p>
        </div>
        <div className="stat-card p-5">
          <DollarSign className="w-5 h-5 text-blue-500 mb-2" />
          <p className="text-2xl font-heading font-bold">${totalRevenue.toLocaleString()}</p>
          <p className="text-xs text-zinc-500">Total Revenue</p>
        </div>
        <div className="stat-card p-5">
          <TrendingUp className="w-5 h-5 text-green-500 mb-2" />
          <p className="text-2xl font-heading font-bold">${totalProfit.toLocaleString()}</p>
          <p className="text-xs text-zinc-500">Total Profit</p>
        </div>
        <div className="stat-card p-5">
          <PieChart className="w-5 h-5 text-firestone-amber mb-2" />
          <p className="text-2xl font-heading font-bold">{avgProfitMargin.toFixed(1)}%</p>
          <p className="text-xs text-zinc-500">Avg Margin</p>
        </div>
      </div>

      {/* Job List */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="font-heading font-semibold mb-4">Job History</h3>

        {jobCosts.length === 0 ? (
          <div className="text-center py-10">
            <Calculator className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No job costs tracked yet</p>
            <p className="text-zinc-600 text-sm">Add your first job to start tracking profitability</p>
          </div>
        ) : (
          <div className="space-y-3">
            {jobCosts.map((job, index) => (
              <motion.div
                key={job.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className={`p-4 rounded-xl ${
                  job.profit_margin >= 30
                    ? "bg-green-500/10 border border-green-500/20"
                    : job.profit_margin >= 20
                    ? "bg-firestone-orange/10 border border-firestone-orange/20"
                    : job.profit_margin >= 10
                    ? "bg-yellow-500/10 border border-yellow-500/20"
                    : "bg-red-500/10 border border-red-500/20"
                }`}
                data-testid={`job-cost-${job.id}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-heading font-semibold">{job.job_name}</h4>
                    <p className="text-sm text-zinc-500">
                      Contract: ${job.contract_amount.toLocaleString()} • Cost: ${job.total_cost.toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className={`font-heading font-bold text-lg ${
                        job.gross_profit >= 0 ? "text-green-400" : "text-red-400"
                      }`}>
                        ${job.gross_profit.toLocaleString()}
                      </p>
                      <p className={`text-xs ${
                        job.profit_margin >= 30 ? "text-green-400" :
                        job.profit_margin >= 20 ? "text-firestone-orange" :
                        job.profit_margin >= 10 ? "text-yellow-400" : "text-red-400"
                      }`}>
                        {job.profit_margin.toFixed(1)}% margin
                      </p>
                    </div>
                    <button
                      onClick={() => deleteJobCost(job.id)}
                      className="p-2 hover:bg-red-500/20 rounded-lg text-zinc-400 hover:text-red-400"
                      data-testid={`delete-job-cost-${job.id}`}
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

      {/* Add Job Cost Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-2xl p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading text-xl font-semibold">Add Job Cost</h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="p-2 hover:bg-zinc-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              {/* Form Inputs */}
              <div className="lg:col-span-2 space-y-6">
                {/* Job Info */}
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-zinc-500 block mb-2">Job Name *</label>
                    <input
                      type="text"
                      value={formData.job_name}
                      onChange={(e) => setFormData({ ...formData, job_name: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                      placeholder="Smith Residence"
                      data-testid="job-name-input"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 block mb-2">Contract Amount *</label>
                    <input
                      type="number"
                      value={formData.contract_amount}
                      onChange={(e) => setFormData({ ...formData, contract_amount: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                      placeholder="15000"
                      data-testid="contract-amount-input"
                    />
                  </div>
                </div>

                {/* Materials */}
                <div>
                  <h4 className="font-heading font-semibold mb-3 text-firestone-orange">Materials</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Shingles</label>
                      <input
                        type="number"
                        value={formData.shingles_cost}
                        onChange={(e) => setFormData({ ...formData, shingles_cost: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Underlayment</label>
                      <input
                        type="number"
                        value={formData.underlayment_cost}
                        onChange={(e) => setFormData({ ...formData, underlayment_cost: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Flashing</label>
                      <input
                        type="number"
                        value={formData.flashing_cost}
                        onChange={(e) => setFormData({ ...formData, flashing_cost: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Vents</label>
                      <input
                        type="number"
                        value={formData.vents_cost}
                        onChange={(e) => setFormData({ ...formData, vents_cost: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Other Materials</label>
                      <input
                        type="number"
                        value={formData.other_materials_cost}
                        onChange={(e) => setFormData({ ...formData, other_materials_cost: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>

                {/* Labor */}
                <div>
                  <h4 className="font-heading font-semibold mb-3 text-firestone-amber">Labor</h4>
                  <div>
                    <label className="text-xs text-zinc-500 block mb-2">Labor Cost</label>
                    <input
                      type="number"
                      value={formData.labor_cost}
                      onChange={(e) => setFormData({ ...formData, labor_cost: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                      placeholder="0"
                    />
                  </div>
                </div>

                {/* Overhead */}
                <div>
                  <h4 className="font-heading font-semibold mb-3 text-zinc-400">Overhead</h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Dump Fees</label>
                      <input
                        type="number"
                        value={formData.dump_fees}
                        onChange={(e) => setFormData({ ...formData, dump_fees: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Insurance</label>
                      <input
                        type="number"
                        value={formData.insurance_overhead}
                        onChange={(e) => setFormData({ ...formData, insurance_overhead: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-2">Other</label>
                      <input
                        type="number"
                        value={formData.other_overhead}
                        onChange={(e) => setFormData({ ...formData, other_overhead: e.target.value })}
                        className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Preview */}
              <div className="lg:col-span-1">
                <div className="glass-card rounded-xl p-4 sticky top-0">
                  <h4 className="font-heading font-semibold mb-4 text-center">Profit Preview</h4>
                  
                  <div className="h-40 mb-4">
                    <Doughnut data={previewChartData} options={chartOptions} />
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Contract</span>
                      <span className="font-mono">${(parseFloat(formData.contract_amount) || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-firestone-orange">
                      <span>Materials</span>
                      <span className="font-mono">-${totals.materials.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-firestone-amber">
                      <span>Labor</span>
                      <span className="font-mono">-${totals.labor.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Overhead</span>
                      <span className="font-mono">-${totals.overhead.toLocaleString()}</span>
                    </div>
                    <div className="pt-2 border-t border-zinc-800">
                      <div className="flex justify-between font-semibold">
                        <span>Gross Profit</span>
                        <span className={totals.grossProfit >= 0 ? "text-green-400" : "text-red-400"}>
                          ${totals.grossProfit.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between mt-1">
                        <span className="text-zinc-500">Margin</span>
                        <span className={`font-bold ${
                          totals.profitMargin >= 30 ? "text-green-400" :
                          totals.profitMargin >= 20 ? "text-firestone-orange" :
                          totals.profitMargin >= 10 ? "text-yellow-400" : "text-red-400"
                        }`}>
                          {totals.profitMargin.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Margin Indicator */}
                  <div className="mt-4 p-3 rounded-lg text-center text-sm ${
                    totals.profitMargin >= 30 ? 'bg-green-500/20 text-green-400' :
                    totals.profitMargin >= 20 ? 'bg-firestone-orange/20 text-firestone-orange' :
                    totals.profitMargin >= 10 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'
                  }">
                    {totals.profitMargin >= 30 ? "Excellent margin!" :
                     totals.profitMargin >= 20 ? "Good margin" :
                     totals.profitMargin >= 10 ? "Low margin - review costs" :
                     "Warning: Poor margin"}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                data-testid="save-job-cost-btn"
              >
                Save Job Cost
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default JobCostingPage;
