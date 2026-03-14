import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Settings, Cloud, Calculator, Ruler, Shield, Check, X, Eye, EyeOff,
  RefreshCw, ExternalLink, AlertTriangle, ChevronRight, Zap, Database, MapPin,
  MessageSquare, Facebook, Instagram, Linkedin, Globe, Phone, Plus, Trash2,
  Link2
} from "lucide-react";
import { toast } from "sonner";

const integrationServices = [
  {
    id: "twilio_sms",
    name: "Twilio SMS",
    description: "Send SMS messages to customers and leads",
    icon: MessageSquare,
    color: "from-red-500 to-pink-500",
    docUrl: "https://console.twilio.com/",
    fields: [
      { key: "TWILIO_ACCOUNT_SID", label: "Account SID", type: "text", placeholder: "Your Twilio Account SID (starts with AC...)" },
      { key: "TWILIO_AUTH_TOKEN", label: "Auth Token", type: "password", placeholder: "Your Twilio Auth Token" },
      { key: "TWILIO_PHONE_NUMBER", label: "Phone Number", type: "text", placeholder: "+1234567890 (Twilio phone number)" },
    ]
  },
  {
    id: "cloudflare_r2",
    name: "Cloudflare R2",
    description: "Cloud storage for photos, documents, and files",
    icon: Cloud,
    color: "from-orange-500 to-amber-500",
    docUrl: "https://dash.cloudflare.com/",
    fields: [
      { key: "R2_ACCOUNT_ID", label: "Account ID", type: "text", placeholder: "Your Cloudflare Account ID" },
      { key: "R2_ACCESS_KEY_ID", label: "Access Key ID", type: "text", placeholder: "R2 API Token Access Key" },
      { key: "R2_SECRET_ACCESS_KEY", label: "Secret Access Key", type: "password", placeholder: "R2 API Token Secret" },
      { key: "R2_BUCKET_NAME", label: "Bucket Name", type: "text", placeholder: "firestone-files", defaultValue: "firestone-files" },
      { key: "R2_PUBLIC_URL", label: "Public URL (Optional)", type: "text", placeholder: "https://your-bucket.r2.dev" },
    ]
  },
  {
    id: "google_places",
    name: "Google Places API",
    description: "Address autocomplete and GPS location detection",
    icon: MapPin,
    color: "from-red-500 to-rose-500",
    docUrl: "https://console.cloud.google.com/apis/library/places-backend.googleapis.com",
    fields: [
      { key: "GOOGLE_PLACES_API_KEY", label: "API Key", type: "password", placeholder: "Your Google Places API Key" },
    ]
  },
  {
    id: "xactimate",
    name: "Xactimate (Verisk)",
    description: "Insurance estimate creation and carrier submission",
    icon: Calculator,
    color: "from-blue-500 to-indigo-500",
    docUrl: "https://www.verisk.com/insurance/capabilities/claims/xactanalysis/",
    fields: [
      { key: "XACTIMATE_CLIENT_ID", label: "Client ID", type: "text", placeholder: "Your Xactimate Client ID" },
      { key: "XACTIMATE_CLIENT_SECRET", label: "Client Secret", type: "password", placeholder: "Your Xactimate Client Secret" },
      { key: "XACTIMATE_SUBSCRIPTION_KEY", label: "Subscription Key", type: "password", placeholder: "Azure API Subscription Key" },
      { key: "XACTIMATE_SANDBOX", label: "Sandbox Mode", type: "toggle", defaultValue: true },
    ]
  },
  {
    id: "geomni",
    name: "QuickMeasure (Geomni)",
    description: "Aerial roof measurements and property data",
    icon: Ruler,
    color: "from-green-500 to-emerald-500",
    docUrl: "https://www.verisk.com/insurance/capabilities/claims/geomni/",
    fields: [
      { key: "GEOMNI_API_KEY", label: "API Key", type: "password", placeholder: "Your Geomni API Key" },
      { key: "GEOMNI_CLIENT_ID", label: "Client ID (Optional)", type: "text", placeholder: "OAuth Client ID" },
      { key: "GEOMNI_CLIENT_SECRET", label: "Client Secret (Optional)", type: "password", placeholder: "OAuth Client Secret" },
      { key: "GEOMNI_SANDBOX", label: "Sandbox Mode", type: "toggle", defaultValue: true },
    ]
  }
];

// Social media platforms
const socialPlatforms = [
  { id: "facebook", name: "Facebook", icon: Facebook, color: "bg-blue-600", placeholder: "https://facebook.com/yourpage" },
  { id: "instagram", name: "Instagram", icon: Instagram, color: "bg-gradient-to-br from-purple-600 to-pink-500", placeholder: "https://instagram.com/yourhandle" },
  { id: "linkedin", name: "LinkedIn", icon: Linkedin, color: "bg-blue-700", placeholder: "https://linkedin.com/company/yourcompany" },
  { id: "google_business", name: "Google Business", icon: Globe, color: "bg-green-600", placeholder: "https://g.page/yourbusiness" },
];

const IntegrationSettingsPage = ({ currentUser, API }) => {
  const [credentials, setCredentials] = useState({});
  const [statuses, setStatuses] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState({});
  const [showSecrets, setShowSecrets] = useState({});
  const [expandedService, setExpandedService] = useState(null);
  const [socialLinks, setSocialLinks] = useState({});
  const [savingSocial, setSavingSocial] = useState(false);

  const isAdmin = currentUser?.role === "admin";

  const fetchStatus = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/integrations/status`);
      setStatuses(res.data);
    } catch (e) {
      console.error("Error fetching integration status:", e);
    }
  }, [API]);

  const fetchSocialLinks = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/settings/social-links`);
      setSocialLinks(res.data || {});
    } catch (e) {
      console.error("Error fetching social links:", e);
    }
  }, [API]);

  const saveSocialLinks = async () => {
    setSavingSocial(true);
    try {
      await axios.post(`${API}/settings/social-links`, socialLinks);
      toast.success("Social media links saved!");
    } catch (e) {
      console.error("Error saving social links:", e);
      toast.error("Failed to save social links");
    }
    setSavingSocial(false);
  };

  const fetchCredentials = useCallback(async () => {
    if (!isAdmin) {
      setIsLoading(false);
      return;
    }
    
    try {
      const res = await axios.get(`${API}/integrations/credentials?admin_id=${currentUser.id}`);
      // Mask sensitive values
      const masked = {};
      Object.entries(res.data).forEach(([service, creds]) => {
        masked[service] = {};
        Object.entries(creds).forEach(([key, value]) => {
          if (key.includes("SECRET") || key.includes("KEY")) {
            masked[service][key] = value ? "••••••••" : "";
          } else {
            masked[service][key] = value || "";
          }
        });
      });
      setCredentials(masked);
    } catch (e) {
      console.error("Error fetching credentials:", e);
    }
    setIsLoading(false);
  }, [API, currentUser?.id, isAdmin]);

  useEffect(() => {
    fetchStatus();
    fetchCredentials();
    fetchSocialLinks();
  }, [fetchStatus, fetchCredentials, fetchSocialLinks]);

  const handleFieldChange = (serviceId, fieldKey, value) => {
    setCredentials(prev => ({
      ...prev,
      [serviceId]: {
        ...prev[serviceId],
        [fieldKey]: value
      }
    }));
  };

  const saveCredentials = async (serviceId) => {
    setIsSaving(prev => ({ ...prev, [serviceId]: true }));
    
    try {
      // Filter out masked values (unchanged secrets)
      const serviceCreds = credentials[serviceId] || {};
      const payload = {};
      Object.entries(serviceCreds).forEach(([key, value]) => {
        if (value && !value.includes("••••")) {
          payload[key] = value;
        }
      });

      await axios.post(`${API}/integrations/credentials?admin_id=${currentUser.id}`, {
        service: serviceId,
        credentials: payload
      });

      toast.success(`${integrationServices.find(s => s.id === serviceId)?.name} credentials saved`);
      
      // Refresh status
      await fetchStatus();
      await fetchCredentials();
    } catch (e) {
      console.error("Error saving credentials:", e);
      toast.error("Failed to save credentials");
    }
    
    setIsSaving(prev => ({ ...prev, [serviceId]: false }));
  };

  const testConnection = async (serviceId) => {
    setIsSaving(prev => ({ ...prev, [serviceId]: true }));
    
    try {
      const res = await axios.post(`${API}/integrations/test?admin_id=${currentUser.id}`, {
        service: serviceId
      });
      
      if (res.data.success) {
        toast.success(`Connection successful!`);
      } else {
        toast.error(res.data.message || "Connection failed");
      }
    } catch (e) {
      toast.error(e.response?.data?.detail || "Connection test failed");
    }
    
    setIsSaving(prev => ({ ...prev, [serviceId]: false }));
  };

  if (!isAdmin) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="glass-card rounded-xl p-8 text-center">
          <Shield className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
          <h2 className="font-heading text-xl font-semibold mb-2">Admin Access Required</h2>
          <p className="text-zinc-500">Only administrators can manage integration settings.</p>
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
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="integration-settings-page">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
          <Settings className="w-8 h-8 text-firestone-orange" />
          Integration Settings
        </h1>
        <p className="text-zinc-500 text-sm mt-1">
          Configure API credentials for cloud storage and third-party services
        </p>
      </div>

      {/* Overall Status Banner */}
      <div className="grid grid-cols-3 gap-4">
        {integrationServices.map(service => {
          const status = statuses[service.id];
          const isConnected = status?.is_configured;
          return (
            <div 
              key={service.id}
              className={`p-4 rounded-xl border ${
                isConnected 
                  ? "bg-green-500/10 border-green-500/30" 
                  : "bg-zinc-800/50 border-zinc-700"
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${service.color} flex items-center justify-center`}>
                  <service.icon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{service.name}</p>
                  <p className={`text-xs ${isConnected ? "text-green-400" : "text-zinc-500"}`}>
                    {isConnected ? "Connected" : "Not configured"}
                  </p>
                </div>
                {isConnected ? (
                  <Check className="w-5 h-5 text-green-400" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-zinc-500" />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Integration Cards */}
      <div className="space-y-4">
        {integrationServices.map(service => {
          const status = statuses[service.id];
          const isExpanded = expandedService === service.id;
          const serviceCreds = credentials[service.id] || {};
          
          return (
            <div 
              key={service.id}
              className="glass-card rounded-xl overflow-hidden"
              data-testid={`integration-${service.id}`}
            >
              {/* Service Header */}
              <button
                onClick={() => setExpandedService(isExpanded ? null : service.id)}
                className="w-full flex items-center justify-between p-5 hover:bg-zinc-800/30 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${service.color} flex items-center justify-center`}>
                    <service.icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-heading font-semibold text-lg">{service.name}</h3>
                    <p className="text-sm text-zinc-500">{service.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    status?.is_configured 
                      ? "bg-green-500/20 text-green-400" 
                      : "bg-zinc-700 text-zinc-400"
                  }`}>
                    {status?.is_configured ? "Connected" : "Setup Required"}
                  </span>
                  <ChevronRight className={`w-5 h-5 text-zinc-500 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                </div>
              </button>

              {/* Expanded Content */}
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-t border-zinc-800"
                >
                  <div className="p-5 space-y-5">
                    {/* Documentation Link */}
                    <a
                      href={service.docUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-firestone-orange hover:text-firestone-amber"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Get API Credentials
                    </a>

                    {/* Credential Fields */}
                    <div className="grid md:grid-cols-2 gap-4">
                      {service.fields.map(field => (
                        <div key={field.key} className={field.type === "toggle" ? "md:col-span-2" : ""}>
                          <label className="text-xs text-zinc-500 block mb-2">{field.label}</label>
                          {field.type === "toggle" ? (
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => handleFieldChange(
                                  service.id, 
                                  field.key, 
                                  serviceCreds[field.key] !== false
                                    ? false 
                                    : true
                                )}
                                className={`relative w-12 h-6 rounded-full transition-colors ${
                                  serviceCreds[field.key] !== false ? "bg-firestone-orange" : "bg-zinc-700"
                                }`}
                              >
                                <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                                  serviceCreds[field.key] !== false ? "left-7" : "left-1"
                                }`} />
                              </button>
                              <span className="text-sm text-zinc-400">
                                {serviceCreds[field.key] !== false ? "Enabled (Testing)" : "Disabled (Production)"}
                              </span>
                            </div>
                          ) : (
                            <div className="relative">
                              <input
                                type={field.type === "password" && !showSecrets[`${service.id}_${field.key}`] ? "password" : "text"}
                                value={serviceCreds[field.key] || ""}
                                onChange={(e) => handleFieldChange(service.id, field.key, e.target.value)}
                                placeholder={field.placeholder}
                                className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-700 rounded-lg focus:border-firestone-orange pr-10"
                                data-testid={`input-${field.key}`}
                              />
                              {field.type === "password" && (
                                <button
                                  type="button"
                                  onClick={() => setShowSecrets(prev => ({
                                    ...prev,
                                    [`${service.id}_${field.key}`]: !prev[`${service.id}_${field.key}`]
                                  }))}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                                >
                                  {showSecrets[`${service.id}_${field.key}`] ? (
                                    <EyeOff className="w-4 h-4" />
                                  ) : (
                                    <Eye className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Status Info */}
                    {status && (
                      <div className="p-4 bg-zinc-800/50 rounded-lg text-sm">
                        <div className="flex items-center gap-2 mb-2">
                          <Database className="w-4 h-4 text-zinc-500" />
                          <span className="text-zinc-400">Current Status</span>
                        </div>
                        <p className={status.is_configured ? "text-green-400" : "text-yellow-400"}>
                          {status.status}
                        </p>
                        {status.capabilities && (
                          <div className="mt-3 text-xs text-zinc-500">
                            <p className="mb-1">Capabilities:</p>
                            <ul className="list-disc list-inside space-y-0.5">
                              {status.capabilities.slice(0, 4).map((cap, i) => (
                                <li key={i}>{cap}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                      <button
                        onClick={() => saveCredentials(service.id)}
                        disabled={isSaving[service.id]}
                        className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm hover:opacity-90 disabled:opacity-50"
                        data-testid={`save-${service.id}`}
                      >
                        {isSaving[service.id] ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                        Save Credentials
                      </button>
                      <button
                        onClick={() => testConnection(service.id)}
                        disabled={isSaving[service.id] || !status?.is_configured}
                        className="flex items-center gap-2 px-5 py-2.5 bg-zinc-800 text-white rounded-lg font-medium text-sm hover:bg-zinc-700 disabled:opacity-50"
                        data-testid={`test-${service.id}`}
                      >
                        <Zap className="w-4 h-4" />
                        Test Connection
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </div>

      {/* Social Media Connections */}
      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="font-heading font-semibold text-lg flex items-center gap-2">
              <Link2 className="w-5 h-5 text-firestone-orange" />
              Social Media Profiles
            </h3>
            <p className="text-sm text-zinc-500 mt-1">
              Connect your company's social media profiles for easy sharing
            </p>
          </div>
          <button
            onClick={saveSocialLinks}
            disabled={savingSocial}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50"
          >
            {savingSocial ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            Save Links
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {socialPlatforms.map(platform => (
            <div key={platform.id} className="flex items-center gap-3 p-4 bg-zinc-800/50 rounded-xl">
              <div className={`w-10 h-10 rounded-lg ${platform.color} flex items-center justify-center shrink-0`}>
                <platform.icon className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <label className="text-xs text-zinc-500 block mb-1">{platform.name}</label>
                <input
                  type="url"
                  value={socialLinks[platform.id] || ""}
                  onChange={(e) => setSocialLinks(prev => ({ ...prev, [platform.id]: e.target.value }))}
                  placeholder={platform.placeholder}
                  className="w-full px-3 py-2 bg-zinc-900/50 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                  data-testid={`social-${platform.id}`}
                />
              </div>
              {socialLinks[platform.id] && (
                <a
                  href={socialLinks[platform.id]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 text-zinc-400 hover:text-white"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
          <p className="text-sm text-blue-400 flex items-center gap-2">
            <Globe className="w-4 h-4" />
            These links will be displayed on your customer portal and marketing materials
          </p>
        </div>
      </div>

      {/* Help Section */}
      <div className="glass-card rounded-xl p-6">
        <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-firestone-orange" />
          Security Notes
        </h3>
        <ul className="space-y-2 text-sm text-zinc-400">
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
            All credentials are encrypted before storage
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
            Sensitive values are never exposed in API responses
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
            Use sandbox/test mode for development
          </li>
          <li className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5 shrink-0" />
            Only share credentials with authorized administrators
          </li>
        </ul>
      </div>
    </div>
  );
};

export default IntegrationSettingsPage;
