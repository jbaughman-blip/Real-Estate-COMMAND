import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Tags, Plus, Trash2, Check, Shield, Edit2,
  RefreshCw, AlertTriangle, ChevronRight, X
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const LeadSourcesPage = ({ currentUser }) => {
  const [carouselSources, setCarouselSources] = useState([]);
  const [selfGeneratedSources, setSelfGeneratedSources] = useState([]);
  const [customSources, setCustomSources] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSource, setNewSource] = useState({ name: "", key: "", is_carousel: true });

  const isAdmin = currentUser?.role === "admin" || currentUser?.name === "Joey";

  // Fetch all sources
  const fetchSources = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/lead-carousel/sources`);
      setCarouselSources(res.data.carousel_sources || []);
      setSelfGeneratedSources(res.data.self_generated_sources || []);
      setCustomSources(res.data.custom_sources || []);
    } catch (e) {
      console.error("Error fetching sources:", e);
      toast.error("Failed to load lead sources");
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchSources();
  }, [fetchSources]);

  // Add custom source
  const handleAddSource = async () => {
    if (!newSource.name.trim() || !newSource.key.trim()) {
      toast.error("Please enter both name and key");
      return;
    }

    // Validate key format (lowercase, underscores only)
    const keyRegex = /^[a-z0-9_]+$/;
    if (!keyRegex.test(newSource.key)) {
      toast.error("Key must be lowercase letters, numbers, and underscores only");
      return;
    }

    try {
      await axios.post(`${API}/lead-carousel/sources`, newSource);
      toast.success("Lead source added successfully");
      setShowAddModal(false);
      setNewSource({ name: "", key: "", is_carousel: true });
      fetchSources();
    } catch (e) {
      if (e.response?.status === 400) {
        toast.error(e.response.data.detail || "Source already exists");
      } else {
        toast.error("Failed to add lead source");
      }
    }
  };

  // Delete custom source
  const handleDeleteSource = async (sourceKey) => {
    if (!confirm(`Delete the "${sourceKey}" lead source? This cannot be undone.`)) return;

    try {
      await axios.delete(`${API}/lead-carousel/sources/${sourceKey}`);
      toast.success("Lead source deleted");
      fetchSources();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to delete source");
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-4 md:p-6 lg:p-8">
        <div className="glass-card rounded-xl p-8 text-center">
          <Shield className="w-16 h-16 text-zinc-600 mx-auto mb-4" />
          <h2 className="font-heading text-xl font-semibold mb-2">Admin Access Required</h2>
          <p className="text-zinc-500">Only administrators can manage lead sources.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-10 h-10 text-firestone-orange animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="lead-sources-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Tags className="w-8 h-8 text-firestone-orange" />
            Lead Sources
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Manage lead sources for the carousel system</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm hover:opacity-90 transition-opacity"
          data-testid="add-source-btn"
        >
          <Plus className="w-4 h-4" />
          Add Custom Source
        </button>
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-3 p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
        <RefreshCw className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm text-zinc-300">
            <span className="font-semibold text-blue-400">Carousel vs Self-Generated:</span> Carousel sources are distributed round-robin to sales reps. Self-generated sources are assigned directly to the rep who created the contact.
          </p>
        </div>
      </div>

      {/* Carousel Sources (Company-Generated) */}
      <div className="glass-card rounded-xl p-6">
        <h2 className="font-heading text-xl font-semibold mb-4 flex items-center gap-2">
          <RefreshCw className="w-5 h-5 text-cyan-400" />
          Carousel Sources (Round-Robin)
        </h2>
        <p className="text-sm text-zinc-500 mb-4">
          Leads from these sources are automatically distributed to sales reps in rotation.
        </p>
        
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {carouselSources.map((source) => (
            <div
              key={source}
              className="flex items-center gap-2 px-4 py-3 bg-cyan-500/10 border border-cyan-500/30 rounded-xl"
              data-testid={`carousel-source-${source}`}
            >
              <div className="w-2 h-2 rounded-full bg-cyan-400" />
              <span className="text-sm font-medium capitalize">{source.replace(/_/g, " ")}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Self-Generated Sources */}
      <div className="glass-card rounded-xl p-6">
        <h2 className="font-heading text-xl font-semibold mb-4 flex items-center gap-2">
          <ChevronRight className="w-5 h-5 text-purple-400" />
          Self-Generated Sources (Direct Assignment)
        </h2>
        <p className="text-sm text-zinc-500 mb-4">
          Leads from these sources are assigned directly to the rep who generated them.
        </p>
        
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {selfGeneratedSources.map((source) => (
            <div
              key={source}
              className="flex items-center gap-2 px-4 py-3 bg-purple-500/10 border border-purple-500/30 rounded-xl"
              data-testid={`self-source-${source}`}
            >
              <div className="w-2 h-2 rounded-full bg-purple-400" />
              <span className="text-sm font-medium capitalize">{source.replace(/_/g, " ")}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Sources */}
      <div className="glass-card rounded-xl p-6">
        <h2 className="font-heading text-xl font-semibold mb-4 flex items-center gap-2">
          <Tags className="w-5 h-5 text-firestone-orange" />
          Custom Sources
        </h2>
        <p className="text-sm text-zinc-500 mb-4">
          Custom lead sources created by your organization.
        </p>
        
        {customSources.length === 0 ? (
          <div className="text-center py-8">
            <Tags className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No custom sources yet</p>
            <p className="text-zinc-600 text-sm">Create custom lead sources specific to your business</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {customSources.map((source) => (
              <motion.div
                key={source.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex items-center justify-between px-4 py-3 rounded-xl border ${
                  source.is_carousel 
                    ? "bg-cyan-500/10 border-cyan-500/30" 
                    : "bg-purple-500/10 border-purple-500/30"
                }`}
                data-testid={`custom-source-${source.key}`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${source.is_carousel ? "bg-cyan-400" : "bg-purple-400"}`} />
                  <div>
                    <p className="font-medium text-sm">{source.name}</p>
                    <p className="text-xs text-zinc-500">{source.key}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    source.is_carousel 
                      ? "bg-cyan-500/20 text-cyan-400" 
                      : "bg-purple-500/20 text-purple-400"
                  }`}>
                    {source.is_carousel ? "Carousel" : "Direct"}
                  </span>
                  <button
                    onClick={() => handleDeleteSource(source.key)}
                    className="p-1.5 hover:bg-red-500/20 rounded-lg text-red-400 transition-colors"
                    title="Delete source"
                    data-testid={`delete-source-${source.key}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Add Source Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl p-6 w-full max-w-md"
              data-testid="add-source-modal"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-heading text-xl font-semibold">Add Custom Lead Source</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Display Name</label>
                  <input
                    type="text"
                    value={newSource.name}
                    onChange={(e) => setNewSource({ ...newSource, name: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    placeholder="e.g., Partner Referral Program"
                    data-testid="source-name-input"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Source Key (lowercase, no spaces)</label>
                  <input
                    type="text"
                    value={newSource.key}
                    onChange={(e) => setNewSource({ ...newSource, key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none font-mono"
                    placeholder="e.g., partner_referral"
                    data-testid="source-key-input"
                  />
                  <p className="text-xs text-zinc-600 mt-1">Used in webhooks and APIs</p>
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Distribution Type</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setNewSource({ ...newSource, is_carousel: true })}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        newSource.is_carousel
                          ? "bg-cyan-500/20 border-cyan-500 text-white"
                          : "border-zinc-700 hover:border-zinc-600 text-zinc-400"
                      }`}
                      data-testid="carousel-type-btn"
                    >
                      <RefreshCw className={`w-5 h-5 mb-2 ${newSource.is_carousel ? "text-cyan-400" : ""}`} />
                      <p className="font-medium text-sm">Carousel</p>
                      <p className="text-xs text-zinc-500 mt-1">Round-robin distribution</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewSource({ ...newSource, is_carousel: false })}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        !newSource.is_carousel
                          ? "bg-purple-500/20 border-purple-500 text-white"
                          : "border-zinc-700 hover:border-zinc-600 text-zinc-400"
                      }`}
                      data-testid="direct-type-btn"
                    >
                      <ChevronRight className={`w-5 h-5 mb-2 ${!newSource.is_carousel ? "text-purple-400" : ""}`} />
                      <p className="font-medium text-sm">Direct</p>
                      <p className="text-xs text-zinc-500 mt-1">Self-generated leads</p>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                <AlertTriangle className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                <p className="text-xs text-yellow-300">
                  Once created, the source key cannot be changed.
                </p>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setNewSource({ name: "", key: "", is_carousel: true });
                  }}
                  className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddSource}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                  data-testid="save-source-btn"
                >
                  Add Source
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LeadSourcesPage;
