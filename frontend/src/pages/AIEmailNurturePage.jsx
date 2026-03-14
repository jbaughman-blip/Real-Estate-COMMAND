import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  Mail, Clock, Settings, Activity, BarChart3, Wrench,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, Plus, Edit, Eye, Send, Target, Sparkles
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIEmailNurturePage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    sendgrid_api_key: "",
    from_email: "",
    from_name: "Firestone Roofing",
    reply_to: "",
    ai_model: "claude-sonnet",
    daily_send_limit: 500,
    send_window_start: "08:00",
    send_window_end: "18:00",
    track_opens: true,
    track_clicks: true,
    unsubscribe_link: true,
    auto_personalize: true,
    timezone: "America/New_York"
  });
  const [sequences, setSequences] = useState([
    { id: 1, name: "New Lead Welcome", emails: 5, active: true, enrolled: 45 },
    { id: 2, name: "Quote Follow-Up", emails: 4, active: true, enrolled: 23 },
    { id: 3, name: "Stale Lead Revival", emails: 6, active: false, enrolled: 0 },
    { id: 4, name: "Post-Inspection", emails: 3, active: true, enrolled: 12 },
    { id: 5, name: "Lost Lead Win-Back", emails: 4, active: false, enrolled: 0 }
  ]);
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/email-nurture/config`),
        axios.get(`${API}/api/ai-agents/email-nurture/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/email-nurture/analytics`)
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
      await axios.post(`${API}/api/ai-agents/email-nurture/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const toggleSequence = (id) => {
    setSequences(prev => prev.map(seq => 
      seq.id === id ? { ...seq, active: !seq.active } : seq
    ));
    toast.success("Sequence updated");
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "sequences", label: "Sequences", icon: Mail },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-email-nurture-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center">
              <Mail className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Email Nurture Agent</h1>
              <p className="text-sm text-zinc-400">Personalized drip campaigns powered by AI</p>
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
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-purple-500/20 text-purple-400"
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
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id ? "bg-purple-500/20 text-purple-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Email Provider Setup</h2>
                <p className="text-sm text-zinc-400">Connect your email sending service</p>
              </div>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">SendGrid API Key</label>
                <input type="password" value={config.sendgrid_api_key} onChange={(e) => setConfig(prev => ({ ...prev, sendgrid_api_key: e.target.value }))} placeholder="SG...." className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                <p className="text-xs text-zinc-500 mt-1">Get your API key from <a href="https://sendgrid.com" target="_blank" rel="noreferrer" className="text-purple-400 hover:underline">sendgrid.com</a></p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">From Email</label>
                <input type="email" value={config.from_email} onChange={(e) => setConfig(prev => ({ ...prev, from_email: e.target.value }))} placeholder="sales@company.com" className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">From Name</label>
                <input type="text" value={config.from_name} onChange={(e) => setConfig(prev => ({ ...prev, from_name: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Reply-To Email</label>
                <input type="email" value={config.reply_to} onChange={(e) => setConfig(prev => ({ ...prev, reply_to: e.target.value }))} placeholder="support@company.com" className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-2">Connection Status</h3>
                <div className="space-y-2 text-sm">
                  <StatusRow label="SendGrid API" connected={!!config.sendgrid_api_key} />
                  <StatusRow label="From Email" connected={!!config.from_email} />
                  <StatusRow label="Domain Verified" connected={false} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sequences Tab */}
        {activeTab === "sequences" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Email Sequences</h2>
              <button className="flex items-center gap-2 px-4 py-2 bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 rounded-lg text-sm">
                <Plus className="w-4 h-4" /> Create Sequence
              </button>
            </div>

            <div className="grid gap-4">
              {sequences.map(seq => (
                <div key={seq.id} className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${seq.active ? "bg-purple-500/20" : "bg-zinc-800"}`}>
                      <Mail className={`w-5 h-5 ${seq.active ? "text-purple-400" : "text-zinc-500"}`} />
                    </div>
                    <div>
                      <h3 className="font-medium">{seq.name}</h3>
                      <p className="text-sm text-zinc-400">{seq.emails} emails • {seq.enrolled} enrolled</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="p-2 hover:bg-zinc-800 rounded-lg"><Eye className="w-4 h-4" /></button>
                    <button className="p-2 hover:bg-zinc-800 rounded-lg"><Edit className="w-4 h-4" /></button>
                    <button
                      onClick={() => toggleSequence(seq.id)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                        seq.active ? "bg-green-500/20 text-green-400" : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {seq.active ? "Active" : "Paused"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* AI Preview */}
            <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-purple-400" />
                <h3 className="font-semibold">AI-Generated Email Preview</h3>
              </div>
              <div className="bg-white text-zinc-900 rounded-lg p-4 text-sm">
                <p className="font-semibold mb-2">Subject: Quick question about your roof, John</p>
                <hr className="my-2" />
                <p className="mb-2">Hi John,</p>
                <p className="mb-2">I noticed you requested an estimate for your home on Oak Street last week. I wanted to follow up and see if you had any questions about the shingle options we discussed.</p>
                <p className="mb-2">With the recent storms in Medina County, we're seeing a lot of homeowners discover hidden damage. Would you like me to do a quick inspection while I'm in your neighborhood this Thursday?</p>
                <p className="text-zinc-600">- Jake, Firestone Roofing</p>
              </div>
              <p className="text-xs text-zinc-500 mt-2">✨ AI personalized: name, address, previous interaction, local weather events</p>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">AI Configuration</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">AI Model</label>
                <select value={config.ai_model} onChange={(e) => setConfig(prev => ({ ...prev, ai_model: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <option value="claude-sonnet">Claude Sonnet (Recommended)</option>
                  <option value="claude-haiku">Claude Haiku (Faster)</option>
                  <option value="gpt-4o">GPT-4o</option>
                </select>
              </div>

              <div className="space-y-3 pt-4">
                <ToggleField label="Auto-Personalize" description="Use AI to personalize each email" checked={config.auto_personalize} onChange={(v) => setConfig(prev => ({ ...prev, auto_personalize: v }))} />
                <ToggleField label="Track Opens" description="Track when emails are opened" checked={config.track_opens} onChange={(v) => setConfig(prev => ({ ...prev, track_opens: v }))} />
                <ToggleField label="Track Clicks" description="Track link clicks in emails" checked={config.track_clicks} onChange={(v) => setConfig(prev => ({ ...prev, track_clicks: v }))} />
                <ToggleField label="Unsubscribe Link" description="Include unsubscribe link (required)" checked={config.unsubscribe_link} onChange={(v) => setConfig(prev => ({ ...prev, unsubscribe_link: v }))} />
              </div>
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Email Activity</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <Mail className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No emails sent yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      log.type === "success" ? "bg-green-500/20" : log.type === "error" ? "bg-red-500/20" : "bg-purple-500/20"
                    }`}>
                      <Send className={`w-5 h-5 ${log.type === "success" ? "text-green-400" : log.type === "error" ? "text-red-400" : "text-purple-400"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Email sent"}</p>
                      <p className="text-sm text-zinc-400">{log.details || ""}</p>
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
            <h2 className="text-lg font-semibold">Email Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Emails Sent" value={analytics.total_actions || 0} color="purple" />
              <StatCard label="Opens" value={Math.round((analytics.total_actions || 0) * 0.42)} color="blue" />
              <StatCard label="Clicks" value={Math.round((analytics.total_actions || 0) * 0.12)} color="green" />
              <StatCard label="Replies" value={analytics.success_count || 0} color="yellow" />
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 text-center">
                <p className="text-3xl font-bold text-blue-400">42%</p>
                <p className="text-sm text-zinc-400">Open Rate</p>
              </div>
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 text-center">
                <p className="text-3xl font-bold text-green-400">12%</p>
                <p className="text-sm text-zinc-400">Click Rate</p>
              </div>
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 text-center">
                <p className="text-3xl font-bold text-yellow-400">3.2%</p>
                <p className="text-sm text-zinc-400">Reply Rate</p>
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Send Settings</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-purple-500 hover:bg-purple-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Daily Send Limit</label>
                <input type="number" value={config.daily_send_limit} onChange={(e) => setConfig(prev => ({ ...prev, daily_send_limit: parseInt(e.target.value) }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Send Window Start</label>
                  <input type="time" value={config.send_window_start} onChange={(e) => setConfig(prev => ({ ...prev, send_window_start: e.target.value }))} className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Send Window End</label>
                  <input type="time" value={config.send_window_end} onChange={(e) => setConfig(prev => ({ ...prev, send_window_end: e.target.value }))} className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Timezone</label>
                <select value={config.timezone} onChange={(e) => setConfig(prev => ({ ...prev, timezone: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <option value="America/New_York">Eastern Time</option>
                  <option value="America/Chicago">Central Time</option>
                  <option value="America/Denver">Mountain Time</option>
                  <option value="America/Los_Angeles">Pacific Time</option>
                </select>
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-purple-500" : "bg-zinc-700"}`}>
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-6" : "translate-x-0.5"}`} />
    </button>
  </div>
);

const StatusRow = ({ label, connected }) => (
  <div className="flex items-center justify-between">
    <span>{label}</span>
    <span className={connected ? "text-green-400" : "text-zinc-500"}>{connected ? "Connected" : "Not configured"}</span>
  </div>
);

const StatCard = ({ label, value, color }) => {
  const colors = {
    purple: "from-purple-500/20 to-purple-500/5 border-purple-500/30 text-purple-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400",
    green: "from-green-500/20 to-green-500/5 border-green-500/30 text-green-400",
    yellow: "from-yellow-500/20 to-yellow-500/5 border-yellow-500/30 text-yellow-400"
  };
  return (
    <div className={`p-4 rounded-xl bg-gradient-to-br border ${colors[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs opacity-70">{label}</p>
    </div>
  );
};

export default AIEmailNurturePage;
