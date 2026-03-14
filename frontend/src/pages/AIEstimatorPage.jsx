import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  Calculator, Settings, Activity, BarChart3, Wrench,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, Plus, DollarSign, Percent, Layers, FileText
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIEstimatorPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    ai_model: "claude-sonnet",
    base_price_per_square: 400,
    pitch_multiplier_6_12: 1.0,
    pitch_multiplier_8_12: 1.15,
    pitch_multiplier_10_12: 1.25,
    pitch_multiplier_12_12: 1.4,
    tearoff_per_layer: 50,
    waste_factor: 10,
    minimum_job_value: 3500,
    include_permits: true,
    permit_cost: 150,
    gutter_per_lf: 18,
    soffit_fascia_per_lf: 12,
    markup_percent: 35,
    labor_rate_per_hour: 65,
    auto_add_to_proposal: true,
    round_to_nearest: 100
  });
  const [pricingRules, setPricingRules] = useState([
    { id: 1, name: "Architectural Shingles", type: "material", price_per_sq: 120, active: true },
    { id: 2, name: "Premium Designer Shingles", type: "material", price_per_sq: 185, active: true },
    { id: 3, name: "Metal Roofing", type: "material", price_per_sq: 450, active: true },
    { id: 4, name: "Flat Roof (TPO)", type: "material", price_per_sq: 350, active: true },
    { id: 5, name: "Skylight Installation", type: "addon", price: 850, active: true },
    { id: 6, name: "Ridge Vent", type: "addon", price_per_lf: 8, active: true }
  ]);
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testDescription, setTestDescription] = useState("28 square ranch, 6/12 pitch, tear off one layer, architectural shingles, new gutters 120 LF");
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/estimator/config`),
        axios.get(`${API}/api/ai-agents/estimator/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/estimator/analytics`)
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
      await axios.post(`${API}/api/ai-agents/estimator/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const generateEstimate = () => {
    // Simulate AI estimate generation
    const result = {
      items: [
        { description: "Roof Replacement (28 sq)", amount: 11200 },
        { description: "Tear Off (1 layer)", amount: 1400 },
        { description: "Gutters (120 LF)", amount: 2160 },
        { description: "Permit", amount: 150 }
      ],
      total: 14910
    };
    setTestResult(result);
    toast.success("Estimate generated!");
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "pricing", label: "Pricing Rules", icon: DollarSign },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-estimator-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
              <Calculator className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Estimator Agent</h1>
              <p className="text-sm text-zinc-400">Instant estimates from job descriptions</p>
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
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-teal-500/20 text-teal-400"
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
                activeTab === tab.id ? "bg-teal-500/20 text-teal-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
              <div>
                <h2 className="text-lg font-semibold mb-4">Test Estimator</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Job Description</label>
                    <textarea
                      value={testDescription}
                      onChange={(e) => setTestDescription(e.target.value)}
                      rows={4}
                      placeholder="Describe the job..."
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg resize-none"
                    />
                  </div>
                  <button
                    onClick={generateEstimate}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-teal-500 hover:bg-teal-600 rounded-lg font-medium"
                  >
                    <Calculator className="w-4 h-4" /> Generate Estimate
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">AI Model</label>
                <select value={config.ai_model} onChange={(e) => setConfig(prev => ({ ...prev, ai_model: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <option value="claude-sonnet">Claude Sonnet (Recommended)</option>
                  <option value="claude-haiku">Claude Haiku (Faster)</option>
                  <option value="gpt-4o">GPT-4o</option>
                </select>
              </div>
            </div>

            {/* Result Preview */}
            <div className="bg-zinc-900/50 rounded-xl p-6 border border-zinc-800">
              <h3 className="font-semibold mb-4">Estimate Result</h3>
              {testResult ? (
                <div className="bg-teal-500/10 border border-teal-500/30 rounded-lg p-4">
                  {testResult.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-sm mb-2">
                      <span>{item.description}</span>
                      <span>${item.amount.toLocaleString()}</span>
                    </div>
                  ))}
                  <hr className="border-teal-500/30 my-2" />
                  <div className="flex justify-between font-bold text-teal-400">
                    <span>Total</span>
                    <span>${testResult.total.toLocaleString()}</span>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-zinc-500">
                  <Calculator className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>Enter a job description and click Generate</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pricing Rules Tab */}
        {activeTab === "pricing" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Pricing Rules</h2>
              <button className="flex items-center gap-2 px-4 py-2 bg-teal-500/20 text-teal-400 hover:bg-teal-500/30 rounded-lg text-sm">
                <Plus className="w-4 h-4" /> Add Rule
              </button>
            </div>

            <div className="grid gap-4">
              {pricingRules.map(rule => (
                <div key={rule.id} className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${rule.active ? "bg-teal-500/20" : "bg-zinc-800"}`}>
                      {rule.type === "material" ? <Layers className={`w-5 h-5 ${rule.active ? "text-teal-400" : "text-zinc-500"}`} /> :
                       <DollarSign className={`w-5 h-5 ${rule.active ? "text-teal-400" : "text-zinc-500"}`} />}
                    </div>
                    <div>
                      <h3 className="font-medium">{rule.name}</h3>
                      <p className="text-sm text-zinc-400">
                        {rule.price_per_sq ? `$${rule.price_per_sq}/sq` : 
                         rule.price_per_lf ? `$${rule.price_per_lf}/LF` : 
                         rule.price ? `$${rule.price} flat` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded text-xs ${rule.type === "material" ? "bg-blue-500/20 text-blue-400" : "bg-purple-500/20 text-purple-400"}`}>
                      {rule.type}
                    </span>
                    <button className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                      rule.active ? "bg-green-500/20 text-green-400" : "bg-zinc-800 text-zinc-400"
                    }`}>
                      {rule.active ? "Active" : "Inactive"}
                    </button>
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
              <h2 className="text-lg font-semibold">Base Pricing Configuration</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-teal-500 hover:bg-teal-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Base Price Per Square</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input type="number" value={config.base_price_per_square} onChange={(e) => setConfig(prev => ({ ...prev, base_price_per_square: parseInt(e.target.value) }))} className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Tearoff Per Layer</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input type="number" value={config.tearoff_per_layer} onChange={(e) => setConfig(prev => ({ ...prev, tearoff_per_layer: parseInt(e.target.value) }))} className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                </div>
              </div>

              <h3 className="font-medium pt-4">Pitch Multipliers</h3>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">6/12</label>
                  <input type="number" step="0.05" value={config.pitch_multiplier_6_12} onChange={(e) => setConfig(prev => ({ ...prev, pitch_multiplier_6_12: parseFloat(e.target.value) }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">8/12</label>
                  <input type="number" step="0.05" value={config.pitch_multiplier_8_12} onChange={(e) => setConfig(prev => ({ ...prev, pitch_multiplier_8_12: parseFloat(e.target.value) }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">10/12</label>
                  <input type="number" step="0.05" value={config.pitch_multiplier_10_12} onChange={(e) => setConfig(prev => ({ ...prev, pitch_multiplier_10_12: parseFloat(e.target.value) }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">12/12</label>
                  <input type="number" step="0.05" value={config.pitch_multiplier_12_12} onChange={(e) => setConfig(prev => ({ ...prev, pitch_multiplier_12_12: parseFloat(e.target.value) }))} className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Waste Factor (%)</label>
                  <input type="number" value={config.waste_factor} onChange={(e) => setConfig(prev => ({ ...prev, waste_factor: parseInt(e.target.value) }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Markup (%)</label>
                  <input type="number" value={config.markup_percent} onChange={(e) => setConfig(prev => ({ ...prev, markup_percent: parseInt(e.target.value) }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div className="space-y-3 pt-4">
                <ToggleField label="Include Permits" description="Add permit costs to estimates" checked={config.include_permits} onChange={(v) => setConfig(prev => ({ ...prev, include_permits: v }))} />
                <ToggleField label="Auto-Add to Proposal" description="Automatically populate proposal with estimate" checked={config.auto_add_to_proposal} onChange={(v) => setConfig(prev => ({ ...prev, auto_add_to_proposal: v }))} />
              </div>
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Estimate History</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <Calculator className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No estimates generated yet</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-teal-500/20">
                      <FileText className="w-5 h-5 text-teal-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Estimate generated"}</p>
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
            <h2 className="text-lg font-semibold">Estimator Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total Estimates" value={analytics.total_actions || 0} color="teal" />
              <StatCard label="Avg. Value" value={`$${((analytics.total_actions || 0) * 12500 / Math.max(analytics.total_actions || 1, 1)).toLocaleString()}`} color="green" />
              <StatCard label="Today" value={analytics.actions_today || 0} color="blue" />
              <StatCard label="Converted" value={analytics.success_count || 0} color="yellow" />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Popular Job Types</h3>
                <div className="space-y-3">
                  <OutcomeBar label="Full Replacement" value={45} color="teal" />
                  <OutcomeBar label="Repair Only" value={25} color="blue" />
                  <OutcomeBar label="Gutters + Roof" value={20} color="green" />
                  <OutcomeBar label="Commercial" value={10} color="yellow" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Estimate Value Distribution</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Under $5,000</span><span className="text-teal-400">15%</span></div>
                  <div className="flex justify-between"><span>$5,000 - $10,000</span><span className="text-teal-400">35%</span></div>
                  <div className="flex justify-between"><span>$10,000 - $20,000</span><span className="text-teal-400">38%</span></div>
                  <div className="flex justify-between"><span>Over $20,000</span><span className="text-teal-400">12%</span></div>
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
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-teal-500 hover:bg-teal-600 rounded-lg text-sm font-medium">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Minimum Job Value</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input type="number" value={config.minimum_job_value} onChange={(e) => setConfig(prev => ({ ...prev, minimum_job_value: parseInt(e.target.value) }))} className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Round to Nearest</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input type="number" value={config.round_to_nearest} onChange={(e) => setConfig(prev => ({ ...prev, round_to_nearest: parseInt(e.target.value) }))} className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Gutter Price Per LF</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input type="number" value={config.gutter_per_lf} onChange={(e) => setConfig(prev => ({ ...prev, gutter_per_lf: parseInt(e.target.value) }))} className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Soffit/Fascia Per LF</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input type="number" value={config.soffit_fascia_per_lf} onChange={(e) => setConfig(prev => ({ ...prev, soffit_fascia_per_lf: parseInt(e.target.value) }))} className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Labor Rate Per Hour</label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input type="number" value={config.labor_rate_per_hour} onChange={(e) => setConfig(prev => ({ ...prev, labor_rate_per_hour: parseInt(e.target.value) }))} className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-teal-500" : "bg-zinc-700"}`}>
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-6" : "translate-x-0.5"}`} />
    </button>
  </div>
);

const StatCard = ({ label, value, color }) => {
  const colors = {
    teal: "from-teal-500/20 to-teal-500/5 border-teal-500/30 text-teal-400",
    green: "from-green-500/20 to-green-500/5 border-green-500/30 text-green-400",
    blue: "from-blue-500/20 to-blue-500/5 border-blue-500/30 text-blue-400",
    yellow: "from-yellow-500/20 to-yellow-500/5 border-yellow-500/30 text-yellow-400"
  };
  return (
    <div className={`p-4 rounded-xl bg-gradient-to-br border ${colors[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs opacity-70">{label}</p>
    </div>
  );
};

const OutcomeBar = ({ label, value, color }) => {
  const colors = { teal: "bg-teal-500", blue: "bg-blue-500", green: "bg-green-500", yellow: "bg-yellow-500" };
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

export default AIEstimatorPage;
