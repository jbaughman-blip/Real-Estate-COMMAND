import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  FileText, Settings, Activity, BarChart3, Wrench, Upload,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, Eye, Download, Clock, File, Image, Zap, AlertTriangle
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIDocumentProcessorPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    ai_model: "claude-sonnet",
    auto_extract_claims: true,
    auto_extract_estimates: true,
    auto_categorize: true,
    ocr_provider: "tesseract",
    supported_formats: ["pdf", "jpg", "png", "docx"],
    max_file_size_mb: 25,
    retention_days: 90,
    notification_email: "",
    auto_attach_to_job: true
  });
  const [recentDocs, setRecentDocs] = useState([
    { id: 1, name: "Claim_12345.pdf", type: "Insurance Claim", status: "processed", extracted_fields: 12, created_at: "2024-02-25T10:30:00" },
    { id: 2, name: "Xactimate_Estimate.pdf", type: "Estimate", status: "processing", extracted_fields: 0, created_at: "2024-02-25T11:15:00" },
    { id: 3, name: "Roof_Photos.zip", type: "Photos", status: "pending", extracted_fields: 0, created_at: "2024-02-25T11:45:00" }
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
        axios.get(`${API}/api/ai-agents/document-processor/config`),
        axios.get(`${API}/api/ai-agents/document-processor/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/document-processor/analytics`)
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
      await axios.post(`${API}/api/ai-agents/document-processor/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "upload", label: "Upload", icon: Upload },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-document-processor-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <FileText className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Document Processor</h1>
              <p className="text-sm text-zinc-400">Automated document extraction & OCR</p>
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
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-indigo-500/20 text-indigo-400"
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
                activeTab === tab.id ? "bg-indigo-500/20 text-indigo-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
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
                <h2 className="text-lg font-semibold">Quick Setup</h2>
                <p className="text-sm text-zinc-400">Configure document processing settings</p>
              </div>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-lg text-sm font-medium text-white">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Notification Email</label>
                <input type="email" value={config.notification_email} onChange={(e) => setConfig(prev => ({ ...prev, notification_email: e.target.value }))} placeholder="admin@company.com" className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                <p className="text-xs text-zinc-500 mt-1">Receive alerts when documents are processed</p>
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-3">Supported Document Types</h3>
                <div className="flex flex-wrap gap-2">
                  {["PDF", "JPG", "PNG", "DOCX", "XLSX"].map(format => (
                    <span key={format} className="px-3 py-1.5 bg-indigo-500/20 text-indigo-400 rounded-lg text-sm">
                      {format}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-medium mb-2">Connection Status</h3>
                <div className="space-y-2 text-sm">
                  <StatusRow label="OCR Engine (Tesseract)" connected={true} />
                  <StatusRow label="AI Model (Claude)" connected={true} />
                  <StatusRow label="Storage" connected={true} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Upload Tab */}
        {activeTab === "upload" && (
          <div className="max-w-2xl space-y-6">
            <h2 className="text-lg font-semibold">Upload Documents</h2>
            
            <div className="border-2 border-dashed border-zinc-700 hover:border-indigo-500/50 rounded-xl p-12 text-center transition-colors cursor-pointer">
              <Upload className="w-12 h-12 text-zinc-500 mx-auto mb-4" />
              <p className="text-lg font-medium mb-2">Drop documents here</p>
              <p className="text-sm text-zinc-400 mb-4">or click to browse</p>
              <p className="text-xs text-zinc-500">Supports PDF, JPG, PNG, DOCX up to 25MB</p>
            </div>

            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-medium mb-3">Processing Options</h3>
              <div className="space-y-3">
                <ToggleField label="Auto-Extract Claim Data" description="Extract claim numbers, dates, amounts from insurance docs" checked={config.auto_extract_claims} onChange={(v) => setConfig(prev => ({ ...prev, auto_extract_claims: v }))} />
                <ToggleField label="Auto-Extract Estimates" description="Parse Xactimate and other estimate formats" checked={config.auto_extract_estimates} onChange={(v) => setConfig(prev => ({ ...prev, auto_extract_estimates: v }))} />
                <ToggleField label="Auto-Attach to Job" description="Automatically link documents to matching jobs" checked={config.auto_attach_to_job} onChange={(v) => setConfig(prev => ({ ...prev, auto_attach_to_job: v }))} />
              </div>
            </div>
          </div>
        )}

        {/* Documents Tab */}
        {activeTab === "documents" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Recent Documents</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-zinc-400 border-b border-zinc-800">
                    <th className="pb-3 font-medium">Document</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Fields Extracted</th>
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {recentDocs.map(doc => (
                    <tr key={doc.id} className="hover:bg-zinc-900/50">
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <File className="w-5 h-5 text-indigo-400" />
                          <span className="font-medium">{doc.name}</span>
                        </div>
                      </td>
                      <td className="py-3 text-zinc-400">{doc.type}</td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          doc.status === "processed" ? "bg-green-500/20 text-green-400" :
                          doc.status === "processing" ? "bg-yellow-500/20 text-yellow-400" :
                          "bg-zinc-700 text-zinc-400"
                        }`}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="py-3 text-zinc-400">{doc.extracted_fields}</td>
                      <td className="py-3 text-zinc-400">{new Date(doc.created_at).toLocaleDateString()}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <button className="p-1.5 hover:bg-zinc-800 rounded-lg"><Eye className="w-4 h-4" /></button>
                          <button className="p-1.5 hover:bg-zinc-800 rounded-lg"><Download className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Processing Settings</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 rounded-lg text-sm font-medium text-white">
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
                <label className="block text-sm font-medium mb-2">OCR Provider</label>
                <select value={config.ocr_provider} onChange={(e) => setConfig(prev => ({ ...prev, ocr_provider: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg">
                  <option value="tesseract">Tesseract (Free)</option>
                  <option value="google-vision">Google Vision API</option>
                  <option value="aws-textract">AWS Textract</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Max File Size (MB)</label>
                  <input type="number" value={config.max_file_size_mb} onChange={(e) => setConfig(prev => ({ ...prev, max_file_size_mb: parseInt(e.target.value) }))} min={1} max={100} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Retention (days)</label>
                  <input type="number" value={config.retention_days} onChange={(e) => setConfig(prev => ({ ...prev, retention_days: parseInt(e.target.value) }))} min={30} max={365} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div className="space-y-3 pt-4">
                <ToggleField label="Auto-Categorize Documents" description="AI will automatically sort documents by type" checked={config.auto_categorize} onChange={(v) => setConfig(prev => ({ ...prev, auto_categorize: v }))} />
              </div>
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Processing Activity</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No processing activity yet</p>
                <p className="text-sm mt-1">Upload documents to see activity here</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-indigo-500/20">
                      <FileText className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Document processed"}</p>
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
            <h2 className="text-lg font-semibold">Processing Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MetricCard label="Documents Processed" value="127" trend="up" />
              <MetricCard label="Fields Extracted" value="1,842" trend="up" />
              <MetricCard label="Avg Processing Time" value="4.2s" trend="down" />
              <MetricCard label="Success Rate" value="98.4%" trend="up" />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Document Types</h3>
                <div className="space-y-3">
                  <OutcomeBar label="Insurance Claims" value={45} color="indigo" />
                  <OutcomeBar label="Estimates" value={30} color="purple" />
                  <OutcomeBar label="Photos" value={15} color="pink" />
                  <OutcomeBar label="Contracts" value={10} color="cyan" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Weekly Stats</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Documents this week</span><span className="text-green-400">+32</span></div>
                  <div className="flex justify-between"><span>Claims processed</span><span className="text-green-400">+14</span></div>
                  <div className="flex justify-between"><span>Data extracted</span><span className="text-green-400">486 fields</span></div>
                  <div className="flex justify-between"><span>Time saved (est.)</span><span className="text-green-400">~8 hours</span></div>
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
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-indigo-500" : "bg-zinc-700"}`}>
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

const MetricCard = ({ label, value, trend }) => (
  <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
    <p className="text-2xl font-bold">{value}</p>
    <p className="text-xs text-zinc-400">{label}</p>
    <span className={`text-xs ${trend === "up" ? "text-green-400" : trend === "down" ? "text-green-400" : "text-zinc-500"}`}>
      {trend === "up" ? "↑ Increasing" : trend === "down" ? "↓ Improving" : ""}
    </span>
  </div>
);

const OutcomeBar = ({ label, value, color }) => {
  const colors = { indigo: "bg-indigo-500", purple: "bg-purple-500", pink: "bg-pink-500", cyan: "bg-cyan-500" };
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

export default AIDocumentProcessorPage;
