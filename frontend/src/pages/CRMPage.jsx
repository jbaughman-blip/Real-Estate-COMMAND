import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import {
  UserCircle, Plus, Search, Filter, Phone, Mail, MapPin,
  FileText, Edit2, Trash2, X, Check, ChevronDown, Users,
  User, Building, ClipboardList, ExternalLink, Navigation, Send,
  LayoutGrid, List, Home, Shield, Archive, RefreshCw, Tag,
  UserPlus, ClipboardCheck, FileSignature, Trophy, Hammer, CheckCircle2, FolderClosed,
  FileSearch, Scale, FilePlus2, FileCheck, AlertTriangle, FileX, Banknote
} from "lucide-react";
import { toast } from "sonner";
import BatchEmailModal from "@/components/BatchEmailModal";
import JobDetailModal from "@/components/JobDetailModal";
import AddressAutocomplete from "@/components/AddressAutocomplete";

// RETAIL Pipeline stages
const retailStages = [
  { id: "lead", label: "Lead", color: "bg-blue-500", borderColor: "border-blue-500", icon: UserPlus },
  { id: "inspection_completed", label: "Inspection Completed", color: "bg-yellow-500", borderColor: "border-yellow-500", icon: ClipboardCheck },
  { id: "proposal_sent", label: "Proposal Sent", color: "bg-purple-500", borderColor: "border-purple-500", icon: FileSignature },
  { id: "proposal_won", label: "Proposal Won", color: "bg-green-500", borderColor: "border-green-500", icon: Trophy },
  { id: "in_progress", label: "In Progress", color: "bg-firestone-orange", borderColor: "border-firestone-orange", icon: Hammer },
  { id: "completed", label: "Completed", color: "bg-emerald-500", borderColor: "border-emerald-500", icon: CheckCircle2 },
  { id: "project_closed", label: "Project Closed", color: "bg-zinc-500", borderColor: "border-zinc-500", icon: FolderClosed },
];

// INSURANCE Pipeline stages (with supplement workflow)
const insuranceStages = [
  { id: "lead", label: "Lead", color: "bg-blue-500", borderColor: "border-blue-500", icon: UserPlus },
  { id: "inspection_completed", label: "Inspection Completed", color: "bg-yellow-500", borderColor: "border-yellow-500", icon: ClipboardCheck },
  { id: "claim_filed", label: "Claim Filed", color: "bg-purple-500", borderColor: "border-purple-500", icon: FileText },
  { id: "scope_received", label: "Scope Received", color: "bg-cyan-500", borderColor: "border-cyan-500", icon: FileSearch },
  { id: "supplement_needed", label: "Supplement Needed", color: "bg-amber-500", borderColor: "border-amber-500", icon: AlertTriangle },
  { id: "supplement_sent", label: "Supplement Sent", color: "bg-orange-500", borderColor: "border-orange-500", icon: FilePlus2 },
  { id: "supplement_approved", label: "Supplement Approved", color: "bg-lime-500", borderColor: "border-lime-500", icon: FileCheck },
  { id: "proposal_won", label: "Proposal Won", color: "bg-green-500", borderColor: "border-green-500", icon: Trophy },
  { id: "in_progress", label: "In Progress", color: "bg-firestone-orange", borderColor: "border-firestone-orange", icon: Hammer },
  { id: "job_complete", label: "Job Complete", color: "bg-emerald-500", borderColor: "border-emerald-500", icon: CheckCircle2 },
  { id: "payment_received", label: "Payment Received", color: "bg-teal-500", borderColor: "border-teal-500", icon: Banknote },
  { id: "job_closed", label: "Job Closed", color: "bg-zinc-500", borderColor: "border-zinc-500", icon: FolderClosed },
];

const CRMPage = ({ currentUser, API, onJobSelect, onNavigate }) => {
  const [contacts, setContacts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [selectedContact, setSelectedContact] = useState(null);
  const [showJobDetail, setShowJobDetail] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showBatchEmail, setShowBatchEmail] = useState(false);
  const [viewMode, setViewMode] = useState("kanban");
  const [activePipeline, setActivePipeline] = useState("retail"); // retail or insurance
  const [showLost, setShowLost] = useState(false);

  const openJobDetail = (contact) => {
    // If onJobSelect is provided, navigate to full page view
    if (onJobSelect && contact.id) {
      onJobSelect(contact.id);
    } else {
      // Fallback to modal view
      setSelectedContact(contact);
      setShowJobDetail(true);
    }
  };

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "OH",
    zip_code: "",
    insurance_company: "",
    claim_number: "",
    policy_number: "",
    notes: "",
    status: "lead",
    visibility: "personal",
    lead_source: "",
    track: "retail",
  });

  // Lead source options
  const leadSourceOptions = [
    { value: "knock", label: "Door Knock", carousel: false },
    { value: "referral", label: "Referral", carousel: false },
    { value: "facebook", label: "Facebook Ads", carousel: true },
    { value: "quickquote", label: "QuickQuote", carousel: true },
    { value: "website", label: "Website", carousel: true },
    { value: "social_ads", label: "Social Media Ads", carousel: true },
    { value: "triple_dialer", label: "Triple Dialer", carousel: true },
    { value: "direct_mail", label: "Direct Mail", carousel: false },
  ];

  // Check if selected lead source goes to carousel
  const isCarouselSource = leadSourceOptions.find(o => o.value === formData.lead_source)?.carousel;

  const fetchContacts = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/contacts?rep_id=${currentUser.id}`);
      setContacts(res.data);
    } catch (e) {
      console.error("Error fetching contacts:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const resetForm = () => {
    setFormData({
      name: "",
      phone: "",
      email: "",
      address: "",
      city: "",
      state: "OH",
      zip_code: "",
      insurance_company: "",
      claim_number: "",
      policy_number: "",
      notes: "",
      status: "lead",
      visibility: "personal",
      lead_source: "",
      track: activePipeline,
    });
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.address) {
      toast.error("Name and address are required");
      return;
    }

    try {
      if (editingContact) {
        await axios.put(`${API}/contacts/${editingContact.id}`, formData);
        toast.success("Contact updated");
      } else {
        await axios.post(`${API}/contacts`, {
          rep_id: currentUser.id,
          ...formData,
        });
        toast.success("Contact added");
      }
      setShowAddModal(false);
      setEditingContact(null);
      resetForm();
      fetchContacts();
    } catch (e) {
      toast.error("Failed to save contact");
    }
  };

  const handleEdit = (contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact.name || "",
      phone: contact.phone || "",
      email: contact.email || "",
      address: contact.address || "",
      city: contact.city || "",
      state: contact.state || "OH",
      zip_code: contact.zip_code || "",
      insurance_company: contact.insurance_company || "",
      claim_number: contact.claim_number || "",
      policy_number: contact.policy_number || "",
      notes: contact.notes || "",
      status: contact.status || "lead",
      visibility: contact.visibility || "personal",
      lead_source: contact.lead_source || contact.source || "",
      track: contact.track || (contact.insurance_company ? "insurance" : "retail"),
    });
    setShowAddModal(true);
  };

  const handleDelete = async (contactId) => {
    if (!window.confirm("Delete this contact?")) return;
    try {
      await axios.delete(`${API}/contacts/${contactId}`);
      toast.success("Contact deleted");
      setSelectedContact(null);
      fetchContacts();
    } catch (e) {
      toast.error("Failed to delete contact");
    }
  };

  const markAsLost = async (contactId) => {
    try {
      await axios.put(`${API}/contacts/${contactId}`, { status: "lost" });
      toast.success("Contact moved to Lost");
      fetchContacts();
    } catch (e) {
      toast.error("Failed to update");
    }
  };

  const reactivateContact = async (contact) => {
    try {
      await axios.put(`${API}/contacts/${contact.id}`, { status: "lead" });
      toast.success("Contact reactivated");
      fetchContacts();
    } catch (e) {
      toast.error("Failed to reactivate");
    }
  };

  // Drag and drop handler
  const onDragEnd = async (result) => {
    const { source, destination, draggableId } = result;
    
    if (!destination) return;
    if (source.droppableId === destination.droppableId) return;
    
    const contactId = draggableId;
    const newStatus = destination.droppableId;
    const stages = activePipeline === "retail" ? retailStages : insuranceStages;
    
    // Optimistic update
    setContacts(prev => prev.map(c => 
      c.id === contactId ? { ...c, status: newStatus } : c
    ));
    
    // Update in backend
    try {
      await axios.put(`${API}/contacts/${contactId}`, { status: newStatus });
      toast.success(`Moved to ${stages.find(s => s.id === newStatus)?.label}`);
    } catch (e) {
      toast.error("Failed to update status");
      fetchContacts();
    }
  };

  // Get track from contact
  const getContactTrack = (contact) => {
    if (contact.track) return contact.track;
    return contact.insurance_company ? "insurance" : "retail";
  };

  // Filter contacts by pipeline and search
  const filteredContacts = contacts.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.insurance_company || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPipeline = getContactTrack(c) === activePipeline;
    const notLost = c.status !== "lost";
    return matchesSearch && matchesPipeline && notLost;
  });

  // Get lost contacts for follow-up section
  const lostContacts = contacts.filter((c) => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPipeline = getContactTrack(c) === activePipeline;
    return matchesSearch && matchesPipeline && c.status === "lost";
  });

  // Get contacts by status for Kanban
  const getContactsByStatus = (status) => {
    return filteredContacts.filter(c => c.status === status);
  };

  const currentStages = activePipeline === "retail" ? retailStages : insuranceStages;

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="crm-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <UserCircle className="w-8 h-8 text-firestone-orange" />
            CRM Pipeline
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Manage your leads and customers</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowBatchEmail(true)}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg font-medium text-sm"
            data-testid="batch-email-btn"
          >
            <Send className="w-4 h-4" />
            Batch Email
          </button>
          <button
            onClick={() => {
              resetForm();
              setEditingContact(null);
              setShowAddModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm"
            data-testid="add-job-btn"
          >
            <Plus className="w-4 h-4" />
            Add Job
          </button>
        </div>
      </div>

      {/* Pipeline Toggle Tabs */}
      <div className="flex gap-2 p-1 bg-zinc-900 rounded-xl w-fit">
        <button
          onClick={() => setActivePipeline("retail")}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${
            activePipeline === "retail"
              ? "bg-blue-500 text-white shadow-lg"
              : "text-zinc-400 hover:text-white"
          }`}
          data-testid="retail-pipeline-tab"
        >
          <Home className="w-5 h-5" />
          Retail Pipeline
        </button>
        <button
          onClick={() => setActivePipeline("insurance")}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${
            activePipeline === "insurance"
              ? "bg-purple-500 text-white shadow-lg"
              : "text-zinc-400 hover:text-white"
          }`}
          data-testid="insurance-pipeline-tab"
        >
          <Shield className="w-5 h-5" />
          Insurance Pipeline
        </button>
      </div>

      {/* Batch Email Modal */}
      <BatchEmailModal
        isOpen={showBatchEmail}
        onClose={() => setShowBatchEmail(false)}
        contacts={contacts}
        currentUser={currentUser}
        API={API}
      />

      {/* Search & View Toggle */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search contacts..."
            className="w-full pl-12 pr-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
            data-testid="contact-search"
          />
        </div>
        
        {/* Lost Contacts Toggle */}
        <button
          onClick={() => setShowLost(!showLost)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            showLost ? "bg-red-500/20 text-red-400" : "bg-zinc-800 text-zinc-400"
          }`}
        >
          <Archive className="w-4 h-4" />
          Lost ({lostContacts.length})
        </button>
        
        {/* View Toggle */}
        <div className="flex gap-1 bg-zinc-800 rounded-lg p-1">
          <button
            onClick={() => setViewMode("kanban")}
            className={`px-3 py-2 rounded-lg ${viewMode === "kanban" ? "bg-firestone-orange text-white" : "text-zinc-400"}`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`px-3 py-2 rounded-lg ${viewMode === "list" ? "bg-firestone-orange text-white" : "text-zinc-400"}`}
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pipeline Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-2">
        {currentStages.map((stage) => {
          const count = getContactsByStatus(stage.id).length;
          return (
            <div key={stage.id} className="relative bg-gradient-to-br from-orange-500 via-orange-600 to-amber-700 rounded-xl p-4 text-center shadow-lg shadow-orange-500/15 overflow-hidden hover:shadow-xl hover:shadow-orange-500/25 transition-all duration-300">
              {/* Subtle shine effect */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-xl" />
              
              <div className="relative">
                <p className="text-3xl font-heading font-bold text-white drop-shadow-sm">{count}</p>
                <p className="text-xs text-white/80 font-medium mt-1">{stage.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lost Contacts Section */}
      <AnimatePresence>
        {showLost && lostContacts.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="glass-card rounded-xl p-4 border border-red-500/30">
              <h3 className="font-heading font-semibold text-red-400 flex items-center gap-2 mb-4">
                <Archive className="w-5 h-5" />
                Lost Contacts - Follow Up Opportunities
              </h3>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {lostContacts.map((contact) => (
                  <div key={contact.id} className="bg-zinc-800/50 rounded-lg p-4 border border-zinc-700">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{contact.name}</p>
                        <p className="text-xs text-zinc-500">{contact.address}</p>
                      </div>
                      <button
                        onClick={() => reactivateContact(contact)}
                        className="p-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg"
                        title="Reactivate contact"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                    {contact.notes && (
                      <p className="text-xs text-zinc-400 line-clamp-2">{contact.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kanban Board */}
      {viewMode === "kanban" && (
        <DragDropContext onDragEnd={onDragEnd}>
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-4 min-w-max">
              {currentStages.map((stage) => {
                const stageContacts = getContactsByStatus(stage.id);
                return (
                  <Droppable droppableId={stage.id} key={stage.id}>
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className={`w-64 shrink-0 rounded-xl transition-colors ${
                          snapshot.isDraggingOver ? "bg-zinc-800/50" : "bg-zinc-900/30"
                        }`}
                      >
                        {/* Column Header */}
                        <div className={`p-3 border-b-2 ${stage.borderColor}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`w-8 h-8 rounded-full ${stage.color} flex items-center justify-center shadow-md`}>
                                <stage.icon className="w-4 h-4 text-white" strokeWidth={2} />
                              </div>
                              <span className="font-medium text-sm">{stage.label}</span>
                            </div>
                            <span className="text-xs text-zinc-500 bg-zinc-800 px-2 py-0.5 rounded-full">
                              {stageContacts.length}
                            </span>
                          </div>
                        </div>
                        
                        {/* Cards */}
                        <div className="p-2 space-y-2 min-h-[200px]">
                          {stageContacts.map((contact, index) => (
                            <Draggable
                              key={contact.id}
                              draggableId={contact.id}
                              index={index}
                            >
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  className={`rounded-xl p-4 transition-all crm-job-card border-l-4 border-l-orange-500 ${
                                    snapshot.isDragging ? "shadow-xl ring-2 ring-firestone-orange" : ""
                                  }`}
                                  style={{
                                    background: 'linear-gradient(145deg, #3f3f46 0%, #27272a 100%)',
                                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 4px 16px rgba(0,0,0,0.6)'
                                  }}
                                >
                                  {/* Drag Handle - small grab area */}
                                  <div 
                                    {...provided.dragHandleProps}
                                    className="flex items-center gap-2 mb-3 cursor-grab active:cursor-grabbing"
                                  >
                                    <div className="w-1.5 h-5 bg-orange-500 rounded-full" />
                                    <p 
                                      className="font-semibold text-base text-white truncate flex-1 cursor-pointer hover:text-yellow-400 transition-colors"
                                      onClick={() => openJobDetail(contact)}
                                    >
                                      {contact.name}
                                    </p>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleEdit(contact);
                                      }}
                                      className="p-1.5 hover:bg-zinc-600 rounded transition-colors"
                                    >
                                      <Edit2 className="w-3.5 h-3.5 text-zinc-400" />
                                    </button>
                                  </div>
                                  
                                  {/* Clickable content area */}
                                  <div 
                                    className="cursor-pointer hover:bg-white/5 rounded -mx-1 px-1 py-1 transition-colors"
                                    onClick={() => openJobDetail(contact)}
                                  >
                                    <p className="text-sm text-zinc-300 flex items-center gap-1.5 mb-2">
                                      <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                                      {contact.address}
                                    </p>
                                    {/* Lead Source Badge */}
                                    {contact.lead_source && (
                                      <div className="flex items-center gap-1 text-xs text-amber-300 bg-amber-500/20 px-2 py-1 rounded-md w-fit mb-1 font-medium">
                                        <Tag className="w-3 h-3" />
                                        {leadSourceOptions.find(o => o.value === contact.lead_source)?.label || contact.lead_source}
                                      </div>
                                    )}
                                    {activePipeline === "insurance" && contact.insurance_company && (
                                      <div className="flex items-center gap-1 text-xs text-purple-300 bg-purple-500/20 px-2 py-1 rounded-md w-fit font-medium">
                                        <Shield className="w-3 h-3" />
                                        {contact.insurance_company}
                                      </div>
                                    )}
                                  </div>
                                  
                                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-zinc-500/30">
                                    {contact.phone && (
                                      <a
                                        href={`tel:${contact.phone}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="p-2 bg-green-500/30 text-green-300 rounded-lg hover:bg-green-500/40 transition-colors"
                                      >
                                        <Phone className="w-4 h-4" />
                                      </a>
                                    )}
                                    {contact.email && (
                                      <a
                                        href={`mailto:${contact.email}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="p-2 bg-blue-500/30 text-blue-300 rounded-lg hover:bg-blue-500/40 transition-colors"
                                      >
                                        <Mail className="w-4 h-4" />
                                      </a>
                                    )}
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openJobDetail(contact);
                                      }}
                                      className="p-2 bg-orange-500/30 text-orange-300 rounded-lg hover:bg-orange-500/40 transition-colors"
                                      title="Open Job Details"
                                      data-testid={`open-job-${contact.id}`}
                                    >
                                      <ExternalLink className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        markAsLost(contact.id);
                                      }}
                                      className="p-2 bg-red-500/30 text-red-300 rounded-lg hover:bg-red-500/40 ml-auto transition-colors"
                                      title="Mark as Lost"
                                    >
                                      <Archive className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </div>
                      </div>
                    )}
                  </Droppable>
                );
              })}
            </div>
          </div>
        </DragDropContext>
      )}

      {/* List View */}
      {viewMode === "list" && (
        <div 
          className="rounded-xl overflow-hidden"
          style={{
            background: 'rgba(24, 24, 27, 0.8)',
            backdropFilter: 'blur(16px)',
            border: '2px solid #E8563A'
          }}
        >
          <table className="w-full">
            <thead className="bg-zinc-800/50">
              <tr>
                <th className="text-left p-4 text-sm font-medium text-zinc-400">Name</th>
                <th className="text-left p-4 text-sm font-medium text-zinc-400">Address</th>
                <th className="text-left p-4 text-sm font-medium text-zinc-400">Status</th>
                <th className="text-left p-4 text-sm font-medium text-zinc-400">Contact</th>
                <th className="text-left p-4 text-sm font-medium text-zinc-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredContacts.map((contact) => {
                const stage = currentStages.find(s => s.id === contact.status);
                return (
                  <tr
                    key={contact.id}
                    onClick={() => openJobDetail(contact)}
                    className="hover:bg-firestone-orange/10 cursor-pointer"
                    style={{ borderTop: '1px solid rgba(232, 86, 58, 0.3)' }}
                  >
                    <td className="p-4">
                      <p className="font-medium">{contact.name}</p>
                      {activePipeline === "insurance" && contact.insurance_company && (
                        <p className="text-xs text-purple-400">{contact.insurance_company}</p>
                      )}
                    </td>
                    <td className="p-4 text-sm text-zinc-400">{contact.address}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs ${stage?.color} text-white`}>
                        {stage?.label}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        {contact.phone && (
                          <a
                            href={`tel:${contact.phone}`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-2 bg-green-500/20 text-green-400 rounded hover:bg-green-500/30"
                          >
                            <Phone className="w-4 h-4" />
                          </a>
                        )}
                        {contact.email && (
                          <a
                            href={`mailto:${contact.email}`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-2 bg-blue-500/20 text-blue-400 rounded hover:bg-blue-500/30"
                          >
                            <Mail className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEdit(contact);
                          }}
                          className="p-2 bg-zinc-700 rounded hover:bg-zinc-600"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(contact.id);
                          }}
                          className="p-2 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredContacts.length === 0 && (
            <div className="text-center py-12 text-zinc-500">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No contacts in {activePipeline} pipeline</p>
            </div>
          )}
        </div>
      )}

      {/* CRM Quote */}
      <div className="mt-8 text-center py-4">
        <p className="text-zinc-500 text-sm italic">
          "If it's not in the CRM, it didn't happen."
        </p>
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold">
                  {editingContact ? "Edit Contact" : "Add New Contact"}
                </h2>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 space-y-4">
                {/* Track Selection */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Pipeline Type</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, track: "retail" })}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg ${
                        formData.track === "retail" ? "bg-blue-500 text-white" : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      <Home className="w-4 h-4" />
                      Retail
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, track: "insurance" })}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg ${
                        formData.track === "insurance" ? "bg-purple-500 text-white" : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      <Shield className="w-4 h-4" />
                      Insurance
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    placeholder="John Smith"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                      placeholder="(555) 123-4567"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                      placeholder="john@email.com"
                    />
                  </div>
                </div>

                <AddressAutocomplete
                  value={formData.address}
                  onChange={(addr) => setFormData({ ...formData, address: addr })}
                  onSelect={(place) => {
                    setFormData({
                      ...formData,
                      address: place.address,
                      city: place.city || formData.city,
                      state: place.state || formData.state,
                      zip_code: place.zip || formData.zip_code,
                    });
                  }}
                />
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">City</label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">State</label>
                    <input
                      type="text"
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">ZIP</label>
                    <input
                      type="text"
                      value={formData.zip_code}
                      onChange={(e) => setFormData({ ...formData, zip_code: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                </div>

                {/* Insurance Fields */}
                {formData.track === "insurance" && (
                  <div className="space-y-4 p-4 bg-purple-500/10 rounded-lg border border-purple-500/30">
                    <h4 className="text-sm font-medium text-purple-400 flex items-center gap-2">
                      <Shield className="w-4 h-4" />
                      Insurance Information
                    </h4>
                    <div>
                      <label className="block text-sm text-zinc-400 mb-1">Insurance Company</label>
                      <input
                        type="text"
                        value={formData.insurance_company}
                        onChange={(e) => setFormData({ ...formData, insurance_company: e.target.value })}
                        className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-purple-500 focus:outline-none"
                        placeholder="State Farm, Allstate, etc."
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-zinc-400 mb-1">Claim Number</label>
                        <input
                          type="text"
                          value={formData.claim_number}
                          onChange={(e) => setFormData({ ...formData, claim_number: e.target.value })}
                          className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-zinc-400 mb-1">Policy Number</label>
                        <input
                          type="text"
                          value={formData.policy_number}
                          onChange={(e) => setFormData({ ...formData, policy_number: e.target.value })}
                          className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-purple-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
                
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Notes</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none resize-none"
                    placeholder="Additional notes..."
                  />
                </div>

                {/* Lead Source */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Lead Source *</label>
                  <select
                    value={formData.lead_source}
                    onChange={(e) => setFormData({ ...formData, lead_source: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    data-testid="lead-source-select"
                  >
                    <option value="">Select lead source...</option>
                    <optgroup label="Company Generated (Carousel)">
                      {leadSourceOptions.filter(o => o.carousel).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Self Generated (Direct)">
                      {leadSourceOptions.filter(o => !o.carousel).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </optgroup>
                  </select>
                  {isCarouselSource && (
                    <p className="text-xs text-blue-400 mt-1 flex items-center gap-1">
                      <RefreshCw className="w-3 h-3" />
                      This lead source goes through the Lead Carousel for round-robin assignment
                    </p>
                  )}
                </div>
              </div>
              
              <div className="p-6 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                >
                  {editingContact ? "Update" : "Add Job"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Job Detail Modal */}
      {showJobDetail && selectedContact && (
        <JobDetailModal
          contact={selectedContact}
          isOpen={showJobDetail}
          onClose={() => {
            setShowJobDetail(false);
            setSelectedContact(null);
          }}
          currentUser={currentUser}
          API={API}
          onUpdate={fetchContacts}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
};

export default CRMPage;
