import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  Settings, Activity, BarChart3, Wrench, CheckCircle, XCircle,
  RefreshCw, Save, Loader2, Clock, AlertCircle, ChevronRight,
  Play, Pause, Trash2, Eye, Copy
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

// Reusable AI Agent Admin Panel Component
export const AIAgentPanel = ({
  agentId,
  agentName,
  agentDescription,
  agentIcon: AgentIcon,
  accentColor = "blue",
  setupFields = [],
  configFields = [],
  settingsFields = [],
  children
}) => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({});
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ enabled: false, connected: false });

  const colorClasses = {
    blue: { bg: "from-blue-500 to-cyan-600", text: "text-blue-400", border: "border-blue-500/30", badge: "bg-blue-500/20" },
    green: { bg: "from-green-500 to-emerald-600", text: "text-green-400", border: "border-green-500/30", badge: "bg-green-500/20" },
    red: { bg: "from-red-500 to-orange-600", text: "text-red-400", border: "border-red-500/30", badge: "bg-red-500/20" },
    purple: { bg: "from-purple-500 to-violet-600", text: "text-purple-400", border: "border-purple-500/30", badge: "bg-purple-500/20" },
    teal: { bg: "from-teal-500 to-cyan-600", text: "text-teal-400", border: "border-teal-500/30", badge: "bg-teal-500/20" },
    amber: { bg: "from-amber-500 to-orange-600", text: "text-amber-400", border: "border-amber-500/30", badge: "bg-amber-500/20" },
    yellow: { bg: "from-yellow-500 to-amber-600", text: "text-yellow-400", border: "border-yellow-500/30", badge: "bg-yellow-500/20" },
    pink: { bg: "from-pink-500 to-rose-600", text: "text-pink-400", border: "border-pink-500/30", badge: "bg-pink-500/20" },
  };

  const colors = colorClasses[accentColor] || colorClasses.blue;

  useEffect(() => {
    fetchAgentData();
  }, [agentId]);

  const fetchAgentData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/${agentId}/config`).catch(() => ({ data: {} })),
        axios.get(`${API}/api/ai-agents/${agentId}/activity?limit=50`).catch(() => ({ data: { logs: [] } })),
        axios.get(`${API}/api/ai-agents/${agentId}/analytics`).catch(() => ({ data: {} }))
      ]);
      
      setConfig(configRes.data.config || configRes.data || {});
      setActivityLog(activityRes.data.logs || activityRes.data || []);
      setAnalytics(analyticsRes.data || {});
      setStatus({
        enabled: configRes.data.config?.enabled ?? configRes.data?.enabled ?? false,
        connected: configRes.data.connected ?? false
      });
    } catch (e) {
      console.error("Failed to fetch agent data:", e);
    }
    setLoading(false);
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      await axios.post(`${API}/api/ai-agents/${agentId}/config`, config);
      toast.success("Configuration saved!");
      fetchAgentData();
    } catch (e) {
      toast.error("Failed to save configuration");
    }
    setSaving(false);
  };

  const toggleEnabled = async () => {
    const newEnabled = !config.enabled;
    setConfig(prev => ({ ...prev, enabled: newEnabled }));
    try {
      await axios.post(`${API}/api/ai-agents/${agentId}/config`, { ...config, enabled: newEnabled });
      toast.success(newEnabled ? "Agent enabled" : "Agent disabled");
      setStatus(prev => ({ ...prev, enabled: newEnabled }));
    } catch (e) {
      toast.error("Failed to toggle agent");
      setConfig(prev => ({ ...prev, enabled: !newEnabled }));
    }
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
        <Loader2 className={`w-8 h-8 animate-spin ${colors.text}`} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid={`ai-agent-${agentId}`}>
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${colors.bg} flex items-center justify-center`}>
              <AgentIcon className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">{agentName}</h1>
              <p className="text-sm text-zinc-400">{agentDescription}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Status Badge */}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              status.enabled ? "bg-green-500/20 text-green-400" : "bg-zinc-700 text-zinc-400"
            }`}>
              {status.enabled ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {status.enabled ? "Active" : "Inactive"}
            </div>
            
            {/* Enable/Disable Toggle */}
            <button
              onClick={toggleEnabled}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                config.enabled 
                  ? "bg-red-500/20 text-red-400 hover:bg-red-500/30" 
                  : `${colors.badge} ${colors.text} hover:opacity-80`
              }`}
            >
              {config.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {config.enabled ? "Disable" : "Enable"}
            </button>
            
            <button
              onClick={fetchAgentData}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
              data-testid="refresh-btn"
            >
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
                activeTab === tab.id 
                  ? `${colors.badge} ${colors.text}` 
                  : "text-zinc-400 hover:text-white hover:bg-zinc-800"
              }`}
              data-testid={`tab-${tab.id}`}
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
          <SetupTab 
            fields={setupFields} 
            config={config} 
            setConfig={setConfig}
            onSave={saveConfig}
            saving={saving}
            colors={colors}
            agentId={agentId}
          />
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <ConfigTab 
            fields={configFields} 
            config={config} 
            setConfig={setConfig}
            onSave={saveConfig}
            saving={saving}
            colors={colors}
          />
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <ActivityLogTab 
            logs={activityLog} 
            colors={colors}
            onRefresh={fetchAgentData}
          />
        )}

        {/* Analytics Tab */}
        {activeTab === "analytics" && (
          <AnalyticsTab 
            analytics={analytics} 
            colors={colors}
          />
        )}

        {/* Settings Tab */}
        {activeTab === "settings" && (
          <SettingsTab 
            fields={settingsFields} 
            config={config} 
            setConfig={setConfig}
            onSave={saveConfig}
            saving={saving}
            colors={colors}
          />
        )}

        {/* Custom children content */}
        {children}
      </div>
    </div>
  );
};

// Setup Tab Component
const SetupTab = ({ fields, config, setConfig, onSave, saving, colors, agentId }) => (
  <div className="space-y-6 max-w-2xl">
    <div className="flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold">Setup & Connections</h2>
        <p className="text-sm text-zinc-400">Configure API keys and integrations</p>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className={`flex items-center gap-2 px-4 py-2 bg-gradient-to-r ${colors.bg} text-white rounded-lg font-medium disabled:opacity-50`}
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Save Changes
      </button>
    </div>

    <div className="space-y-4">
      {fields.map(field => (
        <FieldRenderer 
          key={field.id} 
          field={field} 
          value={config[field.id]} 
          onChange={(val) => setConfig(prev => ({ ...prev, [field.id]: val }))}
          colors={colors}
        />
      ))}
    </div>

    {fields.length === 0 && (
      <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
        <Settings className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>No setup required for this agent</p>
      </div>
    )}
  </div>
);

// Configuration Tab Component
const ConfigTab = ({ fields, config, setConfig, onSave, saving, colors }) => (
  <div className="space-y-6 max-w-2xl">
    <div className="flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold">Configuration</h2>
        <p className="text-sm text-zinc-400">Triggers, templates, rules, and schedules</p>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className={`flex items-center gap-2 px-4 py-2 bg-gradient-to-r ${colors.bg} text-white rounded-lg font-medium disabled:opacity-50`}
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Save Changes
      </button>
    </div>

    <div className="space-y-4">
      {fields.map(field => (
        <FieldRenderer 
          key={field.id} 
          field={field} 
          value={config[field.id]} 
          onChange={(val) => setConfig(prev => ({ ...prev, [field.id]: val }))}
          colors={colors}
        />
      ))}
    </div>

    {fields.length === 0 && (
      <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
        <Wrench className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>No configuration options for this agent</p>
      </div>
    )}
  </div>
);

// Activity Log Tab Component
const ActivityLogTab = ({ logs, colors, onRefresh }) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold">Activity Log</h2>
        <p className="text-sm text-zinc-400">Real-time feed of agent actions</p>
      </div>
      <button onClick={onRefresh} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
        <RefreshCw className="w-4 h-4" /> Refresh
      </button>
    </div>

    <div className="space-y-2 max-h-[600px] overflow-y-auto">
      {logs.length === 0 ? (
        <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
          <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No activity yet</p>
        </div>
      ) : (
        logs.map((log, idx) => (
          <div key={idx} className="flex items-start gap-3 p-3 bg-zinc-900/50 rounded-lg border border-zinc-800">
            <div className={`w-8 h-8 rounded-full ${colors.badge} flex items-center justify-center shrink-0`}>
              {log.type === "success" ? <CheckCircle className="w-4 h-4 text-green-400" /> :
               log.type === "error" ? <XCircle className="w-4 h-4 text-red-400" /> :
               <Activity className={`w-4 h-4 ${colors.text}`} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{log.action || log.message || "Action"}</p>
              <p className="text-xs text-zinc-500 truncate">{log.details || log.description || ""}</p>
            </div>
            <span className="text-xs text-zinc-500 shrink-0">
              {log.timestamp ? new Date(log.timestamp).toLocaleString() : "Now"}
            </span>
          </div>
        ))
      )}
    </div>
  </div>
);

// Analytics Tab Component
const AnalyticsTab = ({ analytics, colors }) => (
  <div className="space-y-6">
    <div>
      <h2 className="text-lg font-semibold">Analytics</h2>
      <p className="text-sm text-zinc-400">Performance metrics and insights</p>
    </div>

    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {Object.entries(analytics).slice(0, 8).map(([key, value]) => (
        <div key={key} className={`p-4 rounded-xl bg-gradient-to-br ${colors.badge} border ${colors.border}`}>
          <p className="text-2xl font-bold">{typeof value === "number" ? value.toLocaleString() : value}</p>
          <p className="text-xs text-zinc-400 capitalize">{key.replace(/_/g, " ")}</p>
        </div>
      ))}
    </div>

    {Object.keys(analytics).length === 0 && (
      <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
        <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>No analytics data available yet</p>
      </div>
    )}
  </div>
);

// Settings Tab Component
const SettingsTab = ({ fields, config, setConfig, onSave, saving, colors }) => (
  <div className="space-y-6 max-w-2xl">
    <div className="flex items-center justify-between">
      <div>
        <h2 className="text-lg font-semibold">Advanced Settings</h2>
        <p className="text-sm text-zinc-400">Limits, notifications, and advanced options</p>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className={`flex items-center gap-2 px-4 py-2 bg-gradient-to-r ${colors.bg} text-white rounded-lg font-medium disabled:opacity-50`}
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Save Changes
      </button>
    </div>

    <div className="space-y-4">
      {fields.map(field => (
        <FieldRenderer 
          key={field.id} 
          field={field} 
          value={config[field.id]} 
          onChange={(val) => setConfig(prev => ({ ...prev, [field.id]: val }))}
          colors={colors}
        />
      ))}
    </div>

    {/* Danger Zone */}
    <div className="mt-8 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
      <h3 className="font-semibold text-red-400 mb-2">Danger Zone</h3>
      <p className="text-sm text-zinc-400 mb-3">These actions cannot be undone.</p>
      <button className="flex items-center gap-2 px-3 py-1.5 bg-red-500/20 text-red-400 rounded-lg text-sm hover:bg-red-500/30">
        <Trash2 className="w-4 h-4" /> Reset All Settings
      </button>
    </div>
  </div>
);

// Field Renderer Component
const FieldRenderer = ({ field, value, onChange, colors }) => {
  switch (field.type) {
    case "text":
    case "email":
    case "url":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <input
            type={field.type}
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder || ""}
            className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>
      );
    
    case "password":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <div className="relative">
            <input
              type="password"
              value={value || ""}
              onChange={(e) => onChange(e.target.value)}
              placeholder={field.placeholder || "••••••••"}
              className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500 pr-10"
            />
            <Eye className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          </div>
        </div>
      );
    
    case "textarea":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <textarea
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={field.placeholder || ""}
            rows={field.rows || 4}
            className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500 resize-none"
          />
        </div>
      );
    
    case "number":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <input
            type="number"
            value={value || field.default || 0}
            onChange={(e) => onChange(parseInt(e.target.value))}
            min={field.min}
            max={field.max}
            className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>
      );
    
    case "toggle":
      return (
        <div className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
          <div>
            <p className="font-medium">{field.label}</p>
            {field.description && <p className="text-sm text-zinc-400">{field.description}</p>}
          </div>
          <button
            onClick={() => onChange(!value)}
            className={`w-12 h-6 rounded-full transition-colors ${value ? colors.bg.split(" ")[0].replace("from-", "bg-") : "bg-zinc-700"}`}
          >
            <div className={`w-5 h-5 rounded-full bg-white transition-transform ${value ? "translate-x-6" : "translate-x-0.5"}`} />
          </button>
        </div>
      );
    
    case "select":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <select
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
          >
            <option value="">Select...</option>
            {field.options?.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      );
    
    case "multiselect":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <div className="space-y-2">
            {field.options?.map(opt => (
              <label key={opt.value} className="flex items-center gap-2 p-2 bg-zinc-800 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={(value || []).includes(opt.value)}
                  onChange={(e) => {
                    const arr = value || [];
                    if (e.target.checked) {
                      onChange([...arr, opt.value]);
                    } else {
                      onChange(arr.filter(v => v !== opt.value));
                    }
                  }}
                  className="rounded"
                />
                <span className="text-sm">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      );
    
    case "time":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <input
            type="time"
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>
      );
    
    case "code":
      return (
        <div className="space-y-2">
          <label className="block text-sm font-medium">{field.label}</label>
          {field.description && <p className="text-xs text-zinc-500">{field.description}</p>}
          <div className="relative">
            <pre className="p-4 bg-zinc-800 border border-zinc-700 rounded-lg text-sm font-mono overflow-x-auto">
              {value || field.placeholder || ""}
            </pre>
            <button 
              onClick={() => navigator.clipboard.writeText(value || "")}
              className="absolute top-2 right-2 p-1.5 bg-zinc-700 rounded hover:bg-zinc-600"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    
    default:
      return null;
  }
};

export default AIAgentPanel;
