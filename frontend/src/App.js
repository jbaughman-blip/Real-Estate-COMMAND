import { useState, useEffect, useCallback, useRef } from "react";
import "@/App.css";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { 
  LayoutDashboard, FileText, Mail, Calculator, Calendar, 
  Users, User, Target, Swords, Image, LogOut, Menu, X, Plus,
  ChevronRight, ChevronDown, ChevronLeft, Trophy, Flame, Zap, MessageSquare,
  Share2, Package, DollarSign, UserCircle, Key, Wallet, BarChart3,
  Receipt, ExternalLink, ShoppingCart, Camera, CreditCard, Award,
  Briefcase, FolderOpen, BookOpen, Store, Ruler, ClipboardCheck, UserPlus,
  RefreshCw, MapPin, Phone, Clock, Home, Settings, Shield, Star, MessageCircle,
  PhoneCall, TrendingUp, Brain, FileSearch, Bot
} from "lucide-react";
import { Toaster } from "sonner";
import NotificationBell from "@/components/NotificationBell";

// Import pages
import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import JobCardPage from "@/pages/JobCardPage";
import PoliciesPage from "@/pages/PoliciesPage";
import EmailTemplatesPage from "@/pages/EmailTemplatesPage";
import EmailAutomationsPage from "@/pages/admin/EmailAutomationsPage";
import CommissionsPage from "@/pages/CommissionsPage";
import SchedulePage from "@/pages/SchedulePage";
import ContactsPage from "@/pages/ContactsPage";
import GoalsPage from "@/pages/GoalsPage";
import ArenaPage from "@/pages/ArenaPage";
import GalleryPage from "@/pages/GalleryPage";
import CRMPage from "@/pages/CRMPage";
import SocialPostsPage from "@/pages/SocialPostsPage";
import AIChatPage from "@/pages/AIChatPage";
import CertainTeedPage from "@/pages/CertainTeedPage";
import JobCostingPage from "@/pages/JobCostingPage";
import APIKeysPage from "@/pages/APIKeysPage";
import IntegrationSettingsPage from "@/pages/IntegrationSettingsPage";
import PayoutsPage from "@/pages/PayoutsPage";
import AnalyticsPage from "@/pages/AnalyticsPage";
import InvoicesPage from "@/pages/InvoicesPage";
import InvoiceHistoryPage from "@/pages/InvoiceHistoryPage";
import CustomerPortalPage from "@/pages/CustomerPortalPage";
import CustomerPortalView from "@/pages/CustomerPortalView";
import ProductsPage from "@/pages/ProductsPage";
import CommunicationsPage from "@/pages/CommunicationsPage";
import MarketingPage from "@/pages/MarketingPage";
import PhotoDocPage from "@/pages/PhotoDocPage";
import PhotoReportView from "@/pages/PhotoReportView";
import PaymentSuccessPage from "@/pages/PaymentSuccessPage";
import QuickInspectionPage from "@/pages/QuickInspectionPage";
import CustomerProposalPortal from "@/pages/CustomerProposalPortal";
import ContingencySigningPage from "@/pages/ContingencySigningPage";
import LeadCarouselPage from "@/pages/LeadCarouselPage";
import LeadCenterPage from "@/pages/LeadCenterPage";
import PerformancePage from "@/pages/PerformancePage";
import QuickQuotePage from "@/pages/QuickQuotePage";
import PublicEstimatorPage from "@/pages/PublicEstimatorPage";
import KnockingPage from "@/pages/KnockingPage";
import DailyMissionPage from "@/pages/DailyMissionPage";
import InspectionChecklistPage from "@/pages/InspectionChecklistPage";
import CommunicationAutomationPage from "@/pages/CommunicationAutomationPage";
import TimeOffPage from "@/pages/TimeOffPage";
import MyProfilePage from "@/pages/MyProfilePage";
import GoalsTrackerPage from "@/pages/GoalsTrackerPage";
import RankLeaderboardPage from "@/pages/RankLeaderboardPage";
import TeamManagementPage from "@/pages/admin/TeamManagementPage";
import TeamCompetitionPage from "@/pages/TeamCompetitionPage";
import MyCalendarPage from "@/pages/MyCalendarPage";
import ProfitabilityPage from "@/pages/ProfitabilityPage";
import PMPortalPage from "@/pages/PMPortalPage";
import ServiceKeysPage from "@/pages/ServiceKeysPage";
import LeadSourcesPage from "@/pages/LeadSourcesPage";
import SecurityPage from "@/pages/SecurityPage";
import HomeownerPortalPage from "@/pages/HomeownerPortalPage";
import AutomationsPage from "@/pages/AutomationsPage";
import AISMSAgentPage from "@/pages/AISMSAgentPage";
import AIReviewAgentPage from "@/pages/AIReviewAgentPage";
import AIChatWidgetPage from "@/pages/AIChatWidgetPage";
import AIReceptionistPage from "@/pages/AIReceptionistPage";
import AIColdCallerPage from "@/pages/AIColdCallerPage";
import AIEmailNurturePage from "@/pages/AIEmailNurturePage";
import AIEstimatorPage from "@/pages/AIEstimatorPage";
import AIPipelineCoachPage from "@/pages/AIPipelineCoachPage";
import SmartSupplementPage from "@/pages/SmartSupplementPage";
import AIDocumentProcessorPage from "@/pages/AIDocumentProcessorPage";
import AISchedulingAgentPage from "@/pages/AISchedulingAgentPage";
import AIReportingAgentPage from "@/pages/AIReportingAgentPage";
import AIMaterialOrderingAgentPage from "@/pages/AIMaterialOrderingAgentPage";
import AIAgentsDashboard from "@/pages/AIAgentsDashboard";
import NotificationsDropdown from "@/components/NotificationsDropdown";
import UserProfileDropdown from "@/components/UserProfileDropdown";
import DailyBriefing from "@/components/DailyBriefing";
import { toast } from "sonner";
import { Search, Check, Loader2, Upload, Sparkles } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';
export const API = `${BACKEND_URL}/api`;
const WS_URL = BACKEND_URL ? BACKEND_URL.replace('https://', 'wss://').replace('http://', 'ws://') : '';

// Yard Sign Photo Modal Component
const YardSignModal = ({ isOpen, onClose, currentUser, API }) => {
  const [contacts, setContacts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedContact, setSelectedContact] = useState(null);
  const [photoData, setPhotoData] = useState(null);
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [gpsLocation, setGpsLocation] = useState(null);
  const fileInputRef = useRef(null);

  // Load contacts and GPS on mount
  useEffect(() => {
    if (isOpen && currentUser?.id) {
      fetchContacts();
      // Get GPS location
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => setGpsLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => console.log("GPS not available")
        );
      }
    }
  }, [isOpen, currentUser?.id]);

  const fetchContacts = async () => {
    setIsLoading(true);
    try {
      const res = await axios.get(`${API}/contacts?rep_id=${currentUser.id}&status=approved,in_progress`);
      setContacts(res.data || []);
    } catch (e) {
      console.error("Error loading contacts:", e);
    }
    setIsLoading(false);
  };

  const handlePhotoCapture = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setPhotoData(event.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    if (!selectedContact || !photoData) {
      toast.error("Please select a job and take a photo");
      return;
    }

    setIsUploading(true);
    try {
      await axios.post(`${API}/yard-signs`, {
        contact_id: selectedContact.id,
        rep_id: currentUser.id,
        photo_data: photoData,
        notes: notes,
        location: gpsLocation
      });
      
      toast.success("Yard sign photo uploaded! +50 points");
      onClose();
      setPhotoData(null);
      setSelectedContact(null);
      setNotes("");
    } catch (e) {
      console.error("Upload error:", e);
      toast.error(e.response?.data?.detail || "Failed to upload photo");
    }
    setIsUploading(false);
  };

  // Filter contacts based on search
  const filteredContacts = contacts.filter(c => 
    c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.address?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end lg:items-center justify-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="w-full max-w-lg bg-zinc-900 rounded-t-3xl lg:rounded-2xl max-h-[90vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
              <Image className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Yard Sign Photo</h3>
              <p className="text-xs text-zinc-500">Upload for +50 Turf War points</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg">
            <X className="w-5 h-5 text-zinc-400" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto max-h-[70vh]">
          {/* Photo Capture */}
          <div>
            <label className="text-sm text-zinc-400 mb-2 block">Yard Sign Photo</label>
            {photoData ? (
              <div className="relative">
                <img 
                  src={photoData} 
                  alt="Yard sign preview" 
                  className="w-full h-48 object-cover rounded-xl"
                />
                <button
                  onClick={() => setPhotoData(null)}
                  className="absolute top-2 right-2 p-1.5 bg-red-500 rounded-full"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-zinc-700 rounded-xl cursor-pointer hover:border-emerald-500/50 transition-colors bg-zinc-800/50">
                <Upload className="w-10 h-10 text-zinc-500 mb-2" />
                <span className="text-sm text-zinc-400">Tap to take photo</span>
                <span className="text-xs text-zinc-500">or choose from gallery</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoCapture}
                />
              </label>
            )}
          </div>

          {/* Job Selection */}
          <div>
            <label className="text-sm text-zinc-400 mb-2 block">Select Job</label>
            
            {/* Search */}
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or address..."
                className="w-full pl-10 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* Contact List */}
            <div className="max-h-48 overflow-y-auto space-y-2 bg-zinc-800/50 rounded-xl p-2">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
                </div>
              ) : filteredContacts.length === 0 ? (
                <div className="text-center py-8 text-zinc-500 text-sm">
                  No approved jobs found
                </div>
              ) : (
                filteredContacts.map(contact => (
                  <button
                    key={contact.id}
                    onClick={() => setSelectedContact(contact)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg transition-colors ${
                      selectedContact?.id === contact.id
                        ? "bg-emerald-500/20 border border-emerald-500/50"
                        : "bg-zinc-800 hover:bg-zinc-700"
                    }`}
                  >
                    <div className="flex-1 text-left">
                      <p className="font-medium text-sm">{contact.name}</p>
                      <p className="text-xs text-zinc-500 truncate">{contact.address}</p>
                    </div>
                    {selectedContact?.id === contact.id && (
                      <Check className="w-5 h-5 text-emerald-500" />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-sm text-zinc-400 mb-2 block">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes about the yard sign placement..."
              rows={2}
              className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-sm focus:border-emerald-500 focus:outline-none resize-none"
            />
          </div>

          {/* GPS Status */}
          {gpsLocation && (
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <MapPin className="w-3 h-3" />
              <span>GPS location captured</span>
            </div>
          )}
        </div>

        {/* Upload Button */}
        <div className="p-4 border-t border-zinc-800">
          <button
            onClick={handleUpload}
            disabled={!photoData || !selectedContact || isUploading}
            className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            data-testid="upload-yard-sign-btn"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="w-5 h-5" />
                Upload Yard Sign Photo
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

// Sidebar groups - RESTRUCTURED per user requirements
// Admin & Profile items moved to UserProfileDropdown for cleaner sidebar
// Dashboard now includes Daily Mission, Weekly Goals, Leaderboard, Suggested Tasks, Performance
// Daily Mission removed from sidebar (integrated into Dashboard)
// My Calendar added as top-level item
// Profitability added under Sales
const sidebarGroups = [
  {
    id: "competition",
    label: "COMPETITION",
    icon: Trophy,
    items: [
      { id: "leaderboard", label: "Rank Leaderboard", icon: Trophy },
      { id: "team-war", label: "Turf War", icon: Swords },
      { id: "goals-tracker", label: "Goals & Incentives", icon: Target },
    ]
  },
  {
    id: "sales",
    label: "SALES",
    icon: DollarSign,
    items: [
      { id: "lead-center", label: "Lead Center", icon: RefreshCw },
      { id: "gmail", label: "Gmail", icon: Mail },
      { id: "performance", label: "Performance", icon: BarChart3 },
    ]
  },
  {
    id: "ai-agents-group",
    label: "AI AGENTS",
    icon: Sparkles,
    items: [
      { id: "ai-agents-dashboard", label: "Agent Command Center", icon: Bot },
    ]
  },
  {
    id: "resources",
    label: "RESOURCES",
    icon: BookOpen,
    items: [
      { id: "products", label: "Products", icon: Package },
      { id: "ai-chat", label: "Claims Knowledge Base", icon: MessageSquare },
      { id: "project-gallery", label: "Project Photos", icon: Camera },
      { id: "before-after", label: "Before & After", icon: Image },
      { id: "contacts", label: "Important Contacts", icon: UserPlus },
    ]
  }
];

// Mobile nav tabs - key pages for quick access
const mobileNavTabs = ["crm", "my-calendar", "dashboard", "marketing", "analytics"];

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showBriefing, setShowBriefing] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [portalToken, setPortalToken] = useState(null);
  const [photoReportToken, setPhotoReportToken] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [proposalView, setProposalView] = useState(false);
  const [estimatorView, setEstimatorView] = useState(false);
  const [contingencySigningView, setContingencySigningView] = useState(false);
  const [homeownerPortalToken, setHomeownerPortalToken] = useState(null);
  const [ws, setWs] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState([]); // All collapsed by default
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // Always expanded - full text labels visible
  const [showQuickInspection, setShowQuickInspection] = useState(false); // Quick inspection modal
  const [showYardSignModal, setShowYardSignModal] = useState(false); // Yard sign photo modal
  const [selectedJobId, setSelectedJobId] = useState(null); // For Job Card full page view

  // Online/Offline status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // WebSocket connection with keep-alive
  useEffect(() => {
    if (currentUser && isOnline && WS_URL) {
      let websocket;
      let pingInterval;
      try {
        websocket = new WebSocket(`${WS_URL}/ws/${currentUser.id}`);
        websocket.onopen = () => {
          console.log('WebSocket connected');
          pingInterval = setInterval(() => {
            if (websocket.readyState === WebSocket.OPEN) {
              websocket.send(JSON.stringify({ type: 'ping' }));
            }
          }, 30000);
        };
        websocket.onmessage = (event) => {
          const data = JSON.parse(event.data);
          if (data.type === 'notification') {
            console.log('Real-time update:', data);
          }
        };
        websocket.onclose = () => {
          console.log('WebSocket disconnected');
          if (pingInterval) clearInterval(pingInterval);
        };
        websocket.onerror = (e) => console.log('WebSocket error:', e);
        setWs(websocket);
        return () => {
          if (pingInterval) clearInterval(pingInterval);
          websocket.close();
        };
      } catch (e) {
        console.log('WebSocket connection error:', e);
      }
    }
  }, [currentUser, isOnline]);

  // Daily briefing check
  useEffect(() => {
    if (currentUser) {
      const lastBriefing = localStorage.getItem('last_briefing_date');
      const today = new Date().toDateString();
      const hour = new Date().getHours();
      if (lastBriefing !== today && hour >= 7) {
        setShowBriefing(true);
        localStorage.setItem('last_briefing_date', today);
      }
    }
  }, [currentUser]);

  // Check for special routes
  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith('/portal/')) {
      setPortalToken(path.replace('/portal/', ''));
    } else if (path.startsWith('/photo-report/')) {
      setPhotoReportToken(path.replace('/photo-report/', ''));
    } else if (path.startsWith('/payment-success')) {
      setPaymentSuccess(true);
    } else if (path.startsWith('/proposal/')) {
      setProposalView(true);
    } else if (path.startsWith('/sign-agreement/')) {
      setContingencySigningView(true);
    } else if (path.startsWith('/estimate/') || path.startsWith('/quote/')) {
      setEstimatorView(true);
    } else if (path.startsWith('/homeowner-portal/')) {
      setHomeownerPortalToken(path.replace('/homeowner-portal/', ''));
    }
    setIsLoading(false);
  }, []);

  const handleLogin = (user) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveTab("dashboard");
    localStorage.removeItem('last_briefing_date');
  };

  const toggleGroup = (groupId) => {
    setExpandedGroups(prev => 
      prev.includes(groupId) 
        ? prev.filter(id => id !== groupId)
        : [...prev, groupId]
    );
  };

  const renderPage = () => {
    const props = { currentUser, API, setActiveTab };
    switch (activeTab) {
      case "dashboard": return <DashboardPage {...props} />;
      case "crm": return <CRMPage {...props} onJobSelect={(jobId) => { setSelectedJobId(jobId); setActiveTab("job-card"); setIsMenuOpen(false); }} onNavigate={(tabId) => setActiveTab(tabId)} />;
      case "policies": return <PoliciesPage {...props} />;
      case "commissions": return <CommissionsPage {...props} />;
      case "schedule": return <SchedulePage {...props} />;
      case "contacts": return <ContactsPage {...props} />;
      case "goals": return <GoalsPage {...props} />;
      case "arena": return <ArenaPage {...props} />;
      case "leaderboard": return <RankLeaderboardPage {...props} />;
      case "goals-tracker": return <GoalsTrackerPage {...props} />;
      case "team-war": return <TeamCompetitionPage {...props} />;
      case "gallery": return <GalleryPage {...props} />;
      case "project-gallery": return <GalleryPage {...props} mode="project-gallery" />;
      case "before-after": return <GalleryPage {...props} mode="before-after" />;
      case "certainteed": return <CertainTeedPage {...props} />;
      case "social": return <SocialPostsPage {...props} />;
      case "ai-chat": return <AIChatPage {...props} />;
      case "job-costing": return <JobCostingPage {...props} />;
      case "payouts": return <PayoutsPage {...props} />;
      case "analytics": return <AnalyticsPage {...props} />;
      case "api-keys": return <APIKeysPage {...props} />;
      case "integrations": return <IntegrationSettingsPage {...props} />;
      case "automations": return <CommunicationAutomationPage {...props} />;
      case "automation-center": return <AutomationsPage {...props} />;
      case "ai-agents-dashboard": return <AIAgentsDashboard {...props} onNavigate={(id) => setActiveTab(id)} />;
      case "ai-sms-agent": return <AISMSAgentPage {...props} />;
      case "ai-review-agent": return <AIReviewAgentPage {...props} />;
      case "ai-chat-widget": return <AIChatWidgetPage {...props} />;
      case "ai-receptionist": return <AIReceptionistPage {...props} />;
      case "ai-cold-caller": return <AIColdCallerPage {...props} />;
      case "ai-email-nurture": return <AIEmailNurturePage {...props} />;
      case "ai-estimator": return <AIEstimatorPage {...props} />;
      case "ai-pipeline-coach": return <AIPipelineCoachPage {...props} />;
      case "smart-supplement": return <SmartSupplementPage {...props} />;
      case "ai-document-processor": return <AIDocumentProcessorPage {...props} />;
      case "ai-scheduling-agent": return <AISchedulingAgentPage {...props} />;
      case "ai-reporting-agent": return <AIReportingAgentPage {...props} />;
      case "ai-material-ordering": return <AIMaterialOrderingAgentPage {...props} />;
      case "my-profile": return <MyProfilePage {...props} />;
      case "invoices": return <InvoicesPage {...props} />;
      case "invoice-history": return <InvoiceHistoryPage {...props} />;
      case "customer-portal": return <CustomerPortalPage {...props} />;
      case "products": return <ProductsPage {...props} />;
      case "communications": return <CommunicationsPage {...props} />;
      case "marketing": return <MarketingPage {...props} />;
      case "photos": return <PhotoDocPage {...props} />;
      case "quick-inspection": return <QuickInspectionPage {...props} />;
      case "lead-carousel": return <LeadCarouselPage {...props} />;
      case "lead-center": return <LeadCenterPage {...props} />;
      case "performance": return <PerformancePage {...props} />;
      case "gmail": return <CommunicationsPage {...props} />;
      case "quickquote": return <QuickQuotePage {...props} />;
      case "knocking": return <KnockingPage {...props} />;
      case "daily-mission": return <DailyMissionPage {...props} />;
      case "inspection-checklist": return <InspectionChecklistPage {...props} />;
      case "my-calendar": return <MyCalendarPage currentUser={currentUser} />;
      case "profitability": return <ProfitabilityPage {...props} />;
      case "pm-portal": return <PMPortalPage currentUser={currentUser} />;
      case "team-management": return <TeamManagementPage currentUser={currentUser} />;
      case "time-off": return <TimeOffPage currentUser={currentUser} />;
      case "service-keys": return <ServiceKeysPage currentUser={currentUser} API={API} />;
      case "lead-sources": return <LeadSourcesPage currentUser={currentUser} />;
      case "email-templates": return <EmailTemplatesPage currentUser={currentUser} />;
      case "email-automations": return <EmailAutomationsPage currentUser={currentUser} API={API} />;
      case "security": return <SecurityPage currentUser={currentUser} />;
      case "job-card": return <JobCardPage jobId={selectedJobId} currentUser={currentUser} onBack={() => { setSelectedJobId(null); setActiveTab("crm"); }} onNavigate={(tabId) => setActiveTab(tabId)} />;
      default: return <DashboardPage {...props} setActiveTab={setActiveTab} />;
    }
  };

  // Render customer portal view
  if (portalToken) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <CustomerPortalView token={portalToken} API={API} />
      </>
    );
  }

  // Render photo report view
  if (photoReportToken) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <PhotoReportView token={photoReportToken} API={API} />
      </>
    );
  }

  // Render payment success
  if (paymentSuccess) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <PaymentSuccessPage API={API} />
      </>
    );
  }

  // Render customer proposal portal
  if (proposalView) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <CustomerProposalPortal />
      </>
    );
  }

  // Render contingency agreement signing page
  if (contingencySigningView) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <ContingencySigningPage />
      </>
    );
  }

  // Render public estimator
  if (estimatorView) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <PublicEstimatorPage />
      </>
    );
  }

  // Render homeowner self-service portal
  if (homeownerPortalToken) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <HomeownerPortalPage tokenProp={homeownerPortalToken} />
      </>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-16 h-16 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full"
        />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <LoginPage onLogin={handleLogin} API={API} />
      </>
    );
  }

  return (
    <>
      <Toaster position="top-center" richColors />
      
      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed top-0 left-0 right-0 bg-yellow-500 text-black text-center py-1 text-sm font-medium z-50">
          You're offline. Some features may be limited.
        </div>
      )}
      
      {/* Daily Briefing Modal */}
      {showBriefing && (
        <DailyBriefing 
          currentUser={currentUser} 
          API={API} 
          onClose={() => setShowBriefing(false)} 
        />
      )}
      
      <div className={`min-h-screen bg-gradient-to-br from-zinc-900 to-black ${!isOnline ? 'pt-6' : ''}`}>
        {/* Desktop Sidebar */}
        <aside 
          className="hidden lg:flex flex-col fixed left-0 top-0 h-screen bg-zinc-950/80 border-r border-zinc-800/50 z-40 w-64"
        >
          {/* Logo */}
          <div className="p-4 border-b border-zinc-800/50">
            <div className="logo-bordered inline-block">
              <img 
                src="/fr-logo.png" 
                alt="Firestone Restorations" 
                className="h-12 w-auto object-contain"
              />
            </div>
          </div>

          {/* User Profile Dropdown */}
          <div className="border-b border-zinc-800/50 p-3">
            <UserProfileDropdown 
              currentUser={currentUser}
              onNavigate={(tabId) => setActiveTab(tabId)}
              onLogout={handleLogout}
            />
            
            {/* Action Row */}
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={() => setActiveTab("quick-inspection")}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber rounded-xl hover:shadow-lg hover:shadow-firestone-orange/40 transition-all"
                title="Quick Inspection"
                data-testid="quick-inspection-btn"
              >
                <Camera className="w-4 h-4 text-white" />
                <span className="text-white text-xs font-bold">INSPECT</span>
              </button>
              
              {/* Notification Bell */}
              <NotificationBell userId={currentUser?.id} />
            </div>
          </div>

          {/* Dashboard Link */}
          <div className="px-2 pt-2">
            <button
              onClick={() => setActiveTab("dashboard")}
              data-testid="nav-dashboard"
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                activeTab === "dashboard"
                  ? "bg-firestone-orange/20 text-firestone-orange border-l-2 border-firestone-orange"
                  : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              Dashboard
            </button>
          </div>

          {/* CRM Pipeline - MAJOR STANDALONE TAB */}
          <div className="px-2 pt-1">
            <button
              onClick={() => setActiveTab("crm")}
              data-testid="nav-crm"
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                activeTab === "crm"
                  ? "bg-gradient-to-r from-firestone-orange to-red-500 text-white shadow-lg shadow-firestone-orange/30"
                  : "bg-zinc-800/50 text-zinc-300 hover:bg-zinc-700/50 border border-zinc-700/50"
              }`}
            >
              <UserCircle className="w-4 h-4 shrink-0" />
              CRM Pipeline
            </button>
          </div>

          {/* My Calendar - TOP LEVEL TAB */}
          <div className="px-2 pt-1">
            <button
              onClick={() => setActiveTab("my-calendar")}
              data-testid="nav-my-calendar"
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                activeTab === "my-calendar"
                  ? "bg-gradient-to-r from-zinc-600 to-zinc-500 text-white shadow-lg"
                  : "bg-zinc-800/50 text-zinc-300 hover:bg-zinc-700/50 border border-zinc-700/50"
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              My Calendar
            </button>
          </div>

          {/* Marketing Hub - TOP LEVEL TAB */}
          <div className="px-2 pt-1">
            <button
              onClick={() => setActiveTab("marketing")}
              data-testid="nav-marketing"
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                activeTab === "marketing"
                  ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/30"
                  : "bg-zinc-800/50 text-zinc-300 hover:bg-zinc-700/50 border border-zinc-700/50"
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              Marketing Hub
            </button>
          </div>

          {/* Build Schedule - TOP LEVEL TAB */}
          <div className="px-2 pt-1">
            <button
              onClick={() => setActiveTab("schedule")}
              data-testid="nav-schedule"
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                activeTab === "schedule"
                  ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/30"
                  : "bg-zinc-800/50 text-zinc-300 hover:bg-zinc-700/50 border border-zinc-700/50"
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              Build Schedule
            </button>
          </div>

          {/* Grouped Navigation */}
          <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
            {sidebarGroups.map(group => {
              const isExpanded = expandedGroups.includes(group.id);
              
              return (
                <div key={group.id} className="mb-1">
                  {/* Group Header - collapsible toggle */}
                  <button
                    onClick={() => toggleGroup(group.id)}
                    data-testid={`group-${group.id}`}
                    className="w-full flex items-center justify-between px-3 py-2.5 text-[11px] font-bold text-zinc-500 hover:text-zinc-300 tracking-wider uppercase transition-colors rounded-lg hover:bg-zinc-800/30"
                  >
                    <span className="flex items-center gap-2">
                      <group.icon className="w-4 h-4" />
                      {group.label}
                    </span>
                    <ChevronRight className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                  </button>
                  
                  {/* Group Items - animated expand/collapse */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="ml-2 border-l border-zinc-800 pl-2 space-y-0.5 py-1">
                          {group.items.map(item => (
                            <button
                              key={item.id}
                              onClick={() => {
                                setActiveTab(item.id);
                                setIsMenuOpen(false);
                              }}
                              data-testid={`nav-${item.id}`}
                              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all ${
                                activeTab === item.id
                                  ? "bg-firestone-orange/20 text-firestone-orange"
                                  : "text-zinc-400 hover:bg-zinc-800/50 hover:text-white"
                              }`}
                            >
                              <item.icon className="w-4 h-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Header */}
        <header className="lg:hidden fixed top-0 left-0 right-0 h-20 bg-zinc-950/95 backdrop-blur-lg border-b border-zinc-800/50 z-40 flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-3 hover:bg-zinc-800 rounded-xl active:scale-95 transition-transform"
              data-testid="mobile-menu-btn"
            >
              {isMenuOpen ? <X className="w-8 h-8" /> : <Menu className="w-8 h-8" />}
            </button>
            <div className="logo-bordered inline-block">
              <img 
                src="/fr-logo.png" 
                alt="Firestone Restorations" 
                className="h-10 w-auto object-contain"
              />
            </div>
          </div>
          <NotificationsDropdown currentUser={currentUser} API={API} />
        </header>

        {/* Mobile Menu Overlay */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 bg-black/80 z-50"
              onClick={() => setIsMenuOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Mobile Sidebar */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25 }}
              className="lg:hidden fixed left-0 top-20 bottom-24 w-72 bg-zinc-950 border-r border-zinc-800 z-50 overflow-y-auto"
            >
              <nav className="p-3 space-y-2">
                <button
                  onClick={() => { setActiveTab("dashboard"); setIsMenuOpen(false); }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium ${
                    activeTab === "dashboard" ? "bg-firestone-orange/20 text-firestone-orange" : "text-zinc-400"
                  }`}
                >
                  <LayoutDashboard className="w-5 h-5" />
                  Dashboard
                </button>
                <button
                  onClick={() => { setActiveTab("crm"); setIsMenuOpen(false); }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium ${
                    activeTab === "crm" ? "bg-gradient-to-r from-firestone-orange to-red-500 text-white" : "bg-zinc-800/50 text-zinc-300 border border-zinc-700/50"
                  }`}
                >
                  <UserCircle className="w-5 h-5" />
                  CRM Pipeline
                </button>
                <button
                  onClick={() => { setActiveTab("my-calendar"); setIsMenuOpen(false); }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium ${
                    activeTab === "my-calendar" ? "bg-gradient-to-r from-zinc-600 to-zinc-500 text-white" : "bg-zinc-800/50 text-zinc-300 border border-zinc-700/50"
                  }`}
                >
                  <Calendar className="w-5 h-5" />
                  My Calendar
                </button>
                {sidebarGroups.map(group => (
                  <div key={group.id} className="mt-3">
                    <button
                      onClick={() => toggleGroup(group.id)}
                      className="w-full flex items-center justify-between px-4 py-2 text-xs font-bold text-zinc-500 tracking-wider uppercase"
                    >
                      <span className="flex items-center gap-2">
                        <group.icon className="w-5 h-5" />
                        {group.label}
                      </span>
                      <ChevronRight className={`w-4 h-4 transition-transform ${expandedGroups.includes(group.id) ? 'rotate-90' : ''}`} />
                    </button>
                    <AnimatePresence>
                      {expandedGroups.includes(group.id) && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden ml-2 border-l border-zinc-800 pl-2"
                        >
                          {group.items.map(item => (
                            <button
                              key={item.id}
                              onClick={() => { setActiveTab(item.id); setIsMenuOpen(false); }}
                              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm ${
                                activeTab === item.id ? "bg-firestone-orange/20 text-firestone-orange" : "text-zinc-400"
                              }`}
                            >
                              <item.icon className="w-4 h-4" />
                              {item.label}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </nav>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <main className="min-h-screen pt-20 lg:pt-0 pb-24 lg:pb-0 lg:ml-64">
          {renderPage()}
        </main>

        {/* Mobile Floating Action Button (FAB) - Quick Actions */}
        <div className="lg:hidden fixed bottom-28 right-4 z-50">
          <button
            onClick={() => setShowQuickInspection(true)}
            className="w-20 h-20 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber text-white shadow-xl shadow-firestone-orange/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
            data-testid="mobile-fab-button"
          >
            <Plus className="w-10 h-10" />
          </button>
        </div>

        {/* Quick Actions Modal */}
        <AnimatePresence>
          {showQuickInspection && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-end lg:items-center justify-center"
              onClick={() => setShowQuickInspection(false)}
            >
              <motion.div
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "100%", opacity: 0 }}
                transition={{ type: "spring", damping: 25, stiffness: 300 }}
                className="bg-zinc-900 rounded-t-3xl lg:rounded-2xl w-full lg:max-w-md max-h-[85vh] overflow-hidden"
                onClick={e => e.stopPropagation()}
              >
                {/* Header */}
                <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
                      <Plus className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h2 className="font-heading font-bold text-lg">Quick Actions</h2>
                      <p className="text-xs text-zinc-500">What would you like to do?</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowQuickInspection(false)}
                    className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Actions */}
                <div className="p-4 space-y-3">
                  {/* Quick Inspection - PRIMARY ACTION */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setActiveTab("quick-inspection");
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-gradient-to-r from-firestone-orange/20 to-firestone-amber/20 border border-firestone-orange/30 hover:border-firestone-orange/50 rounded-xl transition-colors"
                    data-testid="quick-inspection-action"
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
                      <Camera className="w-6 h-6 text-white" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold text-firestone-orange">Quick Inspection</p>
                      <p className="text-sm text-zinc-400">Take photos, voice notes, generate AI report</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-firestone-orange" />
                  </button>

                  {/* Door Knocking */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setActiveTab("knocking");
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors"
                    data-testid="quick-knocking"
                  >
                    <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center">
                      <Home className="w-6 h-6 text-amber-400" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">Door Knocking</p>
                      <p className="text-sm text-zinc-500">Track canvassing progress</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-500" />
                  </button>

                  {/* Yard Sign Photo */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setShowYardSignModal(true);
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors"
                    data-testid="quick-yard-sign"
                  >
                    <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                      <Image className="w-6 h-6 text-emerald-400" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">Yard Sign Photo</p>
                      <p className="text-sm text-zinc-500">Upload yard sign photo for a job</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-500" />
                  </button>

                  {/* Schedule Follow-Up */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setActiveTab("schedule");
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors"
                    data-testid="quick-schedule-followup"
                  >
                    <div className="w-12 h-12 rounded-xl bg-cyan-500/20 flex items-center justify-center">
                      <Clock className="w-6 h-6 text-cyan-400" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">Schedule Follow-Up</p>
                      <p className="text-sm text-zinc-500">Book a follow-up appointment</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-500" />
                  </button>

                  {/* My Calendar */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setActiveTab("my-calendar");
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors"
                    data-testid="quick-my-calendar"
                  >
                    <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                      <Calendar className="w-6 h-6 text-green-400" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">My Calendar</p>
                      <p className="text-sm text-zinc-500">View and manage your schedule</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-500" />
                  </button>

                  {/* Add New Contact */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setActiveTab("crm");
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors"
                    data-testid="quick-add-contact"
                  >
                    <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                      <UserPlus className="w-6 h-6 text-blue-400" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">Add New Contact</p>
                      <p className="text-sm text-zinc-500">Create a new lead or customer</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-500" />
                  </button>

                  {/* Create Proposal */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setActiveTab("crm");
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors"
                    data-testid="quick-create-proposal"
                  >
                    <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                      <FileText className="w-6 h-6 text-green-400" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">Create Proposal</p>
                      <p className="text-sm text-zinc-500">Start a new job proposal</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-500" />
                  </button>

                  {/* QuickQuote */}
                  <button
                    onClick={() => {
                      setShowQuickInspection(false);
                      setActiveTab("quickquote");
                    }}
                    className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors"
                    data-testid="quick-quote"
                  >
                    <div className="w-12 h-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                      <Calculator className="w-6 h-6 text-purple-400" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="font-semibold">QuickQuote</p>
                      <p className="text-sm text-zinc-500">Generate instant estimate link</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-500" />
                  </button>
                </div>

                {/* Bottom padding for safe area */}
                <div className="h-6" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-24 bg-zinc-950/95 backdrop-blur-lg border-t border-zinc-800/50 z-40 pb-safe">
          <div className="flex items-center justify-around h-full px-2">
            {mobileNavTabs.map(tabId => {
              const allItems = sidebarGroups.flatMap(g => g.items);
              let tab;
              if (tabId === "dashboard") {
                tab = { id: "dashboard", label: "Home", icon: LayoutDashboard };
              } else if (tabId === "crm") {
                tab = { id: "crm", label: "CRM", icon: UserCircle };
              } else if (tabId === "my-calendar") {
                tab = { id: "my-calendar", label: "Calendar", icon: Calendar };
              } else if (tabId === "marketing") {
                tab = { id: "marketing", label: "Marketing", icon: Share2 };
              } else if (tabId === "analytics") {
                tab = { id: "analytics", label: "Performance", icon: BarChart3 };
              } else {
                tab = allItems.find(t => t.id === tabId);
              }
              if (!tab) return null;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl transition-colors ${
                    activeTab === tab.id ? "text-firestone-orange bg-firestone-orange/10" : "text-zinc-500"
                  }`}
                  data-testid={`mobile-nav-${tab.id}`}
                >
                  <Icon className="w-8 h-8" />
                  <span className="text-xs font-medium">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Yard Sign Photo Modal */}
        <AnimatePresence>
          {showYardSignModal && (
            <YardSignModal 
              isOpen={showYardSignModal}
              onClose={() => setShowYardSignModal(false)}
              currentUser={currentUser}
              API={API}
            />
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

export default App;
