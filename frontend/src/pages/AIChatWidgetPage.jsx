import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  MessageCircle, Globe, Settings, Activity, BarChart3, Wrench,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Copy, Code, Eye, Trash2, Send, Bot, ExternalLink
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIChatWidgetPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    widget_title: "Chat with us",
    welcome_message: "Hi! I'm here to help you get a free roof estimate. What's your address?",
    primary_color: "#3B82F6",
    position: "bottom-right",
    auto_open_delay: 0,
    collect_email: true,
    collect_phone: true,
    office_hours_only: false,
    office_start: "09:00",
    office_end: "17:00",
    ai_model: "claude-sonnet",
    max_messages_per_session: 50,
    auto_create_lead: true,
    notification_email: "",
    allowed_domains: ""
  });
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [embedCode, setEmbedCode] = useState("");

  useEffect(() => {
    fetchData();
    generateEmbedCode();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/chat-widget/config`),
        axios.get(`${API}/api/ai-agents/chat-widget/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/chat-widget/analytics`)
      ]);
      if (configRes.data.config) setConfig(prev => ({ ...prev, ...configRes.data.config }));
      else if (configRes.data.enabled !== undefined) setConfig(prev => ({ ...prev, ...configRes.data }));
      setActivityLog(activityRes.data.logs || []);
      setAnalytics(analyticsRes.data || {});
    } catch (e) {
      console.error("Failed to fetch data:", e);
    }
    setLoading(false);
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      await axios.post(`${API}/api/ai-agents/chat-widget/config`, config);
      toast.success("Configuration saved!");
      generateEmbedCode();
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const generateEmbedCode = () => {
    const code = `<script src="${API}/widget/chat.js"></script>
<script>
  FirestoneChat.init({
    widgetId: 'chat-widget-${Date.now()}',
    primaryColor: '${config.primary_color}',
    position: '${config.position}'
  });
</script>`;
    setEmbedCode(code);
  };

  const copyEmbedCode = () => {
    navigator.clipboard.writeText(embedCode);
    toast.success("Embed code copied!");
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-chat-widget-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center">
              <MessageCircle className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Chat Widget</h1>
              <p className="text-sm text-zinc-400">24/7 lead qualification chatbot for your website</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              config.enabled ? "bg-green-500/20 text-green-400" : "bg-zinc-700 text-zinc-400"
            }`}>
              {config.enabled ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {config.enabled ? "Active" : "Inactive"}
            </div>
            
            <button
              onClick={() => {
                setConfig(prev => ({ ...prev, enabled: !prev.enabled }));
                saveConfig();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-blue-500/20 text-blue-400"
              }`}
            >
              {config.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {config.enabled ? "Disable" : "Enable"}
            </button>
            
            <button onClick={fetchData} className="p-2 hover:bg-zinc-800 rounded-lg">
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 py-3 border-b border-zinc-800">
        <div className="flex gap-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id ? "bg-blue-500/20 text-blue-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Setup Tab */}
        {activeTab === "setup" && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Embed Code</h2>
                <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save & Generate
                </button>
              </div>
              
              <div className="relative">
                <pre className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl text-sm font-mono overflow-x-auto text-zinc-400">
                  {embedCode}
                </pre>
                <button onClick={copyEmbedCode} className="absolute top-3 right-3 p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg">
                  <Copy className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-xl">
                <h3 className="font-medium mb-2 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-blue-400" />
                  Allowed Domains
                </h3>
                <input
                  type="text"
                  value={config.allowed_domains}
                  onChange={(e) => setConfig(prev => ({ ...prev, allowed_domains: e.target.value }))}
                  placeholder="example.com, app.example.com"
                  className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm"
                />
                <p className="text-xs text-zinc-500 mt-2">Comma-separated list of domains where the widget can run</p>
              </div>
            </div>

            {/* Widget Preview */}
            <div className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800">
              <h3 className="font-semibold mb-4">Widget Preview</h3>
              <div className="bg-zinc-800 rounded-xl p-4 space-y-3 max-w-sm mx-auto">
                <div className="flex items-center gap-2 pb-3 border-b border-zinc-700">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: config.primary_color }}>
                    <Bot className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium text-sm">{config.widget_title}</span>
                </div>
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: config.primary_color }}>
                      <Bot className="w-3 h-3 text-white" />
                    </div>
                    <div className="bg-zinc-700 rounded-lg px-3 py-2 text-sm max-w-[85%]">
                      {config.welcome_message}
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <div className="rounded-lg px-3 py-2 text-sm max-w-[85%]" style={{ backgroundColor: config.primary_color }}>
                      123 Main St, Medina OH
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Widget Configuration</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Widget Title</label>
                <input
                  type="text"
                  value={config.widget_title}
                  onChange={(e) => setConfig(prev => ({ ...prev, widget_title: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Welcome Message</label>
                <textarea
                  value={config.welcome_message}
                  onChange={(e) => setConfig(prev => ({ ...prev, welcome_message: e.target.value }))}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Primary Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={config.primary_color}
                      onChange={(e) => setConfig(prev => ({ ...prev, primary_color: e.target.value }))}
                      className="w-12 h-10 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={config.primary_color}
                      onChange={(e) => setConfig(prev => ({ ...prev, primary_color: e.target.value }))}
                      className="flex-1 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Widget Position</label>
                  <select
                    value={config.position}
                    onChange={(e) => setConfig(prev => ({ ...prev, position: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Auto-Open Delay (seconds)</label>
                <input
                  type="number"
                  value={config.auto_open_delay}
                  onChange={(e) => setConfig(prev => ({ ...prev, auto_open_delay: parseInt(e.target.value) }))}
                  min={0}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
                <p className="text-xs text-zinc-500 mt-1">0 = disabled</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">AI Model</label>
                <select
                  value={config.ai_model}
                  onChange={(e) => setConfig(prev => ({ ...prev, ai_model: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                >
                  <option value="claude-sonnet">Claude Sonnet (Recommended)</option>
                  <option value="claude-haiku">Claude Haiku (Faster)</option>
                  <option value="gpt-4o">GPT-4o</option>
                </select>
              </div>

              {/* Toggles */}
              <div className="space-y-3 pt-4">
                <ToggleField
                  label="Collect Email"
                  description="Ask visitors for their email"
                  checked={config.collect_email}
                  onChange={(v) => setConfig(prev => ({ ...prev, collect_email: v }))}
                />
                <ToggleField
                  label="Collect Phone"
                  description="Ask visitors for their phone number"
                  checked={config.collect_phone}
                  onChange={(v) => setConfig(prev => ({ ...prev, collect_phone: v }))}
                />
                <ToggleField
                  label="Auto-Create Lead"
                  description="Automatically create CRM lead from chat"
                  checked={config.auto_create_lead}
                  onChange={(v) => setConfig(prev => ({ ...prev, auto_create_lead: v }))}
                />
                <ToggleField
                  label="Office Hours Only"
                  description="Only show widget during business hours"
                  checked={config.office_hours_only}
                  onChange={(v) => setConfig(prev => ({ ...prev, office_hours_only: v }))}
                />
              </div>

              {config.office_hours_only && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-zinc-900/50 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium mb-2">Start Time</label>
                    <input
                      type="time"
                      value={config.office_start}
                      onChange={(e) => setConfig(prev => ({ ...prev, office_start: e.target.value }))}
                      className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">End Time</label>
                    <input
                      type="time"
                      value={config.office_end}
                      onChange={(e) => setConfig(prev => ({ ...prev, office_end: e.target.value }))}
                      className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Activity Log</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No activity yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      log.type === "success" ? "bg-green-500/20" : log.type === "error" ? "bg-red-500/20" : "bg-blue-500/20"
                    }`}>
                      {log.type === "success" ? <CheckCircle className="w-4 h-4 text-green-400" /> :
                       log.type === "error" ? <XCircle className="w-4 h-4 text-red-400" /> :
                       <MessageCircle className="w-4 h-4 text-blue-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{log.action || "Chat interaction"}</p>
                      <p className="text-xs text-zinc-500 truncate">{log.details || ""}</p>
                    </div>
                    <span className="text-xs text-zinc-500 shrink-0">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString() : "Now"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total Conversations" value={analytics.total_actions || 0} color="blue" />
              <StatCard label="Leads Captured" value={analytics.success_count || 0} color="green" />
              <StatCard label="Today" value={analytics.actions_today || 0} color="purple" />
              <StatCard label="Errors" value={analytics.error_count || 0} color="red" />
            </div>

            <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-semibold mb-4">Conversion Funnel</h3>
              <div className="space-y-3">
                <FunnelBar label="Widget Opened" value={100} />
                <FunnelBar label="Started Chat" value={65} />
                <FunnelBar label="Provided Info" value={40} />
                <FunnelBar label="Lead Created" value={25} />
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Advanced Settings</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Max Messages Per Session</label>
                <input
                  type="number"
                  value={config.max_messages_per_session}
                  onChange={(e) => setConfig(prev => ({ ...prev, max_messages_per_session: parseInt(e.target.value) }))}
                  min={10}
                  max={200}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Notification Email</label>
                <input
                  type="email"
                  value={config.notification_email}
                  onChange={(e) => setConfig(prev => ({ ...prev, notification_email: e.target.value }))}
                  placeholder="alerts@company.com"
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
                <p className="text-xs text-zinc-500 mt-1">Receive email when leads are captured</p>
              </div>
            </div>

            <div className="mt-8 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
              <h3 className="font-semibold text-red-400 mb-2">Danger Zone</h3>
              <p className="text-sm text-zinc-400 mb-3">These actions cannot be undone.</p>
              <button className="flex items-center gap-2 px-3 py-1.5 bg-red-500/20 text-red-400 rounded-lg text-sm hover:bg-red-500/30">
                <Trash2 className="w-4 h-4" /> Reset All Settings
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ToggleField = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
    <div>
      <p className="font-medium">{label}</p>
      <p className="text-sm text-zinc-400">{description}</p>
    </div>
    <button
      onClick={() => onChange(!checked)}
      className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-blue-500" : "bg-zinc-700"}`}
    >
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-6" : "translate-x-0.5"}`} />
    </button>
  </div>
);

const StatCard = ({ label, value, color }) => {
  const colors = {
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400",
    green: "from-green-500/20 to-green-500/5 border-green-500/30 text-green-400",
    purple: "from-purple-500/20 to-purple-500/5 border-purple-500/30 text-purple-400",
    red: "from-red-500/20 to-red-500/5 border-red-500/30 text-red-400"
  };
  return (
    <div className={`p-4 rounded-xl bg-gradient-to-br border ${colors[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs opacity-70">{label}</p>
    </div>
  );
};

const FunnelBar = ({ label, value }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-sm">
      <span>{label}</span>
      <span className="text-zinc-400">{value}%</span>
    </div>
    <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
      <div className="h-full bg-blue-500 rounded-full" style={{ width: `${value}%` }} />
    </div>
  </div>
);

export default AIChatWidgetPage;
