import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  MessageSquare, Star, MessageCircle, Phone, PhoneCall, Mail,
  Calculator, TrendingUp, FileSearch, Brain, Bot, Settings,
  CheckCircle, XCircle, Activity, ChevronRight, Zap, RefreshCw,
  Loader2, Play, Pause, FileText, Calendar, BarChart3, ShoppingCart
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const agents = [
  { id: "ai-sms-agent", name: "SMS Follow-Up", description: "Automated lead texting", icon: MessageSquare, color: "blue" },
  { id: "ai-review-agent", name: "Review Request", description: "Google review automation", icon: Star, color: "yellow" },
  { id: "ai-chat-widget", name: "Chat Widget", description: "Website lead capture", icon: MessageCircle, color: "cyan" },
  { id: "ai-receptionist", name: "AI Receptionist", description: "Inbound call handling", icon: Phone, color: "green" },
  { id: "ai-cold-caller", name: "Cold Caller", description: "Outbound dialer", icon: PhoneCall, color: "red" },
  { id: "ai-email-nurture", name: "Email Nurture", description: "Drip campaigns", icon: Mail, color: "purple" },
  { id: "ai-estimator", name: "AI Estimator", description: "Instant job quotes", icon: Calculator, color: "teal" },
  { id: "ai-pipeline-coach", name: "Pipeline Coach", description: "Sales coaching AI", icon: TrendingUp, color: "amber" },
  { id: "smart-supplement", name: "Smart Supplement", description: "Insurance supplements", icon: FileSearch, color: "orange" },
  { id: "ai-document-processor", name: "Document Processor", description: "OCR & data extraction", icon: FileText, color: "indigo" },
  { id: "ai-scheduling-agent", name: "Scheduling Agent", description: "Calendar automation", icon: Calendar, color: "emerald" },
  { id: "ai-reporting-agent", name: "Reporting Agent", description: "Automated reports", icon: BarChart3, color: "rose" },
  { id: "ai-material-ordering", name: "Material Ordering", description: "Auto-generate POs", icon: ShoppingCart, color: "sky" },
  { id: "ai-chat", name: "Knowledge Base", description: "Claims & code lookup", icon: Brain, color: "pink" }
];

const colorClasses = {
  blue: { bg: "from-blue-500 to-blue-600", badge: "bg-blue-500/20 text-blue-400", border: "border-blue-500/30" },
  yellow: { bg: "from-yellow-500 to-amber-600", badge: "bg-yellow-500/20 text-yellow-400", border: "border-yellow-500/30" },
  cyan: { bg: "from-cyan-500 to-blue-600", badge: "bg-cyan-500/20 text-cyan-400", border: "border-cyan-500/30" },
  green: { bg: "from-green-500 to-emerald-600", badge: "bg-green-500/20 text-green-400", border: "border-green-500/30" },
  red: { bg: "from-red-500 to-orange-600", badge: "bg-red-500/20 text-red-400", border: "border-red-500/30" },
  purple: { bg: "from-purple-500 to-violet-600", badge: "bg-purple-500/20 text-purple-400", border: "border-purple-500/30" },
  teal: { bg: "from-teal-500 to-cyan-600", badge: "bg-teal-500/20 text-teal-400", border: "border-teal-500/30" },
  amber: { bg: "from-amber-500 to-orange-600", badge: "bg-amber-500/20 text-amber-400", border: "border-amber-500/30" },
  orange: { bg: "from-orange-500 to-red-600", badge: "bg-orange-500/20 text-orange-400", border: "border-orange-500/30" },
  pink: { bg: "from-pink-500 to-rose-600", badge: "bg-pink-500/20 text-pink-400", border: "border-pink-500/30" },
  indigo: { bg: "from-indigo-500 to-purple-600", badge: "bg-indigo-500/20 text-indigo-400", border: "border-indigo-500/30" },
  emerald: { bg: "from-emerald-500 to-teal-600", badge: "bg-emerald-500/20 text-emerald-400", border: "border-emerald-500/30" },
  rose: { bg: "from-rose-500 to-pink-600", badge: "bg-rose-500/20 text-rose-400", border: "border-rose-500/30" },
  sky: { bg: "from-sky-500 to-cyan-600", badge: "bg-sky-500/20 text-sky-400", border: "border-sky-500/30" }
};

const AIAgentsDashboard = ({ onNavigate }) => {
  const [agentStatuses, setAgentStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ active: 0, total: agents.length, actionsToday: 0 });

  useEffect(() => {
    fetchAllStatuses();
  }, []);

  const fetchAllStatuses = async () => {
    setLoading(true);
    const statuses = {};
    let activeCount = 0;
    let totalActions = 0;

    for (const agent of agents) {
      try {
        const res = await axios.get(`${API}/api/ai-agents/${agent.id}/config`);
        const enabled = res.data.config?.enabled ?? res.data?.enabled ?? false;
        statuses[agent.id] = { enabled, actions: res.data.actions_today || 0 };
        if (enabled) activeCount++;
        totalActions += res.data.actions_today || 0;
      } catch {
        statuses[agent.id] = { enabled: false, actions: 0 };
      }
    }

    setAgentStatuses(statuses);
    setStats({ active: activeCount, total: agents.length, actionsToday: totalActions });
    setLoading(false);
  };

  const toggleAgent = async (agentId, currentStatus) => {
    try {
      await axios.post(`${API}/api/ai-agents/${agentId}/config`, { enabled: !currentStatus });
      setAgentStatuses(prev => ({
        ...prev,
        [agentId]: { ...prev[agentId], enabled: !currentStatus }
      }));
      setStats(prev => ({
        ...prev,
        active: !currentStatus ? prev.active + 1 : prev.active - 1
      }));
      toast.success(!currentStatus ? "Agent enabled" : "Agent disabled");
    } catch {
      toast.error("Failed to toggle agent");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white p-6" data-testid="ai-agents-dashboard">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Bot className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">AI Agents</h1>
            <p className="text-sm text-zinc-400">Manage all your AI automation agents</p>
          </div>
        </div>
        <button onClick={fetchAllStatuses} className="p-2 hover:bg-zinc-800 rounded-lg">
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
              <Zap className="w-5 h-5 text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.active}/{stats.total}</p>
              <p className="text-xs text-zinc-400">Agents Active</p>
            </div>
          </div>
        </div>
        <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Activity className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.actionsToday}</p>
              <p className="text-xs text-zinc-400">Actions Today</p>
            </div>
          </div>
        </div>
        <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">98.5%</p>
              <p className="text-xs text-zinc-400">Uptime</p>
            </div>
          </div>
        </div>
      </div>

      {/* Agent Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {agents.map((agent, idx) => {
          const status = agentStatuses[agent.id] || { enabled: false, actions: 0 };
          const colors = colorClasses[agent.color];
          
          return (
            <motion.div
              key={agent.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className={`p-4 bg-zinc-900/50 rounded-xl border ${status.enabled ? colors.border : 'border-zinc-800'} hover:border-zinc-600 transition-all cursor-pointer group`}
              onClick={() => onNavigate(agent.id)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colors.bg} flex items-center justify-center`}>
                  <agent.icon className="w-6 h-6 text-white" />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleAgent(agent.id, status.enabled);
                    }}
                    className={`p-1.5 rounded-lg transition-colors ${
                      status.enabled ? 'bg-green-500/20 text-green-400' : 'bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {status.enabled ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              
              <h3 className="font-semibold mb-1">{agent.name}</h3>
              <p className="text-sm text-zinc-400 mb-3">{agent.description}</p>
              
              <div className="flex items-center justify-between">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  status.enabled ? 'bg-green-500/20 text-green-400' : 'bg-zinc-800 text-zinc-500'
                }`}>
                  {status.enabled ? 'Active' : 'Inactive'}
                </span>
                <div className="flex items-center gap-1 text-zinc-500 group-hover:text-white transition-colors">
                  <span className="text-xs">Configure</span>
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default AIAgentsDashboard;
