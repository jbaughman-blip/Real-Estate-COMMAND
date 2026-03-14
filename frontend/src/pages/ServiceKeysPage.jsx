import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Key, Plus, Trash2, Copy, Check, Shield, Eye, EyeOff,
  AlertTriangle, Bell, Settings, Globe, Lock, RefreshCw
} from "lucide-react";
import { toast } from "sonner";

const ServiceKeysPage = ({ currentUser, API }) => {
  const [serviceKeys, setServiceKeys] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newKey, setNewKey] = useState({ name: "", service: "custom", key: "", description: "" });
  const [visibleKeys, setVisibleKeys] = useState({});

  const isAdmin = currentUser?.role === "admin";

  // Predefined service types
  const serviceTypes = [
    { id: "vapid_public", name: "VAPID Public Key", description: "For browser push notifications", icon: Bell },
    { id: "vapid_private", name: "VAPID Private Key", description: "For browser push notifications (keep secret)", icon: Lock },
    { id: "twilio_sid", name: "Twilio Account SID", description: "For SMS notifications", icon: Globe },
    { id: "twilio_token", name: "Twilio Auth Token", description: "For SMS notifications", icon: Lock },
    { id: "sendgrid", name: "SendGrid API Key", description: "For email notifications", icon: Globe },
    { id: "google_calendar", name: "Google Calendar Client ID", description: "For calendar integration", icon: Globe },
    { id: "google_calendar_secret", name: "Google Calendar Secret", description: "For calendar integration", icon: Lock },
    { id: "stripe_public", name: "Stripe Public Key", description: "For payment processing", icon: Globe },
    { id: "stripe_secret", name: "Stripe Secret Key", description: "For payment processing (keep secret)", icon: Lock },
    { id: "custom", name: "Custom Service", description: "Other API integration", icon: Key },
  ];

  const fetchServiceKeys = useCallback(async () => {
    if (!isAdmin) {
      setIsLoading(false);
      return;
    }
    
    try {
      const res = await axios.get(`${API}/service-keys?admin_id=${currentUser.id}`);
      setServiceKeys(res.data || []);
    } catch (e) {
      console.error("Error fetching service keys:", e);
      // Initialize with empty array if endpoint doesn't exist yet
      setServiceKeys([]);
    }
    setIsLoading(false);
  }, [API, currentUser?.id, isAdmin]);

  useEffect(() => {
    fetchServiceKeys();
  }, [fetchServiceKeys]);

  const saveServiceKey = async () => {
    if (!newKey.name.trim() || !newKey.key.trim()) {
      toast.error("Please enter a name and key value");
      return;
    }

    try {
      await axios.post(`${API}/service-keys?admin_id=${currentUser.id}`, {
        name: newKey.name,
        service: newKey.service,
        key_value: newKey.key,
        description: newKey.description,
      });
      
      setNewKey({ name: "", service: "custom", key: "", description: "" });
      setShowAddModal(false);
      fetchServiceKeys();
      toast.success("Service key saved");
    } catch (e) {
      console.error("Error saving service key:", e);
      toast.error("Failed to save service key");
    }
  };

  const deleteServiceKey = async (keyId) => {
    if (!confirm("Are you sure you want to delete this service key?")) return;

    try {
      await axios.delete(`${API}/service-keys/${keyId}?admin_id=${currentUser.id}`);
      fetchServiceKeys();
      toast.success("Service key deleted");
    } catch (e) {
      console.error("Error deleting service key:", e);
      toast.error("Failed to delete service key");
    }
  };

  const toggleKeyVisibility = (keyId) => {
    setVisibleKeys(prev => ({ ...prev, [keyId]: !prev[keyId] }));
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard");
  };

  const maskKey = (key) => {
    if (!key) return "";
    if (key.length <= 8) return "••••••••";
    return key.substring(0, 4) + "••••••••" + key.substring(key.length - 4);
  };

  const getServiceIcon = (serviceId) => {
    const service = serviceTypes.find(s => s.id === serviceId);
    return service?.icon || Key;
  };

  if (!isAdmin) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="glass-card rounded-xl p-8 text-center">
          <Shield className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
          <h2 className="font-heading text-xl font-semibold mb-2">Admin Access Required</h2>
          <p className="text-zinc-500">Only administrators can manage service keys.</p>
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
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="service-keys-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Settings className="w-8 h-8 text-firestone-orange" />
            Service API Keys
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Manage external service integrations and API keys</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm hover:opacity-90 transition-opacity"
          data-testid="add-service-key-btn"
        >
          <Plus className="w-4 h-4" />
          Add Service Key
        </button>
      </div>

      {/* Info Banner */}
      <div className="flex items-center gap-3 p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
        <Bell className="w-5 h-5 text-blue-500 flex-shrink-0" />
        <div>
          <p className="text-sm text-zinc-300">
            <span className="font-semibold text-blue-400">Push Notifications:</span> To enable push notifications for Turf War points, add your VAPID keys below.
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Generate VAPID keys at: <a href="https://web-push-codelab.glitch.me/" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">web-push-codelab.glitch.me</a>
          </p>
        </div>
      </div>

      {/* Service Keys List */}
      <div className="glass-card rounded-xl p-6">
        <h2 className="font-heading text-xl font-semibold mb-4">Configured Services</h2>
        
        {serviceKeys.length === 0 ? (
          <div className="text-center py-10">
            <Key className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No service keys configured yet</p>
            <p className="text-zinc-600 text-sm">Add API keys for external services like push notifications, SMS, email, etc.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {serviceKeys.map((key) => {
              const ServiceIcon = getServiceIcon(key.service);
              return (
                <motion.div
                  key={key.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800"
                  data-testid={`service-key-${key.id}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
                        <ServiceIcon className="w-5 h-5 text-firestone-orange" />
                      </div>
                      <div>
                        <p className="font-medium">{key.name}</p>
                        <p className="text-xs text-zinc-500">
                          {serviceTypes.find(s => s.id === key.service)?.name || key.service}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleKeyVisibility(key.id)}
                        className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white"
                        title={visibleKeys[key.id] ? "Hide key" : "Show key"}
                      >
                        {visibleKeys[key.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => copyToClipboard(key.key_value)}
                        className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white"
                        title="Copy key"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteServiceKey(key.id)}
                        className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                        title="Delete key"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 px-3 py-2 bg-zinc-800/50 rounded-lg font-mono text-sm text-zinc-400">
                      {visibleKeys[key.id] ? key.key_value : maskKey(key.key_value)}
                    </div>
                  </div>

                  {key.description && (
                    <p className="text-xs text-zinc-500 mt-2">{key.description}</p>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Setup Guides */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Push Notifications */}
        <div className="glass-card rounded-xl p-6">
          <h3 className="font-heading text-lg font-semibold mb-3 flex items-center gap-2">
            <Bell className="w-5 h-5 text-blue-400" />
            Push Notifications
          </h3>
          <p className="text-sm text-zinc-400 mb-4">
            Send browser push notifications to all reps when Turf War points change.
          </p>
          <div className="space-y-2 text-xs text-zinc-500">
            <p>Required keys:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>VAPID Public Key</li>
              <li>VAPID Private Key</li>
            </ul>
          </div>
        </div>

        {/* SMS Notifications */}
        <div className="glass-card rounded-xl p-6">
          <h3 className="font-heading text-lg font-semibold mb-3 flex items-center gap-2">
            <Globe className="w-5 h-5 text-green-400" />
            SMS Notifications (Twilio)
          </h3>
          <p className="text-sm text-zinc-400 mb-4">
            Send SMS alerts for important events and lead assignments.
          </p>
          <div className="space-y-2 text-xs text-zinc-500">
            <p>Required keys:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Twilio Account SID</li>
              <li>Twilio Auth Token</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Add Service Key Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-2xl p-6 w-full max-w-md"
          >
            <h3 className="font-heading text-xl font-semibold mb-6">Add Service Key</h3>
            
            <div className="space-y-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Service Type</label>
                <select
                  value={newKey.service}
                  onChange={(e) => setNewKey({ ...newKey, service: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  data-testid="service-type-select"
                >
                  {serviceTypes.map(type => (
                    <option key={type.id} value={type.id}>{type.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-zinc-500 block mb-2">Key Name</label>
                <input
                  type="text"
                  value={newKey.name}
                  onChange={(e) => setNewKey({ ...newKey, name: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  placeholder="e.g., Production VAPID Key"
                  data-testid="service-key-name"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-500 block mb-2">API Key / Value</label>
                <textarea
                  value={newKey.key}
                  onChange={(e) => setNewKey({ ...newKey, key: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange font-mono text-sm"
                  placeholder="Paste your API key here..."
                  rows={3}
                  data-testid="service-key-value"
                />
              </div>

              <div>
                <label className="text-xs text-zinc-500 block mb-2">Description (optional)</label>
                <input
                  type="text"
                  value={newKey.description}
                  onChange={(e) => setNewKey({ ...newKey, description: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  placeholder="Notes about this key..."
                />
              </div>
            </div>

            <div className="flex items-center gap-3 mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-yellow-500 flex-shrink-0" />
              <p className="text-xs text-yellow-300">
                API keys are stored securely and encrypted. Never share secret keys publicly.
              </p>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setNewKey({ name: "", service: "custom", key: "", description: "" });
                }}
                className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                onClick={saveServiceKey}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                data-testid="save-service-key-btn"
              >
                Save Key
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default ServiceKeysPage;
