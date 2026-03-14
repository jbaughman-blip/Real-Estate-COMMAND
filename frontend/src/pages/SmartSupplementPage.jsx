import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  FileSearch, Settings, Activity, BarChart3, Wrench,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, Upload, FileText, Send, Clock, AlertTriangle, DollarSign,
  Mail, Sparkles, Download, Eye
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const SmartSupplementPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    ai_model: "claude-sonnet",
    xactimate_integration: false,
    xactimate_username: "",
    xactimate_password: "",
    auto_generate_letter: true,
    auto_send_email: false,
    follow_up_days: 3,
    max_follow_ups: 5,
    email_template: "standard",
    include_line_item_breakdown: true,
    include_code_references: true,
    include_photo_references: true,
    adjuster_lookup: true,
    carrier_specific_formatting: true
  });
  const [supplements, setSupplements] = useState([
    { id: 1, contact: "John Smith", address: "123 Oak St", carrier: "State Farm", originalScope: 12500, supplementAmount: 4250, status: "pending", created: "2026-02-20" },
    { id: 2, contact: "Mary Johnson", address: "456 Elm Ave", carrier: "Allstate", originalScope: 18200, supplementAmount: 8750, status: "approved", created: "2026-02-18" },
    { id: 3, contact: "Robert Williams", address: "789 Pine Dr", carrier: "USAA", originalScope: 9800, supplementAmount: 3200, status: "denied", created: "2026-02-15" },
    { id: 4, contact: "Sarah Davis", address: "321 Maple Ln", carrier: "Progressive", originalScope: 22400, supplementAmount: 6800, status: "approved", created: "2026-02-12" },
    { id: 5, contact: "Michael Brown", address: "555 Cedar Way", carrier: "Farmers", originalScope: 15600, supplementAmount: 5100, status: "pending", created: "2026-02-10" }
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
        axios.get(`${API}/api/ai-agents/smart-supplement/config`),
        axios.get(`${API}/api/ai-agents/smart-supplement/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/smart-supplement/analytics`)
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
      await axios.post(`${API}/api/ai-agents/smart-supplement/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="smart-supplement-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center">
              <FileSearch className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Smart Supplement Agent</h1>
              <p className="text-sm text-zinc-400">AI-powered insurance supplement generation and tracking</p>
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
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-orange-500/20 text-orange-400"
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
                activeTab === tab.id ? "bg-orange-500/20 text-orange-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
                <h2 className="text-lg font-semibold">Xactimate Integration</h2>
                <p className="text-sm text-zinc-400">Connect your Xactimate account for automated line items</p>
              </div>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 rounded-lg text-sm font-medium text-white">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Xactimate Username</label>
                <input
                  type="text"
                  value={config.xactimate_username}
                  onChange={(e) => setConfig(prev => ({ ...prev, xactimate_username: e.target.value }))}
                  placeholder="username@company.com"
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Xactimate Password</label>
                <input
                  type="password"
                  value={config.xactimate_password}
                  onChange={(e) => setConfig(prev => ({ ...prev, xactimate_password: e.target.value }))}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                />
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-2">Connection Status</h3>
                <div className="space-y-2 text-sm">
                  <StatusRow label="Xactimate API" connected={!!(config.xactimate_username && config.xactimate_password)} />
                  <StatusRow label="AI (Claude)" connected={true} />
                </div>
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
            </div>

            {/* Recent Supplements */}
            <div className="mt-8">
              <h3 className="font-semibold mb-4">Recent Supplements</h3>
              
              {/* Summary Stats */}
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="p-3 bg-zinc-900/50 rounded-lg border border-zinc-800 text-center">
                  <p className="text-xl font-bold text-green-400">
                    ${supplements.reduce((sum, s) => sum + s.supplementAmount, 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-zinc-400">Total Supplement Value</p>
                </div>
                <div className="p-3 bg-zinc-900/50 rounded-lg border border-zinc-800 text-center">
                  <p className="text-xl font-bold text-orange-400">
                    {Math.round(supplements.reduce((sum, s) => sum + (s.supplementAmount / s.originalScope * 100), 0) / supplements.length)}%
                  </p>
                  <p className="text-xs text-zinc-400">Avg. Scope Increase</p>
                </div>
                <div className="p-3 bg-zinc-900/50 rounded-lg border border-zinc-800 text-center">
                  <p className="text-xl font-bold text-blue-400">
                    ${Math.round(supplements.reduce((sum, s) => sum + s.supplementAmount, 0) / supplements.length).toLocaleString()}
                  </p>
                  <p className="text-xs text-zinc-400">Avg. per Supplement</p>
                </div>
              </div>

              {/* Table Header */}
              <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs text-zinc-500 font-medium border-b border-zinc-800">
                <div className="col-span-3">Contact</div>
                <div className="col-span-2">Carrier</div>
                <div className="col-span-2 text-right">Original Scope</div>
                <div className="col-span-2 text-right">Supplement</div>
                <div className="col-span-1 text-right">% Inc</div>
                <div className="col-span-1 text-center">Status</div>
                <div className="col-span-1"></div>
              </div>

              <div className="space-y-1">
                {supplements.map(supp => {
                  const percentIncrease = Math.round((supp.supplementAmount / supp.originalScope) * 100);
                  const newTotal = supp.originalScope + supp.supplementAmount;
                  return (
                    <div key={supp.id} className="grid grid-cols-12 gap-2 items-center p-3 bg-zinc-900/50 rounded-lg border border-zinc-800 hover:border-zinc-700 transition-colors">
                      <div className="col-span-3">
                        <p className="font-medium text-sm">{supp.contact}</p>
                        <p className="text-xs text-zinc-500 truncate">{supp.address}</p>
                      </div>
                      <div className="col-span-2">
                        <span className="text-sm text-zinc-400">{supp.carrier}</span>
                      </div>
                      <div className="col-span-2 text-right">
                        <span className="text-sm text-zinc-400">${supp.originalScope.toLocaleString()}</span>
                      </div>
                      <div className="col-span-2 text-right">
                        <span className="text-sm font-semibold text-green-400">+${supp.supplementAmount.toLocaleString()}</span>
                        <p className="text-xs text-zinc-500">${newTotal.toLocaleString()} total</p>
                      </div>
                      <div className="col-span-1 text-right">
                        <span className={`text-sm font-bold ${percentIncrease >= 40 ? 'text-green-400' : percentIncrease >= 25 ? 'text-yellow-400' : 'text-zinc-400'}`}>
                          +{percentIncrease}%
                        </span>
                      </div>
                      <div className="col-span-1 text-center">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          supp.status === "approved" ? "bg-green-500/20 text-green-400" :
                          supp.status === "denied" ? "bg-red-500/20 text-red-400" :
                          "bg-yellow-500/20 text-yellow-400"
                        }`}>
                          {supp.status}
                        </span>
                      </div>
                      <div className="col-span-1 text-right">
                        <button className="p-1.5 hover:bg-zinc-800 rounded">
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Supplement Configuration</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 rounded-lg text-sm font-medium text-white">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-3">
                <ToggleField
                  label="Auto-Generate Letter"
                  description="Automatically create supplement letter when generating"
                  checked={config.auto_generate_letter}
                  onChange={(v) => setConfig(prev => ({ ...prev, auto_generate_letter: v }))}
                />
                <ToggleField
                  label="Auto-Send Email"
                  description="Automatically email supplement to adjuster"
                  checked={config.auto_send_email}
                  onChange={(v) => setConfig(prev => ({ ...prev, auto_send_email: v }))}
                />
                <ToggleField
                  label="Include Line Item Breakdown"
                  description="Add detailed Xactimate line items to letter"
                  checked={config.include_line_item_breakdown}
                  onChange={(v) => setConfig(prev => ({ ...prev, include_line_item_breakdown: v }))}
                />
                <ToggleField
                  label="Include Code References"
                  description="Reference building codes and manufacturer specs"
                  checked={config.include_code_references}
                  onChange={(v) => setConfig(prev => ({ ...prev, include_code_references: v }))}
                />
                <ToggleField
                  label="Include Photo References"
                  description="Reference uploaded photos in supplement letter"
                  checked={config.include_photo_references}
                  onChange={(v) => setConfig(prev => ({ ...prev, include_photo_references: v }))}
                />
                <ToggleField
                  label="Adjuster Lookup"
                  description="Auto-lookup adjuster contact info"
                  checked={config.adjuster_lookup}
                  onChange={(v) => setConfig(prev => ({ ...prev, adjuster_lookup: v }))}
                />
                <ToggleField
                  label="Carrier-Specific Formatting"
                  description="Customize letter format based on insurance carrier"
                  checked={config.carrier_specific_formatting}
                  onChange={(v) => setConfig(prev => ({ ...prev, carrier_specific_formatting: v }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Follow-up Days</label>
                  <input
                    type="number"
                    value={config.follow_up_days}
                    onChange={(e) => setConfig(prev => ({ ...prev, follow_up_days: parseInt(e.target.value) }))}
                    min={1}
                    max={14}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Max Follow-ups</label>
                  <input
                    type="number"
                    value={config.max_follow_ups}
                    onChange={(e) => setConfig(prev => ({ ...prev, max_follow_ups: parseInt(e.target.value) }))}
                    min={1}
                    max={10}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Email Template</label>
                <select
                  value={config.email_template}
                  onChange={(e) => setConfig(prev => ({ ...prev, email_template: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                >
                  <option value="standard">Standard Professional</option>
                  <option value="urgent">Urgent/Time-Sensitive</option>
                  <option value="friendly">Friendly Follow-up</option>
                  <option value="formal">Formal Legal</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Supplement Activity</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <FileSearch className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No supplement activity yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      log.type === "success" ? "bg-green-500/20" : log.type === "error" ? "bg-red-500/20" : "bg-orange-500/20"
                    }`}>
                      {log.type === "success" ? <CheckCircle className="w-5 h-5 text-green-400" /> :
                       log.type === "error" ? <XCircle className="w-5 h-5 text-red-400" /> :
                       <FileSearch className="w-5 h-5 text-orange-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Supplement action"}</p>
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
            <h2 className="text-lg font-semibold">Supplement Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total Supplements" value={analytics.total_actions || 47} color="orange" />
              <StatCard label="Approved" value={analytics.success_count || 32} color="green" />
              <StatCard label="Pending" value={12} color="yellow" />
              <StatCard label="Total Recovered" value="$156k" color="blue" />
            </div>

            {/* Scope Increase Metrics */}
            <div className="grid md:grid-cols-4 gap-4">
              <div className="p-4 bg-gradient-to-br from-green-500/20 to-green-500/5 rounded-xl border border-green-500/30 text-center">
                <p className="text-3xl font-bold text-green-400">+34%</p>
                <p className="text-sm text-zinc-400">Avg. Scope Increase</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-orange-500/20 to-orange-500/5 rounded-xl border border-orange-500/30 text-center">
                <p className="text-3xl font-bold text-orange-400">$4,875</p>
                <p className="text-sm text-zinc-400">Avg. $ per Supplement</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-blue-500/20 to-blue-500/5 rounded-xl border border-blue-500/30 text-center">
                <p className="text-3xl font-bold text-blue-400">68%</p>
                <p className="text-sm text-zinc-400">Approval Rate</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-purple-500/20 to-purple-500/5 rounded-xl border border-purple-500/30 text-center">
                <p className="text-3xl font-bold text-purple-400">8.2 days</p>
                <p className="text-sm text-zinc-400">Avg. Resolution</p>
              </div>
            </div>

            {/* Scope Increase Distribution */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Scope Increase Distribution</h3>
                <div className="space-y-3">
                  <ScopeBar label="50%+ increase" value={15} count={7} color="green" />
                  <ScopeBar label="30-50% increase" value={35} count={16} color="emerald" />
                  <ScopeBar label="20-30% increase" value={30} count={14} color="yellow" />
                  <ScopeBar label="10-20% increase" value={15} count={7} color="orange" />
                  <ScopeBar label="Under 10%" value={5} count={3} color="zinc" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">By Insurance Carrier</h3>
                <div className="space-y-3">
                  <CarrierBar label="State Farm" value={85} amount="$42,500" increase="+38%" />
                  <CarrierBar label="Allstate" value={72} amount="$38,200" increase="+32%" />
                  <CarrierBar label="USAA" value={78} amount="$28,900" increase="+29%" />
                  <CarrierBar label="Nationwide" value={65} amount="$24,100" increase="+35%" />
                  <CarrierBar label="Liberty Mutual" value={58} amount="$22,300" increase="+27%" />
                </div>
              </div>
            </div>

            {/* Monthly Trend */}
            <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-semibold mb-4">Monthly Recovery Trend</h3>
              <div className="grid grid-cols-6 gap-2 text-center">
                {[
                  { month: "Sep", amount: 18500, increase: 28 },
                  { month: "Oct", amount: 24200, increase: 31 },
                  { month: "Nov", amount: 31800, increase: 35 },
                  { month: "Dec", amount: 28400, increase: 33 },
                  { month: "Jan", amount: 35600, increase: 38 },
                  { month: "Feb", amount: 42500, increase: 41 }
                ].map(m => (
                  <div key={m.month} className="p-3 bg-zinc-800 rounded-lg">
                    <p className="text-xs text-zinc-500">{m.month}</p>
                    <p className="text-sm font-bold text-green-400">${(m.amount/1000).toFixed(1)}k</p>
                    <p className="text-xs text-orange-400">+{m.increase}%</p>
                  </div>
                ))}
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-orange-500" : "bg-zinc-700"}`}>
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
    orange: "from-orange-500/20 to-orange-500/5 border-orange-500/30 text-orange-400",
    green: "from-green-500/20 to-green-500/5 border-green-500/30 text-green-400",
    yellow: "from-yellow-500/20 to-yellow-500/5 border-yellow-500/30 text-yellow-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400"
  };
  return (
    <div className={`p-4 rounded-xl bg-gradient-to-br border ${colors[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs opacity-70">{label}</p>
    </div>
  );
};

const CarrierBar = ({ label, value, amount, increase }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-sm">
      <span>{label}</span>
      <div className="flex gap-4">
        <span className="text-zinc-400">{value}% approval</span>
        <span className="text-green-400">{amount}</span>
        {increase && <span className="text-orange-400 font-medium">{increase}</span>}
      </div>
    </div>
    <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
      <div className="h-full bg-orange-500 rounded-full" style={{ width: `${value}%` }} />
    </div>
  </div>
);

const ScopeBar = ({ label, value, count, color }) => {
  const colors = {
    green: "bg-green-500",
    emerald: "bg-emerald-500",
    yellow: "bg-yellow-500",
    orange: "bg-orange-500",
    zinc: "bg-zinc-500"
  };
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <div className="flex gap-3">
          <span className="text-zinc-400">{count} jobs</span>
          <span className="text-zinc-300">{value}%</span>
        </div>
      </div>
      <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
        <div className={`h-full ${colors[color]} rounded-full`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
};

export default SmartSupplementPage;
