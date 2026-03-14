import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  Users,
  UserPlus,
  Search,
  Edit2,
  Trash2,
  Key,
  MoreVertical,
  Shield,
  User,
  Crown,
  Check,
  X,
  Loader2,
  RefreshCw,
  Eye,
  EyeOff,
  Mail,
  Phone,
  AlertTriangle
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const ROLES = [
  { id: "rep", label: "Sales Rep", icon: User, color: "bg-blue-500/20 text-blue-400" },
  { id: "sales_manager", label: "Sales Manager", icon: Shield, color: "bg-purple-500/20 text-purple-400" },
  { id: "admin", label: "Admin", icon: Crown, color: "bg-firestone-orange/20 text-firestone-orange" }
];

const TeamManagementPage = ({ currentUser }) => {
  const [members, setMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [filterRole, setFilterRole] = useState("");
  const [showInactive, setShowInactive] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    pin: "1234",
    role: "rep",
    title: "",
    email: "",
    phone: ""
  });
  const [newPin, setNewPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch team members
  const fetchMembers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await axios.get(`${API}/team/members`);
      setMembers(res.data.members || []);
    } catch (e) {
      console.error("Error fetching team:", e);
      toast.error("Failed to load team members");
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Filter members
  const filteredMembers = members.filter(m => {
    const matchesSearch = 
      m.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = !filterRole || m.role === filterRole;
    const matchesActive = showInactive || m.active !== false;
    return matchesSearch && matchesRole && matchesActive;
  });

  // Create new member
  const handleCreateMember = async () => {
    if (!formData.name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (formData.pin.length !== 4 || !/^\d+$/.test(formData.pin)) {
      toast.error("PIN must be exactly 4 digits");
      return;
    }

    setIsSaving(true);
    try {
      await axios.post(`${API}/team/members`, formData);
      toast.success(`${formData.name} added to the team!`);
      setShowAddModal(false);
      setFormData({ name: "", pin: "1234", role: "rep", title: "", email: "", phone: "" });
      fetchMembers();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to add team member");
    }
    setIsSaving(false);
  };

  // Update member
  const handleUpdateMember = async () => {
    if (!selectedMember) return;

    setIsSaving(true);
    try {
      await axios.put(`${API}/team/members/${selectedMember.id}`, {
        name: formData.name,
        role: formData.role,
        title: formData.title,
        email: formData.email,
        phone: formData.phone
      });
      toast.success("Team member updated!");
      setShowEditModal(false);
      fetchMembers();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to update team member");
    }
    setIsSaving(false);
  };

  // Reset PIN
  const handleResetPin = async () => {
    if (!selectedMember) return;
    if (newPin.length !== 4 || !/^\d+$/.test(newPin)) {
      toast.error("PIN must be exactly 4 digits");
      return;
    }

    setIsSaving(true);
    try {
      await axios.post(`${API}/team/members/${selectedMember.id}/reset-pin`, {
        new_pin: newPin
      });
      toast.success(`PIN reset for ${selectedMember.name}`);
      setShowPinModal(false);
      setNewPin("");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to reset PIN");
    }
    setIsSaving(false);
  };

  // Deactivate member
  const handleDeactivate = async () => {
    if (!selectedMember) return;

    setIsSaving(true);
    try {
      await axios.delete(`${API}/team/members/${selectedMember.id}`);
      toast.success(`${selectedMember.name} has been deactivated`);
      setShowDeleteConfirm(false);
      fetchMembers();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to deactivate member");
    }
    setIsSaving(false);
  };

  // Reactivate member
  const handleReactivate = async (member) => {
    try {
      await axios.post(`${API}/team/members/${member.id}/reactivate`);
      toast.success(`${member.name} has been reactivated`);
      fetchMembers();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to reactivate member");
    }
  };

  // Open edit modal
  const openEditModal = (member) => {
    setSelectedMember(member);
    setFormData({
      name: member.name || "",
      pin: "",
      role: member.role || "rep",
      title: member.title || "",
      email: member.email || "",
      phone: member.phone || ""
    });
    setShowEditModal(true);
    setActiveDropdown(null);
  };

  // Open PIN reset modal
  const openPinModal = (member) => {
    setSelectedMember(member);
    setNewPin("");
    setShowPinModal(true);
    setActiveDropdown(null);
  };

  // Open delete confirm
  const openDeleteConfirm = (member) => {
    setSelectedMember(member);
    setShowDeleteConfirm(true);
    setActiveDropdown(null);
  };

  const getRoleBadge = (role) => {
    const r = ROLES.find(r => r.id === role) || ROLES[0];
    const Icon = r.icon;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium ${r.color}`}>
        <Icon className="w-3 h-3" />
        {r.label}
      </span>
    );
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <Users className="w-7 h-7 text-firestone-orange" />
            Team Management
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Add, edit, and manage your sales team members
          </p>
        </div>
        <button
          onClick={() => {
            setFormData({ name: "", pin: "1234", role: "rep", title: "", email: "", phone: "" });
            setShowAddModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium hover:shadow-lg hover:shadow-firestone-orange/20 transition-all"
          data-testid="add-team-member-btn"
        >
          <UserPlus className="w-5 h-5" />
          Add Team Member
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px] max-w-md relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl text-sm focus:border-firestone-orange focus:outline-none"
            data-testid="team-search"
          />
        </div>
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl text-sm focus:border-firestone-orange focus:outline-none"
        >
          <option value="">All Roles</option>
          {ROLES.map(r => (
            <option key={r.id} value={r.id}>{r.label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-zinc-400 cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="w-4 h-4 rounded border-zinc-700 bg-zinc-800 text-firestone-orange focus:ring-firestone-orange"
          />
          Show inactive
        </label>
        <button
          onClick={fetchMembers}
          className="p-2.5 hover:bg-zinc-800 rounded-xl text-zinc-400"
          title="Refresh"
        >
          <RefreshCw className={`w-5 h-5 ${isLoading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-card p-4 rounded-xl">
          <p className="text-2xl font-bold text-white">{members.filter(m => m.active !== false).length}</p>
          <p className="text-xs text-zinc-500">Active Members</p>
        </div>
        <div className="glass-card p-4 rounded-xl">
          <p className="text-2xl font-bold text-blue-400">{members.filter(m => m.role === "rep" && m.active !== false).length}</p>
          <p className="text-xs text-zinc-500">Sales Reps</p>
        </div>
        <div className="glass-card p-4 rounded-xl">
          <p className="text-2xl font-bold text-purple-400">{members.filter(m => m.role === "sales_manager" && m.active !== false).length}</p>
          <p className="text-xs text-zinc-500">Managers</p>
        </div>
        <div className="glass-card p-4 rounded-xl">
          <p className="text-2xl font-bold text-firestone-orange">{members.filter(m => m.role === "admin" && m.active !== false).length}</p>
          <p className="text-xs text-zinc-500">Admins</p>
        </div>
      </div>

      {/* Team Members List */}
      <div className="glass-card rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center">
            <Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin text-firestone-orange" />
            <p className="text-zinc-500 text-sm">Loading team members...</p>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-8 text-center text-zinc-500">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No team members found</p>
            <p className="text-xs mt-1">Try adjusting your filters or add a new member</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800">
            {filteredMembers.map(member => (
              <div
                key={member.id}
                className={`flex items-center gap-4 p-4 hover:bg-zinc-800/50 transition-colors ${
                  member.active === false ? "opacity-50" : ""
                }`}
                data-testid={`team-member-${member.id}`}
              >
                {/* Avatar */}
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-firestone-orange/20 to-firestone-amber/20 flex items-center justify-center text-firestone-orange font-bold text-lg flex-shrink-0">
                  {member.name?.charAt(0)?.toUpperCase() || "?"}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{member.name}</span>
                    {getRoleBadge(member.role)}
                    {member.active === false && (
                      <span className="px-2 py-0.5 bg-red-500/20 text-red-400 rounded text-xs">
                        Inactive
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-1 text-xs text-zinc-500">
                    {member.title && <span>{member.title}</span>}
                    {member.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3" />
                        {member.email}
                      </span>
                    )}
                    {member.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {member.phone}
                      </span>
                    )}
                  </div>
                </div>

                {/* Stats */}
                <div className="hidden sm:flex items-center gap-6 text-center">
                  <div>
                    <p className="text-lg font-bold text-white">{member.xp || 0}</p>
                    <p className="text-xs text-zinc-500">XP</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-green-400">
                      ${((member.stats?.revenue || 0) / 1000).toFixed(0)}k
                    </p>
                    <p className="text-xs text-zinc-500">Revenue</p>
                  </div>
                </div>

                {/* Actions Menu */}
                <div className="relative">
                  <button
                    onClick={() => setActiveDropdown(activeDropdown === member.id ? null : member.id)}
                    className="p-2 hover:bg-zinc-700 rounded-lg"
                  >
                    <MoreVertical className="w-5 h-5 text-zinc-400" />
                  </button>
                  
                  <AnimatePresence>
                    {activeDropdown === member.id && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="absolute right-0 top-full mt-1 w-48 bg-zinc-800 border border-zinc-700 rounded-xl shadow-xl z-10 overflow-hidden"
                      >
                        <button
                          onClick={() => openEditModal(member)}
                          className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-zinc-700 text-left text-sm"
                        >
                          <Edit2 className="w-4 h-4" />
                          Edit Details
                        </button>
                        <button
                          onClick={() => openPinModal(member)}
                          className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-zinc-700 text-left text-sm"
                        >
                          <Key className="w-4 h-4" />
                          Reset PIN
                        </button>
                        <div className="border-t border-zinc-700" />
                        {member.active === false ? (
                          <button
                            onClick={() => handleReactivate(member)}
                            className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-green-500/10 text-green-400 text-left text-sm"
                          >
                            <Check className="w-4 h-4" />
                            Reactivate
                          </button>
                        ) : (
                          <button
                            onClick={() => openDeleteConfirm(member)}
                            className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-red-500/10 text-red-400 text-left text-sm"
                          >
                            <Trash2 className="w-4 h-4" />
                            Deactivate
                          </button>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Member Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-md overflow-hidden"
              data-testid="add-member-modal"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <h3 className="font-semibold flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-firestone-orange" />
                  Add Team Member
                </h3>
                <button onClick={() => setShowAddModal(false)} className="p-1 hover:bg-zinc-800 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-4 space-y-4">
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Full name"
                    className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="input-name"
                  />
                </div>
                
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">PIN * (4 digits)</label>
                  <div className="relative">
                    <input
                      type={showPin ? "text" : "password"}
                      value={formData.pin}
                      onChange={(e) => setFormData({ ...formData, pin: e.target.value.slice(0, 4) })}
                      placeholder="1234"
                      maxLength={4}
                      className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none pr-10"
                      data-testid="input-pin"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Role</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                  >
                    {ROLES.map(r => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Title (optional)</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Senior Sales Rep"
                    className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Email (optional)</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="email@example.com"
                      className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Phone (optional)</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="(555) 123-4567"
                      className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-end gap-2 p-4 border-t border-zinc-800">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateMember}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium disabled:opacity-50"
                  data-testid="save-member-btn"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  Add Member
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Member Modal */}
      <AnimatePresence>
        {showEditModal && selectedMember && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-md overflow-hidden"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <h3 className="font-semibold flex items-center gap-2">
                  <Edit2 className="w-5 h-5 text-firestone-orange" />
                  Edit {selectedMember.name}
                </h3>
                <button onClick={() => setShowEditModal(false)} className="p-1 hover:bg-zinc-800 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-4 space-y-4">
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Name</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                  />
                </div>
                
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Role</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                  >
                    {ROLES.map(r => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="text-xs text-zinc-500 block mb-1">Title</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Phone</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-end gap-2 p-4 border-t border-zinc-800">
                <button
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateMember}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Reset PIN Modal */}
      <AnimatePresence>
        {showPinModal && selectedMember && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-sm overflow-hidden"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <h3 className="font-semibold flex items-center gap-2">
                  <Key className="w-5 h-5 text-firestone-orange" />
                  Reset PIN
                </h3>
                <button onClick={() => setShowPinModal(false)} className="p-1 hover:bg-zinc-800 rounded">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-4 space-y-4">
                <p className="text-sm text-zinc-400">
                  Enter a new 4-digit PIN for <span className="text-white font-medium">{selectedMember.name}</span>
                </p>
                
                <div className="relative">
                  <input
                    type={showPin ? "text" : "password"}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="Enter new PIN"
                    maxLength={4}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none text-center text-2xl tracking-widest"
                    data-testid="input-new-pin"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              
              <div className="flex items-center justify-end gap-2 p-4 border-t border-zinc-800">
                <button
                  onClick={() => setShowPinModal(false)}
                  className="px-4 py-2 text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleResetPin}
                  disabled={isSaving || newPin.length !== 4}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
                  Reset PIN
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && selectedMember && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-sm overflow-hidden"
            >
              <div className="p-6 text-center">
                <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-500/20 flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7 text-red-500" />
                </div>
                <h3 className="font-semibold text-lg mb-2">Deactivate Team Member?</h3>
                <p className="text-sm text-zinc-400">
                  Are you sure you want to deactivate <span className="text-white font-medium">{selectedMember.name}</span>? 
                  They won't be able to sign in until reactivated.
                </p>
              </div>
              
              <div className="flex items-center gap-2 p-4 border-t border-zinc-800">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 px-4 py-2.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeactivate}
                  disabled={isSaving}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  Deactivate
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TeamManagementPage;
