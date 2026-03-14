import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  TrendingUp, Settings, Activity, BarChart3, Wrench,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, AlertTriangle, Clock, Target, Zap, Bell, Users
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIPipelineCoachPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    ai_model: "claude-sonnet",
    stale_lead_days: 7,
    quote_followup_days: 3,
    weekly_digest: true,
    weekly_digest_day: "monday",
    daily_alerts: true,
    alert_email: "",
    slack_webhook: "",
    auto_suggest_scripts: true,
    pipeline_health_threshold: 70,
    conversion_rate_target: 35,
    avg_days_to_close_target: 14,
    notification_frequency: "daily"
  });
  const [insights, setInsights] = useState([
    { type: "warning", title: "12 leads in Quoted > 7 days", description: "Historical data shows 65% lower close rate after day 5", action: "Send follow-up" },
    { type: "success", title: "Pipeline health: 78%", description: "Above your target of 70%", action: null },
    { type: "info", title: "5 appointments this week", description: "Book 2 more to hit weekly target", action: "View calendar" }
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
        axios.get(`${API}/api/ai-agents/pipeline-coach/config`),
        axios.get(`${API}/api/ai-agents/pipeline-coach/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/pipeline-coach/analytics`)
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
      await axios.post(`${API}/api/ai-agents/pipeline-coach/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "insights", label: "Insights", icon: Zap },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-pipeline-coach-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
              <TrendingUp className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Pipeline Coach</h1>
              <p className="text-sm text-zinc-400">AI-powered sales coaching and pipeline analysis</p>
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
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-amber-500/20 text-amber-400"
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
                activeTab === tab.id ? "bg-amber-500/20 text-amber-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
                <h2 className="text-lg font-semibold">Notification Setup</h2>
                <p className="text-sm text-zinc-400">Configure where to receive alerts and insights</p>
              </div>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 rounded-lg text-sm font-medium text-black">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Alert Email</label>
                <input type="email" value={config.alert_email} onChange={(e) => setConfig(prev => ({ ...prev, alert_email: e.target.value }))} placeholder="manager@company.com" className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                <p className="text-xs text-zinc-500 mt-1">Receive daily alerts and weekly digests</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Slack Webhook (Optional)</label>
                <input type="url" value={config.slack_webhook} onChange={(e) => setConfig(prev => ({ ...prev, slack_webhook: e.target.value }))} placeholder="https://hooks.slack.com/..." className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-2">Connection Status</h3>
                <div className="space-y-2 text-sm">
                  <StatusRow label="Email Notifications" connected={!!config.alert_email} />
                  <StatusRow label="Slack Integration" connected={!!config.slack_webhook} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Insights Tab */}
        {activeTab === "insights" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Current Insights</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            <div className="space-y-4">
              {insights.map((insight, idx) => (
                <div key={idx} className={`p-4 rounded-xl border ${
                  insight.type === "warning" ? "bg-amber-500/10 border-amber-500/30" :
                  insight.type === "success" ? "bg-green-500/10 border-green-500/30" :
                  "bg-blue-500/10 border-blue-500/30"
                }`}>
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      insight.type === "warning" ? "bg-amber-500/20" :
                      insight.type === "success" ? "bg-green-500/20" :
                      "bg-blue-500/20"
                    }`}>
                      {insight.type === "warning" ? <AlertTriangle className="w-5 h-5 text-amber-500" /> :
                       insight.type === "success" ? <CheckCircle className="w-5 h-5 text-green-500" /> :
                       <Zap className="w-5 h-5 text-blue-500" />}
                    </div>
                    <div className="flex-1">
                      <h3 className={`font-semibold ${
                        insight.type === "warning" ? "text-amber-400" :
                        insight.type === "success" ? "text-green-400" :
                        "text-blue-400"
                      }`}>{insight.title}</h3>
                      <p className="text-sm text-zinc-400 mt-1">{insight.description}</p>
                      {insight.action && (
                        <button className="mt-3 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm">
                          {insight.action}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pipeline Health Score */}
            <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Pipeline Health Score</h3>
                <span className="text-2xl font-bold text-amber-400">78%</span>
              </div>
              <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-amber-500 to-green-500 rounded-full" style={{ width: "78%" }} />
              </div>
              <div className="flex justify-between text-xs text-zinc-500 mt-2">
                <span>Poor</span>
                <span>Target: {config.pipeline_health_threshold}%</span>
                <span>Excellent</span>
              </div>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Coaching Rules</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 rounded-lg text-sm font-medium text-black">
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Stale Lead Alert (days)</label>
                  <input type="number" value={config.stale_lead_days} onChange={(e) => setConfig(prev => ({ ...prev, stale_lead_days: parseInt(e.target.value) }))} min={1} max={30} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Quote Follow-up (days)</label>
                  <input type="number" value={config.quote_followup_days} onChange={(e) => setConfig(prev => ({ ...prev, quote_followup_days: parseInt(e.target.value) }))} min={1} max={14} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <h3 className="font-medium pt-4">Targets</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Health Score %</label>
                  <input type="number" value={config.pipeline_health_threshold} onChange={(e) => setConfig(prev => ({ ...prev, pipeline_health_threshold: parseInt(e.target.value) }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Conversion Rate %</label>
                  <input type="number" value={config.conversion_rate_target} onChange={(e) => setConfig(prev => ({ ...prev, conversion_rate_target: parseInt(e.target.value) }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Days to Close</label>
                  <input type="number" value={config.avg_days_to_close_target} onChange={(e) => setConfig(prev => ({ ...prev, avg_days_to_close_target: parseInt(e.target.value) }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div className="space-y-3 pt-4">
                <ToggleField label="Auto-Suggest Scripts" description="Generate follow-up scripts based on lead situation" checked={config.auto_suggest_scripts} onChange={(v) => setConfig(prev => ({ ...prev, auto_suggest_scripts: v }))} />
                <ToggleField label="Daily Alerts" description="Receive daily pipeline alerts" checked={config.daily_alerts} onChange={(v) => setConfig(prev => ({ ...prev, daily_alerts: v }))} />
                <ToggleField label="Weekly Digest" description="Receive weekly summary report" checked={config.weekly_digest} onChange={(v) => setConfig(prev => ({ ...prev, weekly_digest: v }))} />
              </div>

              {config.weekly_digest && (
                <div>
                  <label className="block text-sm font-medium mb-2">Weekly Digest Day</label>
                  <select value={config.weekly_digest_day} onChange={(e) => setConfig(prev => ({ ...prev, weekly_digest_day: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                    <option value="monday">Monday</option>
                    <option value="tuesday">Tuesday</option>
                    <option value="wednesday">Wednesday</option>
                    <option value="thursday">Thursday</option>
                    <option value="friday">Friday</option>
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Coaching Activity</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No coaching activity yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-amber-500/20">
                      <Zap className="w-5 h-5 text-amber-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Insight generated"}</p>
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
            <h2 className="text-lg font-semibold">Pipeline Metrics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MetricCard label="Avg. Days to Close" value="14.2" trend="down" target={config.avg_days_to_close_target} />
              <MetricCard label="Quote Win Rate" value="42%" trend="up" target={`${config.conversion_rate_target}%`} />
              <MetricCard label="Stale Leads" value="8" trend="down" target="0" />
              <MetricCard label="Pipeline Value" value="$245k" trend="up" target="" />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Stage Distribution</h3>
                <div className="space-y-3">
                  <OutcomeBar label="New Leads" value={25} color="blue" />
                  <OutcomeBar label="Contacted" value={20} color="cyan" />
                  <OutcomeBar label="Quoted" value={30} color="amber" />
                  <OutcomeBar label="Negotiating" value={15} color="yellow" />
                  <OutcomeBar label="Won" value={10} color="green" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Weekly Trends</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>New leads this week</span><span className="text-green-400">+12</span></div>
                  <div className="flex justify-between"><span>Appointments booked</span><span className="text-green-400">+5</span></div>
                  <div className="flex justify-between"><span>Quotes sent</span><span className="text-green-400">+8</span></div>
                  <div className="flex justify-between"><span>Deals closed</span><span className="text-green-400">+3</span></div>
                  <div className="flex justify-between"><span>Total revenue</span><span className="text-green-400">$42,500</span></div>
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
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 rounded-lg text-sm font-medium text-black">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Notification Frequency</label>
                <select value={config.notification_frequency} onChange={(e) => setConfig(prev => ({ ...prev, notification_frequency: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <option value="realtime">Real-time</option>
                  <option value="hourly">Hourly digest</option>
                  <option value="daily">Daily digest</option>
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-amber-500" : "bg-zinc-700"}`}>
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

const MetricCard = ({ label, value, trend, target }) => (
  <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
    <p className="text-2xl font-bold">{value}</p>
    <p className="text-xs text-zinc-400">{label}</p>
    <div className="flex items-center gap-2 mt-1">
      <span className={`text-xs ${trend === "up" ? "text-green-400" : "text-red-400"}`}>
        {trend === "up" ? "↑" : "↓"}
      </span>
      {target && <span className="text-xs text-zinc-500">Target: {target}</span>}
    </div>
  </div>
);

const OutcomeBar = ({ label, value, color }) => {
  const colors = { 
    blue: "bg-blue-500", 
    cyan: "bg-cyan-500", 
    amber: "bg-amber-500", 
    yellow: "bg-yellow-500", 
    green: "bg-green-500" 
  };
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

export default AIPipelineCoachPage;
