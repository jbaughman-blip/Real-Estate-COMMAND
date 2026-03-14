import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Zap, Clock, Mail, MessageSquare, CloudLightning, DollarSign,
  FileText, Hammer, TrendingUp, Play, Pause, RefreshCw, Settings,
  CheckCircle2, AlertTriangle, Users, Calendar
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

const AutomationsPage = () => {
  const [config, setConfig] = useState(null);
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, statsRes, logsRes] = await Promise.all([
        axios.get(`${API}/api/automations/config`),
        axios.get(`${API}/api/automations/stats`),
        axios.get(`${API}/api/automations/logs?limit=20`)
      ]);
      setConfig(configRes.data.automations);
      setStats(statsRes.data);
      setLogs(logsRes.data.logs || []);
    } catch (err) {
      toast.error("Failed to load automation data");
    }
    setLoading(false);
  };

  const toggleAutomation = async (type, currentEnabled) => {
    try {
      await axios.post(`${API}/api/automations/toggle/${type}?enabled=${!currentEnabled}`);
      toast.success(`${type.replace(/_/g, " ")} ${!currentEnabled ? "enabled" : "disabled"}`);
      fetchData();
    } catch (err) {
      toast.error("Failed to toggle automation");
    }
  };

  const triggerAutomation = async (type) => {
    setTriggering(prev => ({ ...prev, [type]: true }));
    try {
      const res = await axios.post(`${API}/api/automations/trigger/${type}`);
      toast.success(`Processed ${res.data.processed || 0} items`);
      fetchData();
    } catch (err) {
      toast.error("Failed to trigger automation");
    }
    setTriggering(prev => ({ ...prev, [type]: false }));
  };

  const automationCards = [
    {
      id: "stale_lead_revival",
      trigger: "stale_leads",
      title: "Stale Lead Revival",
      description: "Auto-follow up with cold leads at 3, 7, 14, 30 days",
      icon: Users,
      color: "from-blue-500 to-blue-600",
      schedule: "Daily at 9 AM"
    },
    {
      id: "invoice_aging",
      trigger: "invoice_aging",
      title: "Invoice Aging Reminders",
      description: "Payment reminders at 7, 14, 30, 60 days overdue",
      icon: DollarSign,
      color: "from-green-500 to-green-600",
      schedule: "Daily at 10 AM"
    },
    {
      id: "supplement_followup",
      trigger: "supplement_followups",
      title: "Supplement Follow-ups",
      description: "48hr auto-follow-up to insurance adjusters",
      icon: FileText,
      color: "from-purple-500 to-purple-600",
      schedule: "Twice daily (9 AM, 2 PM)"
    },
    {
      id: "financing_followup",
      trigger: "financing_followups",
      title: "Financing Follow-ups",
      description: "Remind customers who viewed but didn't select financing",
      icon: TrendingUp,
      color: "from-amber-500 to-amber-600",
      schedule: "Daily at 11 AM"
    },
    {
      id: "weather_outreach",
      trigger: "weather_check",
      title: "Weather-Triggered Outreach",
      description: "Monitor storms in Medina, Summit, Stark, Wayne counties",
      icon: CloudLightning,
      color: "from-cyan-500 to-cyan-600",
      schedule: "Every 4 hours"
    },
    {
      id: "job_progress_updates",
      trigger: null,
      title: "Job Progress Updates",
      description: "Auto-notify customers on crew arrival/departure, photos, completion",
      icon: Hammer,
      color: "from-orange-500 to-orange-600",
      schedule: "Event-triggered"
    },
    {
      id: "claim_status_updates",
      trigger: null,
      title: "Claim Status Updates",
      description: "Notify homeowners when claims are approved/denied",
      icon: CheckCircle2,
      color: "from-emerald-500 to-emerald-600",
      schedule: "Event-triggered"
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="automations-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold flex items-center gap-2">
            <Zap className="w-6 h-6 text-firestone-orange" />
            Automation Center
          </h1>
          <p className="text-sm text-zinc-500">Manage automated workflows and follow-ups</p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <p className="text-2xl font-bold text-white">{stats?.today?.stale_leads_contacted || 0}</p>
          <p className="text-xs text-zinc-500">Leads Contacted Today</p>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <p className="text-2xl font-bold text-white">{stats?.today?.invoice_reminders_sent || 0}</p>
          <p className="text-xs text-zinc-500">Invoice Reminders Today</p>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <p className="text-2xl font-bold text-white">{stats?.this_week?.total_automations || 0}</p>
          <p className="text-xs text-zinc-500">Automations This Week</p>
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
          <p className="text-2xl font-bold text-white">{stats?.this_month?.weather_campaigns || 0}</p>
          <p className="text-xs text-zinc-500">Weather Campaigns</p>
        </div>
      </div>

      {/* Automation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {automationCards.map((automation) => {
          const isEnabled = config?.[automation.id]?.enabled ?? true;
          const Icon = automation.icon;
          
          return (
            <motion.div
              key={automation.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className={`relative bg-zinc-900/60 border rounded-xl p-4 transition-all ${
                isEnabled ? "border-zinc-700" : "border-zinc-800 opacity-60"
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${automation.color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <button
                  onClick={() => toggleAutomation(automation.id, isEnabled)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    isEnabled ? "bg-green-500" : "bg-zinc-700"
                  }`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                    isEnabled ? "left-7" : "left-1"
                  }`} />
                </button>
              </div>

              {/* Content */}
              <h3 className="font-semibold text-white mb-1">{automation.title}</h3>
              <p className="text-xs text-zinc-400 mb-3">{automation.description}</p>

              {/* Schedule */}
              <div className="flex items-center gap-1 text-xs text-zinc-500 mb-3">
                <Clock className="w-3 h-3" />
                {automation.schedule}
              </div>

              {/* Action Button */}
              {automation.trigger && (
                <button
                  onClick={() => triggerAutomation(automation.trigger)}
                  disabled={triggering[automation.trigger] || !isEnabled}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-sm transition-colors"
                >
                  {triggering[automation.trigger] ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  Run Now
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Recent Activity */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4">
        <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-firestone-orange" />
          Recent Activity
        </h3>
        
        {logs.length === 0 ? (
          <p className="text-sm text-zinc-500 text-center py-8">No automation activity yet</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {logs.map((log, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 bg-zinc-800/50 rounded-lg text-sm">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${log.processed > 0 ? "bg-green-500" : "bg-zinc-500"}`} />
                  <span className="text-zinc-300">{log.type?.replace(/_/g, " ")}</span>
                </div>
                <div className="flex items-center gap-4 text-zinc-500">
                  <span>{log.processed || 0} processed</span>
                  <span>{new Date(log.run_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info Banner */}
      <div className="bg-gradient-to-r from-firestone-orange/10 to-amber-500/10 border border-firestone-orange/30 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-firestone-orange shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-white">SMS & Email Integration</p>
            <p className="text-sm text-zinc-400 mt-1">
              Automations require Twilio (SMS) and Gmail (email) to be configured. 
              Messages will be logged but not sent until integrations are active.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AutomationsPage;
