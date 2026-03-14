import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail, MessageSquare, Bell, AlertTriangle, Clock, Play, Pause,
  Settings, Edit2, Save, X, Check, ChevronDown, ChevronUp,
  Zap, Users, TrendingUp, Send, Calendar, RefreshCw, Eye
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

// Step type icons
const STEP_ICONS = {
  email: Mail,
  sms: MessageSquare,
  notification: Bell,
  escalation: AlertTriangle
};

// Recipient labels
const RECIPIENT_LABELS = {
  lead: "Lead/Customer",
  rep: "Sales Rep",
  manager: "Sales Manager"
};

const CommunicationAutomationPage = ({ currentUser }) => {
  const [sequences, setSequences] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("sequence"); // "sequence", "templates", "logs"
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [expandedSteps, setExpandedSteps] = useState({});
  const [logs, setLogs] = useState([]);

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      const [seqRes, templatesRes, statsRes] = await Promise.all([
        axios.get(`${API}/communication-automation/sequences`),
        axios.get(`${API}/communication-automation/templates`),
        axios.get(`${API}/communication-automation/stats`)
      ]);
      setSequences(seqRes.data || []);
      setTemplates(templatesRes.data || []);
      setStats(statsRes.data);
    } catch (err) {
      console.error("Error fetching automation data:", err);
      toast.error("Failed to load automation settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Toggle sequence active status
  const toggleSequence = async (sequenceId) => {
    try {
      const res = await axios.put(`${API}/communication-automation/sequences/${sequenceId}/toggle`);
      toast.success(res.data.is_active ? "Automation enabled" : "Automation disabled");
      fetchData();
    } catch (err) {
      toast.error("Failed to toggle automation");
    }
  };

  // Toggle step active status
  const toggleStep = async (sequenceId, stepNumber, currentSteps) => {
    const updatedSteps = currentSteps.map(step => 
      step.step_number === stepNumber 
        ? { ...step, is_active: !step.is_active }
        : step
    );
    
    try {
      await axios.put(`${API}/communication-automation/sequences/${sequenceId}`, {
        steps: updatedSteps
      });
      toast.success("Step updated");
      fetchData();
    } catch (err) {
      toast.error("Failed to update step");
    }
  };

  // Update step timing
  const updateStepTiming = async (sequenceId, stepNumber, newDelayMinutes, currentSteps) => {
    const updatedSteps = currentSteps.map(step => 
      step.step_number === stepNumber 
        ? { ...step, delay_minutes: parseInt(newDelayMinutes) }
        : step
    );
    
    try {
      await axios.put(`${API}/communication-automation/sequences/${sequenceId}`, {
        steps: updatedSteps
      });
      toast.success("Timing updated");
      fetchData();
    } catch (err) {
      toast.error("Failed to update timing");
    }
  };

  // Save template
  const saveTemplate = async () => {
    if (!editingTemplate) return;
    
    try {
      await axios.put(`${API}/communication-automation/templates/${editingTemplate.key}`, {
        name: editingTemplate.name,
        subject: editingTemplate.subject,
        body: editingTemplate.body
      });
      toast.success("Template saved");
      setEditingTemplate(null);
      fetchData();
    } catch (err) {
      toast.error("Failed to save template");
    }
  };

  // Format delay for display
  const formatDelay = (minutes) => {
    if (minutes === 0) return "Immediately";
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 1440) return `${Math.round(minutes / 60)} hr`;
    return `${Math.round(minutes / 1440)} days`;
  };

  // Process pending automations (manual trigger for testing)
  const processPending = async () => {
    try {
      const res = await axios.post(`${API}/communication-automation/process-pending`);
      toast.success(`Processed ${res.data.processed} pending actions`);
      fetchData();
    } catch (err) {
      toast.error("Failed to process pending automations");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-firestone-orange" />
      </div>
    );
  }

  const mainSequence = sequences.find(s => s.trigger === "new_lead");

  return (
    <div className="space-y-6" data-testid="communication-automation-page">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-firestone-orange to-firestone-amber rounded-xl flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            Communication Automation
          </h1>
          <p className="text-zinc-400 mt-1">Automated follow-up sequences for new leads</p>
        </div>
        
        {/* Quick Stats */}
        {stats && (
          <div className="flex gap-3">
            <div className="glass-card rounded-xl px-4 py-2 text-center">
              <p className="text-2xl font-bold text-firestone-orange">{stats.active_automations}</p>
              <p className="kpi-label">Active</p>
            </div>
            <div className="glass-card rounded-xl px-4 py-2 text-center">
              <p className="text-2xl font-bold text-green-400">{stats.leads_contacted_this_month}</p>
              <p className="kpi-label">Contacted</p>
            </div>
            <div className="glass-card rounded-xl px-4 py-2 text-center">
              <p className="text-2xl font-bold text-blue-400">{stats.communications_today}</p>
              <p className="kpi-label">Sent Today</p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-zinc-900 rounded-xl w-fit">
        {[
          { id: "sequence", label: "Sequence", icon: Clock },
          { id: "templates", label: "Templates", icon: Mail },
          { id: "stats", label: "Statistics", icon: TrendingUp }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all ${
              activeTab === tab.id
                ? "bg-firestone-orange text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sequence Tab */}
      {activeTab === "sequence" && mainSequence && (
        <div className="space-y-4">
          {/* Sequence Header */}
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${mainSequence.is_active ? "bg-green-500" : "bg-zinc-600"}`} />
                <div>
                  <h3 className="font-semibold">{mainSequence.name}</h3>
                  <p className="text-sm text-zinc-500">Triggered when new leads enter the system</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={processPending}
                  className="flex items-center gap-2 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm"
                  title="Process pending automations now"
                >
                  <RefreshCw className="w-4 h-4" />
                  Process Now
                </button>
                <button
                  onClick={() => toggleSequence(mainSequence.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
                    mainSequence.is_active
                      ? "bg-green-600 hover:bg-green-500 text-white"
                      : "bg-zinc-700 hover:bg-zinc-600 text-zinc-300"
                  }`}
                >
                  {mainSequence.is_active ? (
                    <>
                      <Pause className="w-4 h-4" />
                      Active
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      Paused
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Sequence Steps */}
          <div className="space-y-3">
            {mainSequence.steps.map((step, index) => {
              const StepIcon = STEP_ICONS[step.message_type] || Mail;
              const isExpanded = expandedSteps[step.step_number];
              const template = templates.find(t => t.key === step.template_key);
              
              return (
                <motion.div
                  key={step.step_number}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`glass-card rounded-xl overflow-hidden ${!step.is_active ? "opacity-50" : ""}`}
                >
                  {/* Step Header */}
                  <div
                    className="p-4 cursor-pointer hover:bg-zinc-800/30 transition-colors"
                    onClick={() => setExpandedSteps(prev => ({
                      ...prev,
                      [step.step_number]: !prev[step.step_number]
                    }))}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        {/* Step Number & Timeline */}
                        <div className="flex flex-col items-center">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            step.message_type === "escalation" 
                              ? "bg-red-500/20 text-red-400"
                              : step.recipient === "lead"
                                ? "bg-firestone-orange/20 text-firestone-orange"
                                : "bg-blue-500/20 text-blue-400"
                          }`}>
                            <StepIcon className="w-5 h-5" />
                          </div>
                          {index < mainSequence.steps.length - 1 && (
                            <div className="w-0.5 h-8 bg-zinc-700 mt-2" />
                          )}
                        </div>
                        
                        {/* Step Info */}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-zinc-500">Step {step.step_number}</span>
                            <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                              {formatDelay(step.delay_minutes)}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded ${
                              step.recipient === "lead" 
                                ? "bg-firestone-orange/20 text-firestone-orange"
                                : step.recipient === "manager"
                                  ? "bg-red-500/20 text-red-400"
                                  : "bg-blue-500/20 text-blue-400"
                            }`}>
                              → {RECIPIENT_LABELS[step.recipient]}
                            </span>
                          </div>
                          <h4 className="font-medium mt-1">{step.name}</h4>
                        </div>
                      </div>
                      
                      {/* Controls */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStep(mainSequence.id, step.step_number, mainSequence.steps);
                          }}
                          className={`p-2 rounded-lg transition-colors ${
                            step.is_active
                              ? "bg-green-500/20 text-green-400 hover:bg-green-500/30"
                              : "bg-zinc-700 text-zinc-400 hover:bg-zinc-600"
                          }`}
                        >
                          {step.is_active ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                        </button>
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 text-zinc-500" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-zinc-500" />
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Expanded Content */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-zinc-800"
                      >
                        <div className="p-4 space-y-4">
                          {/* Timing Editor */}
                          <div className="flex items-center gap-4">
                            <label className="text-sm text-zinc-400">Delay:</label>
                            <select
                              value={step.delay_minutes}
                              onChange={(e) => updateStepTiming(mainSequence.id, step.step_number, e.target.value, mainSequence.steps)}
                              className="bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-1.5 text-sm"
                            >
                              <option value="0">Immediately</option>
                              <option value="15">15 minutes</option>
                              <option value="30">30 minutes</option>
                              <option value="60">1 hour</option>
                              <option value="120">2 hours</option>
                              <option value="240">4 hours</option>
                              <option value="480">8 hours</option>
                              <option value="1440">24 hours</option>
                              <option value="2880">2 days</option>
                              <option value="4320">3 days</option>
                              <option value="7200">5 days</option>
                              <option value="10080">7 days</option>
                            </select>
                          </div>
                          
                          {/* Template Preview */}
                          {template && (
                            <div className="bg-zinc-800/50 rounded-lg p-4">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium text-zinc-400">Template: {template.name}</span>
                                <button
                                  onClick={() => setEditingTemplate(template)}
                                  className="text-xs text-firestone-orange hover:text-firestone-amber flex items-center gap-1"
                                >
                                  <Edit2 className="w-3 h-3" />
                                  Edit
                                </button>
                              </div>
                              {template.subject && (
                                <p className="text-sm text-zinc-300 mb-2">
                                  <span className="text-zinc-500">Subject:</span> {template.subject}
                                </p>
                              )}
                              <p className="text-sm text-zinc-400 whitespace-pre-wrap line-clamp-3">
                                {template.body}
                              </p>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
          
          {/* How it works */}
          <div className="glass-card rounded-xl p-4 bg-blue-500/5 border border-blue-500/20">
            <h4 className="font-medium text-blue-400 mb-2 flex items-center gap-2">
              <Eye className="w-4 h-4" />
              How it works
            </h4>
            <ul className="text-sm text-zinc-400 space-y-1">
              <li>• Sequence starts when a new lead enters the system</li>
              <li>• Each step runs at the specified delay after lead creation</li>
              <li>• Sequence stops immediately when rep logs first contact</li>
              <li>• All communications are logged in the lead timeline</li>
            </ul>
          </div>
        </div>
      )}

      {/* Templates Tab */}
      {activeTab === "templates" && (
        <div className="space-y-4">
          {templates.map(template => (
            <div key={template.key} className="glass-card rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h4 className="font-medium">{template.name}</h4>
                  <p className="text-xs text-zinc-500">Key: {template.key}</p>
                </div>
                <button
                  onClick={() => setEditingTemplate({ ...template })}
                  className="flex items-center gap-2 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </button>
              </div>
              {template.subject && (
                <p className="text-sm mb-2">
                  <span className="text-zinc-500">Subject:</span> {template.subject}
                </p>
              )}
              <p className="text-sm text-zinc-400 whitespace-pre-wrap bg-zinc-800/50 rounded-lg p-3">
                {template.body}
              </p>
              {template.variables && template.variables.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  <span className="text-xs text-zinc-500">Variables:</span>
                  {template.variables.map(v => (
                    <span key={v} className="text-xs px-2 py-0.5 bg-zinc-800 rounded text-zinc-400">
                      {`{${v}}`}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Stats Tab */}
      {activeTab === "stats" && stats && (
        <div className="space-y-4">
          {/* Overview Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-card rounded-xl p-4 text-center">
              <p className="text-3xl font-bold text-firestone-orange">{stats.active_automations}</p>
              <p className="text-sm text-zinc-500">Active Sequences</p>
            </div>
            <div className="glass-card rounded-xl p-4 text-center">
              <p className="text-3xl font-bold text-green-400">{stats.leads_contacted_this_month}</p>
              <p className="text-sm text-zinc-500">Leads Contacted (Month)</p>
            </div>
            <div className="glass-card rounded-xl p-4 text-center">
              <p className="text-3xl font-bold text-blue-400">{stats.communications_this_week}</p>
              <p className="text-sm text-zinc-500">Sent This Week</p>
            </div>
            <div className="glass-card rounded-xl p-4 text-center">
              <p className="text-3xl font-bold text-purple-400">{stats.conversion_rate}%</p>
              <p className="text-sm text-zinc-500">Contact Rate</p>
            </div>
          </div>
          
          {/* Step Performance */}
          {stats.step_breakdown && stats.step_breakdown.length > 0 && (
            <div className="glass-card rounded-xl p-4">
              <h4 className="font-medium mb-4">Communications by Step</h4>
              <div className="space-y-2">
                {stats.step_breakdown.map(step => (
                  <div key={step._id} className="flex items-center gap-3">
                    <span className="text-sm text-zinc-500 w-20">Step {step._id || "N/A"}</span>
                    <div className="flex-1 h-6 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-firestone-orange to-firestone-amber"
                        style={{
                          width: `${Math.min((step.count / Math.max(...stats.step_breakdown.map(s => s.count))) * 100, 100)}%`
                        }}
                      />
                    </div>
                    <span className="text-sm font-medium w-12 text-right">{step.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Template Editor Modal */}
      <AnimatePresence>
        {editingTemplate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setEditingTemplate(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 p-4 flex items-center justify-between">
                <h3 className="font-semibold flex items-center gap-2">
                  <Edit2 className="w-5 h-5 text-firestone-orange" />
                  Edit Template
                </h3>
                <button
                  onClick={() => setEditingTemplate(null)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              {/* Modal Content */}
              <div className="p-4 space-y-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Template Name</label>
                  <input
                    type="text"
                    value={editingTemplate.name}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2"
                  />
                </div>
                
                {editingTemplate.subject !== undefined && (
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Subject Line</label>
                    <input
                      type="text"
                      value={editingTemplate.subject || ""}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2"
                    />
                  </div>
                )}
                
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Message Body</label>
                  <textarea
                    value={editingTemplate.body}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                    rows={12}
                    className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-3 font-mono text-sm"
                  />
                </div>
                
                {editingTemplate.variables && (
                  <div className="flex flex-wrap gap-2">
                    <span className="text-sm text-zinc-500">Available variables:</span>
                    {editingTemplate.variables.map(v => (
                      <button
                        key={v}
                        onClick={() => {
                          setEditingTemplate({
                            ...editingTemplate,
                            body: editingTemplate.body + `{${v}}`
                          });
                        }}
                        className="text-xs px-2 py-1 bg-zinc-800 hover:bg-zinc-700 rounded text-firestone-orange"
                      >
                        {`{${v}}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              
              {/* Modal Footer */}
              <div className="sticky bottom-0 bg-zinc-900 border-t border-zinc-800 p-4 flex justify-end gap-3">
                <button
                  onClick={() => setEditingTemplate(null)}
                  className="px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={saveTemplate}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                >
                  <Save className="w-4 h-4" />
                  Save Template
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CommunicationAutomationPage;
