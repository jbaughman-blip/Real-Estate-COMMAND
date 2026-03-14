import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Key, Plus, Trash2, Copy, Check, Shield, Eye, EyeOff,
  Clock, AlertTriangle, RefreshCw
} from "lucide-react";
import { toast } from "sonner";

const APIKeysPage = ({ currentUser, API }) => {
  const [apiKeys, setApiKeys] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [newKeyOwner, setNewKeyOwner] = useState("admin");
  const [newKeyPermissions, setNewKeyPermissions] = useState(["read"]);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState(null);
  const [copiedKeyId, setCopiedKeyId] = useState(null);

  const isAdmin = currentUser?.role === "admin";

  const fetchApiKeys = useCallback(async () => {
    if (!isAdmin) {
      setIsLoading(false);
      return;
    }
    
    try {
      const res = await axios.get(`${API}/apikeys?admin_id=${currentUser.id}`);
      setApiKeys(res.data);
    } catch (e) {
      console.error("Error fetching API keys:", e);
      toast.error("Failed to load API keys");
    }
    setIsLoading(false);
  }, [API, currentUser.id, isAdmin]);

  useEffect(() => {
    fetchApiKeys();
  }, [fetchApiKeys]);

  const createApiKey = async () => {
    if (!newKeyName.trim()) {
      toast.error("Please enter a key name");
      return;
    }

    try {
      const res = await axios.post(`${API}/apikeys?admin_id=${currentUser.id}`, {
        name: newKeyName,
        owner: newKeyOwner,
        permissions: newKeyPermissions,
      });
      
      setNewlyCreatedKey(res.data.api_key);
      setNewKeyName("");
      setNewKeyOwner("admin");
      setNewKeyPermissions(["read"]);
      fetchApiKeys();
      toast.success("API key created successfully");
    } catch (e) {
      console.error("Error creating API key:", e);
      toast.error("Failed to create API key");
    }
  };

  const deleteApiKey = async (keyId) => {
    if (!confirm("Are you sure you want to delete this API key? This cannot be undone.")) {
      return;
    }

    try {
      await axios.delete(`${API}/apikeys/${keyId}?admin_id=${currentUser.id}`);
      fetchApiKeys();
      toast.success("API key deleted");
    } catch (e) {
      console.error("Error deleting API key:", e);
      toast.error("Failed to delete API key");
    }
  };

  const toggleApiKey = async (keyId) => {
    try {
      const res = await axios.put(`${API}/apikeys/${keyId}/toggle?admin_id=${currentUser.id}`);
      fetchApiKeys();
      toast.success(res.data.active ? "API key activated" : "API key deactivated");
    } catch (e) {
      console.error("Error toggling API key:", e);
      toast.error("Failed to toggle API key");
    }
  };

  const copyToClipboard = (text, keyId) => {
    navigator.clipboard.writeText(text);
    setCopiedKeyId(keyId);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  if (!isAdmin) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="glass-card rounded-xl p-8 text-center">
          <Shield className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
          <h2 className="font-heading text-xl font-semibold mb-2">Admin Access Required</h2>
          <p className="text-zinc-500">Only administrators can manage API keys.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="apikeys-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Key className="w-8 h-8 text-firestone-orange" />
            API Key Management
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Manage API access for integrations and Hans AI</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm hover:opacity-90 transition-opacity"
          data-testid="create-key-btn"
        >
          <Plus className="w-4 h-4" />
          Create Key
        </button>
      </div>

      {/* Warning Banner */}
      <div className="flex items-center gap-3 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
        <AlertTriangle className="w-5 h-5 text-yellow-500 flex-shrink-0" />
        <p className="text-sm text-zinc-300">
          <span className="font-semibold text-yellow-500">Security Notice:</span> API keys provide access to your data. Keep them secure and never share them publicly. Revoke compromised keys immediately.
        </p>
      </div>

      {/* API Keys List */}
      <div className="glass-card rounded-xl p-6">
        <h2 className="font-heading text-xl font-semibold mb-4">Active Keys</h2>
        
        {apiKeys.length === 0 ? (
          <div className="text-center py-10">
            <Key className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No API keys created yet</p>
            <p className="text-zinc-600 text-sm">Create your first key to enable integrations</p>
          </div>
        ) : (
          <div className="space-y-3">
            {apiKeys.map((key) => (
              <motion.div
                key={key.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`p-4 rounded-xl ${
                  key.active 
                    ? "bg-zinc-900/50 border border-zinc-800" 
                    : "bg-zinc-900/30 border border-zinc-800/50 opacity-60"
                }`}
                data-testid={`apikey-${key.id}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      key.owner === "hans" 
                        ? "bg-purple-500/20 text-purple-400" 
                        : "bg-firestone-orange/20 text-firestone-orange"
                    }`}>
                      <Key className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-medium">{key.name}</p>
                      <p className="text-xs text-zinc-500">
                        Owner: {key.owner === "hans" ? "Hans AI Assistant" : "Admin"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded-full text-xs ${
                      key.active 
                        ? "bg-green-500/20 text-green-400" 
                        : "bg-red-500/20 text-red-400"
                    }`}>
                      {key.active ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-3">
                  <div className="flex-1 px-3 py-2 bg-zinc-800/50 rounded-lg font-mono text-sm text-zinc-400">
                    {key.key_preview || key.key}
                  </div>
                  <button
                    onClick={() => copyToClipboard(key.key_preview || key.key, key.id)}
                    className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors"
                    data-testid={`copy-key-${key.id}`}
                  >
                    {copiedKeyId === key.id ? (
                      <Check className="w-4 h-4 text-green-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-4">
                    <span className="text-zinc-500 flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      Permissions: {key.permissions?.join(", ") || "read"}
                    </span>
                    {key.last_used && (
                      <span className="text-zinc-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Last used: {new Date(key.last_used).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleApiKey(key.id)}
                      className={`px-3 py-1 rounded-lg text-xs ${
                        key.active 
                          ? "bg-zinc-800 text-zinc-400 hover:text-white" 
                          : "bg-green-500/20 text-green-400 hover:bg-green-500/30"
                      }`}
                      data-testid={`toggle-key-${key.id}`}
                    >
                      {key.active ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      onClick={() => deleteApiKey(key.id)}
                      className="p-1 hover:bg-red-500/20 rounded-lg text-red-400"
                      data-testid={`delete-key-${key.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Hans AI Info */}
      <div className="glass-card rounded-xl p-6">
        <h2 className="font-heading text-xl font-semibold mb-4 flex items-center gap-2">
          <span className="text-2xl">🤖</span>
          Hans AI Assistant
        </h2>
        <p className="text-zinc-400 text-sm mb-4">
          Hans is your AI assistant that can access Firestone data to help answer questions, 
          generate reports, and provide insights. Create a dedicated API key for Hans with 
          read-only permissions for security.
        </p>
        <div className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-lg">
          <p className="text-sm text-purple-300">
            <strong>Tip:</strong> For security, Hans should only have read access. 
            Create a separate key with "hans" as the owner to track usage.
          </p>
        </div>
      </div>

      {/* Create Key Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-2xl p-6 w-full max-w-md"
          >
            <h3 className="font-heading text-xl font-semibold mb-6">Create New API Key</h3>
            
            <div className="space-y-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Key Name</label>
                <input
                  type="text"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  placeholder="e.g., Hans Production Key"
                  data-testid="new-key-name"
                />
              </div>
              
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Owner</label>
                <select
                  value={newKeyOwner}
                  onChange={(e) => setNewKeyOwner(e.target.value)}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  data-testid="new-key-owner"
                >
                  <option value="admin">Admin (Joey)</option>
                  <option value="hans">Hans AI Assistant</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-zinc-500 block mb-2">Permissions</label>
                <div className="flex gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newKeyPermissions.includes("read")}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setNewKeyPermissions([...newKeyPermissions, "read"]);
                        } else {
                          setNewKeyPermissions(newKeyPermissions.filter(p => p !== "read"));
                        }
                      }}
                      className="accent-firestone-orange"
                    />
                    <span className="text-sm">Read</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newKeyPermissions.includes("write")}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setNewKeyPermissions([...newKeyPermissions, "write"]);
                        } else {
                          setNewKeyPermissions(newKeyPermissions.filter(p => p !== "write"));
                        }
                      }}
                      className="accent-firestone-orange"
                    />
                    <span className="text-sm">Write</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setNewlyCreatedKey(null);
                }}
                className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                onClick={createApiKey}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                data-testid="save-key-btn"
              >
                Create Key
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Newly Created Key Modal */}
      {newlyCreatedKey && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-2xl p-6 w-full max-w-md"
          >
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                <Check className="w-8 h-8 text-green-400" />
              </div>
              <h3 className="font-heading text-xl font-semibold">API Key Created!</h3>
              <p className="text-sm text-zinc-400 mt-2">
                Save this key now. You won't be able to see it again.
              </p>
            </div>
            
            <div className="mb-6">
              <label className="text-xs text-zinc-500 block mb-2">Your API Key</label>
              <div className="flex items-center gap-2">
                <div className="flex-1 px-4 py-3 bg-zinc-900 border border-zinc-700 rounded-lg font-mono text-sm break-all">
                  {newlyCreatedKey.key}
                </div>
                <button
                  onClick={() => copyToClipboard(newlyCreatedKey.key, "new")}
                  className="p-3 bg-firestone-orange/20 hover:bg-firestone-orange/30 rounded-lg text-firestone-orange transition-colors"
                >
                  {copiedKeyId === "new" ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <Copy className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg mb-6">
              <p className="text-sm text-yellow-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                Store this key securely. It will only be shown once.
              </p>
            </div>

            <button
              onClick={() => {
                setNewlyCreatedKey(null);
                setShowCreateModal(false);
              }}
              className="w-full px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
            >
              Done
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default APIKeysPage;
