import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  BarChart3, Settings, Activity, Wrench, FileText,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, Download, Send, Clock, Calendar, Mail, Zap, PieChart,
  TrendingUp, Users, DollarSign, Target
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIReportingAgentPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    ai_model: "claude-sonnet",
    auto_weekly_reports: true,
    weekly_report_day: "monday",
    weekly_report_time: "08:00",
    auto_monthly_reports: true,
    monthly_report_day: 1,
    report_recipients: "",
    include_sales_metrics: true,
    include_pipeline_analysis: true,
    include_team_performance: true,
    include_revenue_forecast: true,
    include_ai_insights: true,
    slack_webhook: "",
    export_format: "pdf",
    branding_enabled: true
  });
  const [recentReports, setRecentReports] = useState([
    { id: 1, name: "Weekly Sales Report", type: "weekly", date: "2024-02-19", status: "sent", recipients: 3 },
    { id: 2, name: "January Performance Summary", type: "monthly", date: "2024-02-01", status: "sent", recipients: 5 },
    { id: 3, name: "Pipeline Health Report", type: "custom", date: "2024-02-15", status: "draft", recipients: 0 }
  ]);
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/reporting-agent/config`),
        axios.get(`${API}/api/ai-agents/reporting-agent/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/reporting-agent/analytics`)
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
      await axios.post(`${API}/api/ai-agents/reporting-agent/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const generateReport = async (type) => {
    setGenerating(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000)); // Simulated
      toast.success(`${type} report generated!`);
    } catch {
      toast.error("Failed to generate report");
    }
    setGenerating(false);
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "reports", label: "Reports", icon: FileText },
    { id: "templates", label: "Templates", icon: PieChart },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-rose-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-reporting-agent-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center">
              <BarChart3 className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Reporting Agent</h1>
              <p className="text-sm text-zinc-400">Automated performance reports & insights</p>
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
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-rose-500/20 text-rose-400"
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
                activeTab === tab.id ? "bg-rose-500/20 text-rose-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
                <h2 className="text-lg font-semibold">Report Setup</h2>
                <p className="text-sm text-zinc-400">Configure automated report generation</p>
              </div>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 rounded-lg text-sm font-medium text-white">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Report Recipients</label>
                <input type="email" value={config.report_recipients} onChange={(e) => setConfig(prev => ({ ...prev, report_recipients: e.target.value }))} placeholder="manager@company.com, owner@company.com" className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                <p className="text-xs text-zinc-500 mt-1">Comma-separated email addresses</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Slack Webhook (Optional)</label>
                <input type="url" value={config.slack_webhook} onChange={(e) => setConfig(prev => ({ ...prev, slack_webhook: e.target.value }))} placeholder="https://hooks.slack.com/..." className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-3">Quick Generate</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => generateReport("Weekly")}
                    disabled={generating}
                    className="flex items-center gap-2 px-4 py-2 bg-rose-500/20 text-rose-400 rounded-lg text-sm hover:bg-rose-500/30"
                  >
                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                    Weekly Report
                  </button>
                  <button
                    onClick={() => generateReport("Monthly")}
                    disabled={generating}
                    className="flex items-center gap-2 px-4 py-2 bg-rose-500/20 text-rose-400 rounded-lg text-sm hover:bg-rose-500/30"
                  >
                    <Calendar className="w-4 h-4" />
                    Monthly Report
                  </button>
                  <button
                    onClick={() => generateReport("Custom")}
                    disabled={generating}
                    className="flex items-center gap-2 px-4 py-2 bg-rose-500/20 text-rose-400 rounded-lg text-sm hover:bg-rose-500/30"
                  >
                    <Zap className="w-4 h-4" />
                    Custom Report
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Reports Tab */}
        {activeTab === "reports" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Recent Reports</h2>
              <button
                onClick={() => generateReport("New")}
                disabled={generating}
                className="flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 rounded-lg text-sm font-medium text-white"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                Generate Report
              </button>
            </div>

            <div className="space-y-3">
              {recentReports.map(report => (
                <div key={report.id} className="flex items-center gap-4 p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 hover:border-zinc-700 transition-colors">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    report.type === "weekly" ? "bg-blue-500/20" :
                    report.type === "monthly" ? "bg-purple-500/20" :
                    "bg-amber-500/20"
                  }`}>
                    {report.type === "weekly" ? <Calendar className="w-6 h-6 text-blue-400" /> :
                     report.type === "monthly" ? <BarChart3 className="w-6 h-6 text-purple-400" /> :
                     <FileText className="w-6 h-6 text-amber-400" />}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{report.name}</h3>
                    <p className="text-sm text-zinc-400">{report.date} · {report.recipients} recipients</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    report.status === "sent" ? "bg-green-500/20 text-green-400" : "bg-amber-500/20 text-amber-400"
                  }`}>
                    {report.status}
                  </span>
                  <div className="flex items-center gap-2">
                    <button className="p-2 hover:bg-zinc-800 rounded-lg"><Download className="w-4 h-4" /></button>
                    <button className="p-2 hover:bg-zinc-800 rounded-lg"><Send className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Templates Tab */}
        {activeTab === "templates" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Report Templates</h2>

            <div className="grid md:grid-cols-2 gap-4">
              {[
                { name: "Weekly Sales Summary", desc: "Sales metrics, pipeline, team performance", icon: TrendingUp, color: "blue" },
                { name: "Monthly Executive Brief", desc: "Revenue, forecasts, key wins, AI insights", icon: BarChart3, color: "purple" },
                { name: "Team Performance", desc: "Individual rep metrics, leaderboard, trends", icon: Users, color: "green" },
                { name: "Pipeline Health", desc: "Stage analysis, conversion rates, velocity", icon: Target, color: "amber" },
                { name: "Revenue Forecast", desc: "Projected revenue, confidence levels", icon: DollarSign, color: "emerald" },
                { name: "Custom Report", desc: "Build your own report template", icon: Zap, color: "rose" }
              ].map((template, idx) => (
                <div key={idx} className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 hover:border-zinc-600 transition-colors cursor-pointer">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-${template.color}-500/20`}>
                      <template.icon className={`w-5 h-5 text-${template.color}-400`} />
                    </div>
                    <div>
                      <h3 className="font-medium">{template.name}</h3>
                      <p className="text-sm text-zinc-400">{template.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Report Settings</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-rose-500 hover:bg-rose-600 rounded-lg text-sm font-medium text-white">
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

              <div>
                <label className="block text-sm font-medium mb-2">Export Format</label>
                <select value={config.export_format} onChange={(e) => setConfig(prev => ({ ...prev, export_format: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <option value="pdf">PDF</option>
                  <option value="xlsx">Excel</option>
                  <option value="html">HTML Email</option>
                </select>
              </div>

              <h3 className="font-medium pt-4">Automated Reports</h3>
              <div className="space-y-3">
                <ToggleField label="Weekly Reports" description="Automatically send weekly summaries" checked={config.auto_weekly_reports} onChange={(v) => setConfig(prev => ({ ...prev, auto_weekly_reports: v }))} />
                {config.auto_weekly_reports && (
                  <div className="ml-4 grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-zinc-400 mb-1">Day</label>
                      <select value={config.weekly_report_day} onChange={(e) => setConfig(prev => ({ ...prev, weekly_report_day: e.target.value }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm">
                        {["monday", "tuesday", "wednesday", "thursday", "friday"].map(d => (
                          <option key={d} value={d} className="capitalize">{d}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-zinc-400 mb-1">Time</label>
                      <input type="time" value={config.weekly_report_time} onChange={(e) => setConfig(prev => ({ ...prev, weekly_report_time: e.target.value }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm" />
                    </div>
                  </div>
                )}
                <ToggleField label="Monthly Reports" description="Automatically send monthly summaries" checked={config.auto_monthly_reports} onChange={(v) => setConfig(prev => ({ ...prev, auto_monthly_reports: v }))} />
              </div>

              <h3 className="font-medium pt-4">Report Content</h3>
              <div className="space-y-3">
                <ToggleField label="Sales Metrics" description="Include revenue, deals closed, conversion rates" checked={config.include_sales_metrics} onChange={(v) => setConfig(prev => ({ ...prev, include_sales_metrics: v }))} />
                <ToggleField label="Pipeline Analysis" description="Include stage breakdown, velocity, health score" checked={config.include_pipeline_analysis} onChange={(v) => setConfig(prev => ({ ...prev, include_pipeline_analysis: v }))} />
                <ToggleField label="Team Performance" description="Include individual rep metrics and rankings" checked={config.include_team_performance} onChange={(v) => setConfig(prev => ({ ...prev, include_team_performance: v }))} />
                <ToggleField label="Revenue Forecast" description="Include AI-powered revenue predictions" checked={config.include_revenue_forecast} onChange={(v) => setConfig(prev => ({ ...prev, include_revenue_forecast: v }))} />
                <ToggleField label="AI Insights" description="Include AI-generated analysis and recommendations" checked={config.include_ai_insights} onChange={(v) => setConfig(prev => ({ ...prev, include_ai_insights: v }))} />
              </div>
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Report Activity</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No report activity yet</p>
                <p className="text-sm mt-1">Generate a report to see activity here</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-rose-500/20">
                      <BarChart3 className="w-5 h-5 text-rose-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Report generated"}</p>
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
            <h2 className="text-lg font-semibold">Reporting Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MetricCard label="Reports Generated" value="48" trend="up" />
              <MetricCard label="Reports Sent" value="42" trend="up" />
              <MetricCard label="Open Rate" value="78%" trend="up" />
              <MetricCard label="Time Saved" value="~12h" trend="up" />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Report Types</h3>
                <div className="space-y-3">
                  <OutcomeBar label="Weekly Summaries" value={50} color="blue" />
                  <OutcomeBar label="Monthly Reports" value={30} color="purple" />
                  <OutcomeBar label="Custom Reports" value={15} color="amber" />
                  <OutcomeBar label="Ad-hoc Analysis" value={5} color="green" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Monthly Summary</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Reports generated</span><span className="text-green-400">12</span></div>
                  <div className="flex justify-between"><span>Total recipients</span><span className="text-green-400">45</span></div>
                  <div className="flex justify-between"><span>Pages generated</span><span className="text-green-400">156</span></div>
                  <div className="flex justify-between"><span>AI insights included</span><span className="text-green-400">38</span></div>
                  <div className="flex justify-between"><span>Avg. generation time</span><span className="text-green-400">8.2s</span></div>
                </div>
              </div>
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-rose-500" : "bg-zinc-700"}`}>
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-6" : "translate-x-0.5"}`} />
    </button>
  </div>
);

const MetricCard = ({ label, value, trend }) => (
  <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
    <p className="text-2xl font-bold">{value}</p>
    <p className="text-xs text-zinc-400">{label}</p>
    <span className={`text-xs ${trend === "up" ? "text-green-400" : "text-zinc-500"}`}>
      {trend === "up" ? "↑ Increasing" : ""}
    </span>
  </div>
);

const OutcomeBar = ({ label, value, color }) => {
  const colors = { blue: "bg-blue-500", purple: "bg-purple-500", amber: "bg-amber-500", green: "bg-green-500" };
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

export default AIReportingAgentPage;
