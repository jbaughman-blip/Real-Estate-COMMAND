import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { jsPDF } from "jspdf";
import {
  X, User, Phone, Mail, MapPin, Camera, FileText, Ruler, Calculator,
  ShoppingCart, DollarSign, ExternalLink, Upload, Plus, Trash2, Edit2,
  Image as ImageIcon, Download, Building, Shield, Home, Check, AlertCircle,
  ChevronLeft, ChevronRight, Eye, Share2, Maximize2, Tag, Clock, Navigation, Mic, Star, QrCode,
  CreditCard, Banknote, Receipt, FileCheck, Loader2, ClipboardList, Award, TrendingUp, Circle,
  CheckCircle2, Zap, ScanLine, Bot, MessageSquare, Calendar
} from "lucide-react";
import { toast } from "sonner";
import DigitalProposalWizard from "./DigitalProposalWizard";
import VoiceToText from "./VoiceToText";
import COCGenerator from "./COCGenerator";
import SmartSupplementAutomation from "./SmartSupplementAutomation";
import XactimateInvoiceBuilder from "./XactimateInvoiceBuilder";
import RoofrMeasurements from "./RoofrMeasurements";

const JobDetailModal = ({ contact, isOpen, onClose, currentUser, API, onUpdate, onNavigate }) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [photos, setPhotos] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [measurements, setMeasurements] = useState(null);
  const [estimates, setEstimates] = useState([]);
  const [materialOrders, setMaterialOrders] = useState([]);
  const [jobCosts, setJobCosts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [logoDataUrl, setLogoDataUrl] = useState(null);

  // Pre-load logo for PDF generation
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      setLogoDataUrl(canvas.toDataURL("image/png"));
    };
    img.src = "/firestone-logo-full.png";
  }, []);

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

  // Fetch job data when contact changes
  const fetchJobData = useCallback(async () => {
    if (!contact?.id) return;
    setIsLoading(true);
    try {
      const [photosRes, docsRes, proposalsRes, ordersRes] = await Promise.all([
        axios.get(`${API}/photos?contact_id=${contact.id}`).catch(() => ({ data: [] })),
        axios.get(`${API}/documents?contact_id=${contact.id}`).catch(() => ({ data: [] })),
        axios.get(`${API}/proposals?contact_id=${contact.id}`).catch(() => ({ data: [] })),
        axios.get(`${API}/materials/orders?contact_id=${contact.id}`).catch(() => ({ data: [] })),
      ]);
      setPhotos(photosRes.data || []);
      setDocuments(docsRes.data || []);
      setProposals(proposalsRes.data || []);
      setMaterialOrders(ordersRes.data || []);
      
      // Fetch measurements if they exist
      try {
        const measureRes = await axios.get(`${API}/measurements/${contact.id}`);
        setMeasurements(measureRes.data);
      } catch {
        setMeasurements(null);
      }
      
      // Fetch estimates
      try {
        const estRes = await axios.get(`${API}/estimates?contact_id=${contact.id}`);
        setEstimates(estRes.data || []);
      } catch {
        setEstimates([]);
      }
    } catch (e) {
      console.error("Error fetching job data:", e);
    }
    setIsLoading(false);
  }, [API, contact?.id]);

  useEffect(() => {
    if (isOpen && contact) {
      fetchJobData();
    }
  }, [isOpen, contact, fetchJobData]);

  if (!isOpen || !contact) return null;

  const getTrack = () => contact.insurance_company ? "insurance" : "retail";

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-zinc-900 rounded-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold text-lg">
              {contact.name?.charAt(0) || "?"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-heading text-xl font-bold">{contact.name}</h2>
                {getTrack() === "insurance" ? (
                  <span className="flex items-center gap-1 px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded-full text-xs">
                    <Shield className="w-3 h-3" /> Insurance
                  </span>
                ) : (
                  <span className="flex items-center gap-1 px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded-full text-xs">
                    <Home className="w-3 h-3" /> Retail
                  </span>
                )}
              </div>
              <p className="text-sm text-zinc-500">{contact.address}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto border-b border-zinc-800 px-4 scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors border-b-2 ${
                activeTab === tab.id
                  ? "text-firestone-orange border-firestone-orange"
                  : "text-zinc-400 border-transparent hover:text-white"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {activeTab === "overview" && (
                <OverviewTab contact={contact} API={API} onUpdate={onUpdate} />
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
              {activeTab === "payments" && (
                <PaymentsTab 
                  contact={contact} 
                  API={API}
                  currentUser={currentUser}
                  proposals={proposals}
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
              {activeTab === "xactimate" && (
                <XactimateTab 
                  estimates={estimates} 
                  contact={contact} 
                  API={API} 
                  onRefresh={fetchJobData}
                />
              )}
              {activeTab === "materials" && (
                <MaterialsTab 
                  orders={materialOrders} 
                  contact={contact} 
                  API={API} 
                  onRefresh={fetchJobData}
                  onNavigate={onNavigate}
                  measurements={measurements}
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
              {activeTab === "portal" && (
                <PortalTab contact={contact} API={API} />
              )}
            </>
          )}
        </div>

        {/* Floating AI Actions Bar */}
        <AIActionsBar 
          contact={contact}
          measurements={measurements}
          onNavigate={onNavigate}
        />
      </motion.div>
    </div>
  );
};

// ==================== REVIEW QR CODES COMPONENT ====================
const ReviewQRCodes = ({ contact }) => {
  const [googleUrl, setGoogleUrl] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  // Generate QR code URL using a free API
  const getQRCodeUrl = (url) => {
    if (!url) return null;
    return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(url)}`;
  };

  return (
    <div className="space-y-4">
      {/* Settings Toggle */}
      <button
        onClick={() => setShowSettings(!showSettings)}
        className="text-sm text-firestone-orange hover:underline flex items-center gap-1"
      >
        <Edit2 className="w-3 h-3" />
        {showSettings ? "Hide settings" : "Configure review URLs"}
      </button>

      {/* Settings Panel */}
      {showSettings && (
        <div className="space-y-3">
          <div>
            <label className="text-xs text-zinc-500 block mb-1">Google Business Profile URL</label>
            <input
              type="url"
              value={googleUrl}
              onChange={(e) => setGoogleUrl(e.target.value)}
              placeholder="https://g.page/r/your-business-id/review"
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-zinc-500 block mb-1">Facebook Page Review URL</label>
            <input
              type="url"
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              placeholder="https://facebook.com/your-page/reviews"
              className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* QR Codes */}
      <div className="grid grid-cols-2 gap-4">
        {/* Google QR */}
        <div className="bg-zinc-800/50 rounded-lg p-4 text-center">
          <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center mx-auto mb-2">
            <svg className="w-5 h-5 text-red-400" viewBox="0 0 24 24" fill="currentColor">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
          </div>
          <p className="text-xs text-zinc-400 mb-2">Google Review</p>
          {googleUrl ? (
            <img
              src={getQRCodeUrl(googleUrl)}
              alt="Google Review QR"
              className="w-[100px] h-[100px] mx-auto bg-white rounded-lg p-1"
            />
          ) : (
            <div className="w-[100px] h-[100px] mx-auto bg-zinc-700 rounded-lg flex items-center justify-center">
              <QrCode className="w-8 h-8 text-zinc-500" />
            </div>
          )}
          {googleUrl && (
            <a
              href={googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-red-400 hover:underline mt-2 inline-block"
            >
              Open Link
            </a>
          )}
        </div>

        {/* Facebook QR */}
        <div className="bg-zinc-800/50 rounded-lg p-4 text-center">
          <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center mx-auto mb-2">
            <svg className="w-5 h-5 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
            </svg>
          </div>
          <p className="text-xs text-zinc-400 mb-2">Facebook Review</p>
          {facebookUrl ? (
            <img
              src={getQRCodeUrl(facebookUrl)}
              alt="Facebook Review QR"
              className="w-[100px] h-[100px] mx-auto bg-white rounded-lg p-1"
            />
          ) : (
            <div className="w-[100px] h-[100px] mx-auto bg-zinc-700 rounded-lg flex items-center justify-center">
              <QrCode className="w-8 h-8 text-zinc-500" />
            </div>
          )}
          {facebookUrl && (
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-blue-400 hover:underline mt-2 inline-block"
            >
              Open Link
            </a>
          )}
        </div>
      </div>

      {!googleUrl && !facebookUrl && (
        <p className="text-xs text-zinc-500 text-center">
          Click "Configure review URLs" above to add your Google and Facebook review page links
        </p>
      )}
    </div>
  );
};

// ==================== OVERVIEW TAB ====================
const OverviewTab = ({ contact, API, onUpdate }) => {
  const [notes, setNotes] = useState(contact?.notes || "");
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [showVoiceInput, setShowVoiceInput] = useState(false);
  const notesTimeoutRef = useRef(null);

  // Auto-save notes after user stops typing
  const handleNotesChange = (newNotes) => {
    setNotes(newNotes);
    
    // Clear previous timeout
    if (notesTimeoutRef.current) {
      clearTimeout(notesTimeoutRef.current);
    }
    
    // Save after 1 second of no typing
    notesTimeoutRef.current = setTimeout(() => {
      saveNotes(newNotes);
    }, 1000);
  };

  const saveNotes = async (notesText) => {
    if (!contact?.id) return;
    setIsSavingNotes(true);
    try {
      await axios.put(`${API}/contacts/${contact.id}`, {
        ...contact,
        notes: notesText
      });
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error("Failed to save notes:", err);
      toast.error("Failed to save notes");
    } finally {
      setIsSavingNotes(false);
    }
  };

  const handleVoiceTranscript = (transcript) => {
    const newNotes = notes ? `${notes}\n${transcript}` : transcript;
    setNotes(newNotes);
    saveNotes(newNotes);
  };

  const getGoogleMapsUrl = () => {
    const address = `${contact.address}, ${contact.city || ""}, ${contact.state || "OH"} ${contact.zip_code || ""}`;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
  };

  const getGoogleMapsEmbed = () => {
    const address = `${contact.address}, ${contact.city || ""}, ${contact.state || "OH"} ${contact.zip_code || ""}`;
    return `https://www.google.com/maps/embed/v1/place?key=AIzaSyBFw0Qbyq9zTFTd-tUY6dZWTgaQzuU17R8&q=${encodeURIComponent(address)}`;
  };

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {/* Contact Info */}
      <div className="space-y-4">
        <h3 className="font-heading font-semibold text-lg">Contact Information</h3>
        
        <div className="space-y-3">
          {contact.phone && (
            <a href={`tel:${contact.phone}`} className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors">
              <Phone className="w-5 h-5 text-firestone-orange" />
              <span>{contact.phone}</span>
            </a>
          )}
          {contact.email && (
            <a href={`mailto:${contact.email}`} className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors">
              <Mail className="w-5 h-5 text-firestone-orange" />
              <span>{contact.email}</span>
            </a>
          )}
          <div className="p-3 bg-zinc-800/50 rounded-lg">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-firestone-orange mt-0.5" />
              <div>
                <p>{contact.address}</p>
                <p className="text-zinc-500">{contact.city}, {contact.state} {contact.zip_code}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Insurance Info */}
        {contact.insurance_company && (
          <div className="mt-6">
            <h3 className="font-heading font-semibold text-lg mb-3 flex items-center gap-2">
              <Building className="w-5 h-5 text-purple-400" />
              Insurance Details
            </h3>
            <div className="space-y-2 text-sm bg-purple-500/10 rounded-lg p-4">
              <div className="flex justify-between">
                <span className="text-zinc-400">Company</span>
                <span className="font-medium">{contact.insurance_company}</span>
              </div>
              {contact.claim_number && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">Claim #</span>
                  <span className="font-mono">{contact.claim_number}</span>
                </div>
              )}
              {contact.policy_number && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">Policy #</span>
                  <span className="font-mono">{contact.policy_number}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Notes - Editable with Voice Input */}
        <div className="mt-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading font-semibold text-lg flex items-center gap-2">
              <FileText className="w-5 h-5 text-firestone-orange" />
              Job Notes
            </h3>
            <div className="flex items-center gap-2">
              {isSavingNotes && (
                <span className="text-xs text-zinc-500 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Saving...
                </span>
              )}
              <button
                onClick={() => setShowVoiceInput(!showVoiceInput)}
                className={`p-2 rounded-lg transition-colors ${
                  showVoiceInput 
                    ? "bg-red-500/20 text-red-400" 
                    : "bg-zinc-800 text-zinc-400 hover:text-firestone-orange"
                }`}
                title="Voice to text"
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>
          </div>
          
          {/* Voice Input */}
          <AnimatePresence>
            {showVoiceInput && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-3"
              >
                <VoiceToText 
                  onTranscript={handleVoiceTranscript}
                  placeholder="Click mic to dictate notes..."
                  className="w-full"
                />
              </motion.div>
            )}
          </AnimatePresence>
          
          {/* Notes Textarea */}
          <textarea
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Add notes about this job... (auto-saves)"
            rows={5}
            className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none resize-none placeholder:text-zinc-600"
          />
          <p className="text-xs text-zinc-600 mt-1">Notes auto-save as you type</p>
        </div>
      </div>

      {/* Map */}
      <div>
        <h3 className="font-heading font-semibold text-lg mb-3">Location</h3>
        <div className="aspect-video bg-zinc-800 rounded-lg overflow-hidden mb-3">
          <iframe
            src={getGoogleMapsEmbed()}
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="Contact Location"
          />
        </div>
        <a
          href={getGoogleMapsUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-500 hover:bg-blue-600 rounded-lg text-white font-medium transition-colors"
        >
          <Navigation className="w-4 h-4" />
          Get Directions
        </a>

        {/* Review QR Codes Section */}
        <div className="mt-6">
          <h3 className="font-heading font-semibold text-lg mb-3 flex items-center gap-2">
            <Star className="w-5 h-5 text-yellow-400" />
            Request Reviews
          </h3>
          <ReviewQRCodes contact={contact} />
        </div>
      </div>
    </div>
  );
};

// ==================== PHOTOS TAB ====================
const PhotosTab = ({ photos, contact, API, onRefresh, selectedPhoto, setSelectedPhoto, currentUser }) => {
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState("inspection");
  const [voiceCaption, setVoiceCaption] = useState("");
  const [showVoiceInput, setShowVoiceInput] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [showYardSignCapture, setShowYardSignCapture] = useState(false);
  const [yardSignUploading, setYardSignUploading] = useState(false);
  const fileInputRef = useRef(null);
  const yardSignInputRef = useRef(null);

  const categories = [
    { id: "inspection", label: "Inspection", color: "bg-blue-500" },
    { id: "damage", label: "Damage", color: "bg-red-500" },
    { id: "before", label: "Before", color: "bg-yellow-500" },
    { id: "during", label: "During", color: "bg-purple-500" },
    { id: "after", label: "After", color: "bg-green-500" },
    { id: "materials", label: "Materials", color: "bg-orange-500" },
    { id: "yard_sign", label: "Yard Sign", color: "bg-teal-500" },
  ];

  // Yard Sign photo upload handler
  const handleYardSignUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setYardSignUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target.result;
        
        // Upload to yard signs endpoint for points tracking
        await axios.post(`${API}/yard-signs`, {
          contact_id: contact.id,
          rep_id: currentUser?.id || contact.rep_id,
          photo_data: base64,
          notes: `Yard sign at ${contact.address}`
        });
        
        toast.success("Yard sign photo uploaded! +500 Turf War points");
        setShowYardSignCapture(false);
        onRefresh();
      };
      reader.readAsDataURL(file);
    } catch (err) {
      toast.error("Failed to upload yard sign photo");
    }
    setYardSignUploading(false);
    e.target.value = '';
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    if (!files?.length) return;
    
    // Store files and show voice input option
    const filesWithPreview = files.map(file => ({
      file,
      preview: URL.createObjectURL(file),
      id: Date.now() + Math.random()
    }));
    setPendingFiles(filesWithPreview);
    setShowVoiceInput(true);
    setVoiceCaption("");
  };

  const handleUpload = async () => {
    if (!pendingFiles.length) return;

    setUploading(true);
    try {
      for (const { file } of pendingFiles) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          const base64 = event.target.result;
          await axios.post(`${API}/photos`, {
            contact_id: contact.id,
            image_data: base64,
            title: file.name,
            description: voiceCaption, // Voice caption attached here
            category: category,
            rep_id: contact.rep_id,
          });
        };
        reader.readAsDataURL(file);
      }
      toast.success(`${pendingFiles.length} photo${pendingFiles.length > 1 ? 's' : ''} uploaded${voiceCaption ? ' with caption' : ''}`);
      
      // Cleanup
      pendingFiles.forEach(({ preview }) => URL.revokeObjectURL(preview));
      setPendingFiles([]);
      setShowVoiceInput(false);
      setVoiceCaption("");
      setTimeout(onRefresh, 1000);
    } catch (e) {
      toast.error("Failed to upload photos");
    }
    setUploading(false);
  };

  const cancelUpload = () => {
    pendingFiles.forEach(({ preview }) => URL.revokeObjectURL(preview));
    setPendingFiles([]);
    setShowVoiceInput(false);
    setVoiceCaption("");
  };

  return (
    <div>
      {/* Upload Section */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm"
            data-testid="photo-category-select"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.label}</option>
            ))}
          </select>
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading || showVoiceInput}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50"
          data-testid="upload-photos-btn"
        >
          {uploading ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          Upload Photos
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      {/* Yard Sign Photo Section */}
      <div className="mb-6 p-4 bg-gradient-to-r from-teal-500/10 to-cyan-500/10 border border-teal-500/30 rounded-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Home className="w-5 h-5 text-teal-500" />
              Yard Sign Photo
            </h3>
            <p className="text-sm text-zinc-400 mt-1">
              Upload proof of yard sign placement • <span className="text-teal-400 font-medium">+500 Turf War points</span>
            </p>
          </div>
          <button
            onClick={() => yardSignInputRef.current?.click()}
            disabled={yardSignUploading}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-teal-500 to-cyan-500 text-white rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            data-testid="yard-sign-upload-btn"
          >
            {yardSignUploading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Camera className="w-4 h-4" />
            )}
            Upload Yard Sign
          </button>
          <input
            ref={yardSignInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleYardSignUpload}
            className="hidden"
          />
        </div>
        {/* Show existing yard sign photos */}
        {photos.filter(p => p.category === "yard_sign").length > 0 && (
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {photos.filter(p => p.category === "yard_sign").map((photo) => (
              <div key={photo.id} className="relative shrink-0">
                <img
                  src={photo.image_data}
                  alt="Yard Sign"
                  className="w-16 h-16 rounded-lg object-cover cursor-pointer hover:ring-2 ring-teal-500"
                  onClick={() => setSelectedPhoto(photo)}
                />
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-teal-500 rounded-full flex items-center justify-center">
                  <Check className="w-2.5 h-2.5 text-white" />
                </div>
              </div>
            ))}
          </div>
        )}
        {contact?.yard_sign_photo && (
          <p className="mt-2 text-xs text-teal-400 flex items-center gap-1">
            <Check className="w-3 h-3" />
            Yard sign uploaded on {new Date(contact.yard_sign_photo_date).toLocaleDateString()}
          </p>
        )}
      </div>

      {/* Voice Caption Panel - Shows after selecting photos */}
      <AnimatePresence>
        {showVoiceInput && pendingFiles.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-6 p-4 bg-zinc-800/50 border border-zinc-700 rounded-xl"
          >
            {/* Preview thumbnails */}
            <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
              {pendingFiles.map(({ preview, id }) => (
                <img
                  key={id}
                  src={preview}
                  alt="Preview"
                  className="w-16 h-16 rounded-lg object-cover shrink-0"
                />
              ))}
            </div>

            {/* Voice-to-text caption input */}
            <div className="mb-4">
              <label className="text-sm text-zinc-400 mb-2 flex items-center gap-2">
                <Mic className="w-4 h-4 text-firestone-orange" />
                Add Voice Caption (optional)
              </label>
              <p className="text-xs text-zinc-500 mb-3">
                Record a voice note to describe what's in the photo. This helps with inspection reports.
              </p>
              <VoiceToText
                onTranscript={(text) => setVoiceCaption(text)}
                placeholder="Tap the mic to record a voice description..."
              />
            </div>

            {/* Manual text input fallback */}
            <div className="mb-4">
              <label className="text-xs text-zinc-500 mb-1 block">Or type caption manually:</label>
              <textarea
                value={voiceCaption}
                onChange={(e) => setVoiceCaption(e.target.value)}
                placeholder="Describe the damage, condition, or what this photo shows..."
                className="w-full px-3 py-2 bg-zinc-900/50 border border-zinc-700 rounded-lg text-sm resize-none"
                rows={2}
                data-testid="photo-caption-input"
              />
            </div>

            {/* Action buttons */}
            <div className="flex gap-3">
              <button
                onClick={cancelUpload}
                className="flex-1 py-2.5 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg font-medium text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="flex-1 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm flex items-center justify-center gap-2"
                data-testid="confirm-upload-btn"
              >
                {uploading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Upload {pendingFiles.length} Photo{pendingFiles.length > 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Photo Grid */}
      {photos.length === 0 && !showVoiceInput ? (
        <div className="text-center py-12">
          <Camera className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500">No photos yet. Upload job site photos to document the project.</p>
          <p className="text-xs text-zinc-600 mt-2">
            <Mic className="w-3 h-3 inline mr-1" />
            You can add voice captions when uploading photos
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {photos.map((photo) => (
            <div
              key={photo.id}
              onClick={() => setSelectedPhoto(photo)}
              className="group relative aspect-square rounded-lg overflow-hidden cursor-pointer bg-zinc-800"
              data-testid={`photo-${photo.id}`}
            >
              <img
                src={photo.image_data}
                alt={photo.title || "Photo"}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="absolute bottom-2 left-2 right-2">
                  <span className={`inline-block px-2 py-0.5 rounded text-xs text-white ${categories.find(c => c.id === photo.category)?.color || 'bg-zinc-600'}`}>
                    {categories.find(c => c.id === photo.category)?.label || photo.category}
                  </span>
                  {photo.description && (
                    <p className="text-xs text-white/80 mt-1 line-clamp-2">{photo.description}</p>
                  )}
                </div>
              </div>
              {/* Voice caption indicator */}
              {photo.description && (
                <div className="absolute top-2 left-2 p-1 bg-black/50 rounded">
                  <Mic className="w-3 h-3 text-firestone-orange" />
                </div>
              )}
              <button className="absolute top-2 right-2 p-1.5 bg-black/50 rounded opacity-0 group-hover:opacity-100">
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {selectedPhoto && (
        <div className="fixed inset-0 bg-black/95 z-[60] flex items-center justify-center">
          <button
            onClick={() => setSelectedPhoto(null)}
            className="absolute top-4 right-4 p-2 bg-zinc-800 hover:bg-zinc-700 rounded-full"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="flex flex-col items-center max-w-[90vw]">
            <img
              src={selectedPhoto.image_data}
              alt={selectedPhoto.title || "Photo"}
              className="max-w-full max-h-[70vh] object-contain rounded-lg"
            />
            {selectedPhoto.description && (
              <div className="mt-4 p-4 bg-zinc-800/80 rounded-lg max-w-xl">
                <div className="flex items-center gap-2 text-firestone-orange text-sm mb-1">
                  <Mic className="w-4 h-4" />
                  <span>Voice Caption</span>
                </div>
                <p className="text-white">{selectedPhoto.description}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== DOCUMENTS TAB ====================
const DocumentsTab = ({ documents, contact, API, onRefresh, currentUser }) => {
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState("contract");
  const [showContingencyModal, setShowContingencyModal] = useState(false);
  const [showCOCGenerator, setShowCOCGenerator] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [scannedPages, setScannedPages] = useState([]);
  const [scanning, setScanning] = useState(false);
  const fileInputRef = useRef(null);
  const scanInputRef = useRef(null);

  const docTypes = [
    { id: "contract", label: "Contract" },
    { id: "insurance", label: "Insurance Papers" },
    { id: "contingency_agreement", label: "Contingency Agreement" },
    { id: "permit", label: "Permit" },
    { id: "inspection", label: "Inspection Report" },
    { id: "adjuster", label: "Adjuster Correspondence" },
    { id: "other", label: "Other" },
  ];

  // Handle scanning a page (capture from camera)
  const handleScanCapture = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanning(true);
    try {
      const reader = new FileReader();
      reader.onload = (event) => {
        setScannedPages(prev => [...prev, {
          id: Date.now(),
          dataUrl: event.target.result,
          name: `Page ${scannedPages.length + 1}`
        }]);
        setScanning(false);
      };
      reader.readAsDataURL(file);
    } catch (e) {
      toast.error("Failed to capture image");
      setScanning(false);
    }
  };

  // Remove a scanned page
  const removeScannedPage = (pageId) => {
    setScannedPages(prev => prev.filter(p => p.id !== pageId));
  };

  // Generate PDF from scanned pages
  const generatePdfFromScans = async () => {
    if (scannedPages.length === 0) {
      toast.error("No pages scanned");
      return;
    }

    setUploading(true);
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < scannedPages.length; i++) {
        if (i > 0) pdf.addPage();
        
        const img = new Image();
        img.src = scannedPages[i].dataUrl;
        
        await new Promise((resolve) => {
          img.onload = () => {
            const imgRatio = img.width / img.height;
            const pageRatio = pageWidth / pageHeight;
            
            let drawWidth, drawHeight;
            if (imgRatio > pageRatio) {
              drawWidth = pageWidth - 20;
              drawHeight = drawWidth / imgRatio;
            } else {
              drawHeight = pageHeight - 20;
              drawWidth = drawHeight * imgRatio;
            }
            
            const x = (pageWidth - drawWidth) / 2;
            const y = (pageHeight - drawHeight) / 2;
            
            pdf.addImage(scannedPages[i].dataUrl, 'JPEG', x, y, drawWidth, drawHeight);
            resolve();
          };
        });
      }

      const pdfBlob = pdf.output('blob');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target.result;
        await axios.post(`${API}/documents`, {
          contact_id: contact.id,
          file_data: base64,
          file_name: `Scanned_Document_${new Date().toISOString().split('T')[0]}.pdf`,
          file_type: 'application/pdf',
          doc_type: docType,
          rep_id: contact.rep_id,
        });
        toast.success(`PDF created with ${scannedPages.length} page(s)`);
        setScannedPages([]);
        setShowScanner(false);
        onRefresh();
      };
      reader.readAsDataURL(pdfBlob);
    } catch (e) {
      toast.error("Failed to create PDF");
    }
    setUploading(false);
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target.result;
        await axios.post(`${API}/documents`, {
          contact_id: contact.id,
          file_data: base64,
          file_name: file.name,
          file_type: file.type,
          doc_type: docType,
          rep_id: contact.rep_id,
        });
        toast.success("Document uploaded");
        onRefresh();
      };
      reader.readAsDataURL(file);
    } catch (e) {
      toast.error("Failed to upload document");
    }
    setUploading(false);
  };

  const getDocIcon = (type) => {
    switch (type) {
      case "contract": return "📄";
      case "insurance": return "🛡️";
      case "contingency_agreement": return "✍️";
      case "permit": return "📋";
      case "inspection": return "🔍";
      case "adjuster": return "📨";
      default: return "📁";
    }
  };

  // Lazy load ContingencyAgreementModal
  const ContingencyAgreementModal = require('./ContingencyAgreementModal').default;

  return (
    <div>
      {/* Certificate of Completion Generator */}
      <div className="mb-4 p-4 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/30 rounded-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-green-500" />
              Certificate of Completion (COC)
            </h3>
            <p className="text-sm text-zinc-400 mt-1">
              Generate and send completion certificate with photos
            </p>
          </div>
          <button
            onClick={() => setShowCOCGenerator(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
            data-testid="generate-coc-btn"
          >
            <Camera className="w-4 h-4" />
            Generate COC
          </button>
        </div>
        {contact?.coc_sent && (
          <div className="mt-3 flex items-center gap-2 text-sm text-green-400">
            <Check className="w-4 h-4" />
            COC sent on {new Date(contact.coc_sent_at).toLocaleDateString()}
            {contact.coc_time_to_send_hours && (
              <span className="text-zinc-500 ml-2">
                ({contact.coc_time_to_send_hours}h after install)
              </span>
            )}
          </div>
        )}
      </div>

      {/* Contingency Agreement Action Button */}
      <div className="mb-6 p-4 bg-gradient-to-r from-firestone-orange/10 to-firestone-amber/10 border border-firestone-orange/30 rounded-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-white flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-firestone-orange" />
              Insurance Contingency Agreement
            </h3>
            <p className="text-sm text-zinc-400 mt-1">
              Send authorization agreement for e-signature
            </p>
          </div>
          <button
            onClick={() => setShowContingencyModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
            data-testid="send-contingency-btn"
          >
            <FileText className="w-4 h-4" />
            Send Contingency Agreement
          </button>
        </div>
      </div>

      {/* PDF Scanner Section */}
      <div className="mb-6 p-4 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 border border-cyan-500/30 rounded-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-white flex items-center gap-2">
              <ScanLine className="w-5 h-5 text-cyan-500" />
              PDF Scanner
            </h3>
            <p className="text-sm text-zinc-400 mt-1">
              Scan documents with your camera and convert to PDF
            </p>
          </div>
          <button
            onClick={() => setShowScanner(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
            data-testid="open-scanner-btn"
          >
            <ScanLine className="w-4 h-4" />
            Scan Document
          </button>
        </div>
      </div>

      {/* Scanner Modal */}
      {showScanner && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-zinc-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden">
            <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <ScanLine className="w-5 h-5 text-cyan-500" />
                Scan Document Pages
              </h3>
              <button
                onClick={() => {
                  setShowScanner(false);
                  setScannedPages([]);
                }}
                className="p-2 hover:bg-zinc-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-4 overflow-y-auto max-h-[60vh]">
              {/* Document Type Selection */}
              <div className="mb-4">
                <label className="text-sm text-zinc-400 block mb-2">Document Type</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm"
                >
                  {docTypes.map((type) => (
                    <option key={type.id} value={type.id}>{type.label}</option>
                  ))}
                </select>
              </div>

              {/* Scanned Pages Grid */}
              {scannedPages.length > 0 && (
                <div className="mb-4">
                  <p className="text-sm text-zinc-400 mb-2">Scanned Pages ({scannedPages.length})</p>
                  <div className="grid grid-cols-3 gap-3">
                    {scannedPages.map((page, idx) => (
                      <div key={page.id} className="relative group">
                        <img
                          src={page.dataUrl}
                          alt={`Page ${idx + 1}`}
                          className="w-full h-32 object-cover rounded-lg border border-zinc-700"
                        />
                        <div className="absolute top-1 left-1 bg-black/70 px-2 py-0.5 rounded text-xs">
                          Page {idx + 1}
                        </div>
                        <button
                          onClick={() => removeScannedPage(page.id)}
                          className="absolute top-1 right-1 p-1 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Capture Button */}
              <div className="flex flex-col items-center gap-4 py-6 border-2 border-dashed border-zinc-700 rounded-xl">
                <div className="w-16 h-16 rounded-full bg-cyan-500/20 flex items-center justify-center">
                  <Camera className="w-8 h-8 text-cyan-500" />
                </div>
                <p className="text-zinc-400 text-sm">Tap to capture a page</p>
                <button
                  onClick={() => scanInputRef.current?.click()}
                  disabled={scanning}
                  className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-xl font-medium hover:opacity-90 transition-opacity"
                >
                  {scanning ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Camera className="w-5 h-5" />
                  )}
                  {scanning ? "Processing..." : "Capture Page"}
                </button>
                <input
                  ref={scanInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleScanCapture}
                  className="hidden"
                />
              </div>
            </div>
            
            <div className="p-4 border-t border-zinc-800 flex justify-between">
              <button
                onClick={() => {
                  setShowScanner(false);
                  setScannedPages([]);
                }}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={generatePdfFromScans}
                disabled={scannedPages.length === 0 || uploading}
                className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                Create PDF ({scannedPages.length} pages)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Section */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <select
          value={docType}
          onChange={(e) => setDocType(e.target.value)}
          className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm flex-1 min-w-[150px]"
        >
          {docTypes.map((type) => (
            <option key={type.id} value={type.id}>{type.label}</option>
          ))}
        </select>
        <div className="flex gap-2">
          {/* Mobile Scan Button */}
          <button
            onClick={() => setShowScanner(true)}
            className="md:hidden flex items-center justify-center w-10 h-10 bg-cyan-500 hover:bg-cyan-600 text-white rounded-lg transition-colors"
            title="Scan Document"
          >
            <ScanLine className="w-5 h-5" />
          </button>
          {/* Mobile Add Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="md:hidden flex items-center justify-center w-10 h-10 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg transition-colors"
            title="Upload Document"
          >
            {uploading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Plus className="w-5 h-5" />
            )}
          </button>
          {/* Desktop Upload Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="hidden md:flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg font-medium transition-colors"
          >
            {uploading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            Upload Document
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
          onChange={handleUpload}
          className="hidden"
        />
      </div>

      {/* Document List */}
      {documents.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500">No documents yet. Upload contracts, permits, and other files.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className={`flex items-center justify-between p-4 rounded-lg hover:bg-zinc-800 transition-colors ${
                doc.doc_type === 'contingency_agreement' ? 'bg-green-500/10 border border-green-500/30' : 'bg-zinc-800/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{getDocIcon(doc.doc_type)}</span>
                <div>
                  <p className="font-medium">{doc.file_name}</p>
                  <p className="text-xs text-zinc-500">
                    {docTypes.find(t => t.id === doc.doc_type)?.label || doc.doc_type} • {new Date(doc.created_at).toLocaleDateString()}
                    {doc.signer_name && (
                      <span className="text-green-400 ml-2">• Signed by {doc.signer_name}</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <a
                  href={doc.file_data}
                  download={doc.file_name}
                  className="p-2 hover:bg-zinc-700 rounded-lg"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Contingency Agreement Modal */}
      {showContingencyModal && (
        <ContingencyAgreementModal
          isOpen={showContingencyModal}
          onClose={() => setShowContingencyModal(false)}
          contact={contact}
          currentUser={currentUser}
          API={API}
          onRefresh={onRefresh}
        />
      )}

      {/* COC Generator Modal */}
      <COCGenerator
        isOpen={showCOCGenerator}
        onClose={() => setShowCOCGenerator(false)}
        contact={contact}
        currentUser={currentUser}
        onRefresh={onRefresh}
      />
    </div>
  );
};

// ==================== BUILD CHECKLIST TAB ====================
const BuildChecklistTab = ({ contact, API, onRefresh, currentUser }) => {
  const [saving, setSaving] = useState(false);
  const [checklist, setChecklist] = useState({
    shingle_type: contact?.build_checklist?.shingle_type || "",
    shingle_color: contact?.build_checklist?.shingle_color || "",
    drip_edge_color: contact?.build_checklist?.drip_edge_color || "",
    valley_type: contact?.build_checklist?.valley_type || "closed",
    pipe_boots_count: contact?.build_checklist?.pipe_boots_count || "",
    pipe_boots_color: contact?.build_checklist?.pipe_boots_color || "",
    flashing_color: contact?.build_checklist?.flashing_color || "",
    notes: contact?.build_checklist?.notes || ""
  });

  const shingleTypes = [
    { id: "NS", name: "Timberline NS", desc: "Natural Shadow" },
    { id: "HDZ", name: "Timberline HDZ", desc: "High Definition" },
    { id: "UHDZ", name: "Timberline UHDZ", desc: "Ultra HD" }
  ];

  // GAF Timberline Midwest Region Colors - organized by category
  const shingleColorGroups = {
    "Standard": [
      "Charcoal", "Pewter Gray", "Slate", "Weathered Wood", "Barkwood",
      "Hickory", "Shakewood", "Hunter Green", "Patriot Red", "Mission Brown",
      "Driftwood", "Oyster Gray", "Birchwood", "Fox Hollow Gray", "Appalachian Sky"
    ],
    "Harvest Blend": [
      "Amber Wheat", "Cedar Falls", "Hearthstone Gray", "Saddlewood Ranch", "Nantucket Morning"
    ],
    "Bold Series": [
      "Biscayne Blue", "Coastal Sunset", "Mountain Sage", "Pacific Sunrise"
    ]
  };

  const metalColors = [
    { id: "White", hex: "#FFFFFF" },
    { id: "Black", hex: "#1a1a1a" },
    { id: "Brown", hex: "#5D4037" }
  ];

  // Calculate completion percentage
  const calculateProgress = () => {
    const fields = [
      checklist.shingle_type,
      checklist.shingle_color,
      checklist.drip_edge_color,
      checklist.valley_type,
      checklist.pipe_boots_count,
      checklist.pipe_boots_color,
      checklist.flashing_color
    ];
    const filled = fields.filter(f => f && f !== "").length;
    return Math.round((filled / fields.length) * 100);
  };

  const progress = calculateProgress();

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.put(`${API}/contacts/${contact.id}`, {
        build_checklist: {
          ...checklist,
          updated_at: new Date().toISOString(),
          updated_by: currentUser?.id
        }
      });
      toast.success("Build checklist saved");
      onRefresh();
    } catch (e) {
      toast.error("Failed to save checklist");
    }
    setSaving(false);
  };

  // Styled select component
  const StyledSelect = ({ value, onChange, options, placeholder, groupedOptions }) => (
    <div className="relative">
      <select
        value={value}
        onChange={onChange}
        className="w-full appearance-none bg-zinc-900/80 border border-zinc-700/80 rounded-xl px-4 py-3 text-white text-sm
          focus:outline-none focus:ring-2 focus:ring-firestone-orange/50 focus:border-firestone-orange
          transition-all cursor-pointer hover:border-zinc-600"
        data-testid="build-checklist-select"
      >
        <option value="" className="text-zinc-500">{placeholder}</option>
        {groupedOptions ? (
          Object.entries(groupedOptions).map(([group, items]) => (
            <optgroup key={group} label={group} className="bg-zinc-900 text-zinc-400">
              {items.map(item => (
                <option key={item} value={group === "Standard" ? item : `${group} - ${item}`} className="bg-zinc-900 text-white py-2">
                  {item}
                </option>
              ))}
            </optgroup>
          ))
        ) : (
          options?.map(opt => (
            <option key={opt.id || opt} value={opt.id || opt} className="bg-zinc-900 text-white">
              {opt.name || opt.id || opt}
            </option>
          ))
        )}
      </select>
      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
        <ChevronRight className="w-4 h-4 text-zinc-500 rotate-90" />
      </div>
    </div>
  );

  return (
    <div className="space-y-6" data-testid="build-checklist-tab">
      {/* Header with Progress */}
      <div className="bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-800 rounded-2xl p-6 border border-firestone-orange/20 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center shadow-lg shadow-firestone-orange/30">
              <ClipboardList className="w-7 h-7 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Build Checklist</h3>
              <p className="text-sm text-zinc-400">Material specifications for installation</p>
            </div>
          </div>
          {contact?.build_checklist?.updated_at && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800/80 rounded-lg">
              <Clock className="w-3.5 h-3.5 text-zinc-500" />
              <span className="text-xs text-zinc-400">
                Updated {new Date(contact.build_checklist.updated_at).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>
        
        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-zinc-400">Completion</span>
            <span className={`text-sm font-semibold ${progress === 100 ? 'text-green-400' : 'text-firestone-orange'}`}>
              {progress}%
            </span>
          </div>
          <div className="h-2.5 bg-zinc-800 rounded-full overflow-hidden">
            <motion.div 
              className={`h-full rounded-full ${progress === 100 ? 'bg-gradient-to-r from-green-500 to-emerald-400' : 'bg-gradient-to-r from-firestone-orange to-firestone-amber'}`}
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
        </div>
      </div>

      {/* Two Column Layout for larger screens */}
      <div className="grid md:grid-cols-2 gap-5">
        {/* LEFT COLUMN */}
        <div className="space-y-5">
          {/* Shingles Card */}
          <div className="bg-zinc-900/60 backdrop-blur-sm rounded-2xl border border-zinc-800 overflow-hidden hover:border-zinc-700 transition-colors">
            <div className="bg-gradient-to-r from-blue-500/10 to-transparent px-5 py-4 border-b border-zinc-800/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                    <Home className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Shingles</h4>
                    <p className="text-xs text-zinc-500">GAF Timberline Series</p>
                  </div>
                </div>
                {checklist.shingle_type && checklist.shingle_color && (
                  <CheckCircle2 className="w-5 h-5 text-green-400" />
                )}
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Shingle Type</label>
                <div className="grid grid-cols-3 gap-2">
                  {shingleTypes.map(type => (
                    <button
                      key={type.id}
                      onClick={() => setChecklist({...checklist, shingle_type: type.id})}
                      className={`p-3 rounded-xl text-center transition-all border ${
                        checklist.shingle_type === type.id
                          ? 'bg-blue-500/20 border-blue-500 text-white'
                          : 'bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:border-zinc-600 hover:text-white'
                      }`}
                      data-testid={`shingle-type-${type.id}`}
                    >
                      <span className="block text-sm font-semibold">{type.id}</span>
                      <span className="block text-[10px] text-zinc-500 mt-0.5">{type.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Shingle Color</label>
                <StyledSelect
                  value={checklist.shingle_color}
                  onChange={(e) => setChecklist({...checklist, shingle_color: e.target.value})}
                  groupedOptions={shingleColorGroups}
                  placeholder="Select color..."
                />
                {checklist.shingle_color && (
                  <div className="mt-2 flex items-center gap-2 px-3 py-2 bg-zinc-800/50 rounded-lg">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-br from-zinc-600 to-zinc-800 border border-zinc-600" />
                    <span className="text-sm text-zinc-300">{checklist.shingle_color}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Valleys Card */}
          <div className="bg-zinc-900/60 backdrop-blur-sm rounded-2xl border border-zinc-800 overflow-hidden hover:border-zinc-700 transition-colors">
            <div className="bg-gradient-to-r from-purple-500/10 to-transparent px-5 py-4 border-b border-zinc-800/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Valleys</h4>
                    <p className="text-xs text-zinc-500">Valley installation type</p>
                  </div>
                </div>
                <CheckCircle2 className="w-5 h-5 text-green-400" />
              </div>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setChecklist({...checklist, valley_type: "closed"})}
                  className={`p-4 rounded-xl text-center transition-all border ${
                    checklist.valley_type === "closed"
                      ? 'bg-purple-500/20 border-purple-500 text-white'
                      : 'bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:border-zinc-600 hover:text-white'
                  }`}
                  data-testid="valley-closed"
                >
                  <div className="w-8 h-8 mx-auto mb-2 rounded-lg bg-zinc-700/50 flex items-center justify-center">
                    <div className="w-4 h-4 border-t-2 border-l-2 border-purple-400 -rotate-45" />
                  </div>
                  <span className="block text-sm font-semibold">Closed</span>
                  <span className="block text-[10px] text-zinc-500 mt-0.5">Layered shingles</span>
                </button>
                <button
                  onClick={() => setChecklist({...checklist, valley_type: "open"})}
                  className={`p-4 rounded-xl text-center transition-all border ${
                    checklist.valley_type === "open"
                      ? 'bg-purple-500/20 border-purple-500 text-white'
                      : 'bg-zinc-800/50 border-zinc-700/50 text-zinc-400 hover:border-zinc-600 hover:text-white'
                  }`}
                  data-testid="valley-open"
                >
                  <div className="w-8 h-8 mx-auto mb-2 rounded-lg bg-zinc-700/50 flex items-center justify-center">
                    <div className="w-4 h-0.5 bg-purple-400 -rotate-45" />
                  </div>
                  <span className="block text-sm font-semibold">Open</span>
                  <span className="block text-[10px] text-zinc-500 mt-0.5">Metal flashing exposed</span>
                </button>
              </div>
            </div>
          </div>

          {/* Pipe Boots Card */}
          <div className="bg-zinc-900/60 backdrop-blur-sm rounded-2xl border border-zinc-800 overflow-hidden hover:border-zinc-700 transition-colors">
            <div className="bg-gradient-to-r from-orange-500/10 to-transparent px-5 py-4 border-b border-zinc-800/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/20 flex items-center justify-center">
                    <Circle className="w-5 h-5 text-orange-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Pipe Boots</h4>
                    <p className="text-xs text-zinc-500">Vent pipe flashing</p>
                  </div>
                </div>
                {checklist.pipe_boots_count && checklist.pipe_boots_color && (
                  <CheckCircle2 className="w-5 h-5 text-green-400" />
                )}
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Number of Pipe Boots</label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setChecklist({...checklist, pipe_boots_count: Math.max(0, (parseInt(checklist.pipe_boots_count) || 0) - 1).toString()})}
                    className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={checklist.pipe_boots_count}
                    onChange={(e) => setChecklist({...checklist, pipe_boots_count: e.target.value})}
                    className="flex-1 text-center bg-zinc-900/80 border border-zinc-700/80 rounded-xl px-4 py-2.5 text-white text-lg font-semibold
                      focus:outline-none focus:ring-2 focus:ring-firestone-orange/50 focus:border-firestone-orange"
                    placeholder="0"
                    data-testid="pipe-boots-count"
                  />
                  <button
                    onClick={() => setChecklist({...checklist, pipe_boots_count: ((parseInt(checklist.pipe_boots_count) || 0) + 1).toString()})}
                    className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Boot Color</label>
                <div className="flex gap-2">
                  {metalColors.map(color => (
                    <button
                      key={color.id}
                      onClick={() => setChecklist({...checklist, pipe_boots_color: color.id})}
                      className={`flex-1 p-3 rounded-xl flex items-center justify-center gap-2 transition-all border ${
                        checklist.pipe_boots_color === color.id
                          ? 'bg-orange-500/20 border-orange-500'
                          : 'bg-zinc-800/50 border-zinc-700/50 hover:border-zinc-600'
                      }`}
                      data-testid={`pipe-boots-color-${color.id}`}
                    >
                      <div 
                        className="w-5 h-5 rounded-full border-2 border-zinc-600" 
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className={`text-sm ${checklist.pipe_boots_color === color.id ? 'text-white' : 'text-zinc-400'}`}>
                        {color.id}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-5">
          {/* Drip Edge Card */}
          <div className="bg-zinc-900/60 backdrop-blur-sm rounded-2xl border border-zinc-800 overflow-hidden hover:border-zinc-700 transition-colors">
            <div className="bg-gradient-to-r from-green-500/10 to-transparent px-5 py-4 border-b border-zinc-800/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center">
                    <Ruler className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Drip Edge</h4>
                    <p className="text-xs text-zinc-500">Edge flashing color</p>
                  </div>
                </div>
                {checklist.drip_edge_color && (
                  <CheckCircle2 className="w-5 h-5 text-green-400" />
                )}
              </div>
            </div>
            <div className="p-5">
              <label className="block text-sm font-medium text-zinc-300 mb-3">Select Color</label>
              <div className="flex gap-2">
                {metalColors.map(color => (
                  <button
                    key={color.id}
                    onClick={() => setChecklist({...checklist, drip_edge_color: color.id})}
                    className={`flex-1 p-4 rounded-xl flex flex-col items-center gap-2 transition-all border ${
                      checklist.drip_edge_color === color.id
                        ? 'bg-green-500/20 border-green-500'
                        : 'bg-zinc-800/50 border-zinc-700/50 hover:border-zinc-600'
                    }`}
                    data-testid={`drip-edge-color-${color.id}`}
                  >
                    <div 
                      className="w-8 h-8 rounded-lg border-2 border-zinc-600 shadow-inner" 
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className={`text-sm font-medium ${checklist.drip_edge_color === color.id ? 'text-white' : 'text-zinc-400'}`}>
                      {color.id}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Flashing Card */}
          <div className="bg-zinc-900/60 backdrop-blur-sm rounded-2xl border border-zinc-800 overflow-hidden hover:border-zinc-700 transition-colors">
            <div className="bg-gradient-to-r from-cyan-500/10 to-transparent px-5 py-4 border-b border-zinc-800/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-cyan-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white">Flashing</h4>
                    <p className="text-xs text-zinc-500">Chimney & wall flashing</p>
                  </div>
                </div>
                {checklist.flashing_color && (
                  <CheckCircle2 className="w-5 h-5 text-green-400" />
                )}
              </div>
            </div>
            <div className="p-5">
              <label className="block text-sm font-medium text-zinc-300 mb-3">Select Color</label>
              <div className="flex gap-2">
                {metalColors.map(color => (
                  <button
                    key={color.id}
                    onClick={() => setChecklist({...checklist, flashing_color: color.id})}
                    className={`flex-1 p-4 rounded-xl flex flex-col items-center gap-2 transition-all border ${
                      checklist.flashing_color === color.id
                        ? 'bg-cyan-500/20 border-cyan-500'
                        : 'bg-zinc-800/50 border-zinc-700/50 hover:border-zinc-600'
                    }`}
                    data-testid={`flashing-color-${color.id}`}
                  >
                    <div 
                      className="w-8 h-8 rounded-lg border-2 border-zinc-600 shadow-inner" 
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className={`text-sm font-medium ${checklist.flashing_color === color.id ? 'text-white' : 'text-zinc-400'}`}>
                      {color.id}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Notes Card */}
          <div className="bg-zinc-900/60 backdrop-blur-sm rounded-2xl border border-zinc-800 overflow-hidden hover:border-zinc-700 transition-colors">
            <div className="bg-gradient-to-r from-zinc-500/10 to-transparent px-5 py-4 border-b border-zinc-800/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-zinc-700/50 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-zinc-400" />
                </div>
                <div>
                  <h4 className="font-semibold text-white">Special Instructions</h4>
                  <p className="text-xs text-zinc-500">Additional notes for crew</p>
                </div>
              </div>
            </div>
            <div className="p-5">
              <textarea
                value={checklist.notes}
                onChange={(e) => setChecklist({...checklist, notes: e.target.value})}
                placeholder="Add any special instructions, access notes, or additional requirements..."
                rows={4}
                className="w-full bg-zinc-900/80 border border-zinc-700/80 rounded-xl px-4 py-3 text-white text-sm
                  focus:outline-none focus:ring-2 focus:ring-firestone-orange/50 focus:border-firestone-orange
                  resize-none placeholder:text-zinc-600"
                data-testid="build-checklist-notes"
              />
            </div>
          </div>

          {/* Quick Summary */}
          {progress > 0 && (
            <div className="bg-gradient-to-br from-firestone-orange/10 to-firestone-amber/5 rounded-2xl border border-firestone-orange/20 p-5">
              <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                <Award className="w-4 h-4 text-firestone-orange" />
                Quick Summary
              </h4>
              <div className="space-y-2 text-sm">
                {checklist.shingle_type && (
                  <div className="flex items-center justify-between text-zinc-300">
                    <span className="text-zinc-500">Shingles:</span>
                    <span>{checklist.shingle_type} {checklist.shingle_color && `- ${checklist.shingle_color}`}</span>
                  </div>
                )}
                {checklist.valley_type && (
                  <div className="flex items-center justify-between text-zinc-300">
                    <span className="text-zinc-500">Valleys:</span>
                    <span className="capitalize">{checklist.valley_type}</span>
                  </div>
                )}
                {checklist.drip_edge_color && (
                  <div className="flex items-center justify-between text-zinc-300">
                    <span className="text-zinc-500">Drip Edge:</span>
                    <span>{checklist.drip_edge_color}</span>
                  </div>
                )}
                {checklist.flashing_color && (
                  <div className="flex items-center justify-between text-zinc-300">
                    <span className="text-zinc-500">Flashing:</span>
                    <span>{checklist.flashing_color}</span>
                  </div>
                )}
                {checklist.pipe_boots_count && (
                  <div className="flex items-center justify-between text-zinc-300">
                    <span className="text-zinc-500">Pipe Boots:</span>
                    <span>{checklist.pipe_boots_count}x {checklist.pipe_boots_color}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Save Button - Sticky on mobile */}
      <div className="sticky bottom-4 pt-4">
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-4 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white font-bold rounded-xl 
            disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-firestone-orange/30
            hover:shadow-xl hover:shadow-firestone-orange/40 transition-all active:scale-[0.99]"
          data-testid="save-build-checklist"
        >
          {saving ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>
              <Check className="w-5 h-5" />
              Save Build Checklist
            </>
          )}
        </button>
      </div>
    </div>
  );
};

// ==================== PROPOSALS TAB ====================
const ProposalsTab = ({ proposals, contact, API, onRefresh, currentUser }) => {
  const [showCreate, setShowCreate] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(null);

  const handleProposalCreated = () => {
    setShowCreate(false);
    onRefresh();
  };

  const statusConfig = {
    draft: { color: "bg-zinc-500", label: "Draft" },
    sent: { color: "bg-blue-500", label: "Sent" },
    viewed: { color: "bg-purple-500", label: "Viewed" },
    signed: { color: "bg-green-500", label: "Signed" },
    paid: { color: "bg-emerald-500", label: "Paid" }
  };

  // Copy proposal link to clipboard
  const copyProposalLink = (proposal) => {
    const url = `${window.location.origin}/proposal/${proposal.id}?token=${proposal.access_token}`;
    navigator.clipboard.writeText(url);
    toast.success("Proposal link copied!");
  };

  // Download PDF
  const downloadPdf = async (proposal) => {
    setDownloadingPdf(proposal.id);
    try {
      const response = await axios.get(`${API}/proposals/${proposal.id}/pdf`, {
        responseType: 'blob'
      });
      
      // Create download link
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      
      // Extract filename from content-disposition or use default
      const contentDisposition = response.headers['content-disposition'];
      let filename = `Proposal_${proposal.id.slice(0, 8)}.pdf`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename=(.+)/);
        if (match) filename = match[1];
      }
      
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      toast.success("PDF downloaded successfully!");
    } catch (error) {
      console.error('Error downloading PDF:', error);
      toast.error("Failed to download PDF");
    } finally {
      setDownloadingPdf(null);
    }
  };

  return (
    <div>
      {showCreate ? (
        <DigitalProposalWizard
          contact={contact}
          API={API}
          currentUser={currentUser}
          onClose={handleProposalCreated}
          onRefresh={onRefresh}
        />
      ) : (
        <>
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-heading font-semibold">Digital Proposals</h3>
            <button
              onClick={() => setShowCreate(true)}
              data-testid="new-proposal-btn"
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
            >
              <Plus className="w-4 h-4" />
              New Proposal
            </button>
          </div>

          {proposals.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
              <p className="text-zinc-500 mb-2">No proposals yet for this customer.</p>
              <p className="text-xs text-zinc-600">Create a digital proposal with package selection, e-signature, and payment collection.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {proposals.map((proposal) => (
                <div
                  key={proposal.id}
                  className="p-4 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors"
                  data-testid={`proposal-${proposal.id}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <span className="font-medium">
                        {proposal.customer_name || `Proposal #${proposal.id?.slice(-6)}`}
                      </span>
                      {proposal.selected_package_id && (
                        <span className="px-2 py-0.5 bg-zinc-700 rounded text-xs capitalize">
                          {proposal.packages?.find(p => p.id === proposal.selected_package_id)?.name || proposal.selected_package_id}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${statusConfig[proposal.status]?.color || 'bg-zinc-500'}`} />
                      <span className="text-xs text-zinc-400 capitalize">
                        {statusConfig[proposal.status]?.label || proposal.status || 'Draft'}
                      </span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <p className="text-2xl font-bold text-firestone-orange">
                      ${(proposal.total_price || proposal.total || 0).toLocaleString()}
                    </p>
                    <div className="flex items-center gap-2">
                      {/* Download PDF */}
                      <button
                        onClick={() => downloadPdf(proposal)}
                        disabled={downloadingPdf === proposal.id}
                        className="p-2 hover:bg-zinc-700 rounded text-zinc-400 hover:text-white disabled:opacity-50"
                        title="Download PDF"
                        data-testid={`download-pdf-${proposal.id}`}
                      >
                        {downloadingPdf === proposal.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                      </button>
                      {/* Copy Link */}
                      {proposal.access_token && (
                        <button
                          onClick={() => copyProposalLink(proposal)}
                          className="p-2 hover:bg-zinc-700 rounded text-zinc-400 hover:text-white"
                          title="Copy Link"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      )}
                      {/* View Proposal */}
                      {proposal.id && (
                        <button
                          onClick={() => window.open(`/proposal/${proposal.id}?token=${proposal.access_token}`, '_blank')}
                          className="p-2 hover:bg-zinc-700 rounded text-zinc-400 hover:text-white"
                          title="View Proposal"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4 text-xs text-zinc-500 mt-2">
                    <span>{proposal.roof_sqft?.toLocaleString() || 0} sq ft</span>
                    {proposal.signed_at && (
                      <span className="flex items-center gap-1 text-green-400">
                        <Check className="w-3 h-3" />
                        Signed {new Date(proposal.signed_at).toLocaleDateString()}
                      </span>
                    )}
                    {proposal.paid_at && (
                      <span className="flex items-center gap-1 text-emerald-400">
                        <DollarSign className="w-3 h-3" />
                        Paid {new Date(proposal.paid_at).toLocaleDateString()}
                      </span>
                    )}
                    {!proposal.signed_at && !proposal.paid_at && proposal.created_at && (
                      <span>Created {new Date(proposal.created_at).toLocaleDateString()}</span>
                    )}
                    {proposal.expires_at && new Date(proposal.expires_at) > new Date() && (
                      <span className="text-yellow-400">
                        Expires {new Date(proposal.expires_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ==================== MEASUREMENTS TAB ====================
const MeasurementsTab = ({ measurements, contact, API, onRefresh }) => {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    total_squares: "",
    ridge_lf: "",
    hip_lf: "",
    valley_lf: "",
    eave_lf: "",
    rake_lf: "",
    drip_edge_lf: "",
    flashing_lf: "",
    step_flashing_lf: "",
    pitch: "",
    stories: "1",
    access: "easy",
    notes: "",
  });

  const handleSave = async () => {
    try {
      await axios.post(`${API}/measurements`, {
        contact_id: contact.id,
        ...formData,
      });
      toast.success("Measurements saved");
      setShowForm(false);
      onRefresh();
    } catch (e) {
      toast.error("Failed to save measurements");
    }
  };

  return (
    <div>
      {/* RoofR Pay-As-You-Go Measurements */}
      <div className="mb-6">
        <RoofrMeasurements contact={contact} onUpdate={onRefresh} />
      </div>

      {/* QuickMeasure Integration */}
      <div className="mb-6">
        <button
          className="w-full relative bg-gradient-to-br from-purple-500 via-purple-600 to-violet-700 rounded-xl p-4 shadow-lg shadow-purple-500/20 overflow-hidden hover:shadow-xl hover:shadow-purple-500/30 transition-all duration-300 group text-left"
        >
          {/* Shine effect */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
          <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
          
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-inner">
                <Ruler className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-white">Order QuickMeasure Report</p>
                  <span className="px-2 py-0.5 bg-white/20 text-white/90 rounded text-xs">Recommended</span>
                </div>
                <p className="text-xs text-white/70">$15 • Same-day delivery</p>
              </div>
            </div>
            <ExternalLink className="w-5 h-5 text-white/70 group-hover:translate-x-1 transition-transform" />
          </div>
        </button>
        
        {/* Features List */}
        <div className="mt-3 text-xs text-zinc-500 space-y-1">
          <p className="font-medium text-zinc-400">Included in every report:</p>
          <ul className="grid grid-cols-2 gap-1">
            <li className="flex items-center gap-1"><Check className="w-3 h-3 text-purple-500" /> Satellite imagery</li>
            <li className="flex items-center gap-1"><Check className="w-3 h-3 text-purple-500" /> Pitch analysis</li>
            <li className="flex items-center gap-1"><Check className="w-3 h-3 text-purple-500" /> Waste factor</li>
            <li className="flex items-center gap-1"><Check className="w-3 h-3 text-purple-500" /> PDF reports</li>
          </ul>
        </div>
      </div>

      {/* Manual Entry */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-semibold">Manual Measurements</h3>
        {!measurements && (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Measurements
          </button>
        )}
      </div>

      {measurements ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MeasurementCard label="Total Squares" value={measurements.total_squares} unit="sq" />
          <MeasurementCard label="Ridge" value={measurements.ridge_lf} unit="LF" />
          <MeasurementCard label="Hip" value={measurements.hip_lf} unit="LF" />
          <MeasurementCard label="Valley" value={measurements.valley_lf} unit="LF" />
          <MeasurementCard label="Eave" value={measurements.eave_lf} unit="LF" />
          <MeasurementCard label="Rake" value={measurements.rake_lf} unit="LF" />
          <MeasurementCard label="Pitch" value={measurements.pitch} unit="" />
          <MeasurementCard label="Stories" value={measurements.stories} unit="" />
        </div>
      ) : showForm ? (
        <div className="bg-zinc-800/50 rounded-lg p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Total Squares</label>
              <input
                type="number"
                value={formData.total_squares}
                onChange={(e) => setFormData({ ...formData, total_squares: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Ridge (LF)</label>
              <input
                type="number"
                value={formData.ridge_lf}
                onChange={(e) => setFormData({ ...formData, ridge_lf: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Hip (LF)</label>
              <input
                type="number"
                value={formData.hip_lf}
                onChange={(e) => setFormData({ ...formData, hip_lf: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Valley (LF)</label>
              <input
                type="number"
                value={formData.valley_lf}
                onChange={(e) => setFormData({ ...formData, valley_lf: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Eave (LF)</label>
              <input
                type="number"
                value={formData.eave_lf}
                onChange={(e) => setFormData({ ...formData, eave_lf: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Rake (LF)</label>
              <input
                type="number"
                value={formData.rake_lf}
                onChange={(e) => setFormData({ ...formData, rake_lf: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Pitch</label>
              <input
                type="text"
                value={formData.pitch}
                onChange={(e) => setFormData({ ...formData, pitch: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
                placeholder="6/12"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Stories</label>
              <select
                value={formData.stories}
                onChange={(e) => setFormData({ ...formData, stories: e.target.value })}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg"
              >
                <option value="1">1 Story</option>
                <option value="2">2 Story</option>
                <option value="3">3+ Story</option>
              </select>
            </div>
          </div>
          <div className="mt-4">
            <label className="text-xs text-zinc-500 block mb-1">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg resize-none"
              rows={3}
              placeholder="Additional notes..."
            />
          </div>
          <div className="flex gap-3 mt-4">
            <button
              onClick={() => setShowForm(false)}
              className="flex-1 py-2 bg-zinc-700 text-white rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex-1 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
            >
              Save Measurements
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center py-12">
          <Ruler className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500">No measurements recorded. Add manual measurements or connect to EagleView/Roofr.</p>
        </div>
      )}
    </div>
  );
};

const MeasurementCard = ({ label, value, unit }) => (
  <div className="p-4 bg-zinc-800/50 rounded-lg">
    <p className="text-xs text-zinc-500">{label}</p>
    <p className="text-xl font-bold">
      {value || "-"} <span className="text-sm text-zinc-500">{unit}</span>
    </p>
  </div>
);

// ==================== XACTIMATE TAB ====================
const XactimateTab = ({ estimates, contact, API, onRefresh }) => {
  const [showBuilder, setShowBuilder] = useState(false);
  const [showSupplementTool, setShowSupplementTool] = useState(false);
  const [showInvoiceBuilder, setShowInvoiceBuilder] = useState(false);
  const [lineItems, setLineItems] = useState([]);
  const [esxFile, setEsxFile] = useState(null);
  const fileInputRef = useRef(null);

  const roofingLineItems = [
    { code: "RFG FELT", description: "Felt Underlayment - 15#", unit: "SQ", price: 12.50 },
    { code: "RFG FELT30", description: "Felt Underlayment - 30#", unit: "SQ", price: 18.00 },
    { code: "RFG SYNTH", description: "Synthetic Underlayment", unit: "SQ", price: 45.00 },
    { code: "RFG SHNG", description: "3-Tab Shingles", unit: "SQ", price: 95.00 },
    { code: "RFG SHNGARC", description: "Architectural Shingles", unit: "SQ", price: 145.00 },
    { code: "RFG SHNGDES", description: "Designer Shingles", unit: "SQ", price: 225.00 },
    { code: "RFG RIDGE", description: "Ridge Cap Shingles", unit: "LF", price: 4.50 },
    { code: "RFG HIPRDG", description: "Hip & Ridge Shingles", unit: "LF", price: 5.25 },
    { code: "RFG STRTR", description: "Starter Strip Shingles", unit: "LF", price: 2.75 },
    { code: "RFG DRIP", description: "Drip Edge - Aluminum", unit: "LF", price: 1.85 },
    { code: "RFG DRIPSTL", description: "Drip Edge - Steel", unit: "LF", price: 2.50 },
    { code: "RFG ICE", description: "Ice & Water Shield", unit: "SQ", price: 85.00 },
    { code: "RFG VENT", description: "Ridge Vent", unit: "LF", price: 6.50 },
    { code: "RFG PIPE", description: "Pipe Boot/Flashing", unit: "EA", price: 35.00 },
    { code: "RFG CHIMFL", description: "Chimney Flashing", unit: "LF", price: 12.00 },
    { code: "RFG STEPFL", description: "Step Flashing", unit: "EA", price: 3.50 },
    { code: "RFG RMTEAR", description: "Remove - Shingles (1 layer)", unit: "SQ", price: 35.00 },
    { code: "RFG RMTEAR2", description: "Remove - Shingles (2 layers)", unit: "SQ", price: 55.00 },
    { code: "RFG PLYWOOD", description: "Plywood Decking - 1/2\"", unit: "SF", price: 3.25 },
    { code: "RFG OSBD", description: "OSB Decking - 7/16\"", unit: "SF", price: 2.85 },
  ];

  const addLineItem = (item) => {
    setLineItems([...lineItems, { ...item, quantity: 1, total: item.price }]);
  };

  const updateQuantity = (index, qty) => {
    const updated = [...lineItems];
    updated[index].quantity = parseFloat(qty) || 0;
    updated[index].total = updated[index].quantity * updated[index].price;
    setLineItems(updated);
  };

  const removeLineItem = (index) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  const handleEsxUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target.result;
        await axios.post(`${API}/estimates/import-esx`, {
          contact_id: contact.id,
          file_data: base64,
          file_name: file.name,
        });
        toast.success("ESX file uploaded - parsing estimate...");
        onRefresh();
      };
      reader.readAsDataURL(file);
    } catch (e) {
      toast.error("Failed to import ESX file");
    }
  };

  const saveEstimate = async () => {
    try {
      const total = lineItems.reduce((sum, item) => sum + item.total, 0);
      await axios.post(`${API}/estimates`, {
        contact_id: contact.id,
        line_items: lineItems,
        total: total,
        status: "draft",
      });
      toast.success("Estimate saved");
      setShowBuilder(false);
      setLineItems([]);
      onRefresh();
    } catch (e) {
      toast.error("Failed to save estimate");
    }
  };

  const grandTotal = lineItems.reduce((sum, item) => sum + item.total, 0);

  return (
    <div>
      {/* Import ESX */}
      <div className="flex items-center gap-4 mb-6 flex-wrap">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg"
        >
          <Upload className="w-4 h-4" />
          Import ESX File
        </button>
        <button
          onClick={() => setShowBuilder(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
        >
          <Plus className="w-4 h-4" />
          Build Estimate
        </button>
        <button
          onClick={() => setShowSupplementTool(!showSupplementTool)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
            showSupplementTool 
              ? "bg-purple-500 text-white" 
              : "bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:from-purple-600 hover:to-indigo-700"
          }`}
        >
          <Zap className="w-4 h-4" />
          Smart Supplement
        </button>
        <button
          onClick={() => setShowInvoiceBuilder(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-lg font-medium hover:from-green-600 hover:to-emerald-700"
        >
          <Receipt className="w-4 h-4" />
          Create Invoice
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".esx"
          onChange={handleEsxUpload}
          className="hidden"
        />
      </div>

      {/* Invoice Builder Modal */}
      {showInvoiceBuilder && (
        <XactimateInvoiceBuilder
          contact={contact}
          API={API}
          onClose={() => setShowInvoiceBuilder(false)}
        />
      )}

      {/* Smart Supplement Automation Tool */}
      {showSupplementTool && (
        <div className="mb-6">
          <SmartSupplementAutomation contact={contact} API={API} onRefresh={onRefresh} />
        </div>
      )}

      {/* Estimate Builder */}
      {showBuilder && (
        <div className="mb-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Line Item Selector */}
            <div>
              <h4 className="font-medium mb-3">Add Line Items</h4>
              <div className="max-h-80 overflow-y-auto space-y-1 bg-zinc-800/50 rounded-lg p-2">
                {roofingLineItems.map((item, index) => (
                  <button
                    key={index}
                    onClick={() => addLineItem(item)}
                    className="w-full flex items-center justify-between p-2 hover:bg-zinc-700 rounded text-left text-sm"
                  >
                    <div>
                      <span className="font-mono text-xs text-zinc-500 mr-2">{item.code}</span>
                      <span>{item.description}</span>
                    </div>
                    <span className="text-firestone-orange">${item.price}/{item.unit}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Current Estimate */}
            <div>
              <h4 className="font-medium mb-3">Current Estimate</h4>
              {lineItems.length === 0 ? (
                <p className="text-zinc-500 text-sm">Click items on the left to add them</p>
              ) : (
                <div className="space-y-2">
                  {lineItems.map((item, index) => (
                    <div key={index} className="flex items-center gap-2 p-2 bg-zinc-800/50 rounded-lg">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{item.description}</p>
                        <p className="text-xs text-zinc-500">${item.price}/{item.unit}</p>
                      </div>
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => updateQuantity(index, e.target.value)}
                        className="w-16 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-sm text-center"
                      />
                      <span className="w-20 text-right text-firestone-orange font-medium">
                        ${item.total.toFixed(2)}
                      </span>
                      <button
                        onClick={() => removeLineItem(index)}
                        className="p-1 hover:bg-red-500/20 text-red-400 rounded"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between p-3 bg-firestone-orange/20 rounded-lg mt-4">
                    <span className="font-bold">Grand Total</span>
                    <span className="text-2xl font-bold text-firestone-orange">${grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <button
              onClick={() => { setShowBuilder(false); setLineItems([]); }}
              className="px-4 py-2 bg-zinc-700 text-white rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={saveEstimate}
              disabled={lineItems.length === 0}
              className="px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50"
            >
              Save Estimate
            </button>
          </div>
        </div>
      )}

      {/* Existing Estimates */}
      {estimates.length === 0 && !showBuilder ? (
        <div className="text-center py-12">
          <Calculator className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500">No estimates yet. Build one or import an Xactimate ESX file.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {estimates.map((est) => (
            <div key={est.id} className="p-4 bg-zinc-800/50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-zinc-400">Estimate #{est.id?.slice(-6)}</span>
                <span className={`px-2 py-1 rounded-full text-xs ${
                  est.status === 'approved' ? 'bg-green-500/20 text-green-400' : 'bg-zinc-700'
                }`}>
                  {est.status || 'Draft'}
                </span>
              </div>
              <p className="text-2xl font-bold text-firestone-orange">${(est.total || 0).toFixed(2)}</p>
              <p className="text-xs text-zinc-500 mt-1">{est.line_items?.length || 0} line items</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== MATERIALS TAB ====================
const MaterialsTab = ({ orders, contact, API, onRefresh, onNavigate, measurements }) => {
  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-heading font-semibold">Material Orders</h3>
        <button 
          onClick={() => {
            if (onNavigate) {
              const jobData = {
                jobId: contact.id,
                jobName: contact.name,
                address: contact.address,
                package: contact.selected_package || "Better",
                measurements: measurements || null
              };
              sessionStorage.setItem('poBuilderJobData', JSON.stringify(jobData));
              onNavigate("ai-material-ordering");
            }
          }}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
        >
          <Plus className="w-4 h-4" />
          New Order
        </button>
      </div>

      {/* Measurement Summary - Compact */}
      {measurements && (
        <div className="mb-4 p-3 bg-zinc-800/30 rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-4 text-sm">
            <span className="text-zinc-400">Measurements:</span>
            <span className="text-cyan-400 font-medium">{measurements.total_squares || "--"} sq</span>
            {measurements.ridge_lf && <span className="text-zinc-500">Ridge: {measurements.ridge_lf} LF</span>}
            {measurements.pitch && <span className="text-zinc-500">Pitch: {measurements.pitch}</span>}
          </div>
          <span className="text-xs text-green-400">Ready for PO</span>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="text-center py-12">
          <ShoppingCart className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500 mb-4">No material orders yet for this job.</p>
          <button
            onClick={() => onNavigate && onNavigate("ai-material-ordering")}
            className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500/20 text-cyan-400 rounded-lg hover:bg-cyan-500/30 transition-colors"
          >
            <Bot className="w-4 h-4" />
            Generate with AI
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div key={order.id} className="p-4 bg-zinc-800/50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{order.supplier}</span>
                  <span className="text-xs text-zinc-500 font-mono">{order.po_number || order.id}</span>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs ${
                  order.status === 'delivered' ? 'bg-green-500/20 text-green-400' :
                  order.status === 'shipped' || order.status === 'sent' ? 'bg-blue-500/20 text-blue-400' :
                  order.status === 'draft' ? 'bg-zinc-700 text-zinc-400' :
                  order.status === 'scheduled' ? 'bg-amber-500/20 text-amber-400' :
                  'bg-yellow-500/20 text-yellow-400'
                }`}>
                  {order.status || 'Pending'}
                </span>
              </div>
              <p className="text-sm text-zinc-400">{order.items?.length || 0} items</p>
              <div className="flex items-center justify-between mt-2">
                <p className="text-lg font-bold text-firestone-orange">
                  ${(order.total || 0).toLocaleString()}
                </p>
                {order.status === 'draft' && (
                  <button className="text-sm text-cyan-400 hover:underline">Send Now</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ==================== LABOR TAB ====================
const LaborTab = ({ contact, API, measurements, materialOrders, currentUser }) => {
  const [laborItems, setLaborItems] = useState([
    { id: 1, description: "Install", amount: 0, unit: "SQ", price: 95.00 },
    { id: 2, description: "2nd Story Pay", amount: 0, unit: "SQ", price: 10.00 },
    { id: 3, description: "2nd Layer Pay", amount: 0, unit: "SQ", price: 15.00 },
    { id: 4, description: "Steep Pay 9/12-10/12", amount: 0, unit: "SQ", price: 25.00 },
    { id: 5, description: "Steep Pay 11/12-12/12", amount: 0, unit: "SQ", price: 50.00 },
    { id: 6, description: "Ridge Vent", amount: 0, unit: "LF", price: 1.00 },
    { id: 7, description: "Ridge Caps", amount: 0, unit: "LF", price: 1.00 },
    { id: 8, description: "Plywood", amount: 0, unit: "EA", price: 15.00 },
    { id: 9, description: "Cricket", amount: 0, unit: "EA", price: 150.00 },
    { id: 10, description: "Chimney Small", amount: 0, unit: "EA", price: 100.00 },
    { id: 11, description: "Chimney Medium", amount: 0, unit: "EA", price: 150.00 },
    { id: 12, description: "Chimney XLarge", amount: 0, unit: "EA", price: 250.00 },
    { id: 13, description: "Apron Metal", amount: 0, unit: "LF", price: 1.00 },
    { id: 14, description: "Roof Top", amount: 0, unit: "EA", price: 2.00 },
    { id: 15, description: "Skylight", amount: 0, unit: "EA", price: 75.00 },
    { id: 16, description: "Dumpster", amount: 0, unit: "EA", price: 350.00 },
    { id: 17, description: "Trip Charge", amount: 0, unit: "EA", price: 50.00 },
  ]);

  const [customItems, setCustomItems] = useState([]);
  const [newCustomItem, setNewCustomItem] = useState({ description: "", amount: "", unit: "EA", price: "" });
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [savingInstructions, setSavingInstructions] = useState(false);

  // Load special instructions from contact on mount
  useEffect(() => {
    if (contact?.special_instructions) {
      setSpecialInstructions(contact.special_instructions);
    }
  }, [contact]);

  const updateAmount = (id, value) => {
    setLaborItems(laborItems.map(item => 
      item.id === id ? { ...item, amount: parseFloat(value) || 0 } : item
    ));
  };

  const updatePrice = (id, value) => {
    setLaborItems(laborItems.map(item => 
      item.id === id ? { ...item, price: parseFloat(value) || 0 } : item
    ));
  };

  const addCustomItem = () => {
    if (!newCustomItem.description || !newCustomItem.price) return;
    setCustomItems([...customItems, {
      id: Date.now(),
      description: newCustomItem.description,
      amount: parseFloat(newCustomItem.amount) || 0,
      unit: newCustomItem.unit,
      price: parseFloat(newCustomItem.price) || 0,
      isCustom: true
    }]);
    setNewCustomItem({ description: "", amount: "", unit: "EA", price: "" });
  };

  const removeCustomItem = (id) => {
    setCustomItems(customItems.filter(item => item.id !== id));
  };

  const updateCustomAmount = (id, value) => {
    setCustomItems(customItems.map(item => 
      item.id === id ? { ...item, amount: parseFloat(value) || 0 } : item
    ));
  };

  const updateCustomPrice = (id, value) => {
    setCustomItems(customItems.map(item => 
      item.id === id ? { ...item, price: parseFloat(value) || 0 } : item
    ));
  };

  // Calculate totals
  const standardTotal = laborItems.reduce((sum, item) => sum + (item.amount * item.price), 0);
  const customTotal = customItems.reduce((sum, item) => sum + (item.amount * item.price), 0);
  const grandTotal = standardTotal + customTotal;

  // Save special instructions to the job record
  const saveSpecialInstructions = async () => {
    setSavingInstructions(true);
    try {
      await axios.put(`${API}/contacts/${contact.id}`, {
        special_instructions: specialInstructions
      });
      toast.success("Special instructions saved");
    } catch (error) {
      console.error("Error saving special instructions:", error);
      toast.error("Failed to save instructions");
    } finally {
      setSavingInstructions(false);
    }
  };

  // Generate Work Order PDF
  const generateWorkOrderPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    let y = 20;

    // Helper functions
    const addText = (text, x, fontSize = 10, style = "normal") => {
      doc.setFontSize(fontSize);
      doc.setFont("helvetica", style);
      doc.text(text, x, y);
    };

    const drawLine = () => {
      doc.setDrawColor(200, 200, 200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 5;
    };

    const checkPageBreak = (needed = 30) => {
      if (y + needed > 270) {
        doc.addPage();
        y = 20;
      }
    };

    // ============ HEADER ============
    // Orange header bar
    doc.setFillColor(234, 88, 12); // Firestone orange
    doc.rect(0, 0, pageWidth, 40, "F");

    // Add logo if loaded
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, "PNG", margin, 6, 45, 22);
      } catch (e) {
        console.warn("Could not add logo to PDF:", e);
      }
    }

    // Title
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    doc.text("WORK ORDER", margin, 35);

    // Date and Job Number
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const today = new Date().toLocaleDateString("en-US", { 
      weekday: "long", year: "numeric", month: "long", day: "numeric" 
    });
    doc.text(`Date: ${today}`, pageWidth - margin - 70, 15);
    doc.text(`Job #: ${contact?.id?.slice(-8)?.toUpperCase() || "N/A"}`, pageWidth - margin - 70, 22);

    y = 55;
    doc.setTextColor(0, 0, 0);

    // ============ JOB INFO ============
    doc.setFillColor(245, 245, 245);
    doc.rect(margin, y - 5, pageWidth - (margin * 2), 35, "F");
    
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("JOB INFORMATION", margin + 5, y + 3);
    y += 12;

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`Customer: ${contact?.name || "N/A"}`, margin + 5, y);
    y += 7;
    doc.text(`Address: ${contact?.address || "N/A"}${contact?.city ? ", " + contact.city : ""}${contact?.state ? ", " + contact.state : ""} ${contact?.zip || ""}`, margin + 5, y);
    y += 7;
    doc.text(`Salesperson: ${currentUser?.name || "N/A"}`, margin + 5, y);
    y += 15;

    // ============ ROOF MEASUREMENTS ============
    checkPageBreak(60);
    doc.setFillColor(234, 88, 12);
    doc.rect(margin, y - 5, pageWidth - (margin * 2), 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("ROOF MEASUREMENTS", margin + 5, y + 1);
    y += 10;
    doc.setTextColor(0, 0, 0);

    if (measurements) {
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      
      const measurementsList = [
        { label: "Total Squares", value: measurements.total_squares, unit: "sq" },
        { label: "Ridge", value: measurements.ridge_lf, unit: "LF" },
        { label: "Valley", value: measurements.valley_lf, unit: "LF" },
        { label: "Eaves", value: measurements.eaves_lf, unit: "LF" },
        { label: "Rakes", value: measurements.rakes_lf, unit: "LF" },
        { label: "Hips", value: measurements.hips_lf, unit: "LF" },
        { label: "Flashing", value: measurements.flashing_lf, unit: "LF" },
        { label: "Step Flashing", value: measurements.step_flashing_lf, unit: "LF" },
        { label: "Drip Edge", value: measurements.drip_edge_lf, unit: "LF" },
        { label: "Pitch", value: measurements.pitch, unit: "" },
      ];

      // Display in 2 columns
      let col1X = margin + 5;
      let col2X = pageWidth / 2 + 10;
      let startY = y;
      
      measurementsList.forEach((m, i) => {
        if (m.value !== undefined && m.value !== null) {
          const x = i % 2 === 0 ? col1X : col2X;
          if (i % 2 === 0 && i > 0) y += 6;
          doc.text(`${m.label}: ${m.value} ${m.unit}`, x, y);
        }
      });
      y += 12;
    } else {
      doc.setFontSize(10);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(128, 128, 128);
      doc.text("No measurements recorded", margin + 5, y);
      doc.setTextColor(0, 0, 0);
      y += 10;
    }

    // ============ MATERIALS LIST ============
    checkPageBreak(50);
    doc.setFillColor(234, 88, 12);
    doc.rect(margin, y - 5, pageWidth - (margin * 2), 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("MATERIAL LIST", margin + 5, y + 1);
    y += 10;
    doc.setTextColor(0, 0, 0);

    if (materialOrders && materialOrders.length > 0) {
      doc.setFontSize(10);
      materialOrders.forEach(order => {
        checkPageBreak(20);
        doc.setFont("helvetica", "bold");
        doc.text(`Order: ${order.order_number || "N/A"} - ${order.status || "Pending"}`, margin + 5, y);
        y += 6;
        
        if (order.items && order.items.length > 0) {
          doc.setFont("helvetica", "normal");
          order.items.forEach(item => {
            checkPageBreak(10);
            doc.text(`  • ${item.name || item.product}: ${item.quantity} ${item.unit || ""}`, margin + 5, y);
            y += 5;
          });
        }
        y += 5;
      });
    } else {
      doc.setFontSize(10);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(128, 128, 128);
      doc.text("No materials assigned", margin + 5, y);
      doc.setTextColor(0, 0, 0);
      y += 10;
    }

    // ============ LABOR LINE ITEMS ============
    checkPageBreak(80);
    doc.setFillColor(234, 88, 12);
    doc.rect(margin, y - 5, pageWidth - (margin * 2), 8, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("LABOR LINE ITEMS", margin + 5, y + 1);
    y += 12;
    doc.setTextColor(0, 0, 0);

    // Table header
    doc.setFillColor(240, 240, 240);
    doc.rect(margin, y - 4, pageWidth - (margin * 2), 8, "F");
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("Description", margin + 5, y);
    doc.text("Amount", pageWidth - 95, y);
    doc.text("Price", pageWidth - 60, y);
    doc.text("Subtotal", pageWidth - 35, y);
    y += 8;

    // Labor items with amounts > 0
    const allLaborItems = [...laborItems, ...customItems].filter(item => item.amount > 0);
    
    if (allLaborItems.length > 0) {
      doc.setFont("helvetica", "normal");
      allLaborItems.forEach((item, index) => {
        checkPageBreak(10);
        if (index % 2 === 0) {
          doc.setFillColor(250, 250, 250);
          doc.rect(margin, y - 4, pageWidth - (margin * 2), 7, "F");
        }
        
        // Truncate long descriptions
        const desc = item.description.length > 30 ? item.description.substring(0, 27) + "..." : item.description;
        doc.text(desc, margin + 5, y);
        doc.text(`${item.amount} ${item.unit}`, pageWidth - 95, y);
        doc.text(`$${item.price.toFixed(2)}`, pageWidth - 60, y);
        doc.text(`$${(item.amount * item.price).toFixed(2)}`, pageWidth - 35, y);
        y += 7;
      });
    } else {
      doc.setFont("helvetica", "italic");
      doc.setTextColor(128, 128, 128);
      doc.text("No labor items with amounts", margin + 5, y);
      doc.setTextColor(0, 0, 0);
      y += 7;
    }

    // Labor total
    y += 3;
    doc.setFillColor(234, 88, 12);
    doc.rect(margin, y - 4, pageWidth - (margin * 2), 10, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("LABOR TOTAL:", margin + 5, y + 2);
    doc.text(`$${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`, pageWidth - 35, y + 2);
    y += 15;
    doc.setTextColor(0, 0, 0);

    // ============ SPECIAL INSTRUCTIONS ============
    checkPageBreak(60);
    doc.setFillColor(255, 243, 205); // Light yellow background
    doc.rect(margin, y - 5, pageWidth - (margin * 2), 8, "F");
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("⚠ SPECIAL INSTRUCTIONS", margin + 5, y + 1);
    y += 10;

    if (specialInstructions && specialInstructions.trim()) {
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      
      // Word wrap special instructions
      const splitText = doc.splitTextToSize(specialInstructions, pageWidth - (margin * 2) - 10);
      splitText.forEach(line => {
        checkPageBreak(8);
        doc.text(line, margin + 5, y);
        y += 6;
      });
    } else {
      doc.setFontSize(10);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(128, 128, 128);
      doc.text("No special instructions", margin + 5, y);
      doc.setTextColor(0, 0, 0);
    }

    // ============ FOOTER ============
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(128, 128, 128);
      doc.text(
        `Page ${i} of ${pageCount} | Generated ${new Date().toLocaleString()} | INTERNAL USE ONLY`,
        pageWidth / 2,
        285,
        { align: "center" }
      );
    }

    // Save the PDF
    const fileName = `WorkOrder_${contact?.name?.replace(/\s+/g, "_") || "Job"}_${new Date().toISOString().split("T")[0]}.pdf`;
    
    // Also save to documents collection
    try {
      const pdfBlob = doc.output('blob');
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64 = event.target.result;
        await axios.post(`${API}/documents`, {
          contact_id: contact.id,
          file_data: base64,
          file_name: fileName,
          file_type: 'application/pdf',
          doc_type: 'other',
          rep_id: currentUser?.id,
        });
      };
      reader.readAsDataURL(pdfBlob);
    } catch (e) {
      console.warn("Could not save to documents:", e);
    }
    
    doc.save(fileName);
    toast.success("Work Order PDF generated and saved to Documents!");
  };

  return (
    <div className="space-y-6" data-testid="labor-tab">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-heading font-semibold text-lg">Labor Cost Calculator</h3>
          <p className="text-sm text-zinc-500">Enter amounts to calculate labor costs</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-zinc-500">Total Labor Cost</p>
          <p className="text-2xl font-bold text-firestone-orange">${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
        </div>
      </div>

      {/* Labor Items Table */}
      <div className="bg-zinc-800/50 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-zinc-800 text-left text-xs text-zinc-400">
              <th className="px-4 py-3 font-medium">Description</th>
              <th className="px-4 py-3 font-medium w-28">Amount</th>
              <th className="px-4 py-3 font-medium w-16 text-center">Unit</th>
              <th className="px-4 py-3 font-medium w-28">Price</th>
              <th className="px-4 py-3 font-medium w-28 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-700/50">
            {laborItems.map((item) => {
              const subtotal = item.amount * item.price;
              return (
                <tr key={item.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="px-4 py-2.5 text-sm font-medium">{item.description}</td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      step="0.01"
                      value={item.amount || ""}
                      onChange={(e) => updateAmount(item.id, e.target.value)}
                      placeholder="0.00"
                      className="w-full px-2 py-1.5 bg-zinc-900/50 border border-zinc-700 rounded text-sm text-center focus:border-firestone-orange focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span className="text-xs text-zinc-400 font-medium">{item.unit}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500 text-xs">$</span>
                      <input
                        type="number"
                        step="0.01"
                        value={item.price || ""}
                        onChange={(e) => updatePrice(item.id, e.target.value)}
                        className="w-full pl-5 pr-2 py-1.5 bg-zinc-900/50 border border-zinc-700 rounded text-sm focus:border-firestone-orange focus:outline-none"
                      />
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <span className={`font-semibold ${subtotal > 0 ? 'text-firestone-orange' : 'text-zinc-500'}`}>
                      ${subtotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                    </span>
                  </td>
                </tr>
              );
            })}
            
            {/* Custom Items */}
            {customItems.map((item) => {
              const subtotal = item.amount * item.price;
              return (
                <tr key={item.id} className="hover:bg-zinc-800/30 transition-colors bg-blue-500/5">
                  <td className="px-4 py-2.5 text-sm">
                    <span className="flex items-center gap-2">
                      <span className="font-medium">{item.description}</span>
                      <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-400 text-[10px] rounded">Custom</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      step="0.01"
                      value={item.amount || ""}
                      onChange={(e) => updateCustomAmount(item.id, e.target.value)}
                      placeholder="0.00"
                      className="w-full px-2 py-1.5 bg-zinc-900/50 border border-zinc-700 rounded text-sm text-center focus:border-firestone-orange focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span className="text-xs text-zinc-400 font-medium">{item.unit}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-zinc-500 text-xs">$</span>
                      <input
                        type="number"
                        step="0.01"
                        value={item.price || ""}
                        onChange={(e) => updateCustomPrice(item.id, e.target.value)}
                        className="w-full pl-5 pr-2 py-1.5 bg-zinc-900/50 border border-zinc-700 rounded text-sm focus:border-firestone-orange focus:outline-none"
                      />
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span className={`font-semibold ${subtotal > 0 ? 'text-firestone-orange' : 'text-zinc-500'}`}>
                        ${subtotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                      </span>
                      <button
                        onClick={() => removeCustomItem(item.id)}
                        className="p-1 hover:bg-red-500/20 text-red-400 rounded"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-zinc-800 border-t border-zinc-700">
              <td colSpan="4" className="px-4 py-3 font-bold text-lg">Total Labor Cost</td>
              <td className="px-4 py-3 text-right">
                <span className="text-2xl font-bold text-firestone-orange">${grandTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Add Custom Line Item */}
      <div className="bg-zinc-800/30 rounded-xl p-4">
        <h4 className="font-medium text-sm mb-3">Add Custom Line Item</h4>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-zinc-500 block mb-1">Description</label>
            <input
              type="text"
              value={newCustomItem.description}
              onChange={(e) => setNewCustomItem({ ...newCustomItem, description: e.target.value })}
              placeholder="e.g., Custom repair work"
              className="w-full px-3 py-2 bg-zinc-900/50 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
            />
          </div>
          <div className="w-24">
            <label className="text-xs text-zinc-500 block mb-1">Amount</label>
            <input
              type="number"
              step="0.01"
              value={newCustomItem.amount}
              onChange={(e) => setNewCustomItem({ ...newCustomItem, amount: e.target.value })}
              placeholder="0"
              className="w-full px-3 py-2 bg-zinc-900/50 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
            />
          </div>
          <div className="w-20">
            <label className="text-xs text-zinc-500 block mb-1">Unit</label>
            <select
              value={newCustomItem.unit}
              onChange={(e) => setNewCustomItem({ ...newCustomItem, unit: e.target.value })}
              className="w-full px-2 py-2 bg-zinc-900/50 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
            >
              <option value="EA">EA</option>
              <option value="SQ">SQ</option>
              <option value="LF">LF</option>
              <option value="HR">HR</option>
            </select>
          </div>
          <div className="w-24">
            <label className="text-xs text-zinc-500 block mb-1">Price ($)</label>
            <input
              type="number"
              step="0.01"
              value={newCustomItem.price}
              onChange={(e) => setNewCustomItem({ ...newCustomItem, price: e.target.value })}
              placeholder="0"
              className="w-full px-3 py-2 bg-zinc-900/50 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
            />
          </div>
          <button
            onClick={addCustomItem}
            disabled={!newCustomItem.description || !newCustomItem.price}
            className="px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Special Instructions for Crew */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            <h4 className="font-medium">Special Instructions for Crew</h4>
          </div>
          <button
            onClick={saveSpecialInstructions}
            disabled={savingInstructions}
            className="px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
          >
            {savingInstructions ? "Saving..." : "Save"}
          </button>
        </div>
        <textarea
          value={specialInstructions}
          onChange={(e) => setSpecialInstructions(e.target.value)}
          placeholder="Enter notes for the crew (e.g., 'Dog in backyard', 'Don't block driveway', 'Homeowner works nights — no early starts', 'Stack materials on left side of house')"
          className="w-full h-28 px-4 py-3 bg-zinc-900/50 border border-zinc-700 rounded-lg text-sm focus:border-amber-500 focus:outline-none resize-none"
          data-testid="special-instructions-input"
        />
        <p className="text-xs text-zinc-500 mt-2">These instructions will appear on the Work Order PDF for the crew.</p>
      </div>

      {/* Generate Work Order Button */}
      <div className="flex justify-center">
        <button
          onClick={generateWorkOrderPDF}
          className="flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-semibold text-lg hover:opacity-90 transition-opacity shadow-lg shadow-firestone-orange/20"
          data-testid="generate-work-order-btn"
        >
          <ClipboardList className="w-6 h-6" />
          Generate Work Order PDF
        </button>
      </div>
    </div>
  );
};

// ==================== COSTING TAB ====================
const CostingTab = ({ contact, API, measurements }) => {
  const [activeCalc, setActiveCalc] = useState("job-cost");
  const [costs, setCosts] = useState({
    materials: 0,
    labor: 0,
    overhead: 0,
    profit_margin: 20,
  });

  // OSB Calculator State - Auto-populate from measurements
  const [osbData, setOsbData] = useState({
    totalSquareFeet: 0,
    sheetSize: 32, // 4x8 sheet = 32 sq ft
    wastePercentage: 10,
  });

  // Gutter Calculator State - Auto-populate from measurements
  const [gutterData, setGutterData] = useState({
    gutterSize: "5", // 5" or 6"
    eaveLength: 0,
    firstStoryDownspouts: 0,
    secondStoryDownspouts: 0,
    miters: 0,
  });

  // Gutter Guards Calculator State - Auto-populate from measurements
  const [gutterGuardsData, setGutterGuardsData] = useState({
    linearFeet: 0,
  });

  // Auto-populate from measurements when they change
  useEffect(() => {
    if (measurements) {
      // OSB: Use total squares * 100 for square feet
      if (measurements.total_squares) {
        setOsbData(prev => ({
          ...prev,
          totalSquareFeet: Math.round(measurements.total_squares * 100)
        }));
      }
      
      // Gutters: Use eave length
      if (measurements.eave_lf || measurements.eaves_lf) {
        const eaveLength = measurements.eave_lf || measurements.eaves_lf || 0;
        setGutterData(prev => ({
          ...prev,
          eaveLength: Math.round(eaveLength)
        }));
        
        // Also set gutter guards to same as eave length
        setGutterGuardsData(prev => ({
          ...prev,
          linearFeet: Math.round(eaveLength)
        }));
      }
    }
  }, [measurements]);

  // Gutter Guards Rate: $4 per linear foot
  const GUTTER_GUARDS_RATE = 4;
  const gutterGuardsTotal = gutterGuardsData.linearFeet * GUTTER_GUARDS_RATE;

  // OSB Calculation: (Total Square Feet ÷ 32) + 10%
  const osbSheetsNeeded = Math.ceil((osbData.totalSquareFeet / osbData.sheetSize) * (1 + osbData.wastePercentage / 100));

  // Gutter Rates
  const gutterRates = {
    "5": { eave: 7, firstStoryDS: 91, secondStoryDS: 161, miter: 28 },
    "6": { eave: 9, firstStoryDS: 117, secondStoryDS: 207, miter: 36 },
  };

  // Gutter Calculation
  const currentRates = gutterRates[gutterData.gutterSize];
  const gutterTotal = {
    eave: gutterData.eaveLength * currentRates.eave,
    firstStoryDS: gutterData.firstStoryDownspouts * currentRates.firstStoryDS,
    secondStoryDS: gutterData.secondStoryDownspouts * currentRates.secondStoryDS,
    miters: gutterData.miters * currentRates.miter,
  };
  const gutterSubtotal = gutterTotal.eave + gutterTotal.firstStoryDS + gutterTotal.secondStoryDS + gutterTotal.miters;
  const gutterWaste = gutterSubtotal * 0.10; // 10% waste
  const gutterGrandTotal = gutterSubtotal + gutterWaste;

  // Job Cost Calculation
  const totalCosts = costs.materials + costs.labor + costs.overhead;
  const profit = totalCosts * (costs.profit_margin / 100);
  const salePrice = totalCosts + profit;

  return (
    <div className="space-y-6">
      {/* Calculator Tabs */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setActiveCalc("job-cost")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeCalc === "job-cost" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400"
          }`}
        >
          Job Cost Calculator
        </button>
        <button
          onClick={() => setActiveCalc("osb")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeCalc === "osb" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400"
          }`}
        >
          OSB Calculator
        </button>
        <button
          onClick={() => setActiveCalc("gutter")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeCalc === "gutter" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400"
          }`}
        >
          Gutter Calculator
        </button>
        <button
          onClick={() => setActiveCalc("gutter-guards")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeCalc === "gutter-guards" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400"
          }`}
          data-testid="gutter-guards-calc-tab"
        >
          Gutter Guards
        </button>
      </div>

      {/* Job Cost Calculator */}
      {activeCalc === "job-cost" && (
        <div className="max-w-2xl">
          <h3 className="font-heading font-semibold mb-4">Job Cost Calculator</h3>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Materials Cost</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                  <input
                    type="number"
                    value={costs.materials}
                    onChange={(e) => setCosts({ ...costs, materials: parseFloat(e.target.value) || 0 })}
                    className="w-full pl-8 pr-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Labor Cost</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                  <input
                    type="number"
                    value={costs.labor}
                    onChange={(e) => setCosts({ ...costs, labor: parseFloat(e.target.value) || 0 })}
                    className="w-full pl-8 pr-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Overhead</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                  <input
                    type="number"
                    value={costs.overhead}
                    onChange={(e) => setCosts({ ...costs, overhead: parseFloat(e.target.value) || 0 })}
                    className="w-full pl-8 pr-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Profit Margin %</label>
                <div className="relative">
                  <input
                    type="number"
                    value={costs.profit_margin}
                    onChange={(e) => setCosts({ ...costs, profit_margin: parseFloat(e.target.value) || 0 })}
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500">%</span>
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="bg-zinc-800/50 rounded-lg p-4 mt-6">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Total Costs</span>
                  <span>${totalCosts.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Profit ({costs.profit_margin}%)</span>
                  <span className="text-green-400">${profit.toLocaleString()}</span>
                </div>
                <div className="border-t border-zinc-700 pt-2 mt-2 flex justify-between">
                  <span className="font-bold">Recommended Sale Price</span>
                  <span className="text-2xl font-bold text-firestone-orange">${salePrice.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OSB Calculator */}
      {activeCalc === "osb" && (
        <div className="max-w-lg">
          <h3 className="font-heading font-semibold mb-2">OSB Calculator</h3>
          <p className="text-sm text-zinc-500 mb-4">Formula: (Total Square Feet ÷ 32) + 10% waste</p>
          
          {measurements?.total_squares && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
              <span className="text-sm text-green-400">Auto-populated from measurement report ({measurements.total_squares} squares)</span>
            </div>
          )}
          
          <div className="space-y-4">
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Total Roof Square Feet</label>
              <input
                type="number"
                value={osbData.totalSquareFeet || ""}
                onChange={(e) => setOsbData({ ...osbData, totalSquareFeet: parseFloat(e.target.value) || 0 })}
                placeholder="Enter total sq ft"
                className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Sheet Size (sq ft)</label>
                <select
                  value={osbData.sheetSize}
                  onChange={(e) => setOsbData({ ...osbData, sheetSize: parseInt(e.target.value) })}
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                >
                  <option value={32}>4×8 (32 sq ft)</option>
                  <option value={24}>4×6 (24 sq ft)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Waste %</label>
                <input
                  type="number"
                  value={osbData.wastePercentage}
                  onChange={(e) => setOsbData({ ...osbData, wastePercentage: parseFloat(e.target.value) || 0 })}
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
              </div>
            </div>

            {/* Result */}
            <div className="bg-gradient-to-r from-firestone-orange/20 to-firestone-amber/20 border border-firestone-orange/50 rounded-xl p-6 text-center">
              <p className="text-sm text-zinc-400 mb-2">OSB Sheets Needed</p>
              <p className="text-5xl font-bold text-firestone-orange">{osbSheetsNeeded}</p>
              <p className="text-xs text-zinc-500 mt-2">
                ({osbData.totalSquareFeet} sq ft ÷ {osbData.sheetSize}) × {1 + osbData.wastePercentage / 100}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Gutter Calculator */}
      {activeCalc === "gutter" && (
        <div className="max-w-2xl">
          <h3 className="font-heading font-semibold mb-2">Gutter Calculator</h3>
          <p className="text-sm text-zinc-500 mb-4">Calculate gutter pricing based on measurements</p>
          
          {(measurements?.eave_lf || measurements?.eaves_lf) && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
              <span className="text-sm text-green-400">Auto-populated from measurement report ({measurements.eave_lf || measurements.eaves_lf} LF eaves)</span>
            </div>
          )}
          
          <div className="space-y-4">
            {/* Gutter Size Selection */}
            <div>
              <label className="text-xs text-zinc-500 block mb-2">Gutter Size</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setGutterData({ ...gutterData, gutterSize: "5" })}
                  className={`flex-1 py-3 rounded-lg font-medium transition-colors ${
                    gutterData.gutterSize === "5" ? "bg-firestone-orange text-white" : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  5" Gutter
                </button>
                <button
                  onClick={() => setGutterData({ ...gutterData, gutterSize: "6" })}
                  className={`flex-1 py-3 rounded-lg font-medium transition-colors ${
                    gutterData.gutterSize === "6" ? "bg-blue-500 text-white" : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  6" Gutter
                </button>
              </div>
            </div>

            {/* Measurements */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Eave Length (linear ft)</label>
                <input
                  type="number"
                  value={gutterData.eaveLength || ""}
                  onChange={(e) => setGutterData({ ...gutterData, eaveLength: parseFloat(e.target.value) || 0 })}
                  placeholder="0"
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
                <p className="text-[10px] text-zinc-600 mt-1">Rate: ${currentRates.eave}/ft</p>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">1st Story Downspouts (#)</label>
                <input
                  type="number"
                  value={gutterData.firstStoryDownspouts || ""}
                  onChange={(e) => setGutterData({ ...gutterData, firstStoryDownspouts: parseInt(e.target.value) || 0 })}
                  placeholder="0"
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
                <p className="text-[10px] text-zinc-600 mt-1">Rate: ${currentRates.firstStoryDS}/ea</p>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">2nd Story Downspouts (#)</label>
                <input
                  type="number"
                  value={gutterData.secondStoryDownspouts || ""}
                  onChange={(e) => setGutterData({ ...gutterData, secondStoryDownspouts: parseInt(e.target.value) || 0 })}
                  placeholder="0"
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
                <p className="text-[10px] text-zinc-600 mt-1">Rate: ${currentRates.secondStoryDS}/ea</p>
              </div>
              <div>
                <label className="text-xs text-zinc-500 block mb-1">Miters (#)</label>
                <input
                  type="number"
                  value={gutterData.miters || ""}
                  onChange={(e) => setGutterData({ ...gutterData, miters: parseInt(e.target.value) || 0 })}
                  placeholder="0"
                  className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                />
                <p className="text-[10px] text-zinc-600 mt-1">Rate: ${currentRates.miter}/ea</p>
              </div>
            </div>

            {/* Breakdown */}
            <div className="bg-zinc-800/50 rounded-lg p-4">
              <h4 className="font-medium text-sm mb-3">Cost Breakdown ({gutterData.gutterSize}" Gutter)</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Eave ({gutterData.eaveLength} ft × ${currentRates.eave})</span>
                  <span>${gutterTotal.eave.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">1st Story DS ({gutterData.firstStoryDownspouts} × ${currentRates.firstStoryDS})</span>
                  <span>${gutterTotal.firstStoryDS.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">2nd Story DS ({gutterData.secondStoryDownspouts} × ${currentRates.secondStoryDS})</span>
                  <span>${gutterTotal.secondStoryDS.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Miters ({gutterData.miters} × ${currentRates.miter})</span>
                  <span>${gutterTotal.miters.toLocaleString()}</span>
                </div>
                <div className="border-t border-zinc-700 pt-2 mt-2 flex justify-between">
                  <span className="text-zinc-400">Subtotal</span>
                  <span>${gutterSubtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-yellow-500">
                  <span>+ 10% Waste</span>
                  <span>${gutterWaste.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>
                <div className="border-t border-zinc-700 pt-2 mt-2 flex justify-between">
                  <span className="font-bold">Total Gutter Cost</span>
                  <span className="text-2xl font-bold text-firestone-orange">${gutterGrandTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gutter Guards Calculator */}
      {activeCalc === "gutter-guards" && (
        <div className="max-w-lg" data-testid="gutter-guards-calculator">
          <h3 className="font-heading font-semibold mb-2">Gutter Guards Calculator</h3>
          <p className="text-sm text-zinc-500 mb-4">Calculate gutter guard installation cost at $4 per linear foot</p>
          
          {(measurements?.eave_lf || measurements?.eaves_lf) && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-400" />
              <span className="text-sm text-green-400">Auto-populated from measurement report ({measurements.eave_lf || measurements.eaves_lf} LF eaves)</span>
            </div>
          )}
          
          <div className="space-y-4">
            <div>
              <label className="text-xs text-zinc-500 block mb-1">Linear Feet of Gutter</label>
              <input
                type="number"
                value={gutterGuardsData.linearFeet || ""}
                onChange={(e) => setGutterGuardsData({ ...gutterGuardsData, linearFeet: parseFloat(e.target.value) || 0 })}
                placeholder="Enter linear feet"
                className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                data-testid="gutter-guards-linear-feet-input"
              />
              <p className="text-[10px] text-zinc-600 mt-1">Rate: ${GUTTER_GUARDS_RATE}/linear ft</p>
            </div>

            {/* Result */}
            <div className="bg-zinc-800/50 rounded-lg p-4">
              <h4 className="font-medium text-sm mb-3">Cost Breakdown</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Linear Feet</span>
                  <span>{gutterGuardsData.linearFeet} ft</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Rate per Linear Foot</span>
                  <span>${GUTTER_GUARDS_RATE.toFixed(2)}</span>
                </div>
                <div className="border-t border-zinc-700 pt-2 mt-2 flex justify-between">
                  <span className="font-bold">Total Cost</span>
                  <span className="text-2xl font-bold text-firestone-orange" data-testid="gutter-guards-total">${gutterGuardsTotal.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                </div>
              </div>
            </div>

            {/* Quick Reference */}
            <div className="bg-gradient-to-r from-firestone-orange/20 to-firestone-amber/20 border border-firestone-orange/50 rounded-xl p-4">
              <p className="text-xs text-zinc-400 mb-2">Formula</p>
              <p className="text-sm font-mono">
                {gutterGuardsData.linearFeet} ft × ${GUTTER_GUARDS_RATE} = <span className="text-firestone-orange font-bold">${gutterGuardsTotal.toFixed(2)}</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== PAYMENTS TAB ====================
const PaymentsTab = ({ contact, API, currentUser, proposals }) => {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ total_paid: 0, total_pending: 0, total_payments: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [showStripePayment, setShowStripePayment] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Form state for manual payments
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    payment_method: "cash",
    check_number: "",
    insurance_claim_id: "",
    notes: ""
  });

  // Stripe payment state
  const [stripeAmount, setStripeAmount] = useState("");

  // Fetch payments
  const fetchPayments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await axios.get(`${API}/payments/contact/${contact.id}`);
      setPayments(res.data.payments || []);
      setSummary(res.data.summary || { total_paid: 0, total_pending: 0, total_payments: 0 });
    } catch (e) {
      console.error("Error fetching payments:", e);
      setPayments([]);
    }
    setIsLoading(false);
  }, [API, contact.id]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  // Calculate total from proposals
  const proposalTotal = (proposals || [])
    .filter(p => p.status === "sent" || p.status === "signed")
    .reduce((sum, p) => sum + (p.total || 0), 0);

  const remaining = Math.max(0, proposalTotal - summary.total_paid);

  // Handle manual payment submission
  const handleSubmitPayment = async () => {
    if (!paymentForm.amount || parseFloat(paymentForm.amount) <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    setIsProcessing(true);
    try {
      await axios.post(`${API}/payments/manual`, {
        contact_id: contact.id,
        rep_id: currentUser?.id,
        amount: parseFloat(paymentForm.amount),
        payment_method: paymentForm.payment_method,
        check_number: paymentForm.check_number || null,
        insurance_claim_id: paymentForm.insurance_claim_id || null,
        notes: paymentForm.notes || null
      });
      toast.success("Payment recorded successfully!");
      setShowAddPayment(false);
      setPaymentForm({ amount: "", payment_method: "cash", check_number: "", insurance_claim_id: "", notes: "" });
      fetchPayments();
    } catch (e) {
      toast.error("Failed to record payment");
    }
    setIsProcessing(false);
  };

  // Handle Stripe payment
  const handleStripePayment = async () => {
    if (!stripeAmount || parseFloat(stripeAmount) <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    setIsProcessing(true);
    try {
      const res = await axios.post(`${API}/payments/create-checkout`, {
        origin_url: window.location.origin,
        amount: parseFloat(stripeAmount),
        contact_id: contact.id,
        rep_id: currentUser?.id,
        description: `Payment for ${contact.name} - ${contact.address}`
      });

      if (res.data.url) {
        // Open Stripe checkout in new window
        window.open(res.data.url, "_blank");
        toast.success("Stripe checkout opened in new window");
        setShowStripePayment(false);
        setStripeAmount("");
      }
    } catch (e) {
      toast.error("Failed to create Stripe checkout");
    }
    setIsProcessing(false);
  };

  // Delete payment
  const handleDeletePayment = async (paymentId) => {
    if (!window.confirm("Are you sure you want to delete this payment?")) return;
    try {
      await axios.delete(`${API}/payments/${paymentId}`);
      toast.success("Payment deleted");
      fetchPayments();
    } catch (e) {
      toast.error("Failed to delete payment");
    }
  };

  // Format date
  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  // Get payment method icon
  const getPaymentIcon = (method) => {
    switch (method) {
      case "cash": return Banknote;
      case "check": return Receipt;
      case "insurance": return FileCheck;
      case "card": return CreditCard;
      default: return CreditCard;
    }
  };

  // Get status color
  const getStatusColor = (status) => {
    if (proposalTotal === 0) return "bg-zinc-500";
    if (summary.total_paid >= proposalTotal) return "bg-green-500";
    if (summary.total_paid > 0) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getStatusLabel = () => {
    if (proposalTotal === 0) return "No Proposal";
    if (summary.total_paid >= proposalTotal) return "Paid in Full";
    if (summary.total_paid > 0) return "Partial Payment";
    return "Pending";
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-firestone-orange" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Payment Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Status */}
        <div className="bg-zinc-800/50 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className={`w-3 h-3 rounded-full ${getStatusColor()}`} />
            <span className="text-xs text-zinc-500">Status</span>
          </div>
          <p className="font-bold text-lg">{getStatusLabel()}</p>
        </div>

        {/* Total Expected */}
        <div className="bg-zinc-800/50 rounded-xl p-4">
          <p className="text-xs text-zinc-500 mb-2">Total Expected</p>
          <p className="font-bold text-lg text-blue-400">
            ${proposalTotal.toLocaleString()}
          </p>
        </div>

        {/* Total Paid */}
        <div className="bg-zinc-800/50 rounded-xl p-4">
          <p className="text-xs text-zinc-500 mb-2">Total Paid</p>
          <p className="font-bold text-lg text-green-400">
            ${summary.total_paid.toLocaleString()}
          </p>
        </div>

        {/* Remaining */}
        <div className="bg-zinc-800/50 rounded-xl p-4">
          <p className="text-xs text-zinc-500 mb-2">Remaining</p>
          <p className={`font-bold text-lg ${remaining > 0 ? "text-red-400" : "text-green-400"}`}>
            ${remaining.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      {proposalTotal > 0 && (
        <div>
          <div className="flex justify-between text-xs text-zinc-500 mb-1">
            <span>Payment Progress</span>
            <span>{Math.min(100, Math.round((summary.total_paid / proposalTotal) * 100))}%</span>
          </div>
          <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-green-500 to-emerald-400 transition-all"
              style={{ width: `${Math.min(100, (summary.total_paid / proposalTotal) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setShowAddPayment(true)}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-medium"
          data-testid="record-manual-payment-btn"
        >
          <Banknote className="w-4 h-4" />
          Record Cash/Check
        </button>
        <button
          onClick={() => setShowStripePayment(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-lg font-medium"
          data-testid="stripe-payment-btn"
        >
          <CreditCard className="w-4 h-4" />
          Collect Card Payment
        </button>
      </div>

      {/* Manual Payment Form Modal */}
      <AnimatePresence>
        {showAddPayment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4"
            onClick={() => setShowAddPayment(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-zinc-900 rounded-2xl p-6 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-heading text-lg font-bold mb-4 flex items-center gap-2">
                <Banknote className="w-5 h-5 text-firestone-orange" />
                Record Manual Payment
              </h3>

              <div className="space-y-4">
                {/* Amount */}
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Amount *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                    <input
                      type="number"
                      value={paymentForm.amount}
                      onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                      placeholder="0.00"
                      className="w-full pl-8 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                      data-testid="payment-amount-input"
                    />
                  </div>
                </div>

                {/* Payment Method */}
                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Payment Method *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "cash", label: "Cash", icon: Banknote },
                      { id: "check", label: "Check", icon: Receipt },
                      { id: "insurance", label: "Insurance", icon: FileCheck }
                    ].map((method) => (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => setPaymentForm({ ...paymentForm, payment_method: method.id })}
                        className={`flex flex-col items-center gap-1 p-3 rounded-lg border transition-colors ${
                          paymentForm.payment_method === method.id
                            ? "bg-firestone-orange/20 border-firestone-orange text-white"
                            : "bg-zinc-800 border-zinc-700 text-zinc-400 hover:border-zinc-600"
                        }`}
                      >
                        <method.icon className="w-5 h-5" />
                        <span className="text-xs">{method.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Check Number (conditional) */}
                {paymentForm.payment_method === "check" && (
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Check Number</label>
                    <input
                      type="text"
                      value={paymentForm.check_number}
                      onChange={(e) => setPaymentForm({ ...paymentForm, check_number: e.target.value })}
                      placeholder="Enter check number"
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                )}

                {/* Insurance Claim ID (conditional) */}
                {paymentForm.payment_method === "insurance" && (
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Insurance Claim ID</label>
                    <input
                      type="text"
                      value={paymentForm.insurance_claim_id}
                      onChange={(e) => setPaymentForm({ ...paymentForm, insurance_claim_id: e.target.value })}
                      placeholder="Enter claim ID"
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                )}

                {/* Notes */}
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Notes</label>
                  <textarea
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                    placeholder="Add any notes..."
                    rows={2}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowAddPayment(false)}
                  className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitPayment}
                  disabled={isProcessing}
                  className="flex-1 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium flex items-center justify-center gap-2"
                  data-testid="submit-payment-btn"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Record Payment
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stripe Payment Modal */}
      <AnimatePresence>
        {showStripePayment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4"
            onClick={() => setShowStripePayment(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-zinc-900 rounded-2xl p-6 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-heading text-lg font-bold mb-4 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-500" />
                Collect Card Payment
              </h3>

              <p className="text-sm text-zinc-400 mb-4">
                Enter the amount to charge. A secure Stripe checkout will open for the customer to enter their card details.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Amount to Charge *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                    <input
                      type="number"
                      value={stripeAmount}
                      onChange={(e) => setStripeAmount(e.target.value)}
                      placeholder={remaining > 0 ? remaining.toFixed(2) : "0.00"}
                      className="w-full pl-8 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-blue-500 focus:outline-none text-lg"
                      data-testid="stripe-amount-input"
                    />
                  </div>
                </div>

                {remaining > 0 && (
                  <button
                    onClick={() => setStripeAmount(remaining.toFixed(2))}
                    className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm text-zinc-400"
                  >
                    Use remaining balance: ${remaining.toLocaleString()}
                  </button>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowStripePayment(false)}
                  className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleStripePayment}
                  disabled={isProcessing}
                  className="flex-1 py-2.5 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg font-medium flex items-center justify-center gap-2"
                  data-testid="open-stripe-checkout-btn"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ExternalLink className="w-4 h-4" />
                  )}
                  Open Stripe Checkout
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Payment History */}
      <div>
        <h3 className="font-heading font-semibold mb-3">Payment History</h3>
        {payments.length === 0 ? (
          <div className="text-center py-12 bg-zinc-800/30 rounded-xl">
            <CreditCard className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No payments recorded yet</p>
            <p className="text-xs text-zinc-600 mt-1">Record a manual payment or collect via credit card</p>
          </div>
        ) : (
          <div className="space-y-2">
            {payments.map((payment) => {
              const PaymentIcon = getPaymentIcon(payment.payment_method || payment.source);
              return (
                <div
                  key={payment.id}
                  className="flex items-center justify-between p-4 bg-zinc-800/50 rounded-xl hover:bg-zinc-800/70 transition-colors"
                  data-testid={`payment-${payment.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      payment.payment_status === "paid" ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"
                    }`}>
                      <PaymentIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-medium">${payment.amount?.toLocaleString() || "0"}</p>
                      <p className="text-xs text-zinc-500">
                        {payment.payment_method || payment.source || "Card"} • {formatDate(payment.paid_at || payment.created_at)}
                      </p>
                      {payment.check_number && (
                        <p className="text-xs text-zinc-500">Check #{payment.check_number}</p>
                      )}
                      {payment.notes && (
                        <p className="text-xs text-zinc-400 mt-1">{payment.notes}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      payment.payment_status === "paid" 
                        ? "bg-green-500/20 text-green-400" 
                        : "bg-yellow-500/20 text-yellow-400"
                    }`}>
                      {payment.payment_status === "paid" ? "Paid" : "Pending"}
                    </span>
                    <button
                      onClick={() => handleDeletePayment(payment.id)}
                      className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Delete payment"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ==================== PORTAL TAB ====================
const PortalTab = ({ contact, API }) => {
  const [portalUrl, setPortalUrl] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  const generatePortalLink = async () => {
    setIsGenerating(true);
    try {
      const res = await axios.post(`${API}/customer-portal/generate`, {
        contact_id: contact.id,
      });
      const url = `${window.location.origin}/portal/${res.data.token}`;
      setPortalUrl(url);
      toast.success("Portal link generated");
    } catch (e) {
      toast.error("Failed to generate portal link");
    }
    setIsGenerating(false);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(portalUrl);
    toast.success("Link copied to clipboard");
  };

  return (
    <div className="max-w-xl">
      <h3 className="font-heading font-semibold mb-4">Customer Portal</h3>
      <p className="text-zinc-400 text-sm mb-6">
        Generate a secure link for your customer to view their proposal, make payments, and track project progress.
      </p>

      {!portalUrl ? (
        <button
          onClick={generatePortalLink}
          disabled={isGenerating}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
        >
          {isGenerating ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <ExternalLink className="w-5 h-5" />
          )}
          Generate Customer Portal Link
        </button>
      ) : (
        <div className="bg-zinc-800/50 rounded-lg p-4">
          <p className="text-xs text-zinc-500 mb-2">Customer Portal URL:</p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={portalUrl}
              readOnly
              className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-sm"
            />
            <button
              onClick={copyLink}
              className="px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg"
            >
              Copy
            </button>
          </div>
          <div className="flex gap-2 mt-4">
            <a
              href={portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm"
            >
              <Eye className="w-4 h-4" />
              Preview Portal
            </a>
            <button
              onClick={() => {
                if (navigator.share) {
                  navigator.share({ title: "Customer Portal", url: portalUrl });
                }
              }}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== AI ACTIONS BAR COMPONENT ====================
const AIActionsBar = ({ contact, measurements, onNavigate }) => {
  const [expanded, setExpanded] = useState(false);
  const [showPreview, setShowPreview] = useState(null);
  const [previewContent, setPreviewContent] = useState("");
  const [loading, setLoading] = useState({});

  const aiActions = [
    { id: "ai-text", label: "AI Text", icon: MessageSquare, color: "blue", description: "Send AI follow-up" },
    { id: "ai-schedule", label: "Schedule", icon: Calendar, color: "emerald", description: "AI scheduling" },
    { id: "ai-extract", label: "Extract Docs", icon: FileText, color: "indigo", description: "OCR documents" },
    { id: "ai-material", label: "Material PO", icon: ShoppingCart, color: "cyan", description: "Generate PO" },
    { id: "ai-supplement", label: "Supplement", icon: TrendingUp, color: "orange", description: "Smart supplement" },
    { id: "ai-review", label: "Review", icon: Star, color: "yellow", description: "Request review" },
    { id: "ai-coach", label: "Coach", icon: Zap, color: "amber", description: "Get AI tip" },
  ];

  const colorClasses = {
    blue: "bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 border-blue-500/30",
    emerald: "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border-emerald-500/30",
    indigo: "bg-indigo-500/20 text-indigo-400 hover:bg-indigo-500/30 border-indigo-500/30",
    cyan: "bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 border-cyan-500/30",
    orange: "bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 border-orange-500/30",
    yellow: "bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30 border-yellow-500/30",
    amber: "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 border-amber-500/30",
  };

  const handleAction = async (actionId) => {
    setLoading(prev => ({ ...prev, [actionId]: true }));

    switch (actionId) {
      case "ai-text":
        setPreviewContent(`Hi ${contact.name}! Just checking in on your roofing project. Do you have any questions? - Firestone Roofing`);
        setShowPreview("ai-text");
        break;
      case "ai-schedule":
        if (onNavigate) onNavigate("ai-scheduling-agent");
        else toast.success("Opening AI Scheduler...");
        break;
      case "ai-extract":
        toast.success("AI extraction started! Processing documents...");
        break;
      case "ai-material":
        // Store job data for Material Ordering Agent
        const jobData = {
          jobId: contact.id,
          jobName: contact.name,
          address: contact.address,
          package: contact.selected_package || "Better",
          measurements: measurements || null
        };
        sessionStorage.setItem('poBuilderJobData', JSON.stringify(jobData));
        if (onNavigate) onNavigate("ai-material-ordering");
        else toast.success("Opening Material Ordering...");
        break;
      case "ai-supplement":
        if (onNavigate) onNavigate("smart-supplement");
        else toast.success("Opening Smart Supplement...");
        break;
      case "ai-review":
        setPreviewContent(`Hi ${contact.name}! Thank you for choosing Firestone Roofing. We'd love to hear about your experience! Would you take a moment to leave us a Google review?`);
        setShowPreview("ai-review");
        break;
      case "ai-coach":
        setPreviewContent(`💡 Insight: This lead has been in "${contact.status}" status for a while. Consider a personalized follow-up call to address any concerns and move the deal forward.`);
        setShowPreview("ai-coach");
        break;
      default:
        toast.info(`${actionId} action triggered`);
    }

    setLoading(prev => ({ ...prev, [actionId]: false }));
  };

  const sendMessage = (type) => {
    toast.success(type === "ai-text" ? "AI text sent!" : "Review request sent!");
    setShowPreview(null);
  };

  return (
    <>
      {/* Floating Bar */}
      <div className="border-t border-zinc-800 bg-zinc-900/95 backdrop-blur-sm px-4 py-3">
        <div className="flex items-center gap-2">
          {/* AI Label */}
          <div className="flex items-center gap-1.5 px-2 py-1 bg-gradient-to-r from-blue-500/20 to-purple-500/20 rounded-lg border border-blue-500/30">
            <Bot className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-medium text-blue-400">AI</span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-1 overflow-x-auto scrollbar-hide">
            {aiActions.slice(0, expanded ? aiActions.length : 4).map(action => (
              <button
                key={action.id}
                onClick={() => handleAction(action.id)}
                disabled={loading[action.id]}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border whitespace-nowrap ${colorClasses[action.color]}`}
                title={action.description}
                data-testid={`ai-bar-${action.id}`}
              >
                {loading[action.id] ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <action.icon className="w-3.5 h-3.5" />
                )}
                {action.label}
              </button>
            ))}
          </div>

          {/* Expand/Collapse */}
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 px-2 py-1.5 text-xs text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            {expanded ? (
              <>Less <ChevronLeft className="w-3.5 h-3.5" /></>
            ) : (
              <>+{aiActions.length - 4} <ChevronRight className="w-3.5 h-3.5" /></>
            )}
          </button>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={() => setShowPreview(null)}>
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 max-w-md w-full overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-blue-400" />
                <h3 className="font-semibold">
                  {showPreview === "ai-text" ? "AI Generated Message" : 
                   showPreview === "ai-review" ? "Review Request" : "AI Insight"}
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
              {showPreview !== "ai-coach" && (
                <div className="flex gap-2 mt-4">
                  <button
                    onClick={() => sendMessage(showPreview)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-sm font-medium transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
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
          </div>
        </div>
      )}
    </>
  );
};

export default JobDetailModal;

// Export individual tabs for use in JobCardPage
export {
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
};
