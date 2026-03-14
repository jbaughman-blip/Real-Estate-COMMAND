import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import {
  RefreshCw, Plus, Search, Filter, Clock, Check, X,
  User, Phone, Mail, ChevronDown, AlertCircle, Pause,
  Play, GripVertical, Facebook, Chrome, FileText,
  TrendingUp, Users, Calendar, MoreVertical, ExternalLink,
  Edit2, Trash2, UserPlus, Bot
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import AIQuickActions from "@/components/AIQuickActions";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

// Source icons mapping
const SOURCE_ICONS = {
  facebook: { icon: Facebook, color: "text-blue-500", bg: "bg-blue-500/20" },
  google: { icon: Chrome, color: "text-green-500", bg: "bg-green-500/20" },
  manual: { icon: FileText, color: "text-zinc-400", bg: "bg-zinc-500/20" },
  website: { icon: ExternalLink, color: "text-purple-500", bg: "bg-purple-500/20" },
};

// Response time color coding
const getResponseTimeColor = (minutes) => {
  if (minutes === null || minutes === undefined) return { color: "text-red-400", bg: "bg-red-500/20", label: "No contact", emoji: "🔴" };
  if (minutes < 15) return { color: "text-green-400", bg: "bg-green-500/20", label: `${minutes}m`, emoji: "🟢" };
  if (minutes < 60) return { color: "text-yellow-400", bg: "bg-yellow-500/20", label: `${minutes}m`, emoji: "🟡" };
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return { color: "text-red-400", bg: "bg-red-500/20", label: `${hours}h ${mins}m`, emoji: "🔴" };
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", { month: "numeric", day: "numeric" }) + 
    " " + date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

const LeadCarouselPage = ({ currentUser }) => {
  // State
  const [settings, setSettings] = useState({ salespeople: [], current_pointer: 0, next_up: null });
  const [assignments, setAssignments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSkipModal, setShowSkipModal] = useState(null);
  const [showEditModal, setShowEditModal] = useState(null);
  const [filters, setFilters] = useState({ rep_id: "", source: "", status: "" });
  const [dateRange, setDateRange] = useState({ start: "", end: "" });

  // Check if user is admin
  const isAdmin = currentUser?.role === "admin" || currentUser?.name === "Joey";

  // New lead form
  const [newLead, setNewLead] = useState({
    name: "",
    email: "",
    phone: "",
    source: "facebook",
    notes: ""
  });

  // Edit lead form
  const [editLead, setEditLead] = useState({
    id: "",
    lead_name: "",
    lead_email: "",
    lead_phone: "",
    source: "",
    assigned_to_id: "",
    status: "",
    notes: ""
  });

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      const [settingsRes, assignmentsRes, statsRes] = await Promise.all([
        axios.get(`${API}/lead-carousel/settings`),
        axios.get(`${API}/lead-carousel/assignments`, { 
          params: { 
            ...filters,
            start_date: dateRange.start || undefined,
            end_date: dateRange.end || undefined,
            limit: 100 
          } 
        }),
        axios.get(`${API}/lead-carousel/stats`)
      ]);

      setSettings(settingsRes.data);
      setAssignments(assignmentsRes.data.assignments || []);
      setStats(statsRes.data);
    } catch (err) {
      console.error("Error fetching data:", err);
      toast.error("Failed to load lead carousel data");
    } finally {
      setLoading(false);
    }
  }, [filters, dateRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Add new lead
  const handleAddLead = async () => {
    if (!newLead.name.trim()) {
      toast.error("Please enter a lead name");
      return;
    }

    try {
      const res = await axios.post(`${API}/lead-carousel/leads`, newLead);
      toast.success(`Lead assigned to ${res.data.assigned_to}`);
      setShowAddModal(false);
      setNewLead({ name: "", email: "", phone: "", source: "facebook", notes: "" });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to add lead");
    }
  };

  // Toggle skip status
  const handleToggleSkip = async (repId, reason = null) => {
    try {
      await axios.post(`${API}/lead-carousel/salespeople/${repId}/toggle-skip`, {
        skip_reason: reason
      });
      toast.success("Rotation status updated");
      setShowSkipModal(null);
      fetchData();
    } catch (err) {
      toast.error("Failed to update status");
    }
  };

  // Mark first contact
  const handleMarkContact = async (assignmentId, method = "call") => {
    try {
      const res = await axios.post(`${API}/lead-carousel/assignments/${assignmentId}/contact`, {
        contact_method: method
      });
      toast.success(`Contact recorded (${res.data.response_time_minutes} min response time)`);
      fetchData();
    } catch (err) {
      toast.error("Failed to record contact");
    }
  };

  // Open edit modal
  const openEditModal = (assignment) => {
    setEditLead({
      id: assignment.id || assignment.lead_id,
      lead_name: assignment.lead_name || "",
      lead_email: assignment.lead_email || "",
      lead_phone: assignment.lead_phone || "",
      source: assignment.source || "",
      assigned_to_id: assignment.assigned_to_id || "",
      status: assignment.status || "pending",
      notes: assignment.notes || ""
    });
    setShowEditModal(true);
  };

  // Update lead
  const handleUpdateLead = async () => {
    if (!editLead.lead_name.trim()) {
      toast.error("Lead name is required");
      return;
    }

    try {
      await axios.put(`${API}/lead-carousel/leads/${editLead.id}`, {
        lead_name: editLead.lead_name,
        lead_email: editLead.lead_email || null,
        lead_phone: editLead.lead_phone || null,
        source: editLead.source,
        assigned_to_id: editLead.assigned_to_id || null,
        status: editLead.status,
        notes: editLead.notes || null
      });
      
      toast.success("Lead updated successfully");
      setShowEditModal(false);
      fetchData();
    } catch (err) {
      console.error("Error updating lead:", err);
      toast.error(err.response?.data?.detail || "Failed to update lead");
    }
  };

  // Delete lead
  const handleDeleteLead = async (leadId) => {
    if (!confirm("Are you sure you want to delete this lead? This cannot be undone.")) return;

    try {
      await axios.delete(`${API}/lead-carousel/leads/${leadId}`);
      toast.success("Lead deleted");
      fetchData();
    } catch (err) {
      toast.error("Failed to delete lead");
    }
  };

  // Reorder salespeople
  const handleReorder = async (newOrder) => {
    const updatedSalespeople = newOrder.map((sp, index) => ({ ...sp, order: index }));
    setSettings(prev => ({ ...prev, salespeople: updatedSalespeople }));

    try {
      await axios.put(`${API}/lead-carousel/settings`, {
        salespeople: updatedSalespeople
      });
    } catch (err) {
      toast.error("Failed to save order");
      fetchData();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 flex items-center justify-center">
        <RefreshCw className="w-8 h-8 text-firestone-orange animate-spin" />
      </div>
    );
  }

  const activeSalespeople = settings.salespeople.filter(sp => sp.is_active);
  const skippedSalespeople = settings.salespeople.filter(sp => !sp.is_active);

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 p-4 lg:p-6" data-testid="lead-carousel-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold">Lead Carousel</h1>
            <p className="text-sm text-zinc-500">Round-robin lead assignment</p>
          </div>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium shadow-lg hover:shadow-firestone-orange/20 transition-shadow"
          data-testid="add-lead-btn"
        >
          <Plus className="w-5 h-5" />
          Add Lead
        </button>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
              <Users className="w-4 h-4" />
              Total Leads
            </div>
            <p className="text-2xl font-bold">{stats.total_leads}</p>
          </div>
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
              <Check className="w-4 h-4 text-green-400" />
              Contacted
            </div>
            <p className="text-2xl font-bold text-green-400">{stats.contacted}</p>
            <p className="kpi-label">{stats.contact_rate}% rate</p>
          </div>
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
              <Clock className="w-4 h-4 text-yellow-400" />
              Avg Response
            </div>
            <p className="text-2xl font-bold">{stats.avg_response_time}m</p>
          </div>
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
              <AlertCircle className="w-4 h-4 text-red-400" />
              No Contact
            </div>
            <p className="text-2xl font-bold text-red-400">{stats.not_contacted}</p>
          </div>
        </div>
      )}

      {/* Carousel Visualization */}
      <div className="glass-card rounded-xl p-5 mb-6" data-testid="carousel-section">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading font-semibold text-lg flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-blue-400" />
            Rotation Order
          </h2>
          <div className="text-sm text-zinc-500">
            {activeSalespeople.length} active • {skippedSalespeople.length} skipped
          </div>
        </div>

        {/* Active Rotation */}
        <div className="mb-4">
          <p className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Active in Rotation</p>
          <Reorder.Group
            axis="x"
            values={activeSalespeople}
            onReorder={handleReorder}
            className="flex gap-3 overflow-x-auto pb-2 pt-4"
          >
            {activeSalespeople.map((sp, index) => {
              const isNext = settings.next_up?.rep_id === sp.rep_id;
              
              return (
                <Reorder.Item
                  key={sp.rep_id}
                  value={sp}
                  className="flex-shrink-0"
                >
                  <motion.div
                    className={`relative p-4 rounded-xl cursor-grab active:cursor-grabbing transition-all ${
                      isNext 
                        ? "bg-gradient-to-br from-firestone-orange/30 to-firestone-amber/30 border-2 border-firestone-orange ring-2 ring-firestone-orange/30" 
                        : "bg-zinc-800/50 border border-zinc-700 hover:border-zinc-600"
                    }`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    data-testid={`carousel-item-${sp.rep_id}`}
                  >
                    {isNext && (
                      <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-firestone-orange text-white text-xs font-bold rounded-full">
                        UP NEXT
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      <GripVertical className="w-4 h-4 text-zinc-600" />
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold">
                        {sp.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-medium text-sm whitespace-nowrap">{sp.name}</p>
                        <p className="text-xs text-zinc-500">#{index + 1}</p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowSkipModal(sp);
                      }}
                      className="absolute top-2 right-2 p-1 hover:bg-zinc-700 rounded-lg transition-colors"
                      title="Skip/Pause"
                    >
                      <Pause className="w-3 h-3 text-zinc-500" />
                    </button>
                  </motion.div>
                </Reorder.Item>
              );
            })}
          </Reorder.Group>
        </div>

        {/* Skipped Salespeople */}
        {skippedSalespeople.length > 0 && (
          <div>
            <p className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Skipped / On Vacation</p>
            <div className="flex flex-wrap gap-2">
              {skippedSalespeople.map(sp => (
                <div
                  key={sp.rep_id}
                  className="flex items-center gap-2 px-3 py-2 bg-zinc-800/30 border border-zinc-700/50 rounded-lg opacity-60"
                >
                  <div className="w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center text-zinc-400 font-bold text-sm">
                    {sp.name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm text-zinc-400">{sp.name}</p>
                    <p className="text-xs text-zinc-600">{sp.skip_reason || "Skipped"}</p>
                  </div>
                  <button
                    onClick={() => handleToggleSkip(sp.rep_id)}
                    className="p-1 hover:bg-zinc-700 rounded-lg transition-colors ml-2"
                    title="Return to rotation"
                  >
                    <Play className="w-3 h-3 text-green-400" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Assignment Log */}
      <div className="glass-card rounded-xl p-5" data-testid="assignment-log">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <h2 className="font-heading font-semibold text-lg flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-400" />
            Assignment Log
          </h2>

          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <select
              value={filters.source}
              onChange={(e) => setFilters(prev => ({ ...prev, source: e.target.value }))}
              className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
              data-testid="filter-source"
            >
              <option value="">All Sources</option>
              <option value="facebook">Facebook</option>
              <option value="google">Google</option>
              <option value="manual">Manual</option>
              <option value="website">Website</option>
            </select>

            <select
              value={filters.status}
              onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
              className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
              data-testid="filter-status"
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="contacted">Contacted</option>
              <option value="converted">Converted</option>
              <option value="lost">Lost</option>
            </select>

            <select
              value={filters.rep_id}
              onChange={(e) => setFilters(prev => ({ ...prev, rep_id: e.target.value }))}
              className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
              data-testid="filter-rep"
            >
              <option value="">All Reps</option>
              {settings.salespeople.map(sp => (
                <option key={sp.rep_id} value={sp.rep_id}>{sp.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-xs text-zinc-500 border-b border-zinc-800">
                <th className="pb-3 font-medium">Lead Name</th>
                <th className="pb-3 font-medium">Source</th>
                <th className="pb-3 font-medium">Assigned To</th>
                <th className="pb-3 font-medium">Assigned At</th>
                <th className="pb-3 font-medium">First Contact</th>
                <th className="pb-3 font-medium">Response Time</th>
                <th className="pb-3 font-medium">AI Actions</th>
                <th className="pb-3 font-medium">Contact</th>
                {isAdmin && <th className="pb-3 font-medium">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="py-8 text-center text-zinc-500">
                    No lead assignments yet. Add your first lead above.
                  </td>
                </tr>
              ) : (
                assignments.map(assignment => {
                  const sourceConfig = SOURCE_ICONS[assignment.source] || SOURCE_ICONS.manual;
                  const responseTime = getResponseTimeColor(assignment.response_time_minutes);
                  const SourceIcon = sourceConfig.icon;

                  return (
                    <tr key={assignment.id || assignment.lead_id} className="hover:bg-zinc-800/30" data-testid={`assignment-row-${assignment.id}`}>
                      <td className="py-3">
                        <div>
                          <p className="font-medium">{assignment.lead_name}</p>
                          <div className="flex items-center gap-2 text-xs text-zinc-500">
                            {assignment.lead_phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {assignment.lead_phone}
                              </span>
                            )}
                            {assignment.lead_email && (
                              <span className="flex items-center gap-1">
                                <Mail className="w-3 h-3" />
                                {assignment.lead_email}
                              </span>
                            )}
                          </div>
                          {assignment.status && assignment.status !== "pending" && (
                            <span className={`inline-block mt-1 text-xs px-1.5 py-0.5 rounded ${
                              assignment.status === "converted" ? "bg-green-500/20 text-green-400" :
                              assignment.status === "lost" ? "bg-red-500/20 text-red-400" :
                              "bg-blue-500/20 text-blue-400"
                            }`}>
                              {assignment.status}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs ${sourceConfig.bg} ${sourceConfig.color}`}>
                          <SourceIcon className="w-3 h-3" />
                          {assignment.source}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white text-xs font-bold">
                            {assignment.assigned_to_name?.charAt(0)}
                          </div>
                          <span className="text-sm">{assignment.assigned_to_name}</span>
                        </div>
                      </td>
                      <td className="py-3 text-sm text-zinc-400">
                        {formatDate(assignment.assigned_at)}
                      </td>
                      <td className="py-3 text-sm text-zinc-400">
                        {assignment.first_contact_at ? (
                          <span className="text-green-400">{formatDate(assignment.first_contact_at)}</span>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium ${responseTime.bg} ${responseTime.color}`}>
                          {responseTime.emoji} {responseTime.label}
                        </span>
                      </td>
                      <td className="py-3">
                        <AIQuickActions
                          contact={{
                            id: assignment.lead_id || assignment.id,
                            name: assignment.lead_name,
                            phone: assignment.lead_phone,
                            email: assignment.lead_email
                          }}
                          context="lead"
                          jobStatus={assignment.status || "new"}
                          variant="compact"
                        />
                      </td>
                      <td className="py-3">
                        {!assignment.first_contact_at ? (
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleMarkContact(assignment.id || assignment.lead_id, "call")}
                              className="px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs hover:bg-green-500/30 transition-colors"
                              title="Mark as called"
                              data-testid={`mark-contact-${assignment.id}`}
                            >
                              <Phone className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleMarkContact(assignment.id || assignment.lead_id, "text")}
                              className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs hover:bg-blue-500/30 transition-colors"
                              title="Mark as texted"
                            >
                              <Mail className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-green-400 flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            {assignment.contact_method}
                          </span>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3">
                          <div className="flex gap-1">
                            <button
                              onClick={() => openEditModal(assignment)}
                              className="px-2 py-1 bg-firestone-orange/20 text-firestone-orange rounded text-xs hover:bg-firestone-orange/30 transition-colors"
                              title="Edit lead"
                              data-testid={`edit-lead-${assignment.id}`}
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDeleteLead(assignment.id || assignment.lead_id)}
                              className="px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs hover:bg-red-500/30 transition-colors"
                              title="Delete lead"
                              data-testid={`delete-lead-${assignment.id}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Per-Rep Stats */}
      {stats?.by_salesperson && stats.by_salesperson.length > 0 && (
        <div className="glass-card rounded-xl p-5 mt-6" data-testid="rep-stats">
          <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-green-400" />
            Response Time by Rep
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stats.by_salesperson.map(rep => {
              const responseColor = getResponseTimeColor(rep.avg_response_time);
              return (
                <div key={rep.name} className="flex items-center justify-between p-3 bg-zinc-800/30 rounded-lg">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white text-sm font-bold">
                      {rep.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{rep.name}</p>
                      <p className="text-xs text-zinc-500">{rep.contacted}/{rep.total} contacted</p>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-lg text-xs font-medium ${responseColor.bg} ${responseColor.color}`}>
                    {rep.avg_response_time > 0 ? `${rep.avg_response_time}m avg` : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Lead Modal */}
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
              className="bg-zinc-900 rounded-2xl max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
              data-testid="add-lead-modal"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold">Add New Lead</h2>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Lead Source */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Lead Source</label>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(SOURCE_ICONS).map(([key, config]) => {
                      const Icon = config.icon;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setNewLead(prev => ({ ...prev, source: key }))}
                          className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${
                            newLead.source === key
                              ? `${config.bg} border-2 ${config.color.replace('text-', 'border-')}`
                              : "border-zinc-700 hover:border-zinc-600"
                          }`}
                          data-testid={`source-${key}`}
                        >
                          <Icon className={`w-5 h-5 ${config.color}`} />
                          <span className="capitalize text-sm">{key}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Lead Name */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Lead Name *</label>
                  <input
                    type="text"
                    value={newLead.name}
                    onChange={(e) => setNewLead(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Jane Doe"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="lead-name-input"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Phone</label>
                  <input
                    type="tel"
                    value={newLead.phone}
                    onChange={(e) => setNewLead(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="(555) 123-4567"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="lead-phone-input"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Email</label>
                  <input
                    type="email"
                    value={newLead.email}
                    onChange={(e) => setNewLead(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="jane@example.com"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="lead-email-input"
                  />
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Notes</label>
                  <textarea
                    value={newLead.notes}
                    onChange={(e) => setNewLead(prev => ({ ...prev, notes: e.target.value }))}
                    rows={2}
                    placeholder="Any additional details..."
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none resize-none"
                    data-testid="lead-notes-input"
                  />
                </div>

                {/* Next Up Preview */}
                {settings.next_up && (
                  <div className="p-3 bg-firestone-orange/10 border border-firestone-orange/30 rounded-xl">
                    <p className="text-sm text-zinc-400 mb-1">Will be assigned to:</p>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold text-sm">
                        {settings.next_up.name.charAt(0)}
                      </div>
                      <span className="font-medium">{settings.next_up.name}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddLead}
                  className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
                  data-testid="submit-lead-btn"
                >
                  Add Lead
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Skip Modal */}
      <AnimatePresence>
        {showSkipModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowSkipModal(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-sm w-full"
              onClick={(e) => e.stopPropagation()}
              data-testid="skip-modal"
            >
              <div className="p-6 border-b border-zinc-800">
                <h2 className="font-heading text-lg font-bold">Skip {showSkipModal.name}?</h2>
                <p className="text-sm text-zinc-500 mt-1">They won't receive leads until reactivated</p>
              </div>

              <div className="p-6 space-y-2">
                <p className="text-sm text-zinc-400 mb-3">Select a reason:</p>
                {["Vacation", "Sick", "Training", "Personal Leave", "Other"].map(reason => (
                  <button
                    key={reason}
                    onClick={() => handleToggleSkip(showSkipModal.rep_id, reason.toLowerCase())}
                    className="w-full text-left px-4 py-3 bg-zinc-800/50 hover:bg-zinc-800 rounded-lg transition-colors"
                  >
                    {reason}
                  </button>
                ))}
              </div>

              <div className="p-6 border-t border-zinc-800">
                <button
                  onClick={() => setShowSkipModal(null)}
                  className="w-full px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Lead Modal */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowEditModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
              data-testid="edit-lead-modal"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold flex items-center gap-2">
                  <Edit2 className="w-5 h-5 text-firestone-orange" />
                  Edit Lead
                </h2>
                <button
                  onClick={() => setShowEditModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Lead Name */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Lead Name *</label>
                  <input
                    type="text"
                    value={editLead.lead_name}
                    onChange={(e) => setEditLead(prev => ({ ...prev, lead_name: e.target.value }))}
                    placeholder="Jane Doe"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="edit-lead-name"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Phone</label>
                  <input
                    type="tel"
                    value={editLead.lead_phone}
                    onChange={(e) => setEditLead(prev => ({ ...prev, lead_phone: e.target.value }))}
                    placeholder="(555) 123-4567"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="edit-lead-phone"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Email</label>
                  <input
                    type="email"
                    value={editLead.lead_email}
                    onChange={(e) => setEditLead(prev => ({ ...prev, lead_email: e.target.value }))}
                    placeholder="jane@example.com"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="edit-lead-email"
                  />
                </div>

                {/* Source */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Lead Source</label>
                  <select
                    value={editLead.source}
                    onChange={(e) => setEditLead(prev => ({ ...prev, source: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="edit-lead-source"
                  >
                    <option value="facebook">Facebook</option>
                    <option value="google">Google</option>
                    <option value="website">Website</option>
                    <option value="manual">Manual</option>
                    <option value="quickquote">QuickQuote</option>
                    <option value="triple_dialer">Triple Dialer</option>
                    <option value="social_ads">Social Ads</option>
                  </select>
                </div>

                {/* Assigned To */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">
                    <UserPlus className="w-4 h-4 inline mr-1" />
                    Reassign To
                  </label>
                  <select
                    value={editLead.assigned_to_id}
                    onChange={(e) => setEditLead(prev => ({ ...prev, assigned_to_id: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="edit-lead-assigned"
                  >
                    <option value="">-- Keep Current --</option>
                    {settings.salespeople.map(sp => (
                      <option key={sp.rep_id} value={sp.rep_id}>{sp.name}</option>
                    ))}
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Status</label>
                  <div className="grid grid-cols-2 gap-2">
                    {["pending", "contacted", "converted", "lost"].map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setEditLead(prev => ({ ...prev, status }))}
                        className={`px-3 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                          editLead.status === status
                            ? status === "converted" ? "bg-green-500/30 border-green-500 text-green-400 border"
                            : status === "lost" ? "bg-red-500/30 border-red-500 text-red-400 border"
                            : status === "contacted" ? "bg-blue-500/30 border-blue-500 text-blue-400 border"
                            : "bg-zinc-700 border-zinc-600 text-white border"
                            : "bg-zinc-800/50 border border-zinc-700 text-zinc-400 hover:border-zinc-600"
                        }`}
                        data-testid={`edit-status-${status}`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Notes</label>
                  <textarea
                    value={editLead.notes}
                    onChange={(e) => setEditLead(prev => ({ ...prev, notes: e.target.value }))}
                    rows={2}
                    placeholder="Any additional details..."
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none resize-none"
                    data-testid="edit-lead-notes"
                  />
                </div>
              </div>

              <div className="p-6 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  onClick={() => setShowEditModal(false)}
                  className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateLead}
                  className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
                  data-testid="save-lead-btn"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LeadCarouselPage;
