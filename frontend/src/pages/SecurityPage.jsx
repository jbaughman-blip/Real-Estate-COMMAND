import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Shield, Users, Lock, Unlock, Key, Activity, AlertTriangle,
  Eye, EyeOff, RefreshCw, UserX, UserCheck, Clock, Search,
  ChevronDown, ChevronRight, Download, Filter, X, CheckCircle,
  XCircle, AlertCircle, Smartphone, LogOut, FileText, Trash2,
  Edit2, Plus, Settings, Monitor
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const SecurityPage = ({ currentUser }) => {
  const [activeTab, setActiveTab] = useState("users");
  const [users, setUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loginAttempts, setLoginAttempts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showModal, setShowModal] = useState(null);
  const [filters, setFilters] = useState({ action: "", user_id: "", success: "" });
  
  const isAdmin = currentUser?.role === "admin" || currentUser?.name === "Joey";

  // Fetch users
  const fetchUsers = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/security/users`);
      setUsers(res.data.users || []);
    } catch (e) {
      console.error("Error fetching users:", e);
    }
  }, []);

  // Fetch audit logs
  const fetchAuditLogs = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filters.action) params.append("action", filters.action);
      if (filters.user_id) params.append("user_id", filters.user_id);
      params.append("limit", "100");
      
      const res = await axios.get(`${API}/security/audit-logs?${params}`);
      setAuditLogs(res.data.logs || []);
    } catch (e) {
      console.error("Error fetching audit logs:", e);
    }
  }, [filters]);

  // Fetch sessions
  const fetchSessions = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/security/sessions`);
      setSessions(res.data.sessions || []);
    } catch (e) {
      console.error("Error fetching sessions:", e);
    }
  }, []);

  // Fetch login attempts
  const fetchLoginAttempts = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filters.success !== "") params.append("success", filters.success);
      params.append("limit", "100");
      
      const res = await axios.get(`${API}/security/login-attempts?${params}`);
      setLoginAttempts(res.data.attempts || []);
    } catch (e) {
      console.error("Error fetching login attempts:", e);
    }
  }, [filters.success]);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([fetchUsers(), fetchSessions()]).finally(() => setIsLoading(false));
  }, [fetchUsers, fetchSessions]);

  useEffect(() => {
    if (activeTab === "audit") fetchAuditLogs();
    if (activeTab === "sessions") fetchSessions();
    if (activeTab === "logins") fetchLoginAttempts();
  }, [activeTab, fetchAuditLogs, fetchSessions, fetchLoginAttempts]);

  // User management actions
  const handleDeactivateUser = async (user) => {
    const reason = prompt("Enter reason for deactivation:");
    if (!reason) return;

    const reassignTo = prompt("Enter user ID to reassign leads to (or leave empty):");

    try {
      await axios.post(`${API}/security/users/deactivate`, {
        user_id: user.id,
        reason,
        reassign_to_id: reassignTo || null
      });
      toast.success("User deactivated successfully");
      fetchUsers();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to deactivate user");
    }
  };

  const handleReactivateUser = async (userId) => {
    if (!confirm("Reactivate this user account?")) return;

    try {
      await axios.post(`${API}/security/users/reactivate?user_id=${userId}`);
      toast.success("User reactivated");
      fetchUsers();
    } catch (e) {
      toast.error("Failed to reactivate user");
    }
  };

  const handleUnlockUser = async (userId) => {
    try {
      await axios.post(`${API}/security/users/unlock?user_id=${userId}`);
      toast.success("User account unlocked");
      fetchUsers();
    } catch (e) {
      toast.error("Failed to unlock user");
    }
  };

  const handleChangeRole = async (userId, newRole) => {
    try {
      await axios.post(`${API}/security/users/role`, {
        user_id: userId,
        new_role: newRole
      });
      toast.success(`Role changed to ${newRole}`);
      fetchUsers();
    } catch (e) {
      toast.error("Failed to change role");
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await axios.delete(`${API}/security/sessions/${sessionId}`);
      toast.success("Session revoked");
      fetchSessions();
    } catch (e) {
      toast.error("Failed to revoke session");
    }
  };

  // Export audit logs
  const exportAuditLogs = () => {
    const csv = [
      ["Timestamp", "Action", "User ID", "IP Address", "Record Type", "Record ID", "Details"].join(","),
      ...auditLogs.map(log => [
        log.timestamp,
        log.action,
        log.user_id,
        log.ip_address || "",
        log.record_type || "",
        log.record_id || "",
        JSON.stringify(log.details || {}).replace(/,/g, ";")
      ].join(","))
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit_logs_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleString();
  };

  if (!isAdmin) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="glass-card rounded-xl p-8 text-center">
          <Shield className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
          <h2 className="font-heading text-xl font-semibold mb-2">Admin Access Required</h2>
          <p className="text-zinc-500">Only administrators can access security controls.</p>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: "users", label: "User Management", icon: Users },
    { id: "sessions", label: "Active Sessions", icon: Monitor },
    { id: "audit", label: "Audit Logs", icon: FileText },
    { id: "logins", label: "Login Attempts", icon: Key },
  ];

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="security-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Shield className="w-8 h-8 text-firestone-orange" />
            Security Center
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Manage users, sessions, and view audit logs</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? "bg-firestone-orange text-white"
                : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
            }`}
            data-testid={`tab-${tab.id}`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {/* Users Tab */}
        {activeTab === "users" && (
          <motion.div
            key="users"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-semibold flex items-center gap-2">
                  <Users className="w-5 h-5 text-firestone-orange" />
                  All Users ({users.length})
                </h2>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-xs text-zinc-500 border-b border-zinc-800">
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">2FA</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {users.map(user => (
                      <tr key={user.id} className="hover:bg-zinc-800/30" data-testid={`user-row-${user.id}`}>
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium">{user.name}</p>
                            <p className="text-xs text-zinc-500">{user.email}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={user.role || "rep"}
                            onChange={(e) => handleChangeRole(user.id, e.target.value)}
                            className="px-2 py-1 bg-zinc-800 border border-zinc-700 rounded text-sm"
                          >
                            <option value="admin">Admin</option>
                            <option value="sales_manager">Sales Manager</option>
                            <option value="rep">Sales Rep</option>
                            <option value="crew_lead">Crew Lead</option>
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          {user.is_active === false ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs">
                              <XCircle className="w-3 h-3" />
                              Deactivated
                            </span>
                          ) : user.locked_until && new Date(user.locked_until) > new Date() ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded text-xs">
                              <Lock className="w-3 h-3" />
                              Locked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">
                              <CheckCircle className="w-3 h-3" />
                              Active
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {user.totp_enabled ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">
                              <Smartphone className="w-3 h-3" />
                              Enabled
                            </span>
                          ) : user.requires_2fa ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded text-xs">
                              <AlertCircle className="w-3 h-3" />
                              Required
                            </span>
                          ) : (
                            <span className="text-xs text-zinc-500">Off</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-zinc-400">
                          {formatDate(user.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            {user.is_active === false ? (
                              <button
                                onClick={() => handleReactivateUser(user.id)}
                                className="p-1.5 hover:bg-green-500/20 rounded text-green-400"
                                title="Reactivate"
                              >
                                <UserCheck className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleDeactivateUser(user)}
                                className="p-1.5 hover:bg-red-500/20 rounded text-red-400"
                                title="Deactivate"
                              >
                                <UserX className="w-4 h-4" />
                              </button>
                            )}
                            {user.locked_until && new Date(user.locked_until) > new Date() && (
                              <button
                                onClick={() => handleUnlockUser(user.id)}
                                className="p-1.5 hover:bg-yellow-500/20 rounded text-yellow-400"
                                title="Unlock"
                              >
                                <Unlock className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Security Policy Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="glass-card rounded-xl p-4">
                <div className="flex items-center gap-2 text-firestone-orange mb-2">
                  <Lock className="w-5 h-5" />
                  <span className="font-semibold text-sm">Password Policy</span>
                </div>
                <ul className="text-xs text-zinc-400 space-y-1">
                  <li>12+ characters required</li>
                  <li>Must include uppercase, lowercase, number, special char</li>
                  <li>Hashed with bcrypt</li>
                </ul>
              </div>
              <div className="glass-card rounded-xl p-4">
                <div className="flex items-center gap-2 text-cyan-400 mb-2">
                  <Smartphone className="w-5 h-5" />
                  <span className="font-semibold text-sm">2FA Policy</span>
                </div>
                <ul className="text-xs text-zinc-400 space-y-1">
                  <li>Required for admin accounts</li>
                  <li>TOTP-based authentication</li>
                  <li>Optional for other roles</li>
                </ul>
              </div>
              <div className="glass-card rounded-xl p-4">
                <div className="flex items-center gap-2 text-yellow-400 mb-2">
                  <AlertTriangle className="w-5 h-5" />
                  <span className="font-semibold text-sm">Rate Limiting</span>
                </div>
                <ul className="text-xs text-zinc-400 space-y-1">
                  <li>5 failed attempts = 15 min lockout</li>
                  <li>10 failed attempts = account locked</li>
                  <li>Admin unlock required</li>
                </ul>
              </div>
              <div className="glass-card rounded-xl p-4">
                <div className="flex items-center gap-2 text-purple-400 mb-2">
                  <Clock className="w-5 h-5" />
                  <span className="font-semibold text-sm">Session Policy</span>
                </div>
                <ul className="text-xs text-zinc-400 space-y-1">
                  <li>30 min inactivity timeout</li>
                  <li>Max 2 concurrent sessions</li>
                  <li>Oldest session auto-revoked</li>
                </ul>
              </div>
            </div>
          </motion.div>
        )}

        {/* Sessions Tab */}
        {activeTab === "sessions" && (
          <motion.div
            key="sessions"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-semibold flex items-center gap-2">
                  <Monitor className="w-5 h-5 text-firestone-orange" />
                  Active Sessions ({sessions.length})
                </h2>
                <button
                  onClick={fetchSessions}
                  className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-xs text-zinc-500 border-b border-zinc-800">
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">IP Address</th>
                      <th className="px-4 py-3">Last Activity</th>
                      <th className="px-4 py-3">Expires</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {sessions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                          No active sessions
                        </td>
                      </tr>
                    ) : (
                      sessions.map(session => (
                        <tr key={session.session_id} className="hover:bg-zinc-800/30">
                          <td className="px-4 py-3">
                            <p className="font-medium">{session.user_id}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm capitalize">{session.role}</span>
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-400">
                            {session.ip_address || "—"}
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-400">
                            {formatDate(session.last_activity)}
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-400">
                            {formatDate(session.expires_at)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => handleRevokeSession(session.session_id)}
                              className="p-1.5 hover:bg-red-500/20 rounded text-red-400"
                              title="Revoke session"
                            >
                              <LogOut className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* Audit Logs Tab */}
        {activeTab === "audit" && (
          <motion.div
            key="audit"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            {/* Filters */}
            <div className="glass-card rounded-xl p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-zinc-500" />
                  <span className="text-sm text-zinc-400">Filter:</span>
                </div>
                <select
                  value={filters.action}
                  onChange={(e) => setFilters({ ...filters, action: e.target.value })}
                  className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm"
                >
                  <option value="">All Actions</option>
                  <option value="login_success">Login Success</option>
                  <option value="login_blocked">Login Blocked</option>
                  <option value="logout">Logout</option>
                  <option value="user_deactivated">User Deactivated</option>
                  <option value="role_changed">Role Changed</option>
                  <option value="password_changed">Password Changed</option>
                  <option value="2fa_enabled">2FA Enabled</option>
                  <option value="session_revoked">Session Revoked</option>
                </select>
                <button
                  onClick={fetchAuditLogs}
                  className="px-3 py-1.5 bg-firestone-orange/20 text-firestone-orange rounded-lg text-sm"
                >
                  Apply
                </button>
                <button
                  onClick={exportAuditLogs}
                  className="ml-auto flex items-center gap-2 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm"
                >
                  <Download className="w-4 h-4" />
                  Export CSV
                </button>
              </div>
            </div>

            {/* Logs Table */}
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="p-4 border-b border-zinc-800">
                <h2 className="font-semibold flex items-center gap-2">
                  <FileText className="w-5 h-5 text-firestone-orange" />
                  Audit Logs ({auditLogs.length})
                </h2>
              </div>
              
              <div className="overflow-x-auto max-h-[600px]">
                <table className="w-full">
                  <thead className="sticky top-0 bg-zinc-900">
                    <tr className="text-left text-xs text-zinc-500 border-b border-zinc-800">
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">IP Address</th>
                      <th className="px-4 py-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                          No audit logs found
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log, idx) => (
                        <tr key={idx} className="hover:bg-zinc-800/30">
                          <td className="px-4 py-3 text-sm text-zinc-400">
                            {formatDate(log.timestamp)}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                              log.action?.includes("success") ? "bg-green-500/20 text-green-400" :
                              log.action?.includes("blocked") || log.action?.includes("failed") ? "bg-red-500/20 text-red-400" :
                              log.action?.includes("deactivated") ? "bg-yellow-500/20 text-yellow-400" :
                              "bg-zinc-700 text-zinc-300"
                            }`}>
                              {log.action?.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {log.user_id}
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-400">
                            {log.ip_address || "—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-500 max-w-xs truncate">
                            {JSON.stringify(log.details)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* Login Attempts Tab */}
        {activeTab === "logins" && (
          <motion.div
            key="logins"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            {/* Filters */}
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-4">
                <Filter className="w-4 h-4 text-zinc-500" />
                <select
                  value={filters.success}
                  onChange={(e) => setFilters({ ...filters, success: e.target.value })}
                  className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm"
                >
                  <option value="">All Attempts</option>
                  <option value="true">Successful Only</option>
                  <option value="false">Failed Only</option>
                </select>
                <button
                  onClick={fetchLoginAttempts}
                  className="px-3 py-1.5 bg-firestone-orange/20 text-firestone-orange rounded-lg text-sm"
                >
                  Apply
                </button>
              </div>
            </div>

            {/* Attempts Table */}
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="p-4 border-b border-zinc-800">
                <h2 className="font-semibold flex items-center gap-2">
                  <Key className="w-5 h-5 text-firestone-orange" />
                  Login Attempts ({loginAttempts.length})
                </h2>
              </div>
              
              <div className="overflow-x-auto max-h-[600px]">
                <table className="w-full">
                  <thead className="sticky top-0 bg-zinc-900">
                    <tr className="text-left text-xs text-zinc-500 border-b border-zinc-800">
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Identifier</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">IP Address</th>
                      <th className="px-4 py-3">User Agent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {loginAttempts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                          No login attempts found
                        </td>
                      </tr>
                    ) : (
                      loginAttempts.map((attempt, idx) => (
                        <tr key={idx} className="hover:bg-zinc-800/30">
                          <td className="px-4 py-3 text-sm text-zinc-400">
                            {formatDate(attempt.timestamp)}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {attempt.identifier}
                          </td>
                          <td className="px-4 py-3">
                            {attempt.success ? (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">
                                <CheckCircle className="w-3 h-3" />
                                Success
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-500/20 text-red-400 rounded text-xs">
                                <XCircle className="w-3 h-3" />
                                Failed
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-400">
                            {attempt.ip_address || "—"}
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-500 max-w-xs truncate">
                            {attempt.user_agent || "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SecurityPage;
