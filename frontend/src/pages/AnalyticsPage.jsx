import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  BarChart3, TrendingUp, Users, DollarSign, Target,
  Award, Briefcase, PieChart, Download, RefreshCw, Calendar, Filter, Play
} from "lucide-react";
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, LineElement, PointElement } from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, LineElement, PointElement);

const AnalyticsPage = ({ currentUser, API }) => {
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedRep, setSelectedRep] = useState("");
  const [reps, setReps] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [leadSources, setLeadSources] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      let url = `${API}/analytics/overview`;
      const params = new URLSearchParams();
      
      if (startDate || endDate || selectedRep) {
        url = `${API}/analytics/filtered`;
        if (startDate) params.append("start_date", startDate);
        if (endDate) params.append("end_date", endDate);
        if (selectedRep) params.append("rep_id", selectedRep);
      }
      
      const res = await axios.get(`${url}${params.toString() ? '?' + params.toString() : ''}`);
      setAnalytics(res.data);
    } catch (e) {
      console.error("Error fetching analytics:", e);
    }
    setIsLoading(false);
  }, [API, startDate, endDate, selectedRep]);

  const fetchReps = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/reps`);
      setReps(res.data);
    } catch (e) {
      console.error("Error fetching reps:", e);
    }
  }, [API]);

  const fetchLeadSources = useCallback(async () => {
    try {
      let url = `${API}/lead-carousel/lead-sources/stats`;
      if (selectedRep) {
        url += `?rep_id=${selectedRep}`;
      }
      const res = await axios.get(url);
      setLeadSources(res.data);
    } catch (e) {
      console.error("Error fetching lead sources:", e);
    }
  }, [API, selectedRep]);

  useEffect(() => {
    fetchAnalytics();
    fetchReps();
    fetchLeadSources();
  }, [fetchAnalytics, fetchReps, fetchLeadSources]);

  const downloadExcel = () => {
    const params = new URLSearchParams();
    if (startDate) params.append("start_date", startDate);
    if (endDate) params.append("end_date", endDate);
    if (selectedRep) params.append("rep_id", selectedRep);
    
    if (startDate || endDate || selectedRep) {
      window.open(`${API}/export/filtered?${params.toString()}`, '_blank');
    } else if (currentUser?.role === "admin") {
      window.open(`${API}/export/team?admin_id=${currentUser.id}`, '_blank');
    } else {
      window.open(`${API}/export/commissions?rep_id=${currentUser.id}`, '_blank');
    }
  };

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setSelectedRep("");
  };

  const triggerBriefing = async () => {
    try {
      await axios.post(`${API}/scheduler/trigger-briefing?admin_id=${currentUser.id}`);
      alert("Morning briefing sent to all reps!");
    } catch (e) {
      alert("Failed to send briefing");
    }
  };

  const triggerLeaderboard = async () => {
    try {
      await axios.post(`${API}/scheduler/trigger-leaderboard?admin_id=${currentUser.id}`);
      alert("Leaderboard snapshot posted to Trash Talk!");
    } catch (e) {
      alert("Failed to post leaderboard");
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  const revenueChartData = {
    labels: Object.keys(analytics?.monthly_revenue || {}),
    datasets: [{
      label: 'Revenue',
      data: Object.values(analytics?.monthly_revenue || {}),
      backgroundColor: 'rgba(232, 86, 58, 0.8)',
      borderColor: 'rgb(232, 86, 58)',
      borderWidth: 1
    }]
  };

  const jobTypesData = {
    labels: Object.keys(analytics?.jobs_by_type || {}),
    datasets: [{
      data: Object.values(analytics?.jobs_by_type || {}),
      backgroundColor: ['#E8563A', '#FF8F00', '#3B82F6', '#10B981', '#8B5CF6'],
      borderWidth: 0
    }]
  };

  const funnelData = {
    labels: Object.keys(analytics?.contact_funnel || {}),
    datasets: [{
      data: Object.values(analytics?.contact_funnel || {}),
      backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6'],
      borderWidth: 0
    }]
  };

  // Lead Sources Chart Data
  const leadSourcesChartData = {
    labels: (leadSources?.sources || []).map(s => s.name),
    datasets: [{
      data: (leadSources?.sources || []).map(s => s.count),
      backgroundColor: (leadSources?.sources || []).map(s => s.color),
      borderWidth: 0
    }]
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="analytics-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-firestone-orange" />
            Analytics Dashboard
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Team performance insights and metrics</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm ${
              showFilters || startDate || endDate || selectedRep
                ? "bg-firestone-orange/20 text-firestone-orange border border-firestone-orange/30"
                : "bg-zinc-800 hover:bg-zinc-700"
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters {(startDate || endDate || selectedRep) && "•"}
          </button>
          <button
            onClick={fetchAnalytics}
            className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={downloadExcel}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium text-sm"
            data-testid="download-excel-btn"
          >
            <Download className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="glass-card rounded-xl p-4"
        >
          <div className="flex items-end gap-4 flex-wrap">
            <div>
              <label className="block text-xs text-zinc-500 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-500 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-500 mb-1">Sales Rep</label>
              <select
                value={selectedRep}
                onChange={(e) => setSelectedRep(e.target.value)}
                className="px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm min-w-[150px]"
              >
                <option value="">All Reps</option>
                {reps.filter(r => r.role !== "admin").map(rep => (
                  <option key={rep.id} value={rep.id}>{rep.name}</option>
                ))}
              </select>
            </div>
            <button
              onClick={fetchAnalytics}
              className="px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg text-sm font-medium"
            >
              Apply
            </button>
            {(startDate || endDate || selectedRep) && (
              <button
                onClick={clearFilters}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm"
              >
                Clear
              </button>
            )}
          </div>
          
          {/* Admin Actions */}
          {currentUser?.role === "admin" && (
            <div className="mt-4 pt-4 border-t border-zinc-800">
              <p className="text-xs text-zinc-500 mb-2">Admin Actions</p>
              <div className="flex gap-2">
                <button
                  onClick={triggerBriefing}
                  className="flex items-center gap-2 px-3 py-1.5 bg-blue-600/20 text-blue-400 border border-blue-500/30 rounded-lg text-xs"
                >
                  <Play className="w-3 h-3" />
                  Send Morning Briefing Now
                </button>
                <button
                  onClick={triggerLeaderboard}
                  className="flex items-center gap-2 px-3 py-1.5 bg-yellow-600/20 text-yellow-400 border border-yellow-500/30 rounded-lg text-xs"
                >
                  <Award className="w-3 h-3" />
                  Post Leaderboard Snapshot
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}

      {/* Date Range Indicator */}
      {(startDate || endDate) && (
        <div className="text-sm text-zinc-400">
          Showing data from <span className="text-white">{startDate || "beginning"}</span> to <span className="text-white">{endDate || "now"}</span>
          {selectedRep && <span> for <span className="text-white">{reps.find(r => r.id === selectedRep)?.name}</span></span>}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="stat-card p-5">
          <DollarSign className="w-5 h-5 text-green-500 mb-2" />
          <p className="text-2xl font-heading font-bold">${(analytics?.totals?.revenue || 0).toLocaleString()}</p>
          <p className="kpi-label">Total Revenue</p>
        </div>
        <div className="stat-card p-5">
          <TrendingUp className="w-5 h-5 text-firestone-orange mb-2" />
          <p className="text-2xl font-heading font-bold">${(analytics?.totals?.commission || 0).toLocaleString()}</p>
          <p className="kpi-label">Total Commissions</p>
        </div>
        <div className="stat-card p-5">
          <Briefcase className="w-5 h-5 text-blue-500 mb-2" />
          <p className="text-2xl font-heading font-bold">{analytics?.totals?.jobs || 0}</p>
          <p className="kpi-label">Total Jobs</p>
        </div>
        <div className="stat-card p-5">
          <Target className="w-5 h-5 text-purple-500 mb-2" />
          <p className="text-2xl font-heading font-bold">{analytics?.totals?.leads || 0}</p>
          <p className="kpi-label">Total Leads</p>
        </div>
        <div className="stat-card p-5">
          <Users className="w-5 h-5 text-firestone-amber mb-2" />
          <p className="text-2xl font-heading font-bold">{analytics?.totals?.reps || 0}</p>
          <p className="kpi-label">Active Reps</p>
        </div>
      </div>

      {/* Average Job Value */}
      <div className="glass-card rounded-xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-zinc-500">Average Job Value</p>
            <p className="font-heading text-3xl font-bold">${(analytics?.avg_job_value || 0).toLocaleString(undefined, {maximumFractionDigits: 0})}</p>
          </div>
          <div className="w-16 h-16 rounded-full bg-firestone-orange/20 flex items-center justify-center">
            <DollarSign className="w-8 h-8 text-firestone-orange" />
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Monthly Revenue */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-heading font-semibold mb-4">Monthly Revenue</h3>
          <div className="h-64">
            <Bar 
              data={revenueChartData} 
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: { grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#71717a' } },
                  x: { grid: { display: false }, ticks: { color: '#71717a' } }
                }
              }} 
            />
          </div>
        </div>

        {/* Job Types */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-heading font-semibold mb-4">Jobs by Type</h3>
          <div className="h-64 flex items-center justify-center">
            <Pie 
              data={jobTypesData} 
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: '#a1a1aa' } } }
              }} 
            />
          </div>
        </div>
      </div>

      {/* Contact Funnel & Top Performers */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Contact Funnel */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-heading font-semibold mb-4">Contact Funnel</h3>
          <div className="h-64 flex items-center justify-center">
            <Pie 
              data={funnelData} 
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: '#a1a1aa' } } }
              }} 
            />
          </div>
        </div>

        {/* Top Performers */}
        <div className="glass-card rounded-xl p-5">
          <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <Award className="w-5 h-5 text-yellow-500" />
            Top Performers
          </h3>
          <div className="space-y-3">
            {(analytics?.top_performers || []).map((performer, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold ${
                    i === 0 ? "bg-yellow-500 text-black" : 
                    i === 1 ? "bg-gray-400 text-black" : 
                    i === 2 ? "bg-amber-700 text-white" : "bg-zinc-700 text-white"
                  }`}>
                    {i + 1}
                  </span>
                  <span className="font-medium">{performer.name}</span>
                </div>
                <span className="font-heading font-bold text-firestone-orange">
                  ${performer.revenue.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Lead Sources Section */}
      {leadSources && leadSources.sources?.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Lead Sources Pie Chart */}
          <div className="glass-card rounded-xl p-5">
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <PieChart className="w-5 h-5 text-firestone-orange" />
              Lead Sources
            </h3>
            <div className="h-64 flex items-center justify-center">
              <Pie 
                data={leadSourcesChartData} 
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { 
                    legend: { 
                      position: 'bottom', 
                      labels: { 
                        color: '#a1a1aa',
                        usePointStyle: true,
                        padding: 12,
                        font: { size: 11 }
                      } 
                    } 
                  }
                }} 
              />
            </div>
            {/* Source Type Summary */}
            <div className="mt-4 pt-4 border-t border-zinc-800 flex justify-center gap-6 text-xs">
              <div className="text-center">
                <p className="text-zinc-500">Carousel</p>
                <p className="text-lg font-bold text-blue-400">{leadSources.summary?.carousel_percentage || 0}%</p>
              </div>
              <div className="text-center">
                <p className="text-zinc-500">Self-Generated</p>
                <p className="text-lg font-bold text-green-400">{leadSources.summary?.self_gen_percentage || 0}%</p>
              </div>
            </div>
          </div>

          {/* Lead Sources Breakdown Table */}
          <div className="glass-card rounded-xl p-5">
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <Target className="w-5 h-5 text-purple-500" />
              Source Breakdown
            </h3>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(leadSources?.sources || []).map((source, i) => (
                <div 
                  key={i} 
                  className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg"
                  data-testid={`lead-source-${source.source}`}
                >
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: source.color }}
                    />
                    <div>
                      <span className="font-medium text-sm">{source.name}</span>
                      <div className="flex gap-2 text-xs text-zinc-500">
                        {source.is_carousel && (
                          <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-400 rounded">Carousel</span>
                        )}
                        {source.is_self_generated && (
                          <span className="px-1.5 py-0.5 bg-green-500/20 text-green-400 rounded">Self-Gen</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-heading font-bold text-lg">{source.count}</span>
                    <div className="text-xs text-zinc-500">
                      {source.conversion_rate > 0 && (
                        <span className="text-green-400">{source.conversion_rate}% conv</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {/* Totals Footer */}
            <div className="mt-4 pt-4 border-t border-zinc-800 grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="kpi-label !mt-0">Total Leads</p>
                <p className="font-bold text-firestone-orange">{leadSources.totals?.all_leads || 0}</p>
              </div>
              <div>
                <p className="kpi-label !mt-0">From Carousel</p>
                <p className="font-bold text-blue-400">{leadSources.totals?.carousel_leads || 0}</p>
              </div>
              <div>
                <p className="kpi-label !mt-0">Self-Generated</p>
                <p className="font-bold text-green-400">{leadSources.totals?.self_generated_leads || 0}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsPage;
