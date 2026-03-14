import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  DollarSign, TrendingUp, TrendingDown, Percent, 
  Briefcase, Users, ChevronRight, ArrowUpRight, ArrowDownRight,
  BarChart3, PieChart, Loader2
} from "lucide-react";

const ProfitabilityPage = ({ currentUser, API }) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [teamData, setTeamData] = useState(null);
  const [activeTab, setActiveTab] = useState("my-jobs");

  useEffect(() => {
    fetchData();
  }, [currentUser?.id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [repRes, teamRes] = await Promise.all([
        fetch(`${API}/dashboard/profitability/${currentUser?.id}`),
        fetch(`${API}/dashboard/profitability/team`)
      ]);
      
      if (repRes.ok) {
        const repData = await repRes.json();
        setData(repData);
      }
      
      if (teamRes.ok) {
        const teamJson = await teamRes.json();
        setTeamData(teamJson);
      }
    } catch (error) {
      console.error("Error fetching profitability data:", error);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-firestone-orange animate-spin" />
      </div>
    );
  }

  const { overall, jobs } = data || {};

  return (
    <div className="p-4 md:p-6 space-y-6" data-testid="profitability-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-green-500" />
            Profitability
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Track revenue, costs, and commissions</p>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-br from-green-500/20 to-green-500/5 border border-green-500/30 rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <DollarSign className="w-5 h-5 text-green-500" />
            <span className="text-xs text-green-400">Revenue</span>
          </div>
          <p className="text-2xl font-bold text-white">${overall?.total_revenue?.toLocaleString() || 0}</p>
          <p className="kpi-label">{overall?.jobs_count || 0} jobs completed</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gradient-to-br from-red-500/20 to-red-500/5 border border-red-500/30 rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <TrendingDown className="w-5 h-5 text-red-400" />
            <span className="text-xs text-red-400">Costs</span>
          </div>
          <p className="text-2xl font-bold text-white">${overall?.total_cost?.toLocaleString() || 0}</p>
          <p className="kpi-label">Materials, labor, overhead</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/30 rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <TrendingUp className="w-5 h-5 text-blue-500" />
            <span className="text-xs text-blue-400">Net Profit</span>
          </div>
          <p className="text-2xl font-bold text-white">${overall?.total_profit?.toLocaleString() || 0}</p>
          <p className="kpi-label">
            <span className={overall?.profit_margin >= 25 ? "text-green-400" : "text-yellow-400"}>
              {overall?.profit_margin || 0}% margin
            </span>
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gradient-to-br from-firestone-orange/20 to-firestone-orange/5 border border-firestone-orange/30 rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-3">
            <Percent className="w-5 h-5 text-firestone-orange" />
            <span className="text-xs text-firestone-orange">Commission</span>
          </div>
          <p className="text-2xl font-bold text-white">${overall?.total_commission?.toLocaleString() || 0}</p>
          <p className="kpi-label">{overall?.commission_rate || 0}% avg rate</p>
        </motion.div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-zinc-800 pb-2">
        <button
          onClick={() => setActiveTab("my-jobs")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "my-jobs"
              ? "bg-firestone-orange text-white"
              : "text-zinc-400 hover:text-white hover:bg-zinc-800"
          }`}
          data-testid="tab-my-jobs"
        >
          My Jobs
        </button>
        <button
          onClick={() => setActiveTab("team")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "team"
              ? "bg-firestone-orange text-white"
              : "text-zinc-400 hover:text-white hover:bg-zinc-800"
          }`}
          data-testid="tab-team"
        >
          Team Overview
        </button>
      </div>

      {/* Content */}
      {activeTab === "my-jobs" && (
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-firestone-orange" />
              Job Profitability Breakdown
            </h3>
            <span className="text-sm text-zinc-500">{jobs?.length || 0} jobs</span>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-zinc-800/50">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-zinc-400">Customer</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-zinc-400">Revenue</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-zinc-400">Cost</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-zinc-400">Profit</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-zinc-400">Margin</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-zinc-400">Commission</th>
                </tr>
              </thead>
              <tbody>
                {jobs?.map((job, index) => (
                  <motion.tr
                    key={job.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.05 }}
                    className="border-b border-zinc-800/50 hover:bg-zinc-800/30"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-white text-sm">{job.name}</p>
                      <p className="text-xs text-zinc-500 truncate max-w-[200px]">{job.address}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-green-400 font-medium">${job.revenue?.toLocaleString()}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-red-400">${job.cost?.toLocaleString()}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={job.profit >= 0 ? "text-blue-400" : "text-red-400"}>
                        ${job.profit?.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        job.margin >= 30 ? "bg-green-500/20 text-green-400" :
                        job.margin >= 20 ? "bg-yellow-500/20 text-yellow-400" :
                        "bg-red-500/20 text-red-400"
                      }`}>
                        {job.margin}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="text-right">
                        <span className="text-firestone-orange font-medium">${job.commission?.toLocaleString()}</span>
                        <p className="text-[10px] text-zinc-500">{job.commission_rate}%</p>
                      </div>
                    </td>
                  </motion.tr>
                ))}
                {(!jobs || jobs.length === 0) && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                      No completed jobs with profitability data yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "team" && teamData && (
        <div className="space-y-6">
          {/* Team Totals */}
          <div className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-xl p-6">
            <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-400" />
              Team Totals
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="kpi-label !mt-0">Total Revenue</p>
                <p className="text-xl font-bold text-green-400">${teamData.team_total?.revenue?.toLocaleString()}</p>
              </div>
              <div>
                <p className="kpi-label !mt-0">Total Profit</p>
                <p className="text-xl font-bold text-blue-400">${teamData.team_total?.profit?.toLocaleString()}</p>
              </div>
              <div>
                <p className="kpi-label !mt-0">Avg Margin</p>
                <p className="text-xl font-bold text-white">{teamData.team_total?.margin}%</p>
              </div>
              <div>
                <p className="kpi-label !mt-0">Total Commission</p>
                <p className="text-xl font-bold text-firestone-orange">${teamData.team_total?.commission?.toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* By Rep */}
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-zinc-800">
              <h3 className="font-semibold text-white">By Sales Rep</h3>
            </div>
            <div className="divide-y divide-zinc-800/50">
              {teamData.by_rep?.map((rep, index) => (
                <motion.div
                  key={rep.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="p-4 flex items-center justify-between hover:bg-zinc-800/30"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold">
                      {rep.name?.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-white">{rep.name}</p>
                      <p className="kpi-label !mt-1">{rep.jobs} jobs completed</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 text-right">
                    <div>
                      <p className="kpi-label !mt-0">Revenue</p>
                      <p className="font-medium text-green-400">${rep.revenue?.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="kpi-label !mt-0">Profit</p>
                      <p className="font-medium text-blue-400">${rep.profit?.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="kpi-label !mt-0">Margin</p>
                      <p className={`font-medium ${rep.margin >= 25 ? "text-green-400" : "text-yellow-400"}`}>
                        {rep.margin}%
                      </p>
                    </div>
                    <div>
                      <p className="kpi-label !mt-0">Commission</p>
                      <p className="font-medium text-firestone-orange">${rep.commission?.toLocaleString()}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfitabilityPage;
