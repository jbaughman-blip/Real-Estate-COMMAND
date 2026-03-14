import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Zap, Plus, Edit2, Trash2, ToggleLeft, ToggleRight, Clock,
  Mail, User, Users, ChevronDown, Save, X, AlertCircle,
  Play, Pause, Settings, Filter, RefreshCw, Send, FileText
} from "lucide-react";
import { toast } from "sonner";

const EmailAutomationsPage = ({ currentUser, API }) => {
  const [automations, setAutomations] = useState([]);
  const [triggers, setTriggers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAutomation, setEditingAutomation] = useState(null);
  const [emailQueue, setEmailQueue] = useState([]);
  const [activeTab, setActiveTab] = useState("automations"); // automations, queue

  const [formData, setFormData] = useState({
    name: "",
    trigger_type: "",
    template_id: "",
    is_enabled: true,
    delay_minutes: 0,
    recipient_type: "customer",
    custom_recipient: "",
    send_via: "queue"
  });

  const fetchAutomations = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/email-automations/`);
      setAutomations(res.data.automations || []);
    } catch (e) {
      console.error("Error fetching automations:", e);
    }
  }, [API]);

  const fetchTriggers = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/email-automations/triggers`);
      setTriggers(res.data.triggers || []);
    } catch (e) {
      console.error("Error fetching triggers:", e);
    }
  }, [API]);

  const fetchTemplates = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/email-templates/`);
      setTemplates(res.data.templates || []);
    } catch (e) {
      console.error("Error fetching templates:", e);
    }
  }, [API]);

  const fetchQueue = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/email-automations/queue`);
      setEmailQueue(res.data.emails || []);
    } catch (e) {
      console.error("Error fetching queue:", e);
    }
  }, [API]);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([fetchAutomations(), fetchTriggers(), fetchTemplates(), fetchQueue()]);
      setIsLoading(false);
    };
    loadData();
  }, [fetchAutomations, fetchTriggers, fetchTemplates, fetchQueue]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.trigger_type || !formData.template_id) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      if (editingAutomation) {
        await axios.put(`${API}/email-automations/${editingAutomation.id}`, formData);
        toast.success("Automation updated!");
      } else {
        await axios.post(`${API}/email-automations/`, formData);
        toast.success("Automation created!");
      }
      
      setShowModal(false);
      setEditingAutomation(null);
      resetForm();
      fetchAutomations();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to save automation");
    }
  };

  const toggleAutomation = async (automation) => {
    try {
      await axios.post(`${API}/email-automations/${automation.id}/toggle`);
      fetchAutomations();
      toast.success(`Automation ${automation.is_enabled ? "disabled" : "enabled"}`);
    } catch (e) {
      toast.error("Failed to toggle automation");
    }
  };

  const deleteAutomation = async (automation) => {
    if (!confirm(`Delete automation "${automation.name}"?`)) return;
    
    try {
      await axios.delete(`${API}/email-automations/${automation.id}`);
      toast.success("Automation deleted");
      fetchAutomations();
    } catch (e) {
      toast.error("Failed to delete automation");
    }
  };

  const deleteQueuedEmail = async (emailId) => {
    try {
      await axios.delete(`${API}/email-automations/queue/${emailId}`);
      toast.success("Email removed from queue");
      fetchQueue();
    } catch (e) {
      toast.error("Failed to delete queued email");
    }
  };

  const editAutomation = (automation) => {
    setEditingAutomation(automation);
    setFormData({
      name: automation.name,
      trigger_type: automation.trigger_type,
      template_id: automation.template_id,
      is_enabled: automation.is_enabled,
      delay_minutes: automation.delay_minutes || 0,
      recipient_type: automation.recipient_type || "customer",
      custom_recipient: automation.custom_recipient || "",
      send_via: automation.send_via || "queue"
    });
    setShowModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      trigger_type: "",
      template_id: "",
      is_enabled: true,
      delay_minutes: 0,
      recipient_type: "customer",
      custom_recipient: "",
      send_via: "queue"
    });
  };

  const getTriggerInfo = (triggerId) => {
    return triggers.find(t => t.id === triggerId) || {};
  };

  const getTemplateInfo = (templateId) => {
    return templates.find(t => t.id === templateId) || {};
  };

  const getCategoryColor = (category) => {
    const colors = {
      leads: "bg-blue-500/20 text-blue-400",
      scheduling: "bg-green-500/20 text-green-400",
      sales: "bg-purple-500/20 text-purple-400",
      project: "bg-yellow-500/20 text-yellow-400",
      post_sale: "bg-pink-500/20 text-pink-400",
      insurance: "bg-orange-500/20 text-orange-400"
    };
    return colors[category] || "bg-zinc-700 text-zinc-400";
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="email-automations-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Zap className="w-6 h-6 text-firestone-orange" />
            Email Automations
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Configure automated email triggers and templates</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { resetForm(); setEditingAutomation(null); setShowModal(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
            data-testid="create-automation-btn"
          >
            <Plus className="w-4 h-4" />
            New Automation
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveTab("automations")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
            activeTab === "automations" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400 hover:text-white"
          }`}
        >
          <Zap className="w-4 h-4" />
          Automations ({automations.length})
        </button>
        <button
          onClick={() => setActiveTab("queue")}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium ${
            activeTab === "queue" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400 hover:text-white"
          }`}
        >
          <Mail className="w-4 h-4" />
          Email Queue ({emailQueue.filter(e => e.status === "queued").length})
        </button>
      </div>

      {/* Automations Tab */}
      {activeTab === "automations" && (
        <div className="space-y-4">
          {automations.length === 0 ? (
            <div className="glass-card rounded-xl p-8 text-center">
              <Zap className="w-12 h-12 mx-auto mb-4 text-zinc-600" />
              <h3 className="text-lg font-semibold mb-2">No Automations Yet</h3>
              <p className="text-zinc-500 mb-4">Create your first automation to start sending emails automatically</p>
              <button
                onClick={() => setShowModal(true)}
                className="px-4 py-2 bg-firestone-orange text-white rounded-lg"
              >
                Create Automation
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {automations.map(automation => {
                const trigger = getTriggerInfo(automation.trigger_type);
                const template = getTemplateInfo(automation.template_id);
                
                return (
                  <motion.div
                    key={automation.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`glass-card rounded-xl p-5 ${!automation.is_enabled ? "opacity-60" : ""}`}
                    data-testid={`automation-${automation.id}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="font-semibold">{automation.name}</h3>
                          <span className={`px-2 py-0.5 rounded text-xs ${getCategoryColor(trigger.category)}`}>
                            {trigger.category}
                          </span>
                          {!automation.is_enabled && (
                            <span className="px-2 py-0.5 bg-zinc-700 text-zinc-400 rounded text-xs">Disabled</span>
                          )}
                        </div>
                        
                        <div className="grid sm:grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-zinc-500 text-xs mb-1">Trigger</p>
                            <p className="flex items-center gap-2">
                              <Play className="w-3 h-3 text-green-400" />
                              {trigger.name || automation.trigger_type}
                            </p>
                          </div>
                          <div>
                            <p className="text-zinc-500 text-xs mb-1">Template</p>
                            <p className="flex items-center gap-2">
                              <FileText className="w-3 h-3 text-blue-400" />
                              {template.name || automation.template_id}
                            </p>
                          </div>
                          <div>
                            <p className="text-zinc-500 text-xs mb-1">Recipient</p>
                            <p className="flex items-center gap-2">
                              <User className="w-3 h-3 text-purple-400" />
                              {automation.recipient_type === "customer" ? "Customer" : 
                               automation.recipient_type === "rep" ? "Sales Rep" :
                               automation.recipient_type === "adjuster" ? "Adjuster" :
                               automation.custom_recipient || "Custom"}
                            </p>
                          </div>
                          <div>
                            <p className="text-zinc-500 text-xs mb-1">Delivery</p>
                            <p className="flex items-center gap-2">
                              <Clock className="w-3 h-3 text-yellow-400" />
                              {automation.delay_minutes === 0 ? "Immediate" : 
                               automation.delay_minutes < 0 ? `${Math.abs(automation.delay_minutes)}m before` :
                               `${automation.delay_minutes}m delay`}
                              {" • "}
                              {automation.send_via === "auto" ? "Auto-send" : "Queue for review"}
                            </p>
                          </div>
                        </div>

                        {automation.stats && (
                          <div className="flex gap-4 mt-3 pt-3 border-t border-zinc-800 text-xs text-zinc-500">
                            <span>Sent: {automation.stats.total_sent || 0}</span>
                            <span>Queued: {automation.stats.total_queued || 0}</span>
                            {automation.stats.last_triggered && (
                              <span>Last: {new Date(automation.stats.last_triggered).toLocaleDateString()}</span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleAutomation(automation)}
                          className={`p-2 rounded-lg ${automation.is_enabled ? "text-green-400 hover:bg-green-500/20" : "text-zinc-500 hover:bg-zinc-800"}`}
                          title={automation.is_enabled ? "Disable" : "Enable"}
                        >
                          {automation.is_enabled ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                        </button>
                        <button
                          onClick={() => editAutomation(automation)}
                          className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteAutomation(automation)}
                          className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Queue Tab */}
      {activeTab === "queue" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-500">
              Emails waiting to be sent or reviewed
            </p>
            <button
              onClick={fetchQueue}
              className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {emailQueue.length === 0 ? (
            <div className="glass-card rounded-xl p-8 text-center">
              <Mail className="w-12 h-12 mx-auto mb-4 text-zinc-600" />
              <h3 className="text-lg font-semibold mb-2">Queue Empty</h3>
              <p className="text-zinc-500">No emails waiting to be sent</p>
            </div>
          ) : (
            <div className="space-y-3">
              {emailQueue.map(email => (
                <div key={email.id} className="glass-card rounded-xl p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-2 py-0.5 rounded text-xs ${
                          email.status === "queued" ? "bg-yellow-500/20 text-yellow-400" :
                          email.status === "sent" ? "bg-green-500/20 text-green-400" :
                          "bg-red-500/20 text-red-400"
                        }`}>
                          {email.status}
                        </span>
                        <span className="text-xs text-zinc-500">{new Date(email.created_at).toLocaleString()}</span>
                      </div>
                      <p className="font-medium truncate">{email.subject}</p>
                      <p className="text-sm text-zinc-400">To: {email.contact_name} ({email.contact_email})</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {email.status === "queued" && (
                        <button
                          onClick={() => deleteQueuedEmail(email.id)}
                          className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                          title="Remove from queue"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <h3 className="font-semibold">
                  {editingAutomation ? "Edit Automation" : "Create Automation"}
                </h3>
                <button onClick={() => { setShowModal(false); setEditingAutomation(null); }} className="p-1 hover:bg-zinc-800 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium mb-1">Automation Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Welcome Email for New Leads"
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    required
                  />
                </div>

                {/* Trigger */}
                <div>
                  <label className="block text-sm font-medium mb-1">Trigger Event *</label>
                  <select
                    value={formData.trigger_type}
                    onChange={(e) => setFormData({ ...formData, trigger_type: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    required
                  >
                    <option value="">Select a trigger...</option>
                    {triggers.map(trigger => (
                      <option key={trigger.id} value={trigger.id}>
                        {trigger.name} - {trigger.description}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Template */}
                <div>
                  <label className="block text-sm font-medium mb-1">Email Template *</label>
                  <select
                    value={formData.template_id}
                    onChange={(e) => setFormData({ ...formData, template_id: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    required
                  >
                    <option value="">Select a template...</option>
                    {templates.map(template => (
                      <option key={template.id} value={template.id}>
                        {template.name} ({template.category})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Recipient Type */}
                <div>
                  <label className="block text-sm font-medium mb-1">Send To</label>
                  <select
                    value={formData.recipient_type}
                    onChange={(e) => setFormData({ ...formData, recipient_type: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                  >
                    <option value="customer">Customer</option>
                    <option value="rep">Assigned Sales Rep</option>
                    <option value="adjuster">Insurance Adjuster</option>
                    <option value="custom">Custom Email</option>
                  </select>
                </div>

                {formData.recipient_type === "custom" && (
                  <div>
                    <label className="block text-sm font-medium mb-1">Custom Email Address</label>
                    <input
                      type="email"
                      value={formData.custom_recipient}
                      onChange={(e) => setFormData({ ...formData, custom_recipient: e.target.value })}
                      placeholder="email@example.com"
                      className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                )}

                {/* Delay */}
                <div>
                  <label className="block text-sm font-medium mb-1">Delay (minutes)</label>
                  <input
                    type="number"
                    value={formData.delay_minutes}
                    onChange={(e) => setFormData({ ...formData, delay_minutes: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                  <p className="text-xs text-zinc-500 mt-1">0 = immediate, negative = before event (e.g., -60 for 1 hour before appointment)</p>
                </div>

                {/* Send Via */}
                <div>
                  <label className="block text-sm font-medium mb-1">Delivery Method</label>
                  <select
                    value={formData.send_via}
                    onChange={(e) => setFormData({ ...formData, send_via: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                  >
                    <option value="queue">Add to queue for review</option>
                    <option value="auto">Send automatically (requires Gmail)</option>
                  </select>
                </div>

                {/* Enabled */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, is_enabled: !formData.is_enabled })}
                    className={`p-2 rounded-lg ${formData.is_enabled ? "text-green-400 bg-green-500/20" : "text-zinc-500 bg-zinc-800"}`}
                  >
                    {formData.is_enabled ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                  </button>
                  <span className="text-sm">{formData.is_enabled ? "Enabled" : "Disabled"}</span>
                </div>
              </form>

              <div className="flex justify-end gap-3 p-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setEditingAutomation(null); }}
                  className="px-4 py-2 text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                >
                  <Save className="w-4 h-4" />
                  {editingAutomation ? "Update" : "Create"} Automation
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default EmailAutomationsPage;
