import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  Star, Send, Clock, CheckCircle, XCircle, Settings, RefreshCw,
  TrendingUp, Users, MessageSquare, Mail, Phone, Loader2,
  ExternalLink, Eye, ChevronRight, Sparkles, Calendar, Check,
  AlertCircle, Link2, Copy
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIReviewAgentPage = () => {
  const [status, setStatus] = useState(null);
  const [eligibleJobs, setEligibleJobs] = useState([]);
  const [reviewRequests, setReviewRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState({});
  const [showSettings, setShowSettings] = useState(false);
  const [previewModal, setPreviewModal] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewMessage, setPreviewMessage] = useState("");
  const [selectedJobs, setSelectedJobs] = useState([]);
  const [activeTab, setActiveTab] = useState("eligible"); // "eligible" | "sent" | "analytics"
  const [config, setConfig] = useState({
    enabled: true,
    auto_request_enabled: true,
    delay_days: 2,
    follow_up_days: 3,
    max_requests_per_job: 3,
    send_via_sms: true,
    send_via_email: true,
    google_review_url: "",
    company_name: "Firestone Roofing and Restoration"
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [statusRes, eligibleRes, requestsRes] = await Promise.all([
        axios.get(`${API}/api/ai-review/status`),
        axios.get(`${API}/api/ai-review/eligible-jobs`),
        axios.get(`${API}/api/ai-review/requests`)
      ]);
      
      setStatus(statusRes.data);
      setEligibleJobs(eligibleRes.data.jobs || []);
      setReviewRequests(requestsRes.data.requests || []);
      
      if (statusRes.data.config) {
        setConfig(statusRes.data.config);
      }
    } catch (e) {
      console.error("Failed to fetch review agent data:", e);
      toast.error("Failed to load data");
    }
    setLoading(false);
  };

  const sendReviewRequest = async (contactId, channel = "both") => {
    setSending(prev => ({ ...prev, [contactId]: true }));
    try {
      await axios.post(`${API}/api/ai-review/send`, {
        contact_id: contactId,
        channel
      });
      toast.success("Review request sent!");
      fetchData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to send request");
    }
    setSending(prev => ({ ...prev, [contactId]: false }));
  };

  const sendBulkRequests = async () => {
    if (selectedJobs.length === 0) {
      toast.error("Select at least one job");
      return;
    }
    
    setSending(prev => ({ ...prev, bulk: true }));
    try {
      const res = await axios.post(`${API}/api/ai-review/send-bulk`, selectedJobs);
      toast.success(`Sent ${res.data.total_sent} review requests`);
      setSelectedJobs([]);
      fetchData();
    } catch (e) {
      toast.error("Failed to send bulk requests");
    }
    setSending(prev => ({ ...prev, bulk: false }));
  };

  const fetchPreviewMessage = async (contactId, channel = "sms") => {
    setPreviewModal(contactId);
    setPreviewLoading(true);
    try {
      const res = await axios.get(`${API}/api/ai-review/preview-message?contact_id=${contactId}&channel=${channel}`);
      setPreviewMessage(res.data.message);
    } catch (e) {
      setPreviewMessage("Failed to generate preview");
    }
    setPreviewLoading(false);
  };

  const markAsReviewed = async (contactId) => {
    try {
      await axios.post(`${API}/api/ai-review/requests/${contactId}/mark-reviewed`);
      toast.success("Marked as reviewed!");
      fetchData();
    } catch (e) {
      toast.error("Failed to update status");
    }
  };

  const saveConfig = async () => {
    try {
      await axios.post(`${API}/api/ai-review/config`, config);
      toast.success("Settings saved!");
      setShowSettings(false);
      fetchData();
    } catch (e) {
      toast.error("Failed to save settings");
    }
  };

  const toggleJobSelection = (jobId) => {
    setSelectedJobs(prev => 
      prev.includes(jobId) 
        ? prev.filter(id => id !== jobId)
        : [...prev, jobId]
    );
  };

  const selectAllJobs = () => {
    if (selectedJobs.length === eligibleJobs.length) {
      setSelectedJobs([]);
    } else {
      setSelectedJobs(eligibleJobs.map(j => j.id));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-yellow-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-review-agent-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500 to-amber-600 flex items-center justify-center">
              <Star className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Review Request Agent</h1>
              <p className="text-sm text-zinc-400">Automatically request Google reviews after job completion</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              status?.ready ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"
            }`}>
              {status?.ready ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              {status?.ready ? "Active" : "Setup Required"}
            </div>
            
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
              data-testid="settings-btn"
            >
              <Settings className="w-5 h-5" />
            </button>
            
            <button
              onClick={fetchData}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
              data-testid="refresh-btn"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="px-6 py-4 border-b border-zinc-800">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard 
            icon={Send} 
            label="Requests This Month" 
            value={status?.stats?.requests_this_month || 0}
            color="yellow"
          />
          <StatCard 
            icon={Star} 
            label="Reviews Received" 
            value={status?.stats?.reviews_received || 0}
            color="green"
          />
          <StatCard 
            icon={TrendingUp} 
            label="Response Rate" 
            value={`${status?.stats?.response_rate || 0}%`}
            color="blue"
          />
          <StatCard 
            icon={Users} 
            label="Eligible Jobs" 
            value={status?.stats?.eligible_jobs || 0}
            color="orange"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 py-3 border-b border-zinc-800">
        <div className="flex gap-2">
          {[
            { id: "eligible", label: "Eligible Jobs", count: eligibleJobs.length },
            { id: "sent", label: "Sent Requests", count: reviewRequests.length },
            { id: "analytics", label: "Analytics" }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id 
                  ? "bg-yellow-500/20 text-yellow-400" 
                  : "text-zinc-400 hover:text-white hover:bg-zinc-800"
              }`}
              data-testid={`tab-${tab.id}`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-2 px-2 py-0.5 bg-zinc-700 rounded-full text-xs">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Eligible Jobs Tab */}
        {activeTab === "eligible" && (
          <div>
            {/* Bulk Actions */}
            {eligibleJobs.length > 0 && (
              <div className="flex items-center justify-between mb-4 p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <div className="flex items-center gap-3">
                  <button
                    onClick={selectAllJobs}
                    className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm"
                  >
                    <Check className={`w-4 h-4 ${selectedJobs.length === eligibleJobs.length ? "text-yellow-400" : ""}`} />
                    {selectedJobs.length === eligibleJobs.length ? "Deselect All" : "Select All"}
                  </button>
                  {selectedJobs.length > 0 && (
                    <span className="text-sm text-zinc-400">
                      {selectedJobs.length} selected
                    </span>
                  )}
                </div>
                
                {selectedJobs.length > 0 && (
                  <button
                    onClick={sendBulkRequests}
                    disabled={sending.bulk}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-black font-semibold rounded-lg disabled:opacity-50"
                    data-testid="send-bulk-btn"
                  >
                    {sending.bulk ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    Send to Selected
                  </button>
                )}
              </div>
            )}

            {/* Jobs List */}
            {eligibleJobs.length === 0 ? (
              <EmptyState 
                icon={Star}
                title="No eligible jobs"
                description="Jobs marked as complete will appear here after the configured delay period."
              />
            ) : (
              <div className="space-y-3">
                {eligibleJobs.map(job => (
                  <JobCard 
                    key={job.id}
                    job={job}
                    selected={selectedJobs.includes(job.id)}
                    onSelect={() => toggleJobSelection(job.id)}
                    onSend={(channel) => sendReviewRequest(job.id, channel)}
                    onPreview={(channel) => fetchPreviewMessage(job.id, channel)}
                    sending={sending[job.id]}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sent Requests Tab */}
        {activeTab === "sent" && (
          <div>
            {reviewRequests.length === 0 ? (
              <EmptyState 
                icon={Send}
                title="No requests sent yet"
                description="Review requests you send will appear here."
              />
            ) : (
              <div className="space-y-3">
                {reviewRequests.map(req => (
                  <RequestCard 
                    key={req.contact_id}
                    request={req}
                    onMarkReviewed={() => markAsReviewed(req.contact_id)}
                    onFollowUp={() => sendReviewRequest(req.contact_id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === "analytics" && (
          <AnalyticsView stats={status?.stats} />
        )}
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <SettingsModal 
            config={config}
            setConfig={setConfig}
            onSave={saveConfig}
            onClose={() => setShowSettings(false)}
            status={status}
          />
        )}
      </AnimatePresence>

      {/* Preview Modal */}
      <AnimatePresence>
        {previewModal && (
          <PreviewModal 
            message={previewMessage}
            loading={previewLoading}
            onClose={() => {
              setPreviewModal(null);
              setPreviewMessage("");
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

// Stat Card Component
const StatCard = ({ icon: Icon, label, value, color }) => {
  const colorClasses = {
    yellow: "from-yellow-500/20 to-yellow-500/5 text-yellow-400 border-yellow-500/30",
    green: "from-green-500/20 to-green-500/5 text-green-400 border-green-500/30",
    blue: "from-blue-500/20 to-blue-500/5 text-blue-400 border-blue-500/30",
    orange: "from-orange-500/20 to-orange-500/5 text-orange-400 border-orange-500/30"
  };
  
  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} border rounded-xl p-4`}>
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5" />
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs opacity-70">{label}</p>
        </div>
      </div>
    </div>
  );
};

// Job Card Component
const JobCard = ({ job, selected, onSelect, onSend, onPreview, sending }) => (
  <div 
    className={`p-4 rounded-xl border transition-all ${
      selected 
        ? "bg-yellow-500/10 border-yellow-500/30" 
        : "bg-zinc-900/50 border-zinc-800 hover:border-zinc-700"
    }`}
    data-testid={`job-card-${job.id}`}
  >
    <div className="flex items-start gap-4">
      <button
        onClick={onSelect}
        className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors ${
          selected 
            ? "bg-yellow-500 border-yellow-500" 
            : "border-zinc-600 hover:border-yellow-500"
        }`}
      >
        {selected && <Check className="w-4 h-4 text-black" />}
      </button>
      
      <div className="flex-1">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold">{job.name}</h3>
          <span className="text-xs text-zinc-500">
            {job.status || "Completed"}
          </span>
        </div>
        
        <div className="grid grid-cols-2 gap-4 text-sm text-zinc-400 mb-3">
          {job.phone && (
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4" />
              {job.phone}
            </div>
          )}
          {job.email && (
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4" />
              <span className="truncate">{job.email}</span>
            </div>
          )}
          {job.address && (
            <div className="flex items-center gap-2 col-span-2">
              <span className="truncate">{job.address}</span>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => onPreview("sms")}
            className="flex items-center gap-1 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm"
          >
            <Eye className="w-4 h-4" />
            Preview
          </button>
          
          <button
            onClick={() => onSend("sms")}
            disabled={sending || !job.phone}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-sm disabled:opacity-50"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />}
            SMS
          </button>
          
          <button
            onClick={() => onSend("email")}
            disabled={sending || !job.email}
            className="flex items-center gap-1 px-3 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 rounded-lg text-sm disabled:opacity-50"
          >
            <Mail className="w-4 h-4" />
            Email
          </button>
          
          <button
            onClick={() => onSend("both")}
            disabled={sending || (!job.phone && !job.email)}
            className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-black font-medium rounded-lg text-sm disabled:opacity-50"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Both
          </button>
        </div>
      </div>
    </div>
  </div>
);

// Request Card Component
const RequestCard = ({ request, onMarkReviewed, onFollowUp }) => {
  const statusColors = {
    pending: "bg-yellow-500/20 text-yellow-400",
    reviewed: "bg-green-500/20 text-green-400",
    no_response: "bg-zinc-500/20 text-zinc-400"
  };
  
  return (
    <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-semibold">{request.contact_name || "Unknown"}</h3>
          <p className="text-sm text-zinc-400">{request.phone || request.email}</p>
        </div>
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[request.status]}`}>
          {request.status === "reviewed" ? "Reviewed" : request.status === "pending" ? "Pending" : "No Response"}
        </span>
      </div>
      
      <div className="flex items-center gap-4 text-sm text-zinc-500 mb-3">
        <div className="flex items-center gap-1">
          <Clock className="w-4 h-4" />
          Sent: {new Date(request.created_at).toLocaleDateString()}
        </div>
        <div className="flex items-center gap-1">
          <Send className="w-4 h-4" />
          Requests: {request.request_count || 1}
        </div>
        {request.channel && (
          <div className="flex items-center gap-1">
            {request.channel === "sms" ? <MessageSquare className="w-4 h-4" /> : 
             request.channel === "email" ? <Mail className="w-4 h-4" /> :
             <><MessageSquare className="w-4 h-4" /><Mail className="w-4 h-4" /></>}
            {request.channel}
          </div>
        )}
      </div>
      
      <div className="flex items-center gap-2">
        {request.status !== "reviewed" && (
          <>
            <button
              onClick={onMarkReviewed}
              className="flex items-center gap-1 px-3 py-1.5 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg text-sm"
            >
              <CheckCircle className="w-4 h-4" />
              Mark Reviewed
            </button>
            <button
              onClick={onFollowUp}
              className="flex items-center gap-1 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              Send Follow-up
            </button>
          </>
        )}
        {request.status === "reviewed" && (
          <span className="flex items-center gap-1 text-green-400 text-sm">
            <Star className="w-4 h-4" />
            Customer left a review!
          </span>
        )}
      </div>
    </div>
  );
};

// Analytics View Component
const AnalyticsView = ({ stats }) => (
  <div className="space-y-6">
    <div className="grid md:grid-cols-3 gap-4">
      <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
        <h3 className="text-zinc-400 text-sm mb-2">Total Requests Sent</h3>
        <p className="text-4xl font-bold text-yellow-400">{stats?.total_requests || 0}</p>
      </div>
      <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
        <h3 className="text-zinc-400 text-sm mb-2">Reviews Received</h3>
        <p className="text-4xl font-bold text-green-400">{stats?.reviews_received || 0}</p>
      </div>
      <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
        <h3 className="text-zinc-400 text-sm mb-2">Response Rate</h3>
        <p className="text-4xl font-bold text-blue-400">{stats?.response_rate || 0}%</p>
      </div>
    </div>
    
    <div className="p-6 rounded-xl bg-zinc-900/50 border border-zinc-800">
      <h3 className="font-semibold mb-4">Performance Tips</h3>
      <div className="space-y-3 text-sm text-zinc-400">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-yellow-500 shrink-0 mt-0.5" />
          <p>Industry average response rate for review requests is 5-15%. AI-personalized messages typically perform 2-3x better.</p>
        </div>
        <div className="flex items-start gap-3">
          <Clock className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
          <p>Best time to request reviews: 2-3 days after job completion when satisfaction is highest.</p>
        </div>
        <div className="flex items-start gap-3">
          <Send className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
          <p>Sending via both SMS and email increases response rates by up to 40%.</p>
        </div>
      </div>
    </div>
  </div>
);

// Settings Modal Component
const SettingsModal = ({ config, setConfig, onSave, onClose, status }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
    onClick={onClose}
  >
    <motion.div
      initial={{ scale: 0.95 }}
      animate={{ scale: 1 }}
      exit={{ scale: 0.95 }}
      onClick={(e) => e.stopPropagation()}
      className="bg-zinc-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
    >
      <div className="p-6 border-b border-zinc-800">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Settings className="w-5 h-5 text-yellow-500" />
          Review Agent Settings
        </h2>
      </div>
      
      <div className="p-6 space-y-6">
        {/* Google Review URL */}
        <div>
          <label className="block font-medium mb-2">Google Review URL</label>
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="url"
                value={config.google_review_url}
                onChange={(e) => setConfig({ ...config, google_review_url: e.target.value })}
                placeholder="https://g.page/r/..."
                className="w-full pl-10 pr-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-yellow-500"
              />
            </div>
          </div>
          <p className="text-xs text-zinc-500 mt-1">Your Google Business Profile short review link</p>
        </div>

        {/* Toggles */}
        <div className="space-y-4">
          <Toggle
            label="Agent Enabled"
            description="Turn the review agent on/off"
            checked={config.enabled}
            onChange={(v) => setConfig({ ...config, enabled: v })}
          />
          
          <Toggle
            label="Auto-Request Reviews"
            description="Automatically send requests when jobs complete"
            checked={config.auto_request_enabled}
            onChange={(v) => setConfig({ ...config, auto_request_enabled: v })}
          />
          
          <Toggle
            label="Send via SMS"
            description="Send review requests via text message"
            checked={config.send_via_sms}
            onChange={(v) => setConfig({ ...config, send_via_sms: v })}
          />
          
          <Toggle
            label="Send via Email"
            description="Send review requests via email"
            checked={config.send_via_email}
            onChange={(v) => setConfig({ ...config, send_via_email: v })}
          />
        </div>

        {/* Timing Settings */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-2">Delay After Completion</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={config.delay_days}
                onChange={(e) => setConfig({ ...config, delay_days: parseInt(e.target.value) })}
                min="0"
                max="14"
                className="w-20 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
              />
              <span className="text-zinc-400">days</span>
            </div>
          </div>
          
          <div>
            <label className="block font-medium mb-2">Follow-up After</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={config.follow_up_days}
                onChange={(e) => setConfig({ ...config, follow_up_days: parseInt(e.target.value) })}
                min="1"
                max="14"
                className="w-20 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
              />
              <span className="text-zinc-400">days</span>
            </div>
          </div>
        </div>

        <div>
          <label className="block font-medium mb-2">Max Requests Per Job</label>
          <input
            type="number"
            value={config.max_requests_per_job}
            onChange={(e) => setConfig({ ...config, max_requests_per_job: parseInt(e.target.value) })}
            min="1"
            max="5"
            className="w-20 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
          />
        </div>

        {/* Integration Status */}
        <div className="p-4 bg-zinc-800 rounded-lg">
          <h3 className="font-medium mb-3">Integration Status</h3>
          <div className="space-y-2 text-sm">
            <StatusRow label="Twilio SMS" connected={status?.twilio_configured} />
            <StatusRow label="AI (Claude)" connected={status?.ai_configured} />
            <StatusRow label="Google Review URL" connected={!!config.google_review_url} />
          </div>
        </div>
      </div>
      
      <div className="p-6 border-t border-zinc-800 flex gap-3">
        <button
          onClick={onClose}
          className="flex-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
        >
          Cancel
        </button>
        <button
          onClick={onSave}
          className="flex-1 px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-black font-semibold rounded-lg"
        >
          Save Settings
        </button>
      </div>
    </motion.div>
  </motion.div>
);

// Preview Modal Component
const PreviewModal = ({ message, loading, onClose }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
    onClick={onClose}
  >
    <motion.div
      initial={{ scale: 0.95 }}
      animate={{ scale: 1 }}
      exit={{ scale: 0.95 }}
      onClick={(e) => e.stopPropagation()}
      className="bg-zinc-900 rounded-2xl w-full max-w-md p-6"
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="font-semibold">AI-Generated Message</h3>
          <p className="text-sm text-zinc-400">Preview of personalized review request</p>
        </div>
      </div>
      
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-yellow-500" />
        </div>
      ) : (
        <div className="p-4 bg-zinc-800 rounded-xl border border-zinc-700">
          <p className="text-sm whitespace-pre-wrap">{message}</p>
        </div>
      )}
      
      <button
        onClick={onClose}
        className="w-full mt-4 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
      >
        Close
      </button>
    </motion.div>
  </motion.div>
);

// Toggle Component
const Toggle = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between">
    <div>
      <p className="font-medium">{label}</p>
      <p className="text-sm text-zinc-400">{description}</p>
    </div>
    <button
      onClick={() => onChange(!checked)}
      className={`w-12 h-6 rounded-full transition-colors ${
        checked ? "bg-yellow-500" : "bg-zinc-700"
      }`}
    >
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
        checked ? "translate-x-6" : "translate-x-0.5"
      }`} />
    </button>
  </div>
);

// Status Row Component
const StatusRow = ({ label, connected }) => (
  <div className="flex items-center justify-between">
    <span>{label}</span>
    <span className={connected ? "text-green-400" : "text-red-400"}>
      {connected ? "Connected" : "Not configured"}
    </span>
  </div>
);

// Empty State Component
const EmptyState = ({ icon: Icon, title, description }) => (
  <div className="text-center py-12">
    <Icon className="w-16 h-16 mx-auto mb-4 text-zinc-600" />
    <h3 className="text-lg font-medium text-zinc-400 mb-2">{title}</h3>
    <p className="text-sm text-zinc-500">{description}</p>
  </div>
);

export default AIReviewAgentPage;
