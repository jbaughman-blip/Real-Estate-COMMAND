import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Mail, Send, Inbox, Star, Trash2, Search, RefreshCw,
  ChevronLeft, ChevronRight, Paperclip, Reply, Forward,
  MoreVertical, Check, X, Loader2, Link2, AlertCircle,
  Archive, Tag, Clock, User, FileText, StarOff, BookOpen,
  Plus, ChevronDown, Copy, Eye, Zap, Users
} from "lucide-react";
import { toast } from "sonner";

// Available variables for quick insert
const QUICK_INSERT_VARIABLES = [
  { key: "customer_name", label: "Customer Name", category: "customer" },
  { key: "customer_email", label: "Customer Email", category: "customer" },
  { key: "customer_phone", label: "Customer Phone", category: "customer" },
  { key: "property_address", label: "Property Address", category: "customer" },
  { key: "rep_name", label: "Your Name", category: "rep" },
  { key: "rep_phone", label: "Your Phone", category: "rep" },
  { key: "rep_email", label: "Your Email", category: "rep" },
  { key: "company_name", label: "Company Name", category: "company" },
  { key: "claim_number", label: "Claim Number", category: "insurance" },
  { key: "adjuster_name", label: "Adjuster Name", category: "insurance" },
  { key: "date_of_loss", label: "Date of Loss", category: "insurance" },
  { key: "estimate_amount", label: "Estimate Amount", category: "project" },
  { key: "project_type", label: "Project Type", category: "project" },
  { key: "install_date", label: "Install Date", category: "project" },
];

const CommunicationsPage = ({ currentUser, API }) => {
  const [activeTab, setActiveTab] = useState("templates"); // 'templates', 'inbox', or 'batch'
  const [isConnected, setIsConnected] = useState(false);
  const [connectedEmail, setConnectedEmail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [emails, setEmails] = useState([]);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [activeFolder, setActiveFolder] = useState("INBOX");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCompose, setShowCompose] = useState(false);
  const [composeData, setComposeData] = useState({ to: "", subject: "", body: "" });
  const [isSending, setIsSending] = useState(false);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [activeCategory, setActiveCategory] = useState(null);
  const [showVariables, setShowVariables] = useState(false);
  const [variableTarget, setVariableTarget] = useState("body"); // 'subject' or 'body'
  const authWindowRef = useRef(null);
  const bodyTextareaRef = useRef(null);
  const subjectInputRef = useRef(null);
  
  // Batch email state
  const [batchContacts, setBatchContacts] = useState([]);
  const [selectedContacts, setSelectedContacts] = useState([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchSearch, setBatchSearch] = useState("");
  const [batchFilter, setBatchFilter] = useState({ status: "", leadSource: "" });
  const [showBatchCompose, setShowBatchCompose] = useState(false);
  const [batchEmailData, setBatchEmailData] = useState({ subject: "", body: "" });
  const [sendingBatch, setSendingBatch] = useState(false);
  const [batchResults, setBatchResults] = useState(null);

  const folders = [
    { id: "INBOX", name: "Inbox", icon: Inbox },
    { id: "SENT", name: "Sent", icon: Send },
    { id: "STARRED", name: "Starred", icon: Star },
    { id: "DRAFT", name: "Drafts", icon: FileText },
    { id: "TRASH", name: "Trash", icon: Trash2 },
  ];

  const categories = [
    { id: "sales", name: "Sales", color: "bg-blue-500/20 text-blue-400" },
    { id: "scheduling", name: "Scheduling", color: "bg-green-500/20 text-green-400" },
    { id: "insurance", name: "Insurance", color: "bg-purple-500/20 text-purple-400" },
    { id: "post_sale", name: "Post-Sale", color: "bg-yellow-500/20 text-yellow-400" },
  ];

  // Fetch email templates
  const fetchTemplates = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/email-templates/`);
      setTemplates(res.data.templates || []);
    } catch (e) {
      console.error("Error fetching templates:", e);
    }
  }, [API]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  // Check Gmail connection status
  const checkConnection = useCallback(async () => {
    if (!currentUser?.id) return;
    
    try {
      const res = await axios.get(`${API}/gmail/status/${currentUser.id}`);
      setIsConnected(res.data.connected);
      setConnectedEmail(res.data.email);
      if (res.data.connected) {
        setActiveTab("inbox");
      }
    } catch (e) {
      console.error("Error checking Gmail status:", e);
      setIsConnected(false);
    }
    setIsLoading(false);
  }, [API, currentUser?.id]);

  // Check for OAuth success on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("gmail_connected") === "true") {
      toast.success("Gmail connected successfully!");
      checkConnection();
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    if (params.get("gmail_error")) {
      toast.error(`Gmail connection failed: ${params.get("gmail_error")}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [checkConnection]);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  // Listen for OAuth popup messages
  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.type === "gmail_auth_success") {
        toast.success(`Gmail connected: ${event.data.email}`);
        checkConnection();
        if (authWindowRef.current) {
          authWindowRef.current.close();
          authWindowRef.current = null;
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [checkConnection]);

  // Fetch emails
  const fetchEmails = useCallback(async (folder = activeFolder, token = null) => {
    if (!isConnected) return;
    
    if (token) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
    }
    
    try {
      const params = new URLSearchParams({
        folder,
        max_results: "20",
        ...(token && { page_token: token }),
        ...(searchQuery && { query: searchQuery })
      });
      
      const res = await axios.get(`${API}/gmail/inbox/${currentUser.id}?${params}`);
      
      if (token) {
        setEmails(prev => [...prev, ...res.data.emails]);
      } else {
        setEmails(res.data.emails || []);
      }
      setNextPageToken(res.data.next_page_token);
    } catch (e) {
      console.error("Error fetching emails:", e);
      if (e.response?.status === 401) {
        toast.error("Gmail session expired. Please reconnect.");
        setIsConnected(false);
      } else {
        toast.error("Failed to load emails");
      }
    }
    setIsLoading(false);
    setIsLoadingMore(false);
  }, [API, currentUser?.id, isConnected, activeFolder, searchQuery]);

  useEffect(() => {
    if (isConnected && activeTab === "inbox") {
      fetchEmails();
    }
  }, [isConnected, activeFolder, activeTab]);

  // Connect Gmail via OAuth - uses direct redirect (more reliable than popup)
  const connectGmail = async () => {
    try {
      const res = await axios.get(`${API}/gmail/auth-url/${currentUser.id}`);
      
      if (res.data.auth_url) {
        // Store current page to return to after auth
        sessionStorage.setItem('gmail_auth_return', window.location.pathname);
        // Use direct redirect - popups get blocked by browsers and cause iframe issues
        window.location.href = res.data.auth_url;
      } else {
        toast.error(res.data.message || "Gmail integration not available");
      }
    } catch (e) {
      console.error("Error getting auth URL:", e);
      toast.error("Failed to initiate Gmail connection");
    }
  };

  // Disconnect Gmail
  const disconnectGmail = async () => {
    if (!confirm("Are you sure you want to disconnect Gmail?")) return;
    
    try {
      await axios.delete(`${API}/gmail/disconnect/${currentUser.id}`);
      setIsConnected(false);
      setConnectedEmail(null);
      setEmails([]);
      setSelectedEmail(null);
      setActiveTab("templates");
      toast.success("Gmail disconnected");
    } catch (e) {
      toast.error("Failed to disconnect Gmail");
    }
  };

  // Send email
  const sendEmail = async () => {
    if (!composeData.to || !composeData.subject) {
      toast.error("Please enter recipient and subject");
      return;
    }
    
    if (!isConnected) {
      toast.error("Please connect Gmail first to send emails");
      return;
    }
    
    setIsSending(true);
    try {
      await axios.post(`${API}/gmail/send/${currentUser.id}`, composeData);
      toast.success("Email sent!");
      setShowCompose(false);
      setComposeData({ to: "", subject: "", body: "" });
      setSelectedTemplate(null);
      
      if (activeFolder === "SENT") {
        fetchEmails();
      }
    } catch (e) {
      console.error("Error sending email:", e);
      toast.error("Failed to send email");
    }
    setIsSending(false);
  };

  // View email
  const viewEmail = async (email) => {
    setSelectedEmail({ ...email, loading: true });
    try {
      const res = await axios.get(`${API}/gmail/message/${currentUser.id}/${email.id}`);
      setSelectedEmail(res.data);
      
      setEmails(prev => prev.map(e => 
        e.id === email.id ? { ...e, is_unread: false } : e
      ));
    } catch (e) {
      toast.error("Failed to load email");
      setSelectedEmail(null);
    }
  };

  // Toggle star
  const toggleStar = async (email, e) => {
    e.stopPropagation();
    try {
      const newStarred = !email.is_starred;
      await axios.post(`${API}/gmail/star/${currentUser.id}/${email.id}?star=${newStarred}`);
      
      setEmails(prev => prev.map(e => 
        e.id === email.id ? { ...e, is_starred: newStarred } : e
      ));
      
      if (selectedEmail?.id === email.id) {
        setSelectedEmail(prev => ({ ...prev, is_starred: newStarred }));
      }
    } catch (e) {
      toast.error("Failed to update star");
    }
  };

  // Archive email
  const archiveEmail = async (messageId) => {
    try {
      await axios.post(`${API}/gmail/archive/${currentUser.id}/${messageId}`);
      toast.success("Email archived");
      
      if (activeFolder === "INBOX") {
        setEmails(prev => prev.filter(e => e.id !== messageId));
        if (selectedEmail?.id === messageId) {
          setSelectedEmail(null);
        }
      }
    } catch (e) {
      toast.error("Failed to archive email");
    }
  };

  // Delete email
  const deleteEmail = async (messageId) => {
    try {
      await axios.delete(`${API}/gmail/message/${currentUser.id}/${messageId}`);
      toast.success("Email moved to trash");
      
      setEmails(prev => prev.filter(e => e.id !== messageId));
      if (selectedEmail?.id === messageId) {
        setSelectedEmail(null);
      }
    } catch (e) {
      toast.error("Failed to delete email");
    }
  };

  // Search emails
  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      fetchEmails();
    }
  };

  // Apply template - opens compose with template content
  const applyTemplate = (template) => {
    setComposeData({
      to: "",
      subject: template.subject,
      body: template.body
    });
    setSelectedTemplate(template);
    setShowCompose(true);
    setPreviewTemplate(null);
  };

  // Copy template to clipboard
  const copyTemplate = (template) => {
    const text = `Subject: ${template.subject}\n\n${template.body}`;
    navigator.clipboard.writeText(text);
    toast.success("Template copied to clipboard!");
  };

  // Insert variable at cursor position
  const insertVariable = (variableKey) => {
    const placeholder = `{${variableKey}}`;
    
    if (variableTarget === "subject") {
      const input = subjectInputRef.current;
      if (input) {
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const newValue = composeData.subject.substring(0, start) + placeholder + composeData.subject.substring(end);
        setComposeData({ ...composeData, subject: newValue });
        // Restore cursor position after state update
        setTimeout(() => {
          input.setSelectionRange(start + placeholder.length, start + placeholder.length);
          input.focus();
        }, 0);
      }
    } else {
      const textarea = bodyTextareaRef.current;
      if (textarea) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const newValue = composeData.body.substring(0, start) + placeholder + composeData.body.substring(end);
        setComposeData({ ...composeData, body: newValue });
        // Restore cursor position after state update
        setTimeout(() => {
          textarea.setSelectionRange(start + placeholder.length, start + placeholder.length);
          textarea.focus();
        }, 0);
      }
    }
    setShowVariables(false);
  };

  // Get category color
  const getCategoryColor = (category) => {
    const cat = categories.find(c => c.id === category);
    return cat?.color || "bg-zinc-700 text-zinc-400";
  };

  // Filter templates by category
  const filteredTemplates = activeCategory
    ? templates.filter(t => t.category === activeCategory)
    : templates;

  // ==================== BATCH EMAIL FUNCTIONS ====================
  
  // Fetch contacts for batch email
  const fetchBatchContacts = useCallback(async () => {
    if (!currentUser?.id) return;
    
    setBatchLoading(true);
    try {
      const params = new URLSearchParams();
      if (batchFilter.status) params.append("status", batchFilter.status);
      if (batchFilter.leadSource) params.append("lead_source", batchFilter.leadSource);
      if (batchSearch) params.append("search", batchSearch);
      
      const res = await axios.get(`${API}/gmail/contacts-for-batch/${currentUser.id}?${params}`);
      setBatchContacts(res.data.contacts || []);
    } catch (e) {
      console.error("Error fetching batch contacts:", e);
      toast.error("Failed to load contacts");
    }
    setBatchLoading(false);
  }, [API, currentUser?.id, batchFilter, batchSearch]);

  // Load batch contacts when tab is active
  useEffect(() => {
    if (activeTab === "batch") {
      fetchBatchContacts();
    }
  }, [activeTab, fetchBatchContacts]);

  // Toggle contact selection
  const toggleContactSelection = (contactId) => {
    setSelectedContacts(prev => {
      if (prev.includes(contactId)) {
        return prev.filter(id => id !== contactId);
      }
      return [...prev, contactId];
    });
  };

  // Select all visible contacts
  const selectAllContacts = () => {
    setSelectedContacts(batchContacts.map(c => c.id));
  };

  // Deselect all contacts
  const deselectAllContacts = () => {
    setSelectedContacts([]);
  };

  // Apply template to batch email
  const applyTemplateToBatch = (template) => {
    setBatchEmailData({
      subject: template.subject,
      body: template.body
    });
    setShowBatchCompose(true);
  };

  // Send batch emails
  const sendBatchEmails = async () => {
    if (!isConnected) {
      toast.error("Please connect Gmail first to send batch emails");
      return;
    }
    
    if (selectedContacts.length === 0) {
      toast.error("Please select at least one contact");
      return;
    }
    
    if (!batchEmailData.subject || !batchEmailData.body) {
      toast.error("Please enter subject and message");
      return;
    }
    
    setSendingBatch(true);
    try {
      const res = await axios.post(`${API}/gmail/batch-send/${currentUser.id}`, {
        contact_ids: selectedContacts,
        subject: batchEmailData.subject,
        body: batchEmailData.body
      });
      
      setBatchResults(res.data);
      toast.success(`Successfully sent ${res.data.successful} emails!`);
      
      if (res.data.failed > 0) {
        toast.error(`${res.data.failed} emails failed to send`);
      }
      
      // Clear selection after successful send
      setSelectedContacts([]);
      setShowBatchCompose(false);
    } catch (e) {
      console.error("Error sending batch emails:", e);
      toast.error(e.response?.data?.detail || "Failed to send batch emails");
    }
    setSendingBatch(false);
  };

  // Get status badge color
  const getStatusColor = (status) => {
    const colors = {
      lead: "bg-blue-500/20 text-blue-400",
      inspection_scheduled: "bg-purple-500/20 text-purple-400",
      approved: "bg-green-500/20 text-green-400",
      in_progress: "bg-yellow-500/20 text-yellow-400",
      completed: "bg-emerald-500/20 text-emerald-400",
      lost: "bg-red-500/20 text-red-400"
    };
    return colors[status] || "bg-zinc-700 text-zinc-400";
  };

  if (isLoading && !templates.length) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 h-[calc(100vh-80px)]" data-testid="communications-page">
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Mail className="w-6 h-6 text-firestone-orange" />
              Communications
            </h1>
            {isConnected && (
              <p className="text-sm text-zinc-500">
                Connected: {connectedEmail}
              </p>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCompose(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
              data-testid="compose-btn"
            >
              <Send className="w-4 h-4" />
              Compose
            </button>
            {isConnected ? (
              <>
                <button
                  onClick={() => fetchEmails()}
                  className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                  title="Refresh"
                >
                  <RefreshCw className={`w-5 h-5 ${isLoading ? "animate-spin" : ""}`} />
                </button>
                <button
                  onClick={disconnectGmail}
                  className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                  title="Disconnect Gmail"
                >
                  <Link2 className="w-5 h-5" />
                </button>
              </>
            ) : (
              <button
                onClick={connectGmail}
                className="flex items-center gap-2 px-4 py-2 bg-white text-zinc-900 rounded-lg font-medium hover:bg-zinc-100"
                data-testid="connect-gmail-btn"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Connect Gmail
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActiveTab("templates")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === "templates"
                ? "bg-firestone-orange text-white"
                : "bg-zinc-800 text-zinc-400 hover:text-white"
            }`}
            data-testid="tab-templates"
          >
            <BookOpen className="w-4 h-4" />
            Email Templates
          </button>
          <button
            onClick={() => setActiveTab("inbox")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === "inbox"
                ? "bg-firestone-orange text-white"
                : "bg-zinc-800 text-zinc-400 hover:text-white"
            }`}
            data-testid="tab-inbox"
          >
            <Inbox className="w-4 h-4" />
            Inbox
            {!isConnected && <span className="text-xs opacity-60">(Connect Gmail)</span>}
          </button>
          <button
            onClick={() => setActiveTab("batch")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              activeTab === "batch"
                ? "bg-firestone-orange text-white"
                : "bg-zinc-800 text-zinc-400 hover:text-white"
            }`}
            data-testid="tab-batch"
          >
            <Users className="w-4 h-4" />
            Batch Email
            {selectedContacts.length > 0 && (
              <span className="bg-firestone-orange/30 px-1.5 py-0.5 rounded text-xs">
                {selectedContacts.length}
              </span>
            )}
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-hidden">
          {/* Templates Tab */}
          {activeTab === "templates" && (
            <div className="h-full flex flex-col">
              {/* Category Filter */}
              <div className="flex flex-wrap gap-2 mb-4">
                <button
                  onClick={() => setActiveCategory(null)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    activeCategory === null
                      ? "bg-firestone-orange text-white"
                      : "bg-zinc-800 text-zinc-400 hover:text-white"
                  }`}
                >
                  All ({templates.length})
                </button>
                {categories.map(cat => {
                  const count = templates.filter(t => t.category === cat.id).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                        activeCategory === cat.id
                          ? "bg-firestone-orange text-white"
                          : "bg-zinc-800 text-zinc-400 hover:text-white"
                      }`}
                    >
                      {cat.name} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Templates Grid */}
              <div className="flex-1 overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredTemplates.map(template => (
                    <motion.div
                      key={template.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="glass-card rounded-xl p-4 flex flex-col"
                      data-testid={`template-${template.id}`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-sm">{template.name}</h3>
                        <span className={`px-2 py-0.5 rounded text-xs ${getCategoryColor(template.category)}`}>
                          {template.category?.replace("_", " ")}
                        </span>
                      </div>
                      
                      <p className="text-xs text-zinc-400 mb-2 truncate">
                        <strong>Subject:</strong> {template.subject}
                      </p>
                      
                      <p className="text-xs text-zinc-500 line-clamp-2 flex-1 mb-3">
                        {template.body?.substring(0, 100)}...
                      </p>
                      
                      <div className="flex items-center gap-2 pt-2 border-t border-zinc-800">
                        <button
                          onClick={() => applyTemplate(template)}
                          className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg text-sm font-medium"
                          data-testid={`use-template-${template.id}`}
                        >
                          <Send className="w-3 h-3" />
                          Use
                        </button>
                        <button
                          onClick={() => setPreviewTemplate(template)}
                          className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                          title="Preview"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => copyTemplate(template)}
                          className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                          title="Copy"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Inbox Tab */}
          {activeTab === "inbox" && (
            <div className="h-full">
              {!isConnected ? (
                <div className="glass-card rounded-2xl p-8 max-w-xl mx-auto text-center">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-red-500 to-yellow-500 flex items-center justify-center mx-auto mb-6">
                    <Mail className="w-10 h-10 text-white" />
                  </div>
                  
                  <h2 className="text-2xl font-bold mb-2">Connect Your Gmail</h2>
                  <p className="text-zinc-400 mb-6">
                    Access your full inbox, send emails, and manage communications without leaving the app.
                  </p>
                  
                  <button
                    onClick={connectGmail}
                    className="flex items-center gap-3 mx-auto px-6 py-3 bg-white text-zinc-900 rounded-xl font-semibold hover:bg-zinc-100 transition-colors"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Connect with Google
                  </button>
                  
                  <p className="text-xs text-zinc-500 mt-4">
                    Your data is secure. We only access email with your permission.
                  </p>
                </div>
              ) : (
                <div className="flex gap-4 h-full">
                  {/* Sidebar - Folders */}
                  <div className="w-48 flex-shrink-0 hidden md:block">
                    <div className="glass-card rounded-xl p-3 space-y-1">
                      {folders.map(folder => (
                        <button
                          key={folder.id}
                          onClick={() => {
                            setActiveFolder(folder.id);
                            setSelectedEmail(null);
                            setEmails([]);
                          }}
                          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left transition-colors ${
                            activeFolder === folder.id
                              ? "bg-firestone-orange/20 text-firestone-orange"
                              : "hover:bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          <folder.icon className="w-4 h-4" />
                          <span className="text-sm">{folder.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Email List */}
                  <div className="w-full md:w-80 flex-shrink-0 flex flex-col">
                    <form onSubmit={handleSearch} className="relative mb-3">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search emails..."
                        className="w-full pl-10 pr-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                      />
                    </form>

                    <div className="flex-1 overflow-y-auto glass-card rounded-xl">
                      {isLoading && emails.length === 0 ? (
                        <div className="p-6 text-center">
                          <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin text-firestone-orange" />
                          <p className="text-zinc-500 text-sm">Loading emails...</p>
                        </div>
                      ) : emails.length === 0 ? (
                        <div className="p-6 text-center text-zinc-500">
                          <Mail className="w-10 h-10 mx-auto mb-2 opacity-50" />
                          <p>No emails found</p>
                        </div>
                      ) : (
                        <div className="divide-y divide-zinc-800">
                          {emails.map(email => (
                            <button
                              key={email.id}
                              onClick={() => viewEmail(email)}
                              className={`w-full p-3 text-left hover:bg-zinc-800/50 transition-colors ${
                                selectedEmail?.id === email.id ? "bg-zinc-800/50" : ""
                              } ${email.is_unread ? "bg-zinc-900/50" : ""}`}
                            >
                              <div className="flex items-start gap-2">
                                <button
                                  onClick={(e) => toggleStar(email, e)}
                                  className="mt-0.5 flex-shrink-0"
                                >
                                  {email.is_starred ? (
                                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                                  ) : (
                                    <StarOff className="w-4 h-4 text-zinc-600 hover:text-yellow-500" />
                                  )}
                                </button>
                                <div className="flex-1 min-w-0">
                                  <p className={`text-sm truncate ${email.is_unread ? "font-semibold text-white" : "text-zinc-300"}`}>
                                    {email.from?.split("<")[0]?.trim() || email.from}
                                  </p>
                                  <p className="text-sm text-white truncate">{email.subject}</p>
                                  <p className="text-xs text-zinc-500 truncate">{email.snippet}</p>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      
                      {nextPageToken && (
                        <button
                          onClick={() => fetchEmails(activeFolder, nextPageToken)}
                          disabled={isLoadingMore}
                          className="w-full p-3 text-sm text-firestone-orange hover:bg-zinc-800/50 disabled:opacity-50"
                        >
                          {isLoadingMore ? (
                            <Loader2 className="w-4 h-4 mx-auto animate-spin" />
                          ) : (
                            "Load more..."
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Email View */}
                  <div className="hidden md:flex flex-1 glass-card rounded-xl overflow-hidden flex-col">
                    {selectedEmail ? (
                      selectedEmail.loading ? (
                        <div className="h-full flex items-center justify-center">
                          <Loader2 className="w-8 h-8 animate-spin text-firestone-orange" />
                        </div>
                      ) : (
                        <>
                          <div className="p-4 border-b border-zinc-800">
                            <div className="flex items-start justify-between mb-2">
                              <h2 className="text-lg font-semibold flex-1 pr-4">{selectedEmail.subject}</h2>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  onClick={() => {
                                    const fromEmail = selectedEmail.from?.match(/<(.+)>/)?.[1] || selectedEmail.from;
                                    setComposeData({
                                      to: fromEmail,
                                      subject: `Re: ${selectedEmail.subject}`,
                                      body: `\n\n---\nOn ${selectedEmail.date}, ${selectedEmail.from} wrote:\n${selectedEmail.snippet || ""}`
                                    });
                                    setShowCompose(true);
                                  }}
                                  className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                                  title="Reply"
                                >
                                  <Reply className="w-4 h-4" />
                                </button>
                                <button 
                                  className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400" 
                                  title="Forward"
                                  onClick={() => {
                                    setComposeData({
                                      to: "",
                                      subject: `Fwd: ${selectedEmail.subject}`,
                                      body: `\n\n---\nForwarded message:\nFrom: ${selectedEmail.from}\nDate: ${selectedEmail.date}\nSubject: ${selectedEmail.subject}\n\n${selectedEmail.body || selectedEmail.snippet}`
                                    });
                                    setShowCompose(true);
                                  }}
                                >
                                  <Forward className="w-4 h-4" />
                                </button>
                                <button 
                                  onClick={() => archiveEmail(selectedEmail.id)}
                                  className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400" 
                                  title="Archive"
                                >
                                  <Archive className="w-4 h-4" />
                                </button>
                                <button 
                                  onClick={() => deleteEmail(selectedEmail.id)}
                                  className="p-2 hover:bg-red-500/20 rounded-lg text-red-400" 
                                  title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-zinc-400">
                              <User className="w-4 h-4" />
                              <span>{selectedEmail.from}</span>
                            </div>
                            <p className="text-xs text-zinc-500 mt-1">{selectedEmail.date}</p>
                          </div>
                          
                          <div className="flex-1 overflow-y-auto p-4">
                            <div 
                              className="prose prose-invert prose-sm max-w-none"
                              dangerouslySetInnerHTML={{ __html: selectedEmail.body || `<p>${selectedEmail.snippet}</p>` }}
                            />
                          </div>
                        </>
                      )
                    ) : (
                      <div className="h-full flex items-center justify-center text-zinc-500">
                        <div className="text-center">
                          <Mail className="w-12 h-12 mx-auto mb-2 opacity-50" />
                          <p>Select an email to view</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Batch Email Tab */}
          {activeTab === "batch" && (
            <div className="h-full flex flex-col">
              {/* Filters Row */}
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <div className="flex-1 min-w-[200px] max-w-md">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input
                      type="text"
                      value={batchSearch}
                      onChange={(e) => setBatchSearch(e.target.value)}
                      placeholder="Search contacts..."
                      className="w-full pl-10 pr-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                      data-testid="batch-search"
                    />
                  </div>
                </div>
                <select
                  value={batchFilter.status}
                  onChange={(e) => setBatchFilter({ ...batchFilter, status: e.target.value })}
                  className="px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                  data-testid="batch-filter-status"
                >
                  <option value="">All Statuses</option>
                  <option value="lead">Lead</option>
                  <option value="inspection_scheduled">Inspection Scheduled</option>
                  <option value="approved">Approved</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
                <select
                  value={batchFilter.leadSource}
                  onChange={(e) => setBatchFilter({ ...batchFilter, leadSource: e.target.value })}
                  className="px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                  data-testid="batch-filter-source"
                >
                  <option value="">All Sources</option>
                  <option value="knock">Door Knock</option>
                  <option value="referral">Referral</option>
                  <option value="quickquote">QuickQuote</option>
                  <option value="facebook">Facebook</option>
                  <option value="website">Website</option>
                </select>
                <button
                  onClick={fetchBatchContacts}
                  className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                  title="Refresh"
                >
                  <RefreshCw className={`w-5 h-5 ${batchLoading ? "animate-spin" : ""}`} />
                </button>
              </div>

              {/* Selection Actions */}
              <div className="flex items-center justify-between mb-3 p-3 glass-card rounded-lg">
                <div className="flex items-center gap-4">
                  <button
                    onClick={selectAllContacts}
                    className="text-sm text-firestone-orange hover:underline"
                    data-testid="select-all-btn"
                  >
                    Select All ({batchContacts.length})
                  </button>
                  <button
                    onClick={deselectAllContacts}
                    className="text-sm text-zinc-400 hover:text-white"
                    data-testid="deselect-all-btn"
                  >
                    Deselect All
                  </button>
                  <span className="text-sm text-zinc-500">
                    {selectedContacts.length} selected
                  </span>
                </div>
                <button
                  onClick={() => setShowBatchCompose(true)}
                  disabled={selectedContacts.length === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="compose-batch-btn"
                >
                  <Send className="w-4 h-4" />
                  Compose Email ({selectedContacts.length})
                </button>
              </div>

              {/* Contacts List */}
              <div className="flex-1 overflow-y-auto glass-card rounded-xl">
                {batchLoading ? (
                  <div className="p-6 text-center">
                    <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin text-firestone-orange" />
                    <p className="text-zinc-500 text-sm">Loading contacts...</p>
                  </div>
                ) : batchContacts.length === 0 ? (
                  <div className="p-6 text-center text-zinc-500">
                    <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p>No contacts with email addresses found</p>
                    <p className="text-xs mt-1">Add email addresses to your contacts to enable batch email</p>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-800">
                    {batchContacts.map(contact => (
                      <label
                        key={contact.id}
                        className={`flex items-center gap-4 p-4 cursor-pointer hover:bg-zinc-800/50 transition-colors ${
                          selectedContacts.includes(contact.id) ? "bg-firestone-orange/10" : ""
                        }`}
                        data-testid={`contact-${contact.id}`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedContacts.includes(contact.id)}
                          onChange={() => toggleContactSelection(contact.id)}
                          className="w-5 h-5 rounded border-zinc-700 bg-zinc-800 text-firestone-orange focus:ring-firestone-orange"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{contact.name}</span>
                            <span className={`px-2 py-0.5 rounded text-xs ${getStatusColor(contact.status)}`}>
                              {contact.status?.replace("_", " ")}
                            </span>
                          </div>
                          <p className="text-sm text-zinc-400 truncate">{contact.email}</p>
                          <p className="text-xs text-zinc-500 truncate">
                            {contact.address}{contact.city && `, ${contact.city}`}{contact.state && `, ${contact.state}`}
                          </p>
                        </div>
                        {contact.lead_source && (
                          <span className="px-2 py-1 bg-zinc-800 rounded text-xs text-zinc-400">
                            {contact.lead_source}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Batch Results */}
              {batchResults && (
                <div className="mt-4 p-4 glass-card rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium">Last Batch Results</h4>
                    <button
                      onClick={() => setBatchResults(null)}
                      className="text-zinc-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-4 text-sm">
                    <span className="text-green-400">
                      <Check className="w-4 h-4 inline mr-1" />
                      {batchResults.successful} sent
                    </span>
                    {batchResults.failed > 0 && (
                      <span className="text-red-400">
                        <X className="w-4 h-4 inline mr-1" />
                        {batchResults.failed} failed
                      </span>
                    )}
                    {batchResults.skipped > 0 && (
                      <span className="text-yellow-400">
                        {batchResults.skipped} skipped (no email)
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compose Modal */}
      <AnimatePresence>
        {showCompose && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
              data-testid="compose-modal"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <h3 className="font-semibold">
                  {selectedTemplate ? `Using: ${selectedTemplate.name}` : "New Email"}
                </h3>
                <button
                  onClick={() => {
                    setShowCompose(false);
                    setSelectedTemplate(null);
                  }}
                  className="p-1 hover:bg-zinc-800 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {/* Template Info */}
                {selectedTemplate && (
                  <div className="flex items-center gap-2 p-3 bg-firestone-orange/10 border border-firestone-orange/30 rounded-lg">
                    <BookOpen className="w-4 h-4 text-firestone-orange flex-shrink-0" />
                    <div className="flex-1 text-xs text-zinc-300">
                      <span className="font-medium">Template:</span> {selectedTemplate.name}
                      {selectedTemplate.variables?.length > 0 && (
                        <span className="ml-2 text-zinc-500">
                          Replace placeholders: {selectedTemplate.variables.slice(0, 3).map(v => `{${v}}`).join(", ")}
                          {selectedTemplate.variables.length > 3 && "..."}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setSelectedTemplate(null);
                        setComposeData({ to: "", subject: "", body: "" });
                      }}
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      Clear
                    </button>
                  </div>
                )}

                {!isConnected && (
                  <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                    <AlertCircle className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                    <p className="text-xs text-yellow-300">
                      Connect Gmail to send emails. You can still compose and copy the content.
                    </p>
                  </div>
                )}

                <div>
                  <input
                    type="email"
                    value={composeData.to}
                    onChange={(e) => setComposeData({ ...composeData, to: e.target.value })}
                    placeholder="To"
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    data-testid="compose-to"
                  />
                </div>
                <div className="relative">
                  <input
                    ref={subjectInputRef}
                    type="text"
                    value={composeData.subject}
                    onChange={(e) => setComposeData({ ...composeData, subject: e.target.value })}
                    onFocus={() => setVariableTarget("subject")}
                    placeholder="Subject"
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    data-testid="compose-subject"
                  />
                </div>

                {/* Quick Insert Variables */}
                <div className="flex items-center gap-2 -my-1">
                  <button
                    type="button"
                    onClick={() => setShowVariables(!showVariables)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                      showVariables 
                        ? "bg-firestone-orange/20 text-firestone-orange border border-firestone-orange/30" 
                        : "bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700"
                    }`}
                    data-testid="quick-insert-btn"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Insert Variable
                    <ChevronDown className={`w-3 h-3 transition-transform ${showVariables ? "rotate-180" : ""}`} />
                  </button>
                  <span className="text-xs text-zinc-500">Click to insert placeholders like {"{customer_name}"}</span>
                </div>

                {/* Variables Panel */}
                <AnimatePresence>
                  {showVariables && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-lg space-y-3">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-zinc-500">Insert into:</span>
                          <button
                            onClick={() => setVariableTarget("subject")}
                            className={`px-2 py-1 rounded ${variableTarget === "subject" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400"}`}
                          >
                            Subject
                          </button>
                          <button
                            onClick={() => setVariableTarget("body")}
                            className={`px-2 py-1 rounded ${variableTarget === "body" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400"}`}
                          >
                            Body
                          </button>
                        </div>
                        
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                          {QUICK_INSERT_VARIABLES.map(v => (
                            <button
                              key={v.key}
                              onClick={() => insertVariable(v.key)}
                              className="px-2 py-1.5 text-xs text-left bg-zinc-800 hover:bg-zinc-700 rounded border border-zinc-700 hover:border-zinc-600 transition-colors"
                              data-testid={`var-${v.key}`}
                            >
                              <span className="text-firestone-orange">{`{${v.key}}`}</span>
                              <span className="block text-zinc-500 text-[10px] truncate">{v.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div>
                  <textarea
                    ref={bodyTextareaRef}
                    value={composeData.body}
                    onChange={(e) => setComposeData({ ...composeData, body: e.target.value })}
                    onFocus={() => setVariableTarget("body")}
                    placeholder="Write your message..."
                    rows={12}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none resize-none font-mono text-sm"
                    data-testid="compose-body"
                  />
                </div>
              </div>
              
              <div className="flex items-center justify-between p-4 border-t border-zinc-800">
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => {
                      const text = `To: ${composeData.to}\nSubject: ${composeData.subject}\n\n${composeData.body}`;
                      navigator.clipboard.writeText(text);
                      toast.success("Copied to clipboard!");
                    }}
                    className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400" 
                    title="Copy to clipboard"
                  >
                    <Copy className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setShowCompose(false);
                      setSelectedTemplate(null);
                      setComposeData({ to: "", subject: "", body: "" });
                    }}
                    className="px-4 py-2 text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={sendEmail}
                    disabled={isSending || !isConnected}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50"
                    data-testid="compose-send-btn"
                  >
                    {isSending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    {isConnected ? "Send" : "Connect Gmail to Send"}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Template Preview Modal */}
      <AnimatePresence>
        {previewTemplate && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <div>
                  <h3 className="font-semibold">{previewTemplate.name}</h3>
                  <span className={`inline-block px-2 py-0.5 rounded text-xs mt-1 ${getCategoryColor(previewTemplate.category)}`}>
                    {previewTemplate.category?.replace("_", " ")}
                  </span>
                </div>
                <button
                  onClick={() => setPreviewTemplate(null)}
                  className="p-1 hover:bg-zinc-800 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4">
                <div className="mb-4 pb-4 border-b border-zinc-800">
                  <label className="text-xs text-zinc-500 block mb-1">Subject</label>
                  <p className="font-medium">{previewTemplate.subject}</p>
                </div>
                
                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Body</label>
                  <div className="p-4 bg-zinc-900 rounded-lg font-mono text-sm whitespace-pre-wrap">
                    {previewTemplate.body}
                  </div>
                </div>
                
                {previewTemplate.variables?.length > 0 && (
                  <div className="mt-4">
                    <label className="text-xs text-zinc-500 block mb-2">Variables to Replace</label>
                    <div className="flex flex-wrap gap-2">
                      {previewTemplate.variables.map(v => (
                        <span key={v} className="px-2 py-1 bg-zinc-800 rounded text-sm text-zinc-400">
                          {`{${v}}`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              <div className="flex justify-end gap-3 p-4 border-t border-zinc-800">
                <button
                  onClick={() => copyTemplate(previewTemplate)}
                  className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
                >
                  <Copy className="w-4 h-4" />
                  Copy
                </button>
                <button
                  onClick={() => {
                    applyTemplate(previewTemplate);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                >
                  <Send className="w-4 h-4" />
                  Use Template
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Batch Compose Modal */}
      <AnimatePresence>
        {showBatchCompose && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col"
              data-testid="batch-compose-modal"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <div>
                  <h3 className="font-semibold flex items-center gap-2">
                    <Users className="w-5 h-5 text-firestone-orange" />
                    Batch Email to {selectedContacts.length} Recipients
                  </h3>
                  <p className="text-xs text-zinc-500 mt-1">
                    Variables like {"{customer_name}"} will be replaced for each recipient
                  </p>
                </div>
                <button
                  onClick={() => setShowBatchCompose(false)}
                  className="p-1 hover:bg-zinc-800 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {!isConnected && (
                  <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                    <AlertCircle className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                    <p className="text-xs text-yellow-300">
                      Connect Gmail to send batch emails. Without Gmail connection, you can only prepare the email.
                    </p>
                  </div>
                )}

                {/* Quick Template Selector */}
                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Quick Template</label>
                  <div className="flex flex-wrap gap-2">
                    {templates.slice(0, 6).map(template => (
                      <button
                        key={template.id}
                        onClick={() => applyTemplateToBatch(template)}
                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-xs border border-zinc-700"
                      >
                        {template.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Subject</label>
                  <input
                    type="text"
                    value={batchEmailData.subject}
                    onChange={(e) => setBatchEmailData({ ...batchEmailData, subject: e.target.value })}
                    placeholder="Email subject..."
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    data-testid="batch-subject"
                  />
                </div>

                {/* Variable Helper */}
                <div className="flex flex-wrap gap-1.5 -mb-2">
                  <span className="text-xs text-zinc-500 mr-2">Insert variable:</span>
                  {QUICK_INSERT_VARIABLES.slice(0, 8).map(v => (
                    <button
                      key={v.key}
                      onClick={() => setBatchEmailData({
                        ...batchEmailData,
                        body: batchEmailData.body + `{${v.key}}`
                      })}
                      className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 rounded text-xs text-firestone-orange"
                    >
                      {`{${v.key}}`}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Message Body</label>
                  <textarea
                    value={batchEmailData.body}
                    onChange={(e) => setBatchEmailData({ ...batchEmailData, body: e.target.value })}
                    placeholder="Write your message..."
                    rows={10}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none resize-none font-mono text-sm"
                    data-testid="batch-body"
                  />
                </div>

                {/* Recipients Preview */}
                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Recipients Preview</label>
                  <div className="max-h-32 overflow-y-auto bg-zinc-900/50 rounded-lg p-2">
                    <div className="flex flex-wrap gap-1.5">
                      {batchContacts
                        .filter(c => selectedContacts.includes(c.id))
                        .map(contact => (
                          <span
                            key={contact.id}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-zinc-800 rounded text-xs"
                          >
                            {contact.name}
                            <button
                              onClick={() => toggleContactSelection(contact.id)}
                              className="text-zinc-500 hover:text-red-400"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-between p-4 border-t border-zinc-800">
                <span className="text-sm text-zinc-500">
                  {selectedContacts.length} recipients selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowBatchCompose(false)}
                    className="px-4 py-2 text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={sendBatchEmails}
                    disabled={sendingBatch || !isConnected || selectedContacts.length === 0}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50"
                    data-testid="send-batch-btn"
                  >
                    {sendingBatch ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Send to {selectedContacts.length} Recipients
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CommunicationsPage;
