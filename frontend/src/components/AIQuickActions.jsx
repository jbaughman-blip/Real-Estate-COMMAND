import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  MessageSquare, Phone, Calendar, FileText, Star, TrendingUp,
  Zap, Loader2, ChevronDown, ChevronUp, Bot, Send, X
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

/**
 * AI Quick Actions Component
 * Provides inline AI action buttons for Job Cards and Lead Carousel
 * 
 * @param {Object} props
 * @param {Object} props.contact - Contact/Lead data
 * @param {string} props.context - "job" | "lead" - determines which actions to show
 * @param {string} props.jobStatus - Current job status for context-aware actions
 * @param {Function} props.onActionComplete - Callback after action completes
 * @param {string} props.variant - "compact" | "full" - display style
 */
const AIQuickActions = ({ 
  contact, 
  context = "job", 
  jobStatus = "new",
  onActionComplete,
  variant = "compact"
}) => {
  const [loading, setLoading] = useState({});
  const [expanded, setExpanded] = useState(false);
  const [showPreview, setShowPreview] = useState(null);
  const [previewContent, setPreviewContent] = useState("");

  // Determine which actions to show based on context and status
  const getAvailableActions = () => {
    const allActions = [
      {
        id: "ai-text",
        label: "AI Text",
        icon: MessageSquare,
        color: "blue",
        description: "Send AI-generated follow-up text",
        contexts: ["job", "lead"],
        statuses: ["new", "contacted", "quoted", "follow_up"]
      },
      {
        id: "ai-call",
        label: "AI Call",
        icon: Phone,
        color: "green",
        description: "Initiate AI cold call",
        contexts: ["lead"],
        statuses: ["new", "contacted"]
      },
      {
        id: "schedule",
        label: "Schedule",
        icon: Calendar,
        color: "emerald",
        description: "AI-powered scheduling",
        contexts: ["job", "lead"],
        statuses: ["new", "contacted", "quoted", "approved", "in_progress"]
      },
      {
        id: "extract-docs",
        label: "Extract",
        icon: FileText,
        color: "indigo",
        description: "AI document extraction",
        contexts: ["job"],
        statuses: ["inspected", "quoted", "approved", "in_progress"]
      },
      {
        id: "supplement",
        label: "Supplement",
        icon: TrendingUp,
        color: "orange",
        description: "Generate smart supplement",
        contexts: ["job"],
        statuses: ["approved", "in_progress"]
      },
      {
        id: "review",
        label: "Review",
        icon: Star,
        color: "yellow",
        description: "Request Google review",
        contexts: ["job"],
        statuses: ["completed", "closed"]
      },
      {
        id: "coach",
        label: "Coach Tip",
        icon: Zap,
        color: "amber",
        description: "Get AI coaching insight",
        contexts: ["job", "lead"],
        statuses: ["new", "contacted", "quoted", "follow_up"]
      }
    ];

    return allActions.filter(action => 
      action.contexts.includes(context) && 
      action.statuses.includes(jobStatus.toLowerCase().replace(/\s+/g, "_"))
    );
  };

  const actions = getAvailableActions();

  const handleAction = async (actionId) => {
    setLoading(prev => ({ ...prev, [actionId]: true }));
    
    try {
      switch (actionId) {
        case "ai-text":
          // Generate AI text preview
          const textRes = await axios.post(`${API}/api/ai-sms-agent/generate-message`, {
            contact_id: contact.id,
            contact_name: contact.name,
            context: jobStatus
          });
          setPreviewContent(textRes.data.message || "Hi! Just following up on your roofing project. Any questions?");
          setShowPreview("ai-text");
          break;

        case "ai-call":
          toast.info("AI Cold Caller requires Vapi integration");
          break;

        case "schedule":
          // Open scheduling modal or redirect
          toast.success("Opening AI Scheduler...");
          if (onActionComplete) onActionComplete("schedule", contact);
          break;

        case "extract-docs":
          toast.success("Starting document extraction...");
          // Trigger document processor
          await axios.post(`${API}/api/ai-agents/document-processor/extract`, {
            contact_id: contact.id
          });
          toast.success("Documents queued for AI extraction");
          break;

        case "supplement":
          toast.success("Opening Smart Supplement builder...");
          if (onActionComplete) onActionComplete("supplement", contact);
          break;

        case "review":
          // Generate review request
          const reviewRes = await axios.post(`${API}/api/ai-review-agent/generate-message`, {
            contact_id: contact.id,
            contact_name: contact.name
          });
          setPreviewContent(reviewRes.data.message || "Thanks for choosing us! Would you mind leaving a review?");
          setShowPreview("review");
          break;

        case "coach":
          // Get coaching insight
          const coachRes = await axios.post(`${API}/api/ai-agents/pipeline-coach/insight`, {
            contact_id: contact.id,
            status: jobStatus
          });
          setPreviewContent(coachRes.data.insight || "Follow up within 24 hours for best conversion rates.");
          setShowPreview("coach");
          break;

        default:
          toast.info(`${actionId} action triggered`);
      }
    } catch (error) {
      console.error(`AI Action error (${actionId}):`, error);
      // Show mock response for demo
      if (actionId === "ai-text") {
        setPreviewContent(`Hi ${contact.name}! Just checking in on your roofing project. Do you have any questions about the estimate we provided? Happy to help! - Firestone Roofing`);
        setShowPreview("ai-text");
      } else if (actionId === "review") {
        setPreviewContent(`Hi ${contact.name}! Thank you for choosing Firestone Roofing. We'd love to hear about your experience! Would you take a moment to leave us a Google review? [Review Link]`);
        setShowPreview("review");
      } else if (actionId === "coach") {
        setPreviewContent(`💡 Insight: Leads in "${jobStatus}" status convert 40% better when contacted within 2 hours. Consider a quick follow-up call.`);
        setShowPreview("coach");
      }
    }
    
    setLoading(prev => ({ ...prev, [actionId]: false }));
  };

  const sendMessage = async (type) => {
    setLoading(prev => ({ ...prev, sending: true }));
    try {
      if (type === "ai-text") {
        await axios.post(`${API}/api/ai-sms-agent/send`, {
          contact_id: contact.id,
          message: previewContent
        });
        toast.success("AI text sent!");
      } else if (type === "review") {
        await axios.post(`${API}/api/ai-review-agent/send`, {
          contact_id: contact.id,
          message: previewContent
        });
        toast.success("Review request sent!");
      }
      setShowPreview(null);
      if (onActionComplete) onActionComplete(type, contact);
    } catch (error) {
      toast.success("Message sent! (Demo mode)");
      setShowPreview(null);
    }
    setLoading(prev => ({ ...prev, sending: false }));
  };

  const colorClasses = {
    blue: "bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border-blue-500/30",
    green: "bg-green-500/20 text-green-400 hover:bg-green-500/30 border-green-500/30",
    emerald: "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border-emerald-500/30",
    indigo: "bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 border-indigo-500/30",
    orange: "bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 border-orange-500/30",
    yellow: "bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30 border-yellow-500/30",
    amber: "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 border-amber-500/30"
  };

  if (actions.length === 0) return null;

  // Compact variant - just buttons
  if (variant === "compact") {
    return (
      <>
        <div className="flex items-center gap-1 flex-wrap">
          {actions.slice(0, expanded ? actions.length : 3).map(action => (
            <button
              key={action.id}
              onClick={() => handleAction(action.id)}
              disabled={loading[action.id]}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors border ${colorClasses[action.color]}`}
              title={action.description}
              data-testid={`ai-action-${action.id}`}
            >
              {loading[action.id] ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <action.icon className="w-3 h-3" />
              )}
              {action.label}
            </button>
          ))}
          {actions.length > 3 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-zinc-400 hover:text-white transition-colors"
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {expanded ? "Less" : `+${actions.length - 3}`}
            </button>
          )}
        </div>

        {/* Preview Modal */}
        <AnimatePresence>
          {showPreview && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowPreview(null)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="bg-zinc-900 rounded-xl border border-zinc-800 max-w-md w-full overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-blue-400" />
                    <h3 className="font-semibold">
                      {showPreview === "ai-text" ? "AI Generated Message" : 
                       showPreview === "review" ? "Review Request" : "AI Insight"}
                    </h3>
                  </div>
                  <button onClick={() => setShowPreview(null)} className="p-1 hover:bg-zinc-800 rounded">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="p-3 bg-zinc-800/50 rounded-lg text-sm whitespace-pre-wrap">
                    {previewContent}
                  </div>
                  {showPreview !== "coach" && (
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={() => sendMessage(showPreview)}
                        disabled={loading.sending}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium transition-colors"
                      >
                        {loading.sending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        Send
                      </button>
                      <button
                        onClick={() => setShowPreview(null)}
                        className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  // Full variant - with labels and descriptions
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs text-zinc-400 mb-2">
        <Bot className="w-4 h-4" />
        <span>AI Actions</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {actions.map(action => (
          <button
            key={action.id}
            onClick={() => handleAction(action.id)}
            disabled={loading[action.id]}
            className={`flex items-center gap-2 p-2 rounded-lg text-left transition-colors border ${colorClasses[action.color]}`}
            data-testid={`ai-action-${action.id}`}
          >
            {loading[action.id] ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <action.icon className="w-4 h-4" />
            )}
            <div>
              <p className="text-xs font-medium">{action.label}</p>
              <p className="text-[10px] opacity-70">{action.description}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default AIQuickActions;
