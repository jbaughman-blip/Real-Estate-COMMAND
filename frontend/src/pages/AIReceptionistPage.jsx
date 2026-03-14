import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  Phone, Mic, Settings, Activity, BarChart3, Wrench,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Calendar, Clock, Volume2, Globe, Trash2, PhoneIncoming, PhoneOutgoing
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIReceptionistPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    vapi_api_key: "",
    vapi_assistant_id: "",
    phone_number: "",
    forwarding_number: "",
    voice_id: "alloy",
    greeting: "Thanks for calling Firestone Roofing! This is Alex, how can I help you today?",
    company_name: "Firestone Roofing",
    transfer_to_human: true,
    transfer_phrase: "let me transfer you",
    record_calls: true,
    transcribe_calls: true,
    auto_create_lead: true,
    max_call_duration: 300,
    office_hours_only: false,
    office_start: "08:00",
    office_end: "18:00",
    voicemail_enabled: true,
    voicemail_message: "Sorry we missed your call. Please leave a message and we'll call you back shortly.",
    calendar_integration: false,
    google_calendar_id: ""
  });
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
        axios.get(`${API}/api/ai-agents/receptionist/config`),
        axios.get(`${API}/api/ai-agents/receptionist/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/receptionist/analytics`)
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
      await axios.post(`${API}/api/ai-agents/receptionist/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const testCall = () => {
    toast.info("Test call feature coming soon");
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
        <Loader2 className="w-8 h-8 animate-spin text-green-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-receptionist-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center">
              <Phone className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Receptionist</h1>
              <p className="text-sm text-zinc-400">Never miss a call - AI answers and books appointments</p>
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
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"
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
                activeTab === tab.id ? "bg-green-500/20 text-green-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
                <h2 className="text-lg font-semibold">Vapi Integration</h2>
                <p className="text-sm text-zinc-400">Connect your Vapi.ai account for voice AI</p>
              </div>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Vapi API Key</label>
                <input
                  type="password"
                  value={config.vapi_api_key}
                  onChange={(e) => setConfig(prev => ({ ...prev, vapi_api_key: e.target.value }))}
                  placeholder="sk_..."
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
                <p className="text-xs text-zinc-500 mt-1">Get your API key from <a href="https://vapi.ai" target="_blank" rel="noreferrer" className="text-green-400 hover:underline">vapi.ai</a></p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Vapi Assistant ID</label>
                <input
                  type="text"
                  value={config.vapi_assistant_id}
                  onChange={(e) => setConfig(prev => ({ ...prev, vapi_assistant_id: e.target.value }))}
                  placeholder="asst_..."
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Phone Number</label>
                <input
                  type="tel"
                  value={config.phone_number}
                  onChange={(e) => setConfig(prev => ({ ...prev, phone_number: e.target.value }))}
                  placeholder="+1 (555) 123-4567"
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
                <p className="text-xs text-zinc-500 mt-1">The number customers will call</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Forwarding Number</label>
                <input
                  type="tel"
                  value={config.forwarding_number}
                  onChange={(e) => setConfig(prev => ({ ...prev, forwarding_number: e.target.value }))}
                  placeholder="+1 (555) 987-6543"
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
                <p className="text-xs text-zinc-500 mt-1">Number to forward calls when transfer is requested</p>
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-2">Connection Status</h3>
                <div className="space-y-2 text-sm">
                  <StatusRow label="Vapi API" connected={!!config.vapi_api_key} />
                  <StatusRow label="Phone Number" connected={!!config.phone_number} />
                  <StatusRow label="Google Calendar" connected={config.calendar_integration && !!config.google_calendar_id} />
                </div>
              </div>

              <button onClick={testCall} className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg">
                <Phone className="w-4 h-4" /> Test Call
              </button>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Voice & Script Configuration</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Company Name</label>
                <input
                  type="text"
                  value={config.company_name}
                  onChange={(e) => setConfig(prev => ({ ...prev, company_name: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Greeting Script</label>
                <textarea
                  value={config.greeting}
                  onChange={(e) => setConfig(prev => ({ ...prev, greeting: e.target.value }))}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Voice</label>
                <select
                  value={config.voice_id}
                  onChange={(e) => setConfig(prev => ({ ...prev, voice_id: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                >
                  <option value="alloy">Alloy (Neutral)</option>
                  <option value="echo">Echo (Male)</option>
                  <option value="fable">Fable (British)</option>
                  <option value="onyx">Onyx (Deep Male)</option>
                  <option value="nova">Nova (Female)</option>
                  <option value="shimmer">Shimmer (Soft Female)</option>
                </select>
              </div>

              <div className="space-y-3 pt-4">
                <ToggleField
                  label="Transfer to Human"
                  description="Allow callers to request a human agent"
                  checked={config.transfer_to_human}
                  onChange={(v) => setConfig(prev => ({ ...prev, transfer_to_human: v }))}
                />
                <ToggleField
                  label="Record Calls"
                  description="Record all calls for quality assurance"
                  checked={config.record_calls}
                  onChange={(v) => setConfig(prev => ({ ...prev, record_calls: v }))}
                />
                <ToggleField
                  label="Transcribe Calls"
                  description="Generate text transcripts of calls"
                  checked={config.transcribe_calls}
                  onChange={(v) => setConfig(prev => ({ ...prev, transcribe_calls: v }))}
                />
                <ToggleField
                  label="Auto-Create Lead"
                  description="Create CRM lead from call data"
                  checked={config.auto_create_lead}
                  onChange={(v) => setConfig(prev => ({ ...prev, auto_create_lead: v }))}
                />
              </div>

              {config.transfer_to_human && (
                <div>
                  <label className="block text-sm font-medium mb-2">Transfer Phrase</label>
                  <input
                    type="text"
                    value={config.transfer_phrase}
                    onChange={(e) => setConfig(prev => ({ ...prev, transfer_phrase: e.target.value }))}
                    placeholder="e.g., 'let me transfer you' or 'speak to a person'"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Call Log</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <Phone className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No calls yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      log.type === "success" ? "bg-green-500/20" : log.type === "error" ? "bg-red-500/20" : "bg-green-500/20"
                    }`}>
                      {log.action?.includes("inbound") ? <PhoneIncoming className="w-5 h-5 text-green-400" /> :
                       <PhoneOutgoing className="w-5 h-5 text-blue-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Call"}</p>
                      <p className="text-sm text-zinc-400">{log.details || ""}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs text-zinc-500">
                        {log.timestamp ? new Date(log.timestamp).toLocaleString() : "Now"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Call Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total Calls" value={analytics.total_actions || 0} color="green" />
              <StatCard label="Appointments Booked" value={analytics.success_count || 0} color="blue" />
              <StatCard label="Today" value={analytics.actions_today || 0} color="purple" />
              <StatCard label="Missed/Errors" value={analytics.error_count || 0} color="red" />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Call Outcomes</h3>
                <div className="space-y-3">
                  <OutcomeBar label="Appointment Booked" value={35} color="green" />
                  <OutcomeBar label="Information Given" value={30} color="blue" />
                  <OutcomeBar label="Transferred to Human" value={20} color="yellow" />
                  <OutcomeBar label="Voicemail" value={15} color="zinc" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Peak Call Times</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>9 AM - 12 PM</span><span className="text-green-400">42%</span></div>
                  <div className="flex justify-between"><span>12 PM - 3 PM</span><span className="text-green-400">28%</span></div>
                  <div className="flex justify-between"><span>3 PM - 6 PM</span><span className="text-green-400">22%</span></div>
                  <div className="flex justify-between"><span>After Hours</span><span className="text-zinc-400">8%</span></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Advanced Settings</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Max Call Duration (seconds)</label>
                <input
                  type="number"
                  value={config.max_call_duration}
                  onChange={(e) => setConfig(prev => ({ ...prev, max_call_duration: parseInt(e.target.value) }))}
                  min={60}
                  max={1800}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
              </div>

              <ToggleField
                label="Office Hours Only"
                description="Only answer during business hours"
                checked={config.office_hours_only}
                onChange={(v) => setConfig(prev => ({ ...prev, office_hours_only: v }))}
              />

              {config.office_hours_only && (
                <div className="grid grid-cols-2 gap-4 p-4 bg-zinc-900/50 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium mb-2">Start Time</label>
                    <input type="time" value={config.office_start} onChange={(e) => setConfig(prev => ({ ...prev, office_start: e.target.value }))} className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">End Time</label>
                    <input type="time" value={config.office_end} onChange={(e) => setConfig(prev => ({ ...prev, office_end: e.target.value }))} className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                </div>
              )}

              <ToggleField
                label="Voicemail"
                description="Enable voicemail when unavailable"
                checked={config.voicemail_enabled}
                onChange={(v) => setConfig(prev => ({ ...prev, voicemail_enabled: v }))}
              />

              {config.voicemail_enabled && (
                <div>
                  <label className="block text-sm font-medium mb-2">Voicemail Message</label>
                  <textarea
                    value={config.voicemail_message}
                    onChange={(e) => setConfig(prev => ({ ...prev, voicemail_message: e.target.value }))}
                    rows={2}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg resize-none"
                  />
                </div>
              )}

              <ToggleField
                label="Google Calendar Integration"
                description="Check availability and book appointments"
                checked={config.calendar_integration}
                onChange={(v) => setConfig(prev => ({ ...prev, calendar_integration: v }))}
              />

              {config.calendar_integration && (
                <div>
                  <label className="block text-sm font-medium mb-2">Google Calendar ID</label>
                  <input
                    type="text"
                    value={config.google_calendar_id}
                    onChange={(e) => setConfig(prev => ({ ...prev, google_calendar_id: e.target.value }))}
                    placeholder="primary or calendar@group.calendar.google.com"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                  />
                </div>
              )}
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-green-500" : "bg-zinc-700"}`}>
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
    green: "from-green-500/20 to-green-500/5 border-green-500/30 text-green-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400",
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

const OutcomeBar = ({ label, value, color }) => {
  const colors = { green: "bg-green-500", blue: "bg-blue-500", yellow: "bg-yellow-500", zinc: "bg-zinc-500" };
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-zinc-400">{value}%</span>
      </div>
      <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
        <div className={`h-full ${colors[color]} rounded-full`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
};

export default AIReceptionistPage;
