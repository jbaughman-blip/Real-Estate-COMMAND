import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Briefcase, CheckCircle2, Circle, Clock, DollarSign,
  ChevronRight, ChevronDown, AlertTriangle, Send, FileText,
  User, MapPin, Phone, Mail, Calendar, Truck, Hammer,
  ClipboardCheck, Camera, X, Plus, Edit2, Save, RefreshCw,
  Shield, ArrowRight, Users
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

// Workflow stage icons and colors
const STAGE_CONFIG = {
  data_verification: { icon: ClipboardCheck, color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-500/30" },
  pre_install: { icon: FileText, color: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/30" },
  scheduling: { icon: Calendar, color: "text-purple-500", bg: "bg-purple-500/10", border: "border-purple-500/30" },
  post_install: { icon: CheckCircle2, color: "text-green-500", bg: "bg-green-500/10", border: "border-green-500/30" }
};

const PMPortalPage = ({ currentUser }) => {
  const [hasAccess, setHasAccess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState([]);
  const [stages, setStages] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeStage, setActiveStage] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [showJobModal, setShowJobModal] = useState(false);

  // Check access on mount
  useEffect(() => {
    checkAccess();
  }, [currentUser?.id]);

  const checkAccess = async () => {
    if (!currentUser?.id) {
      setHasAccess(false);
      setLoading(false);
      return;
    }
    try {
      const res = await axios.get(`${API}/pm-portal/access-check/${currentUser.id}`);
      setHasAccess(res.data.has_access);
      if (res.data.has_access) {
        fetchData();
      }
    } catch (e) {
      setHasAccess(false);
    }
    setLoading(false);
  };

  const fetchData = useCallback(async () => {
    try {
      const [jobsRes, configRes, statsRes] = await Promise.all([
        axios.get(`${API}/pm-portal/jobs?user_id=${currentUser?.id}`),
        axios.get(`${API}/pm-portal/workflow-config`),
        axios.get(`${API}/pm-portal/stats?user_id=${currentUser?.id}`)
      ]);
      setJobs(jobsRes.data.jobs || []);
      setStages(configRes.data.stages || []);
      setStats(statsRes.data);
    } catch (e) {
      console.error("Error fetching PM data:", e);
      toast.error("Failed to load data");
    }
  }, [currentUser?.id]);

  const openJobModal = async (job) => {
    try {
      const res = await axios.get(`${API}/pm-portal/jobs/${job.id}?user_id=${currentUser?.id}`);
      setSelectedJob(res.data);
      setShowJobModal(true);
    } catch (e) {
      toast.error("Failed to load job details");
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[400px]">
        <Shield className="w-16 h-16 text-red-500 mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Access Restricted</h2>
        <p className="text-zinc-400 text-center max-w-md">
          The Project Manager Portal is restricted to authorized personnel only.
          <br />
          Contact your administrator if you need access.
        </p>
      </div>
    );
  }

  const filteredJobs = activeStage 
    ? jobs.filter(j => j.pm_workflow_stage === activeStage)
    : jobs;

  return (
    <div className="p-4 md:p-6 space-y-6" data-testid="pm-portal-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Briefcase className="w-8 h-8 text-firestone-orange" />
            Project Manager Portal
          </h1>
          <p className="text-zinc-500 text-sm mt-1">
            Manage signed jobs through the installation workflow
          </p>
        </div>
        <button
          onClick={fetchData}
          className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          data-testid="refresh-pm-btn"
        >
          <RefreshCw className="w-5 h-5 text-zinc-400" />
        </button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-400 text-sm mb-1">
              <Briefcase className="w-4 h-4" />
              Total Jobs
            </div>
            <p className="text-2xl font-bold text-white">{stats.total_jobs}</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-400 text-sm mb-1">
              <Clock className="w-4 h-4" />
              Pending Setup
            </div>
            <p className="text-2xl font-bold text-yellow-500">{stats.pending_setup}</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-400 text-sm mb-1">
              <DollarSign className="w-4 h-4" />
              Pipeline Value
            </div>
            <p className="text-2xl font-bold text-green-500">${stats.total_revenue_in_pipeline?.toLocaleString() || 0}</p>
          </div>
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-400 text-sm mb-1">
              <CheckCircle2 className="w-4 h-4" />
              Completed (Month)
            </div>
            <p className="text-2xl font-bold text-blue-500">{stats.completed_this_month}</p>
          </div>
        </div>
      )}

      {/* Stage Filters */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveStage(null)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            !activeStage 
              ? "bg-firestone-orange text-white" 
              : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
          }`}
          data-testid="filter-all"
        >
          All Jobs ({jobs.length})
        </button>
        {stages.map(stage => {
          const config = STAGE_CONFIG[stage.id] || { color: "text-zinc-400", bg: "bg-zinc-800" };
          const count = jobs.filter(j => j.pm_workflow_stage === stage.id).length;
          return (
            <button
              key={stage.id}
              onClick={() => setActiveStage(stage.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                activeStage === stage.id 
                  ? `${config.bg} ${config.color} ring-1 ring-current` 
                  : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
              }`}
              data-testid={`filter-${stage.id}`}
            >
              {stage.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Jobs List */}
      <div className="space-y-3">
        {filteredJobs.length === 0 ? (
          <div className="text-center py-12 text-zinc-500">
            <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No jobs in this stage</p>
          </div>
        ) : (
          filteredJobs.map(job => (
            <JobCard 
              key={job.id} 
              job={job} 
              stages={stages}
              onOpen={() => openJobModal(job)}
            />
          ))
        )}
      </div>

      {/* Job Detail Modal */}
      <AnimatePresence>
        {showJobModal && selectedJob && (
          <JobDetailModal
            job={selectedJob}
            stages={stages}
            currentUser={currentUser}
            onClose={() => {
              setShowJobModal(false);
              setSelectedJob(null);
            }}
            onUpdate={fetchData}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

// Job Card Component
const JobCard = ({ job, stages, onOpen }) => {
  const stageConfig = STAGE_CONFIG[job.pm_workflow_stage] || STAGE_CONFIG.data_verification;
  const StageIcon = stageConfig.icon;
  const currentStage = stages.find(s => s.id === job.pm_workflow_stage);
  
  // Calculate task completion
  const tasks = currentStage?.tasks || [];
  const completedTasks = tasks.filter(t => job.pm_tasks?.[t.id]?.completed).length;
  const totalTasks = tasks.length;
  const progress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`bg-zinc-900 border ${stageConfig.border} rounded-xl p-4 cursor-pointer hover:bg-zinc-800/50 transition-colors`}
      onClick={onOpen}
      data-testid={`job-card-${job.id}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <StageIcon className={`w-4 h-4 ${stageConfig.color}`} />
            <span className={`text-xs font-medium ${stageConfig.color}`}>
              {currentStage?.name || "Data Verification"}
            </span>
          </div>
          <h3 className="font-semibold text-white truncate">{job.customer_name}</h3>
          <p className="text-sm text-zinc-400 truncate flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3" />
            {job.address}
          </p>
        </div>
        
        <div className="text-right shrink-0">
          <p className="font-bold text-white">${job.total_price?.toLocaleString() || 0}</p>
          <p className="text-xs text-zinc-500">{job.rep_name}</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-3">
        <div className="flex justify-between text-xs text-zinc-500 mb-1">
          <span>{completedTasks}/{totalTasks} tasks</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <div 
            className={`h-full rounded-full transition-all ${stageConfig.color.replace('text-', 'bg-')}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-800">
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          {job.phone && (
            <span className="flex items-center gap-1">
              <Phone className="w-3 h-3" />
              {job.phone}
            </span>
          )}
          {job.signed_at && (
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(job.signed_at).toLocaleDateString()}
            </span>
          )}
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-500" />
      </div>
    </motion.div>
  );
};

// Job Detail Modal
const JobDetailModal = ({ job, stages, currentUser, onClose, onUpdate }) => {
  const [activeTab, setActiveTab] = useState("tasks");
  const [saving, setSaving] = useState(false);
  const [m1Payment, setM1Payment] = useState({
    amount: job.pm_data?.m1_payment?.amount || "",
    date: job.pm_data?.m1_payment?.date || new Date().toISOString().split('T')[0],
    payee: job.pm_data?.m1_payment?.payee || "",
    notes: job.pm_data?.m1_payment?.notes || ""
  });
  const [actualCosts, setActualCosts] = useState({
    material_cost: job.pm_data?.actual_material_cost || "",
    labor_cost: job.pm_data?.actual_labor_cost || "",
    notes: job.pm_data?.cost_notes || ""
  });
  const [scheduling, setScheduling] = useState({
    install_date: job.pm_data?.scheduling?.install_date || "",
    crew_name: job.pm_data?.scheduling?.crew_name || "",
    notes: job.pm_data?.scheduling?.notes || ""
  });
  const [cocNotes, setCocNotes] = useState("");
  const [cocEmail, setCocEmail] = useState(job.contact?.insurance_email || "");

  const proposal = job.proposal || {};
  const contact = job.contact || {};
  const pmData = job.pm_data || {};
  
  const currentStage = stages.find(s => s.id === pmData.workflow_stage) || stages[0];
  const stageConfig = STAGE_CONFIG[pmData.workflow_stage] || STAGE_CONFIG.data_verification;

  const toggleTask = async (taskId) => {
    const currentStatus = pmData.tasks?.[taskId]?.completed || false;
    setSaving(true);
    try {
      await axios.put(`${API}/pm-portal/jobs/${job.id}/task?user_id=${currentUser?.id}`, {
        task_id: taskId,
        completed: !currentStatus
      });
      toast.success(currentStatus ? "Task unchecked" : "Task completed");
      onUpdate();
    } catch (e) {
      toast.error("Failed to update task");
    }
    setSaving(false);
  };

  const saveM1Payment = async () => {
    if (!m1Payment.amount || !m1Payment.payee) {
      toast.error("Amount and payee are required");
      return;
    }
    setSaving(true);
    try {
      await axios.put(`${API}/pm-portal/jobs/${job.id}/m1-payment?user_id=${currentUser?.id}`, m1Payment);
      toast.success("M1 payment logged");
      onUpdate();
    } catch (e) {
      toast.error("Failed to save M1 payment");
    }
    setSaving(false);
  };

  const saveActualCosts = async () => {
    setSaving(true);
    try {
      await axios.put(`${API}/pm-portal/jobs/${job.id}/actual-costs?user_id=${currentUser?.id}`, {
        material_cost: parseFloat(actualCosts.material_cost) || 0,
        labor_cost: parseFloat(actualCosts.labor_cost) || 0,
        notes: actualCosts.notes
      });
      toast.success("Costs updated");
      onUpdate();
    } catch (e) {
      toast.error("Failed to save costs");
    }
    setSaving(false);
  };

  const saveScheduling = async () => {
    if (!scheduling.install_date) {
      toast.error("Install date is required");
      return;
    }
    setSaving(true);
    try {
      await axios.put(`${API}/pm-portal/jobs/${job.id}/scheduling?user_id=${currentUser?.id}`, scheduling);
      toast.success("Scheduling saved");
      onUpdate();
    } catch (e) {
      toast.error("Failed to save scheduling");
    }
    setSaving(false);
  };

  const generateCOC = async () => {
    setSaving(true);
    try {
      const res = await axios.post(`${API}/pm-portal/jobs/${job.id}/coc?user_id=${currentUser?.id}`, {
        notes: cocNotes,
        photos: [],
        send_to_email: cocEmail
      });
      toast.success("COC generated successfully");
      onUpdate();
    } catch (e) {
      toast.error("Failed to generate COC");
    }
    setSaving(false);
  };

  const sendCOC = async () => {
    if (!cocEmail) {
      toast.error("Email address required");
      return;
    }
    setSaving(true);
    try {
      await axios.post(`${API}/pm-portal/jobs/${job.id}/coc/send?user_id=${currentUser?.id}`, {
        email: cocEmail
      });
      toast.success("COC sent to insurance");
      onUpdate();
    } catch (e) {
      toast.error("Failed to send COC");
    }
    setSaving(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-zinc-900 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-start justify-between">
          <div>
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full ${stageConfig.bg} ${stageConfig.color} text-xs font-medium mb-2`}>
              <stageConfig.icon className="w-3 h-3" />
              {currentStage?.name}
            </div>
            <h2 className="font-heading text-xl font-bold text-white">
              {proposal.customer_name || contact.name}
            </h2>
            <p className="text-sm text-zinc-400 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {proposal.customer_address || contact.address}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-800 overflow-x-auto">
          {[
            { id: "tasks", label: "Tasks", icon: ClipboardCheck },
            { id: "costs", label: "Costs", icon: DollarSign },
            { id: "scheduling", label: "Scheduling", icon: Calendar },
            { id: "coc", label: "COC", icon: FileText }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? "border-firestone-orange text-firestone-orange"
                  : "border-transparent text-zinc-400 hover:text-white"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto max-h-[calc(90vh-180px)]">
          {/* Tasks Tab */}
          {activeTab === "tasks" && (
            <div className="space-y-6">
              {stages.map(stage => {
                const isCurrentStage = stage.id === pmData.workflow_stage;
                const stageConf = STAGE_CONFIG[stage.id] || STAGE_CONFIG.data_verification;
                const StageIcon = stageConf.icon;
                
                return (
                  <div key={stage.id} className={`rounded-xl border ${isCurrentStage ? stageConf.border : "border-zinc-800"} overflow-hidden`}>
                    <div className={`p-3 ${isCurrentStage ? stageConf.bg : "bg-zinc-800/50"} flex items-center gap-2`}>
                      <StageIcon className={`w-5 h-5 ${isCurrentStage ? stageConf.color : "text-zinc-500"}`} />
                      <span className={`font-medium ${isCurrentStage ? stageConf.color : "text-zinc-400"}`}>
                        Stage {stage.order}: {stage.name}
                      </span>
                      {isCurrentStage && (
                        <span className="ml-auto text-xs px-2 py-0.5 bg-white/10 rounded-full">Current</span>
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      {stage.tasks.map(task => {
                        const taskData = pmData.tasks?.[task.id] || {};
                        const isCompleted = taskData.completed;
                        
                        return (
                          <button
                            key={task.id}
                            onClick={() => toggleTask(task.id)}
                            disabled={saving}
                            className={`w-full flex items-center gap-3 p-3 rounded-lg transition-all ${
                              isCompleted 
                                ? "bg-green-500/10 border border-green-500/30" 
                                : "bg-zinc-800/50 border border-zinc-700/50 hover:border-zinc-600"
                            }`}
                            data-testid={`task-${task.id}`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
                            ) : (
                              <Circle className="w-5 h-5 text-zinc-500 shrink-0" />
                            )}
                            <span className={`text-sm ${isCompleted ? "text-green-400 line-through" : "text-white"}`}>
                              {task.name}
                            </span>
                            {task.required && !isCompleted && (
                              <span className="ml-auto text-xs text-red-400">Required</span>
                            )}
                            {isCompleted && taskData.completed_at && (
                              <span className="ml-auto text-xs text-zinc-500">
                                {new Date(taskData.completed_at).toLocaleDateString()}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Costs Tab */}
          {activeTab === "costs" && (
            <div className="space-y-6">
              {/* Contract Value */}
              <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                <h3 className="font-medium text-white mb-3">Contract Value</h3>
                <p className="text-3xl font-bold text-green-500">
                  ${(proposal.total_price || contact.job_value || 0).toLocaleString()}
                </p>
              </div>

              {/* M1 Payment */}
              <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-firestone-orange" />
                  M1 Payment (Sales Rep Payout)
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Amount</label>
                    <input
                      type="number"
                      value={m1Payment.amount}
                      onChange={e => setM1Payment({...m1Payment, amount: e.target.value})}
                      placeholder="0.00"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Date</label>
                    <input
                      type="date"
                      value={m1Payment.date}
                      onChange={e => setM1Payment({...m1Payment, date: e.target.value})}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-zinc-400 mb-1">Payee (Sales Rep)</label>
                    <input
                      type="text"
                      value={m1Payment.payee}
                      onChange={e => setM1Payment({...m1Payment, payee: e.target.value})}
                      placeholder="Sales rep name"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs text-zinc-400 mb-1">Notes</label>
                    <input
                      type="text"
                      value={m1Payment.notes}
                      onChange={e => setM1Payment({...m1Payment, notes: e.target.value})}
                      placeholder="Optional notes"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>
                <button
                  onClick={saveM1Payment}
                  disabled={saving}
                  className="mt-4 w-full bg-firestone-orange hover:bg-firestone-orange/80 text-white font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save M1 Payment"}
                </button>
              </div>

              {/* Actual Costs */}
              <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-blue-500" />
                  Actual Costs
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Material Cost</label>
                    <input
                      type="number"
                      value={actualCosts.material_cost}
                      onChange={e => setActualCosts({...actualCosts, material_cost: e.target.value})}
                      placeholder="0.00"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Labor Cost</label>
                    <input
                      type="number"
                      value={actualCosts.labor_cost}
                      onChange={e => setActualCosts({...actualCosts, labor_cost: e.target.value})}
                      placeholder="0.00"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>
                
                {/* Profit calculation */}
                {(actualCosts.material_cost || actualCosts.labor_cost) && (
                  <div className="mt-4 p-3 bg-zinc-900 rounded-lg">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-zinc-400">Total Cost</span>
                      <span className="text-white">${((parseFloat(actualCosts.material_cost) || 0) + (parseFloat(actualCosts.labor_cost) || 0)).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-zinc-400">Gross Profit</span>
                      <span className={`font-bold ${
                        (proposal.total_price || 0) - ((parseFloat(actualCosts.material_cost) || 0) + (parseFloat(actualCosts.labor_cost) || 0)) > 0 
                          ? "text-green-500" 
                          : "text-red-500"
                      }`}>
                        ${((proposal.total_price || 0) - ((parseFloat(actualCosts.material_cost) || 0) + (parseFloat(actualCosts.labor_cost) || 0))).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-zinc-400">Margin</span>
                      <span className="text-white">
                        {proposal.total_price > 0 
                          ? Math.round(((proposal.total_price - ((parseFloat(actualCosts.material_cost) || 0) + (parseFloat(actualCosts.labor_cost) || 0))) / proposal.total_price) * 100)
                          : 0}%
                      </span>
                    </div>
                  </div>
                )}
                
                <button
                  onClick={saveActualCosts}
                  disabled={saving}
                  className="mt-4 w-full bg-blue-500 hover:bg-blue-500/80 text-white font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Costs"}
                </button>
              </div>
            </div>
          )}

          {/* Scheduling Tab */}
          {activeTab === "scheduling" && (
            <div className="space-y-6">
              <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-purple-500" />
                  Installation Schedule
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Install Date</label>
                    <input
                      type="date"
                      value={scheduling.install_date}
                      onChange={e => setScheduling({...scheduling, install_date: e.target.value})}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Crew</label>
                    <input
                      type="text"
                      value={scheduling.crew_name}
                      onChange={e => setScheduling({...scheduling, crew_name: e.target.value})}
                      placeholder="Crew name or number"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Notes</label>
                    <textarea
                      value={scheduling.notes}
                      onChange={e => setScheduling({...scheduling, notes: e.target.value})}
                      placeholder="Scheduling notes..."
                      rows={3}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white resize-none"
                    />
                  </div>
                </div>
                <button
                  onClick={saveScheduling}
                  disabled={saving}
                  className="mt-4 w-full bg-purple-500 hover:bg-purple-500/80 text-white font-medium py-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Schedule"}
                </button>
              </div>

              {pmData.scheduling && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-green-400 mb-2">
                    <CheckCircle2 className="w-5 h-5" />
                    <span className="font-medium">Scheduled</span>
                  </div>
                  <p className="text-white">
                    Install Date: {new Date(pmData.scheduling.install_date).toLocaleDateString()}
                  </p>
                  {pmData.scheduling.crew_name && (
                    <p className="text-zinc-400 text-sm">Crew: {pmData.scheduling.crew_name}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* COC Tab */}
          {activeTab === "coc" && (
            <div className="space-y-6">
              <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                <h3 className="font-medium text-white mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-green-500" />
                  Certificate of Completion (COC)
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Notes for COC</label>
                    <textarea
                      value={cocNotes}
                      onChange={e => setCocNotes(e.target.value)}
                      placeholder="Additional notes to include in the certificate..."
                      rows={3}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">Insurance/Adjuster Email</label>
                    <input
                      type="email"
                      value={cocEmail}
                      onChange={e => setCocEmail(e.target.value)}
                      placeholder="adjuster@insurance.com"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-white"
                    />
                  </div>
                </div>

                <div className="flex gap-3 mt-4">
                  <button
                    onClick={generateCOC}
                    disabled={saving || pmData.coc_data?.content}
                    className="flex-1 bg-green-500 hover:bg-green-500/80 text-white font-medium py-2 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    {pmData.coc_data?.content ? "COC Generated" : "Generate COC"}
                  </button>
                  {pmData.coc_data?.content && (
                    <button
                      onClick={sendCOC}
                      disabled={saving || !cocEmail}
                      className="flex-1 bg-blue-500 hover:bg-blue-500/80 text-white font-medium py-2 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      Send to Insurance
                    </button>
                  )}
                </div>
              </div>

              {/* COC Preview */}
              {pmData.coc_data?.content && (
                <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
                  <h4 className="font-medium text-white mb-3">Generated COC</h4>
                  <div className="bg-white text-black p-4 rounded-lg text-sm max-h-64 overflow-y-auto">
                    <img 
                      src="/firestone-logo-full.png" 
                      alt="Firestone Roofing" 
                      className="h-10 w-auto object-contain mb-4"
                    />
                    <div className="whitespace-pre-wrap">
                      {pmData.coc_data.content}
                    </div>
                  </div>
                  {pmData.coc_data.sent_at && (
                    <p className="mt-3 text-xs text-green-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Sent to {pmData.coc_data.sent_to} on {new Date(pmData.coc_data.sent_at).toLocaleString()}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default PMPortalPage;
