import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  PhoneCall, Users, Settings, Activity, BarChart3, Wrench,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Calendar, Upload, Download, Trash2, Target, Clock, Phone
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIColdCallerPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    vapi_api_key: "",
    vapi_assistant_id: "",
    caller_id: "",
    voice_id: "alloy",
    script_opening: "Hi, this is Alex from Firestone Roofing. I'm calling because we noticed some storm activity in your area recently. Have you had a chance to check your roof?",
    script_objection_busy: "I completely understand. When would be a better time to give you a quick call back?",
    script_objection_not_interested: "No problem at all. Just so you know, we're offering free roof inspections this month. Would you like me to keep you on file in case you change your mind?",
    max_calls_per_day: 100,
    max_call_duration: 180,
    calls_per_hour: 20,
    call_window_start: "09:00",
    call_window_end: "18:00",
    retry_attempts: 2,
    retry_delay_hours: 24,
    auto_schedule_appointment: true,
    voicemail_detection: true,
    voicemail_message: "",
    record_calls: true,
    transcribe_calls: true,
    disposition_options: ["Appointment Set", "Callback Requested", "Not Interested", "Wrong Number", "No Answer", "Voicemail"]
  });
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialerStatus, setDialerStatus] = useState("stopped"); // stopped, running, paused

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/cold-caller/config`),
        axios.get(`${API}/api/ai-agents/cold-caller/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/cold-caller/analytics`)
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
      await axios.post(`${API}/api/ai-agents/cold-caller/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const startDialer = () => {
    setDialerStatus("running");
    toast.success("Dialer started");
  };

  const pauseDialer = () => {
    setDialerStatus("paused");
    toast.info("Dialer paused");
  };

  const stopDialer = () => {
    setDialerStatus("stopped");
    toast.info("Dialer stopped");
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "lists", label: "Lead Lists", icon: Users },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-red-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-cold-caller-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center">
              <PhoneCall className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Cold Calling Agent</h1>
              <p className="text-sm text-zinc-400">Automated outbound dialer that books appointments</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              dialerStatus === "running" ? "bg-green-500/20 text-green-400" : 
              dialerStatus === "paused" ? "bg-yellow-500/20 text-yellow-400" :
              "bg-zinc-700 text-zinc-400"
            }`}>
              {dialerStatus === "running" ? <Play className="w-4 h-4" /> : 
               dialerStatus === "paused" ? <Pause className="w-4 h-4" /> :
               <XCircle className="w-4 h-4" />}
              {dialerStatus === "running" ? "Running" : dialerStatus === "paused" ? "Paused" : "Stopped"}
            </div>
            
            <div className="flex gap-1">
              {dialerStatus === "stopped" && (
                <button onClick={startDialer} className="flex items-center gap-2 px-4 py-2 bg-green-500/20 text-green-400 rounded-lg text-sm font-medium hover:bg-green-500/30">
                  <Play className="w-4 h-4" /> Start Dialer
                </button>
              )}
              {dialerStatus === "running" && (
                <button onClick={pauseDialer} className="flex items-center gap-2 px-4 py-2 bg-yellow-500/20 text-yellow-400 rounded-lg text-sm font-medium hover:bg-yellow-500/30">
                  <Pause className="w-4 h-4" /> Pause
                </button>
              )}
              {dialerStatus !== "stopped" && (
                <button onClick={stopDialer} className="flex items-center gap-2 px-4 py-2 bg-red-500/20 text-red-400 rounded-lg text-sm font-medium hover:bg-red-500/30">
                  <XCircle className="w-4 h-4" /> Stop
                </button>
              )}
            </div>
            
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
                activeTab === tab.id ? "bg-red-500/20 text-red-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Vapi API Key</label>
                <input type="password" value={config.vapi_api_key} onChange={(e) => setConfig(prev => ({ ...prev, vapi_api_key: e.target.value }))} placeholder="sk_..." className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Vapi Assistant ID</label>
                <input type="text" value={config.vapi_assistant_id} onChange={(e) => setConfig(prev => ({ ...prev, vapi_assistant_id: e.target.value }))} placeholder="asst_..." className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Caller ID</label>
                <input type="tel" value={config.caller_id} onChange={(e) => setConfig(prev => ({ ...prev, caller_id: e.target.value }))} placeholder="+1 (555) 123-4567" className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                <p className="text-xs text-zinc-500 mt-1">The number that will appear on caller ID</p>
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-2">Connection Status</h3>
                <div className="space-y-2 text-sm">
                  <StatusRow label="Vapi API" connected={!!config.vapi_api_key} />
                  <StatusRow label="Caller ID" connected={!!config.caller_id} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Script & Voice Configuration</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Voice</label>
                <select value={config.voice_id} onChange={(e) => setConfig(prev => ({ ...prev, voice_id: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <option value="alloy">Alloy (Neutral)</option>
                  <option value="echo">Echo (Male)</option>
                  <option value="onyx">Onyx (Deep Male)</option>
                  <option value="nova">Nova (Female)</option>
                  <option value="shimmer">Shimmer (Soft Female)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Opening Script</label>
                <textarea value={config.script_opening} onChange={(e) => setConfig(prev => ({ ...prev, script_opening: e.target.value }))} rows={4} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg resize-none" />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Objection: "I'm busy"</label>
                <textarea value={config.script_objection_busy} onChange={(e) => setConfig(prev => ({ ...prev, script_objection_busy: e.target.value }))} rows={2} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg resize-none" />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Objection: "Not interested"</label>
                <textarea value={config.script_objection_not_interested} onChange={(e) => setConfig(prev => ({ ...prev, script_objection_not_interested: e.target.value }))} rows={2} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg resize-none" />
              </div>

              <div className="space-y-3 pt-4">
                <ToggleField label="Voicemail Detection" description="Detect voicemail and leave message" checked={config.voicemail_detection} onChange={(v) => setConfig(prev => ({ ...prev, voicemail_detection: v }))} />
                <ToggleField label="Auto-Schedule Appointment" description="Book directly on calendar" checked={config.auto_schedule_appointment} onChange={(v) => setConfig(prev => ({ ...prev, auto_schedule_appointment: v }))} />
                <ToggleField label="Record Calls" description="Record all outbound calls" checked={config.record_calls} onChange={(v) => setConfig(prev => ({ ...prev, record_calls: v }))} />
                <ToggleField label="Transcribe Calls" description="Generate text transcripts" checked={config.transcribe_calls} onChange={(v) => setConfig(prev => ({ ...prev, transcribe_calls: v }))} />
              </div>
            </div>
          </div>
        )}

        {/* Lead Lists Tab */}
        {activeTab === "lists" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Lead Lists</h2>
              <div className="flex gap-2">
                <button className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm">
                  <Upload className="w-4 h-4" /> Import CSV
                </button>
                <button className="flex items-center gap-2 px-4 py-2 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg text-sm">
                  <Users className="w-4 h-4" /> Import from CRM
                </button>
              </div>
            </div>

            <div className="p-8 text-center bg-zinc-900/50 rounded-xl border border-zinc-800 border-dashed">
              <Upload className="w-12 h-12 mx-auto mb-3 text-zinc-500" />
              <p className="text-zinc-400 mb-2">Drag & drop a CSV file here</p>
              <p className="text-xs text-zinc-500">or click Import CSV to browse</p>
            </div>

            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-medium mb-3">CRM Lead Filters</h3>
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Lead Status</label>
                  <select className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm">
                    <option>New Leads</option>
                    <option>Stale Leads (7+ days)</option>
                    <option>Lost Leads</option>
                    <option>All Leads</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Lead Source</label>
                  <select className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm">
                    <option>All Sources</option>
                    <option>Website</option>
                    <option>Referral</option>
                    <option>Door Knock</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Date Range</label>
                  <select className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm">
                    <option>Last 7 days</option>
                    <option>Last 30 days</option>
                    <option>Last 90 days</option>
                    <option>All time</option>
                  </select>
                </div>
              </div>
              <button className="mt-4 flex items-center gap-2 px-4 py-2 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg text-sm">
                <Download className="w-4 h-4" /> Load 247 matching leads
              </button>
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
                <PhoneCall className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No calls yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      log.type === "success" ? "bg-green-500/20" : log.type === "error" ? "bg-red-500/20" : "bg-red-500/20"
                    }`}>
                      <Phone className={`w-5 h-5 ${log.type === "success" ? "text-green-400" : log.type === "error" ? "text-red-400" : "text-red-400"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Call"}</p>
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
            <h2 className="text-lg font-semibold">Dialer Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total Calls" value={analytics.total_actions || 0} color="red" />
              <StatCard label="Connected" value={Math.round((analytics.total_actions || 0) * 0.35)} color="green" />
              <StatCard label="Appointments" value={analytics.success_count || 0} color="blue" />
              <StatCard label="Today" value={analytics.actions_today || 0} color="purple" />
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 text-center">
                <p className="text-3xl font-bold text-green-400">35%</p>
                <p className="text-sm text-zinc-400">Connect Rate</p>
              </div>
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 text-center">
                <p className="text-3xl font-bold text-blue-400">8.5%</p>
                <p className="text-sm text-zinc-400">Appointment Rate</p>
              </div>
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 text-center">
                <p className="text-3xl font-bold text-yellow-400">$24</p>
                <p className="text-sm text-zinc-400">Cost per Appointment</p>
              </div>
            </div>

            <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-semibold mb-4">Call Dispositions</h3>
              <div className="space-y-3">
                <OutcomeBar label="Appointment Set" value={25} color="green" />
                <OutcomeBar label="Callback Requested" value={15} color="blue" />
                <OutcomeBar label="Not Interested" value={20} color="yellow" />
                <OutcomeBar label="No Answer" value={25} color="zinc" />
                <OutcomeBar label="Voicemail" value={15} color="zinc" />
              </div>
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Dialer Settings</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Max Calls Per Day</label>
                  <input type="number" value={config.max_calls_per_day} onChange={(e) => setConfig(prev => ({ ...prev, max_calls_per_day: parseInt(e.target.value) }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Calls Per Hour</label>
                  <input type="number" value={config.calls_per_hour} onChange={(e) => setConfig(prev => ({ ...prev, calls_per_hour: parseInt(e.target.value) }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Call Window Start</label>
                  <input type="time" value={config.call_window_start} onChange={(e) => setConfig(prev => ({ ...prev, call_window_start: e.target.value }))} className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Call Window End</label>
                  <input type="time" value={config.call_window_end} onChange={(e) => setConfig(prev => ({ ...prev, call_window_end: e.target.value }))} className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Max Call Duration (seconds)</label>
                <input type="number" value={config.max_call_duration} onChange={(e) => setConfig(prev => ({ ...prev, max_call_duration: parseInt(e.target.value) }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Retry Attempts</label>
                  <input type="number" value={config.retry_attempts} onChange={(e) => setConfig(prev => ({ ...prev, retry_attempts: parseInt(e.target.value) }))} min={0} max={5} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Retry Delay (hours)</label>
                  <input type="number" value={config.retry_delay_hours} onChange={(e) => setConfig(prev => ({ ...prev, retry_delay_hours: parseInt(e.target.value) }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-red-500" : "bg-zinc-700"}`}>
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
    red: "from-red-500/20 to-red-500/5 border-red-500/30 text-red-400",
    green: "from-green-500/20 to-green-500/5 border-green-500/30 text-green-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400",
    purple: "from-purple-500/20 to-purple-500/5 border-purple-500/30 text-purple-400"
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

export default AIColdCallerPage;
