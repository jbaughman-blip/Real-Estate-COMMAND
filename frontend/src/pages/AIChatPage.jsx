import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  MessageSquare, Send, Trash2, Loader2, Bot, User,
  Sparkles, FileText, Calculator, HelpCircle
} from "lucide-react";
import { toast } from "sonner";

const quickPrompts = [
  { icon: FileText, label: "Draft email to adjuster", prompt: "Help me draft a professional email to an insurance adjuster about a supplement request for additional hail damage found during tear-off." },
  { icon: Calculator, label: "Calculate materials", prompt: "Help me calculate materials needed for a 2,500 sq ft roof with 6/12 pitch. Include shingles, underlayment, starter, ridge cap, and nails." },
  { icon: HelpCircle, label: "Insurance question", prompt: "What's the best way to document storm damage for an insurance claim to maximize approval chances?" },
  { icon: Sparkles, label: "Sales objection", prompt: "A homeowner says they want to get 3 quotes before deciding. How should I handle this objection professionally?" },
];

const AIChatPage = ({ currentUser, API }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(() => `${currentUser.id}-${Date.now()}`);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/chat/history?session_id=${sessionId}`);
      setMessages(res.data);
    } catch (e) {
      console.log("No existing history");
    }
  }, [API, sessionId]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const sendMessage = async (text = input) => {
    if (!text.trim()) return;

    const userMessage = {
      id: Date.now().toString(),
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await axios.post(`${API}/chat`, {
        session_id: sessionId,
        message: text,
      });

      const assistantMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: res.data.response,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (e) {
      toast.error("Failed to get response. Please try again.");
      // Remove the user message if request failed
      setMessages((prev) => prev.filter((m) => m.id !== userMessage.id));
    }
    setIsLoading(false);
  };

  const clearChat = async () => {
    try {
      await axios.delete(`${API}/chat/history?session_id=${sessionId}`);
      setMessages([]);
      toast.success("Chat cleared");
    } catch (e) {
      toast.error("Failed to clear chat");
    }
  };

  const handleQuickPrompt = (prompt) => {
    setInput(prompt);
    inputRef.current?.focus();
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 h-[calc(100vh-8rem)] md:h-[calc(100vh-2rem)] flex flex-col" data-testid="ai-chat-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-firestone-orange" />
            AI Assistant
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Powered by Claude • Roofing Expert</p>
        </div>
        <button
          onClick={clearChat}
          className="flex items-center gap-2 px-3 py-2 bg-zinc-800/50 text-zinc-400 rounded-lg hover:bg-zinc-800 hover:text-white transition-colors"
          data-testid="clear-chat-btn"
        >
          <Trash2 className="w-4 h-4" />
          <span className="hidden md:inline text-sm">Clear</span>
        </button>
      </div>

      {/* Chat Area */}
      <div className="flex-1 glass-card rounded-xl flex flex-col overflow-hidden">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center mb-6">
                <Bot className="w-10 h-10 text-white" />
              </div>
              <h2 className="font-heading text-xl font-semibold mb-2">How can I help you today?</h2>
              <p className="text-zinc-500 mb-8 max-w-md">
                I can help with roofing questions, insurance claims, estimates, email drafting, and sales tips.
              </p>

              {/* Quick Prompts */}
              <div className="grid grid-cols-2 gap-3 w-full max-w-lg">
                {quickPrompts.map((prompt, index) => (
                  <button
                    key={index}
                    onClick={() => handleQuickPrompt(prompt.prompt)}
                    className="p-4 bg-zinc-900/50 hover:bg-zinc-800/50 border border-zinc-800 hover:border-firestone-orange/30 rounded-xl text-left transition-all"
                  >
                    <prompt.icon className="w-5 h-5 text-firestone-orange mb-2" />
                    <p className="text-sm font-medium">{prompt.label}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <motion.div
                key={message.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] md:max-w-[70%] ${
                    message.role === "user"
                      ? "bg-firestone-orange/20 border border-firestone-orange/30"
                      : "bg-zinc-900/50 border border-zinc-800"
                  } rounded-2xl p-4`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                        message.role === "user"
                          ? "bg-firestone-orange text-white"
                          : "bg-zinc-800 text-firestone-amber"
                      }`}
                    >
                      {message.role === "user" ? (
                        <User className="w-4 h-4" />
                      ) : (
                        <Bot className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-zinc-500 mb-1">
                        {message.role === "user" ? currentUser.name : "AI Assistant"}
                      </p>
                      <div className="prose prose-invert prose-sm max-w-none">
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">
                          {message.content}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))
          )}

          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center">
                    <Loader2 className="w-4 h-4 text-firestone-amber animate-spin" />
                  </div>
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-firestone-orange rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="w-2 h-2 bg-firestone-orange rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="w-2 h-2 bg-firestone-orange rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-zinc-800/50">
          <div className="flex gap-3">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
              placeholder="Ask about roofing, insurance, estimates..."
              className="flex-1 px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange"
              disabled={isLoading}
              data-testid="chat-input"
            />
            <button
              onClick={() => sendMessage()}
              disabled={isLoading || !input.trim()}
              className="px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity"
              data-testid="send-message-btn"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <p className="text-xs text-zinc-600 mt-2 text-center">
            AI responses are for guidance only. Verify important information.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AIChatPage;
