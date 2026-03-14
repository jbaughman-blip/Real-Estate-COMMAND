import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  MessageSquare, Send, Bot, User, Phone, Clock, CheckCircle, XCircle,
  Settings, Play, Pause, RefreshCw, TrendingUp, Users, Calendar,
  Zap, ChevronRight, ArrowLeft, Loader2, MessageCircle, Sparkles
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AISMSAgentPage = () => {
  const [status, setStatus] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [conversationMessages, setConversationMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState({
    enabled: true,
    auto_followup_enabled: true,
    followup_delay_minutes: 5,
    max_messages_per_lead: 10,
    business_hours_only: true,
    business_start_hour: 9,
    business_end_hour: 18
  });
  
  const messagesEndRef = useRef(null);

  // Fetch status and conversations
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [statusRes, convoRes] = await Promise.all([
        axios.get(`${API}/api/ai-sms/status`),
        axios.get(`${API}/api/ai-sms/conversations`)
      ]);
      setStatus(statusRes.data);
      setConversations(convoRes.data.conversations || []);
      if (statusRes.data.config) {
        setConfig(statusRes.data.config);
      }
    } catch (e) {
      console.error("Failed to fetch AI SMS data:", e);
    }
    setLoading(false);
  };

  const fetchConversation = async (contactId) => {
    try {
      const res = await axios.get(`${API}/api/ai-sms/conversations/${contactId}`);
      setSelectedConversation(res.data);
      setConversationMessages(res.data.messages || []);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e) {
      toast.error("Failed to load conversation");
    }
  };

  const sendMessage = async (useAI = false) => {
    if (!selectedConversation && !useAI) return;
    if (!newMessage.trim() && !useAI) return;
    
    setSending(true);
    try {
      const contactId = selectedConversation?.contact?.id;
      
      if (useAI) {
        // Send AI-generated message
        await axios.post(`${API}/api/ai-sms/send`, {
          contact_id: contactId
        });
        toast.success("AI message sent!");
      } else {
        // Send manual message
        await axios.post(`${API}/api/ai-sms/conversations/${contactId}/manual`, {
          contact_id: contactId,
          message: newMessage
        });
        toast.success("Message sent!");
      }
      
      setNewMessage("");
      fetchConversation(contactId);
      fetchData();
    } catch (e) {
      toast.error("Failed to send message");
    }
    setSending(false);
  };

  const togglePause = async (contactId, currentStatus) => {
    try {
      const endpoint = currentStatus === "paused" ? "resume" : "pause";
      await axios.post(`${API}/api/ai-sms/conversations/${contactId}/${endpoint}`);
      toast.success(currentStatus === "paused" ? "AI resumed" : "AI paused");
      fetchData();
      if (selectedConversation?.contact?.id === contactId) {
        fetchConversation(contactId);
      }
    } catch (e) {
      toast.error("Failed to update conversation");
    }
  };

  const saveConfig = async () => {
    try {
      await axios.post(`${API}/api/ai-sms/config`, config);
      toast.success("Configuration saved!");
      setShowSettings(false);
    } catch (e) {
      toast.error("Failed to save configuration");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI SMS Follow-Up Agent</h1>
              <p className="text-sm text-zinc-400">Automated conversational lead follow-ups</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Status Badge */}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              status?.ready ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"
            }`}>
              {status?.ready ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {status?.ready ? "Active" : "Setup Required"}
            </div>
            
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
            
            <button
              onClick={fetchData}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="px-6 py-4 border-b border-zinc-800">
        <div className="grid grid-cols-4 gap-4">
          <StatCard 
            icon={MessageSquare} 
            label="Messages Today" 
            value={status?.stats?.messages_sent_today || 0}
            color="cyan"
          />
          <StatCard 
            icon={Users} 
            label="Active Conversations" 
            value={status?.stats?.conversations_active || 0}
            color="blue"
          />
          <StatCard 
            icon={Calendar} 
            label="Appointments Booked" 
            value={status?.stats?.appointments_booked_today || 0}
            color="green"
          />
          <StatCard 
            icon={TrendingUp} 
            label="Total Conversations" 
            value={status?.stats?.total_conversations || 0}
            color="orange"
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="flex" style={{ height: "calc(100vh - 200px)" }}>
        {/* Conversations List */}
        <div className="w-1/3 border-r border-zinc-800 overflow-y-auto">
          <div className="p-4 border-b border-zinc-800">
            <h2 className="font-semibold text-zinc-400 text-sm uppercase tracking-wide">Conversations</h2>
          </div>
          
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-zinc-500">
              <MessageCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No conversations yet</p>
              <p className="text-sm mt-1">New leads will appear here</p>
            </div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.contact_id}
                onClick={() => fetchConversation(conv.contact_id)}
                className={`p-4 border-b border-zinc-800 cursor-pointer hover:bg-zinc-800/50 transition-colors ${
                  selectedConversation?.contact?.id === conv.contact_id ? "bg-zinc-800" : ""
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium">{conv.contact_name || "Unknown"}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    conv.status === "active" ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"
                  }`}>
                    {conv.status === "active" ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="text-sm text-zinc-400 truncate">{conv.last_message || "No messages yet"}</p>
                <div className="flex items-center gap-2 mt-2 text-xs text-zinc-500">
                  <Phone className="w-3 h-3" />
                  {conv.phone}
                  <span className="ml-auto">
                    {new Date(conv.updated_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Conversation View */}
        <div className="flex-1 flex flex-col">
          {selectedConversation ? (
            <>
              {/* Conversation Header */}
              <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelectedConversation(null)}
                    className="p-1 hover:bg-zinc-800 rounded lg:hidden"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div className="w-10 h-10 rounded-full bg-zinc-700 flex items-center justify-center">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{selectedConversation.contact?.name || "Unknown"}</h3>
                    <p className="text-sm text-zinc-400">{selectedConversation.contact?.phone}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => togglePause(
                      selectedConversation.contact?.id,
                      selectedConversation.conversation?.status
                    )}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm ${
                      selectedConversation.conversation?.status === "paused"
                        ? "bg-green-500/20 text-green-400 hover:bg-green-500/30"
                        : "bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30"
                    }`}
                  >
                    {selectedConversation.conversation?.status === "paused" ? (
                      <>
                        <Play className="w-4 h-4" /> Resume AI
                      </>
                    ) : (
                      <>
                        <Pause className="w-4 h-4" /> Pause AI
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {conversationMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === "assistant" ? "justify-end" : "justify-start"}`}
                  >
                    <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                      msg.role === "assistant"
                        ? "bg-gradient-to-r from-cyan-500 to-blue-500 text-white"
                        : "bg-zinc-800 text-white"
                    }`}>
                      <p className="text-sm">{msg.content}</p>
                      <p className="text-xs opacity-70 mt-1">
                        {new Date(msg.created_at).toLocaleTimeString()}
                        {msg.role === "assistant" && (
                          <span className="ml-2">
                            {msg.manual ? "Manual" : "AI"}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              <div className="p-4 border-t border-zinc-800">
                <div className="flex gap-2">
                  <button
                    onClick={() => sendMessage(true)}
                    disabled={sending}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-violet-500 text-white rounded-lg hover:opacity-90 disabled:opacity-50"
                    title="Send AI-generated message"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    AI Reply
                  </button>
                  <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && sendMessage(false)}
                    placeholder="Type a manual message..."
                    className="flex-1 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    onClick={() => sendMessage(false)}
                    disabled={!newMessage.trim() || sending}
                    className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-zinc-500">
              <div className="text-center">
                <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium">Select a conversation</h3>
                <p className="text-sm mt-1">Choose a conversation from the list to view messages</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
            onClick={() => setShowSettings(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-zinc-900 rounded-2xl w-full max-w-lg p-6"
            >
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Settings className="w-5 h-5 text-cyan-500" />
                AI SMS Agent Settings
              </h2>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Agent Enabled</p>
                    <p className="text-sm text-zinc-400">Turn the AI agent on/off</p>
                  </div>
                  <button
                    onClick={() => setConfig({ ...config, enabled: !config.enabled })}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      config.enabled ? "bg-cyan-500" : "bg-zinc-700"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      config.enabled ? "translate-x-6" : "translate-x-0.5"
                    }`} />
                  </button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Auto Follow-up</p>
                    <p className="text-sm text-zinc-400">Automatically message new leads</p>
                  </div>
                  <button
                    onClick={() => setConfig({ ...config, auto_followup_enabled: !config.auto_followup_enabled })}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      config.auto_followup_enabled ? "bg-cyan-500" : "bg-zinc-700"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      config.auto_followup_enabled ? "translate-x-6" : "translate-x-0.5"
                    }`} />
                  </button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Business Hours Only</p>
                    <p className="text-sm text-zinc-400">Only send during business hours</p>
                  </div>
                  <button
                    onClick={() => setConfig({ ...config, business_hours_only: !config.business_hours_only })}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      config.business_hours_only ? "bg-cyan-500" : "bg-zinc-700"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      config.business_hours_only ? "translate-x-6" : "translate-x-0.5"
                    }`} />
                  </button>
                </div>
                
                <div>
                  <label className="block font-medium mb-2">Follow-up Delay (minutes)</label>
                  <input
                    type="number"
                    value={config.followup_delay_minutes}
                    onChange={(e) => setConfig({ ...config, followup_delay_minutes: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
                    min="1"
                    max="60"
                  />
                </div>
                
                <div>
                  <label className="block font-medium mb-2">Max Messages Per Lead</label>
                  <input
                    type="number"
                    value={config.max_messages_per_lead}
                    onChange={(e) => setConfig({ ...config, max_messages_per_lead: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg"
                    min="1"
                    max="50"
                  />
                </div>
                
                {/* API Status */}
                <div className="p-4 bg-zinc-800 rounded-lg mt-4">
                  <h3 className="font-medium mb-2">Integration Status</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span>Twilio SMS</span>
                      <span className={status?.twilio_configured ? "text-green-400" : "text-red-400"}>
                        {status?.twilio_configured ? "Connected" : "Not configured"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>AI (Claude)</span>
                      <span className={status?.ai_configured ? "text-green-400" : "text-red-400"}>
                        {status?.ai_configured ? "Connected" : "Not configured"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowSettings(false)}
                  className="flex-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={saveConfig}
                  className="flex-1 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg"
                >
                  Save Settings
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Stat Card Component
const StatCard = ({ icon: Icon, label, value, color }) => {
  const colorClasses = {
    cyan: "from-cyan-500/20 to-cyan-500/5 text-cyan-400 border-cyan-500/30",
    blue: "from-blue-500/20 to-blue-500/5 text-blue-400 border-blue-500/30",
    green: "from-green-500/20 to-green-500/5 text-green-400 border-green-500/30",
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

export default AISMSAgentPage;
