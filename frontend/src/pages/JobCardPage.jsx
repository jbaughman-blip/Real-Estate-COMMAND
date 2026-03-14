import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Edit, FileText, DollarSign, Clock, TrendingUp,
  Calendar, User, MapPin, Phone, Mail, Plus, Upload, Camera,
  Download, Eye, Check, AlertCircle, CreditCard, Send, X,
  ChevronRight, Image, File, Ruler, Package, Hammer, Calculator,
  Receipt, ClipboardList, Building, Star, MessageSquare, Filter,
  ShoppingCart
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

// Import tab components from JobDetailModal
import {
  OverviewTab,
  PhotosTab,
  DocumentsTab,
  ProposalsTab,
  BuildChecklistTab,
  MeasurementsTab,
  XactimateTab,
  MaterialsTab,
  LaborTab,
  CostingTab,
  PaymentsTab,
  AIActionsBar
} from "../components/JobDetailModal";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const JobCardPage = ({ jobId, currentUser, onBack, onNavigate }) => {
  const [contact, setContact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [photos, setPhotos] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [measurements, setMeasurements] = useState(null);
  const [estimates, setEstimates] = useState([]);
  const [materialOrders, setMaterialOrders] = useState([]);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  const tabs = [
    { id: "overview", label: "Overview", icon: User },
    { id: "photos", label: "Photos", icon: Camera },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "measurements", label: "Measurements", icon: Ruler },
    { id: "proposals", label: "Proposals", icon: FileText },
    { id: "build-checklist", label: "Build Checklist", icon: ClipboardList },
    { id: "materials", label: "Materials", icon: ShoppingCart },
    { id: "labor", label: "Labor", icon: Calculator },
    { id: "costing", label: "Job Costing", icon: DollarSign },
    { id: "xactimate", label: "Xactimate", icon: Calculator },
    { id: "payments", label: "Payments", icon: CreditCard },
  ];

  const statusColors = {
    lead: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    inspection_scheduled: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    inspection_completed: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    proposal_sent: "bg-purple-500/20 text-purple-400 border-purple-500/30",
    signed: "bg-green-500/20 text-green-400 border-green-500/30",
    in_progress: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
    completed: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    project_closed: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30"
  };

  const statusLabels = {
    lead: "Lead",
    inspection_scheduled: "Inspection Scheduled",
    inspection_completed: "Inspection Completed",
    proposal_sent: "Proposal Sent",
    signed: "Signed",
    in_progress: "In Production",
    completed: "Complete",
    project_closed: "Project Closed"
  };

  // Fetch job data
  const fetchJobData = useCallback(async () => {
    if (!jobId) return;
    setLoading(true);
    try {
      // Try to get from contacts collection first (where CRM data is stored)
      let contactRes;
      try {
        contactRes = await axios.get(`${API}/contacts/${jobId}`);
      } catch {
        // Fallback to jobs endpoint
        contactRes = await axios.get(`${API}/jobs/${jobId}`);
      }
      setContact(contactRes.data);

      // Fetch related data in parallel
      const [photosRes, docsRes, proposalsRes, ordersRes] = await Promise.all([
        axios.get(`${API}/photos?contact_id=${jobId}`).catch(() => ({ data: [] })),
        axios.get(`${API}/documents?contact_id=${jobId}`).catch(() => ({ data: [] })),
        axios.get(`${API}/proposals?contact_id=${jobId}`).catch(() => ({ data: [] })),
        axios.get(`${API}/materials/orders?contact_id=${jobId}`).catch(() => ({ data: [] })),
      ]);
      setPhotos(photosRes.data || []);
      setDocuments(docsRes.data || []);
      setProposals(proposalsRes.data || []);
      setMaterialOrders(ordersRes.data || []);

      // Fetch measurements
      try {
        const measureRes = await axios.get(`${API}/measurements/${jobId}`);
        setMeasurements(measureRes.data);
      } catch {
        setMeasurements(null);
      }

      // Fetch estimates
      try {
        const estRes = await axios.get(`${API}/estimates?contact_id=${jobId}`);
        setEstimates(estRes.data || []);
      } catch {
        setEstimates([]);
      }
    } catch (err) {
      console.error("Error fetching job:", err);
      toast.error("Failed to load job data");
    }
    setLoading(false);
  }, [jobId]);

  useEffect(() => {
    fetchJobData();
  }, [fetchJobData]);

  const calculateKPIs = () => {
    const jobValue = contact?.contract_amount || contact?.estimated_value || 0;
    const materialsCost = contact?.materials_cost || 0;
    const laborCost = contact?.labor_cost || 0;
    const totalCost = materialsCost + laborCost;
    const profit = jobValue - totalCost;
    const margin = jobValue > 0 ? (profit / jobValue) * 100 : 0;
    const daysInPipeline = contact?.created_at 
      ? Math.floor((new Date() - new Date(contact.created_at)) / (1000 * 60 * 60 * 24))
      : 0;
    const balanceDue = contact?.balance_due || jobValue;

    return { jobValue, materialsCost, laborCost, profit, margin, daysInPipeline, balanceDue };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-12 h-12 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <AlertCircle className="w-16 h-16 text-red-500" />
        <p className="text-xl text-zinc-400">Job not found</p>
        <button onClick={onBack} className="text-firestone-orange hover:underline">
          Return to jobs
        </button>
      </div>
    );
  }

  const kpis = calculateKPIs();

  return (
    <div className="min-h-screen pb-24">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-zinc-900/95 backdrop-blur-xl border-b border-firestone-orange/20">
        <div className="px-4 md:px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <button
                onClick={onBack}
                className="mt-1 p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors"
                data-testid="job-back-btn"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-xl md:text-2xl font-semibold text-white">
                  {contact.name || "Unnamed Job"}
                </h1>
                <div className="flex items-center gap-2 mt-1 text-sm text-zinc-400">
                  <MapPin className="w-4 h-4" />
                  <span>{contact.address || "No address"}{contact.city ? `, ${contact.city}` : ""}</span>
                </div>
                <div className="flex items-center gap-3 mt-2">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium border ${statusColors[contact.status] || statusColors.lead}`}>
                    {statusLabels[contact.status] || contact.status || "Lead"}
                  </span>
                  {contact.rep_name && (
                    <div className="flex items-center gap-2 text-sm text-zinc-400">
                      <div className="w-6 h-6 rounded-full bg-firestone-orange/20 flex items-center justify-center">
                        <User className="w-3 h-3 text-firestone-orange" />
                      </div>
                      <span>{contact.rep_name}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button className="hidden md:flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm transition-colors">
                <Edit className="w-4 h-4" />
                Edit Job
              </button>
              <button 
                onClick={() => setActiveTab("proposals")}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber rounded-xl text-sm font-medium text-white hover:shadow-lg hover:shadow-firestone-orange/30 transition-all"
              >
                <FileText className="w-4 h-4" />
                <span className="hidden md:inline">Generate Proposal</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Bubbles */}
      <div className="px-4 md:px-6 py-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <KPIBubble
            label="Job Value"
            value={`$${kpis.jobValue.toLocaleString()}`}
            icon={DollarSign}
            gradient="bg-gradient-to-br from-emerald-500 via-emerald-600 to-green-700 shadow-emerald-500/20 hover:shadow-emerald-500/30"
          />
          <KPIBubble
            label="Materials Cost"
            value={`$${kpis.materialsCost.toLocaleString()}`}
            icon={Package}
            gradient="bg-gradient-to-br from-red-500 via-red-600 to-rose-700 shadow-red-500/20 hover:shadow-red-500/30"
          />
          <KPIBubble
            label="Labor Cost"
            value={`$${kpis.laborCost.toLocaleString()}`}
            icon={Hammer}
            gradient="bg-gradient-to-br from-red-500 via-red-600 to-rose-700 shadow-red-500/20 hover:shadow-red-500/30"
          />
          <KPIBubble
            label="Profit Margin"
            value={`${kpis.margin.toFixed(1)}%`}
            icon={TrendingUp}
            gradient="bg-gradient-to-br from-emerald-500 via-emerald-600 to-green-700 shadow-emerald-500/20 hover:shadow-emerald-500/30"
          />
          <KPIBubble
            label="Days in Pipeline"
            value={kpis.daysInPipeline}
            icon={Clock}
            gradient="bg-gradient-to-br from-zinc-500 via-zinc-600 to-slate-700 shadow-zinc-500/20 hover:shadow-zinc-500/30"
          />
          <KPIBubble
            label="Balance Due"
            value={`$${kpis.balanceDue.toLocaleString()}`}
            icon={CreditCard}
            gradient={kpis.balanceDue > 0 
              ? "bg-gradient-to-br from-orange-500 via-orange-600 to-amber-700 shadow-orange-500/20 hover:shadow-orange-500/30" 
              : "bg-gradient-to-br from-emerald-500 via-emerald-600 to-green-700 shadow-emerald-500/20 hover:shadow-emerald-500/30"}
          />
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="px-4 md:px-6 mb-6">
        <div className="flex overflow-x-auto gap-1 pb-2 scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? "bg-gradient-to-r from-firestone-orange to-firestone-amber text-white shadow-lg shadow-firestone-orange/30"
                  : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              }`}
              data-testid={`tab-${tab.id}`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content - Using existing components from JobDetailModal */}
      <div className="px-4 md:px-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="min-h-[500px]"
          >
            {activeTab === "overview" && (
              <OverviewTab 
                contact={contact} 
                API={API} 
                onUpdate={fetchJobData}
              />
            )}
            {activeTab === "photos" && (
              <PhotosTab 
                photos={photos}
                contact={contact}
                API={API}
                onRefresh={fetchJobData}
                selectedPhoto={selectedPhoto}
                setSelectedPhoto={setSelectedPhoto}
                currentUser={currentUser}
              />
            )}
            {activeTab === "documents" && (
              <DocumentsTab 
                documents={documents}
                contact={contact}
                API={API}
                onRefresh={fetchJobData}
                currentUser={currentUser}
              />
            )}
            {activeTab === "measurements" && (
              <MeasurementsTab 
                measurements={measurements}
                contact={contact}
                API={API}
                onRefresh={fetchJobData}
              />
            )}
            {activeTab === "proposals" && (
              <ProposalsTab 
                proposals={proposals}
                contact={contact}
                API={API}
                onRefresh={fetchJobData}
                currentUser={currentUser}
              />
            )}
            {activeTab === "build-checklist" && (
              <BuildChecklistTab 
                contact={contact}
                API={API}
                onRefresh={fetchJobData}
                currentUser={currentUser}
              />
            )}
            {activeTab === "materials" && (
              <MaterialsTab 
                orders={materialOrders}
                contact={contact}
                API={API}
                onRefresh={fetchJobData}
              />
            )}
            {activeTab === "labor" && (
              <LaborTab 
                contact={contact}
                API={API}
                measurements={measurements}
                materialOrders={materialOrders}
                currentUser={currentUser}
              />
            )}
            {activeTab === "costing" && (
              <CostingTab 
                contact={contact}
                API={API}
                measurements={measurements}
              />
            )}
            {activeTab === "xactimate" && (
              <XactimateTab 
                estimates={estimates}
                contact={contact}
                API={API}
                onRefresh={fetchJobData}
              />
            )}
            {activeTab === "payments" && (
              <PaymentsTab 
                contact={contact}
                API={API}
                currentUser={currentUser}
                proposals={proposals}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Floating AI Actions Bar */}
      {contact && (
        <AIActionsBar 
          contact={contact}
          measurements={measurements}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
};

// KPI Bubble Component with category colors
const KPIBubble = ({ label, value, icon: Icon, gradient }) => (
  <div className={`relative ${gradient} rounded-2xl p-4 shadow-lg overflow-hidden group hover:shadow-xl transition-all duration-300`}>
    {/* Subtle shine effect */}
    <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
    <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
    
    <div className="relative flex items-center gap-3">
      <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-inner">
        <Icon className="w-6 h-6 text-white drop-shadow-sm" strokeWidth={2} />
      </div>
      <div>
        <p className="text-xl font-bold text-white drop-shadow-sm">{value}</p>
        <p className="text-xs text-white/70 font-medium">{label}</p>
      </div>
    </div>
  </div>
);

export default JobCardPage;
