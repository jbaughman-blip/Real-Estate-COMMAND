import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calculator, Plus, Edit2, Trash2, Copy, ExternalLink, X,
  DollarSign, Link2, BarChart3, Eye, Users, Calendar,
  Settings, Check, TrendingUp, Target, Zap, Globe,
  Facebook, Chrome, FileText, Home, QrCode, Download, Printer,
  Clock, Award, Medal, AlertTriangle, TrendingDown
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { QRCodeSVG } from "qrcode.react";

const API = process.env.REACT_APP_BACKEND_URL + "/api";
const FRONTEND_URL = process.env.REACT_APP_BACKEND_URL?.replace('/api', '') || window.location.origin;

// Source icons
const SOURCE_OPTIONS = [
  { id: "facebook", label: "Facebook Ads", icon: Facebook, color: "bg-blue-500" },
  { id: "google", label: "Google Ads", icon: Chrome, color: "bg-green-500" },
  { id: "website", label: "Website", icon: Globe, color: "bg-purple-500" },
  { id: "door_hanger", label: "Door Hangers", icon: Home, color: "bg-orange-500" },
  { id: "business_card", label: "Business Cards", icon: FileText, color: "bg-zinc-500" },
  { id: "social", label: "Social Media", icon: Users, color: "bg-pink-500" },
];

const QuickQuotePage = ({ currentUser }) => {
  // State
  const [activeTab, setActiveTab] = useState("links"); // "links", "pricing", "analytics", "performance"
  const [links, setLinks] = useState([]);
  const [pricing, setPricing] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [editingLink, setEditingLink] = useState(null);
  const [showQRModal, setShowQRModal] = useState(null); // Holds link data for QR modal
  const [salesReps, setSalesReps] = useState([]); // For rep assignment dropdown
  const [showQuickSetupModal, setShowQuickSetupModal] = useState(false);
  const [quickSetupLoading, setQuickSetupLoading] = useState(false);

  // Quick setup form
  const [quickSetupForm, setQuickSetupForm] = useState({
    source: "business_card",
    calendar_link_template: "",
    include_company_link: true
  });

  // Link form
  const [linkForm, setLinkForm] = useState({
    name: "",
    source: "facebook",
    description: "",
    custom_heading: "Get Your Free Roof Estimate",
    custom_subheading: "Find out what a new roof costs in 60 seconds",
    calendar_link: "",
    is_active: true,
    assigned_rep_id: null // null = Company (round-robin)
  });

  // Pricing form
  const [pricingForm, setPricingForm] = useState({
    tiers: [
      { name: "Good", price_per_square_min: 280, price_per_square_max: 320, description: "Essential Protection" },
      { name: "Better", price_per_square_min: 350, price_per_square_max: 400, description: "Enhanced Protection" },
      { name: "Best", price_per_square_min: 450, price_per_square_max: 520, description: "The Cadillac" },
    ],
    steep_pitch_multiplier: 1.15,
    two_story_multiplier: 1.10,
    three_story_multiplier: 1.20
  });

  // Fetch data
  const fetchData = useCallback(async () => {
    try {
      // Pass user info to filter links based on role
      const linksParams = new URLSearchParams();
      if (currentUser?.id) linksParams.append('rep_id', currentUser.id);
      if (currentUser?.role) linksParams.append('role', currentUser.role);
      
      const [linksRes, pricingRes, analyticsRes, repsRes, perfRes] = await Promise.all([
        axios.get(`${API}/estimator/links?${linksParams.toString()}`),
        axios.get(`${API}/estimator/config/pricing`),
        axios.get(`${API}/estimator/analytics/overview`),
        axios.get(`${API}/estimator/sales-reps`),
        axios.get(`${API}/estimator/analytics/rep-performance`)
      ]);

      setLinks(linksRes.data || []);
      setSalesReps(repsRes.data || []);
      if (pricingRes.data) {
        setPricing(pricingRes.data);
        setPricingForm({
          tiers: pricingRes.data.tiers || pricingForm.tiers,
          steep_pitch_multiplier: pricingRes.data.steep_pitch_multiplier || 1.15,
          two_story_multiplier: pricingRes.data.two_story_multiplier || 1.10,
          three_story_multiplier: pricingRes.data.three_story_multiplier || 1.20
        });
      }
      setAnalytics(analyticsRes.data);
      setPerformance(perfRes.data);
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      fetchData();
    }
  }, [fetchData, currentUser]);

  // Create/update link
  const handleSaveLink = async () => {
    if (!linkForm.name.trim()) {
      toast.error("Please enter a link name");
      return;
    }

    try {
      if (editingLink) {
        await axios.put(`${API}/estimator/links/${editingLink.id}`, linkForm);
        toast.success("Link updated!");
      } else {
        await axios.post(`${API}/estimator/links`, linkForm);
        toast.success("Estimator link created!");
      }
      setShowLinkModal(false);
      setEditingLink(null);
      resetLinkForm();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to save link");
    }
  };

  // Delete link
  const handleDeleteLink = async (linkId) => {
    if (!window.confirm("Delete this estimator link? This cannot be undone.")) return;

    try {
      await axios.delete(`${API}/estimator/links/${linkId}`);
      toast.success("Link deleted");
      fetchData();
    } catch (err) {
      toast.error("Failed to delete link");
    }
  };

  // Quick Setup - Create links for all reps
  const handleQuickSetup = async () => {
    setQuickSetupLoading(true);
    try {
      const res = await axios.post(`${API}/estimator/links/quick-setup`, quickSetupForm);
      toast.success(res.data.message);
      setShowQuickSetupModal(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create links");
    } finally {
      setQuickSetupLoading(false);
    }
  };

  // Save pricing
  const handleSavePricing = async () => {
    try {
      await axios.put(`${API}/estimator/config/pricing`, pricingForm);
      toast.success("Pricing configuration saved!");
      fetchData();
    } catch (err) {
      toast.error("Failed to save pricing");
    }
  };

  // Copy link
  const copyLink = (slug) => {
    const url = `${FRONTEND_URL}/estimate/${slug}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard!");
  };

  // Reset link form
  const resetLinkForm = () => {
    setLinkForm({
      name: "",
      source: "facebook",
      description: "",
      custom_heading: "Get Your Free Roof Estimate",
      custom_subheading: "Find out what a new roof costs in 60 seconds",
      calendar_link: "",
      is_active: true,
      assigned_rep_id: null
    });
  };

  // Open edit
  const openEditLink = (link) => {
    setEditingLink(link);
    setLinkForm({
      name: link.name,
      source: link.source,
      description: link.description || "",
      custom_heading: link.custom_heading || "Get Your Free Roof Estimate",
      custom_subheading: link.custom_subheading || "Find out what a new roof costs in 60 seconds",
      calendar_link: link.calendar_link || "",
      is_active: link.is_active,
      assigned_rep_id: link.assigned_rep_id || null
    });
    setShowLinkModal(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 flex items-center justify-center">
        <Calculator className="w-8 h-8 text-firestone-orange animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 p-4 lg:p-6" data-testid="quickquote-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
            <Calculator className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold">QuickQuote</h1>
            <p className="text-sm text-zinc-500">Public-facing lead generation tool</p>
          </div>
        </div>
        {activeTab === "links" && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowQuickSetupModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-purple-500/20 text-purple-400 border border-purple-500/50 rounded-xl font-medium hover:bg-purple-500/30 transition-colors"
              data-testid="quick-setup-btn"
            >
              <Zap className="w-5 h-5" />
              Quick Setup
            </button>
            <button
              onClick={() => {
                resetLinkForm();
                setEditingLink(null);
                setShowLinkModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium shadow-lg hover:shadow-firestone-orange/20 transition-shadow"
              data-testid="create-link-btn"
            >
              <Plus className="w-5 h-5" />
              Create Link
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-zinc-900 rounded-xl mb-6 w-fit overflow-x-auto">
        {[
          { id: "links", label: "Quote Links", icon: Link2 },
          { id: "pricing", label: "Pricing Config", icon: DollarSign },
          { id: "analytics", label: "Analytics", icon: BarChart3 },
          { id: "performance", label: "Rep Performance", icon: Target },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-firestone-orange text-white shadow-lg"
                : "text-zinc-400 hover:text-white"
            }`}
            data-testid={`tab-${tab.id}`}
          >
            <tab.icon className="w-4 h-4" />
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Quote Links Tab */}
      {activeTab === "links" && (
        <div className="space-y-4">
          {links.length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center">
              <Link2 className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No quote links yet</h3>
              <p className="text-zinc-500 mb-6">Create your first link to start capturing leads</p>
              <button
                onClick={() => setShowLinkModal(true)}
                className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
              >
                Create First Link
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {links.map(link => {
                const sourceConfig = SOURCE_OPTIONS.find(s => s.id === link.source) || SOURCE_OPTIONS[0];
                const SourceIcon = sourceConfig.icon;
                const estimatorUrl = `${FRONTEND_URL}/estimate/${link.slug}`;
                const isCompanyLink = !link.assigned_rep_id;
                
                return (
                  <div
                    key={link.id}
                    className={`glass-card rounded-xl p-5 ${!link.is_active ? 'opacity-60' : ''}`}
                    data-testid={`link-card-${link.id}`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Link Info */}
                      <div className="flex items-start gap-4">
                        <div className={`w-12 h-12 ${sourceConfig.color} rounded-xl flex items-center justify-center shrink-0`}>
                          <SourceIcon className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-lg">{link.name}</h3>
                            {!link.is_active && (
                              <span className="px-2 py-0.5 bg-zinc-700 text-zinc-400 text-xs rounded-full">Inactive</span>
                            )}
                            {isCompanyLink ? (
                              <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-xs rounded-full flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                Round-Robin
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-firestone-orange/20 text-firestone-orange text-xs rounded-full">
                                {link.assigned_rep_name}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-zinc-500">{link.description || sourceConfig.label}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <code className="px-2 py-1 bg-zinc-800 rounded text-xs text-zinc-400 font-mono">
                              /estimate/{link.slug}
                            </code>
                            <button
                              onClick={() => copyLink(link.slug)}
                              className="p-1 hover:bg-zinc-700 rounded transition-colors"
                              title="Copy link"
                            >
                              <Copy className="w-4 h-4 text-zinc-500" />
                            </button>
                            <a
                              href={estimatorUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1 hover:bg-zinc-700 rounded transition-colors"
                              title="Open estimator"
                            >
                              <ExternalLink className="w-4 h-4 text-zinc-500" />
                            </a>
                          </div>
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="flex items-center gap-4 lg:gap-6">
                        <div className="text-center">
                          <p className="text-2xl font-bold">{link.stats?.views || 0}</p>
                          <p className="kpi-label !mt-0">Views</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-bold text-blue-400">{link.stats?.completed || 0}</p>
                          <p className="kpi-label !mt-0">Estimates</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-bold text-green-400">{link.stats?.scheduled || 0}</p>
                          <p className="kpi-label !mt-0">Scheduled</p>
                        </div>
                        <div className="text-center">
                          <p className="text-2xl font-bold text-firestone-orange">
                            {link.stats?.views > 0 
                              ? Math.round((link.stats?.completed || 0) / link.stats.views * 100)
                              : 0}%
                          </p>
                          <p className="kpi-label !mt-0">Conv. Rate</p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setShowQRModal(link)}
                          className="p-2 hover:bg-zinc-700 rounded-lg transition-colors"
                          title="Show QR Code"
                          data-testid={`qr-btn-${link.id}`}
                        >
                          <QrCode className="w-4 h-4 text-zinc-400" />
                        </button>
                        <button
                          onClick={() => openEditLink(link)}
                          className="p-2 hover:bg-zinc-700 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4 text-zinc-400" />
                        </button>
                        <button
                          onClick={() => handleDeleteLink(link.id)}
                          className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Pricing Tab */}
      {activeTab === "pricing" && (
        <div className="space-y-6">
          {/* Tier Pricing */}
          <div className="glass-card rounded-xl p-6">
            <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-green-400" />
              Price Per Square (by Tier)
            </h2>
            <div className="space-y-4">
              {pricingForm.tiers.map((tier, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-zinc-800/30 rounded-xl">
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Tier Name</label>
                    <input
                      type="text"
                      value={tier.name}
                      onChange={(e) => {
                        const newTiers = [...pricingForm.tiers];
                        newTiers[index].name = e.target.value;
                        setPricingForm({ ...pricingForm, tiers: newTiers });
                      }}
                      className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Min $/sq</label>
                    <input
                      type="number"
                      value={tier.price_per_square_min}
                      onChange={(e) => {
                        const newTiers = [...pricingForm.tiers];
                        newTiers[index].price_per_square_min = parseFloat(e.target.value) || 0;
                        setPricingForm({ ...pricingForm, tiers: newTiers });
                      }}
                      className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Max $/sq</label>
                    <input
                      type="number"
                      value={tier.price_per_square_max}
                      onChange={(e) => {
                        const newTiers = [...pricingForm.tiers];
                        newTiers[index].price_per_square_max = parseFloat(e.target.value) || 0;
                        setPricingForm({ ...pricingForm, tiers: newTiers });
                      }}
                      className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Description</label>
                    <input
                      type="text"
                      value={tier.description}
                      onChange={(e) => {
                        const newTiers = [...pricingForm.tiers];
                        newTiers[index].description = e.target.value;
                        setPricingForm({ ...pricingForm, tiers: newTiers });
                      }}
                      className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Multipliers */}
          <div className="glass-card rounded-xl p-6">
            <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-purple-400" />
              Price Multipliers
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Steep Pitch Multiplier</label>
                <input
                  type="number"
                  step="0.01"
                  value={pricingForm.steep_pitch_multiplier}
                  onChange={(e) => setPricingForm({ ...pricingForm, steep_pitch_multiplier: parseFloat(e.target.value) || 1 })}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                />
                <p className="text-xs text-zinc-600 mt-1">e.g., 1.15 = +15%</p>
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1">2-Story Multiplier</label>
                <input
                  type="number"
                  step="0.01"
                  value={pricingForm.two_story_multiplier}
                  onChange={(e) => setPricingForm({ ...pricingForm, two_story_multiplier: parseFloat(e.target.value) || 1 })}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                />
                <p className="text-xs text-zinc-600 mt-1">e.g., 1.10 = +10%</p>
              </div>
              <div>
                <label className="block text-sm text-zinc-400 mb-1">3+ Story Multiplier</label>
                <input
                  type="number"
                  step="0.01"
                  value={pricingForm.three_story_multiplier}
                  onChange={(e) => setPricingForm({ ...pricingForm, three_story_multiplier: parseFloat(e.target.value) || 1 })}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                />
                <p className="text-xs text-zinc-600 mt-1">e.g., 1.20 = +20%</p>
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end">
            <button
              onClick={handleSavePricing}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
              data-testid="save-pricing-btn"
            >
              <Check className="w-5 h-5" />
              Save Pricing
            </button>
          </div>
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === "analytics" && analytics && (
        <div className="space-y-6">
          {/* Overview Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <Eye className="w-4 h-4" />
                Total Submissions
              </div>
              <p className="text-3xl font-bold">{analytics.total_submissions}</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <Calendar className="w-4 h-4 text-blue-400" />
                Scheduled
              </div>
              <p className="text-3xl font-bold text-blue-400">{analytics.total_scheduled}</p>
              <p className="kpi-label">{analytics.schedule_rate}% rate</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <Target className="w-4 h-4 text-green-400" />
                Converted
              </div>
              <p className="text-3xl font-bold text-green-400">{analytics.total_converted}</p>
              <p className="kpi-label">{analytics.conversion_rate}% rate</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <DollarSign className="w-4 h-4 text-firestone-orange" />
                Avg Estimate
              </div>
              <p className="text-3xl font-bold text-firestone-orange">${analytics.avg_estimate?.toLocaleString()}</p>
            </div>
          </div>

          {/* By Source */}
          {Object.keys(analytics.by_source || {}).length > 0 && (
            <div className="glass-card rounded-xl p-6">
              <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-400" />
                Performance by Source
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {Object.entries(analytics.by_source).map(([source, data]) => {
                  const sourceConfig = SOURCE_OPTIONS.find(s => s.id === source.replace('estimator_', '')) || { label: source, color: 'bg-zinc-500' };
                  return (
                    <div key={source} className="p-4 bg-zinc-800/30 rounded-xl">
                      <div className="flex items-center gap-2 mb-3">
                        <div className={`w-8 h-8 ${sourceConfig.color} rounded-lg flex items-center justify-center`}>
                          {sourceConfig.icon && <sourceConfig.icon className="w-4 h-4 text-white" />}
                        </div>
                        <span className="font-medium capitalize">{sourceConfig.label || source}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="text-xl font-bold">{data.total}</p>
                          <p className="kpi-label !mt-0">Total</p>
                        </div>
                        <div>
                          <p className="text-xl font-bold text-blue-400">{data.scheduled}</p>
                          <p className="kpi-label !mt-0">Scheduled</p>
                        </div>
                        <div>
                          <p className="text-xl font-bold text-green-400">{data.converted}</p>
                          <p className="kpi-label !mt-0">Converted</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Link Performance Table */}
          {analytics.links && analytics.links.length > 0 && (
            <div className="glass-card rounded-xl p-6">
              <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
                <Link2 className="w-5 h-5 text-blue-400" />
                Link Performance
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-xs text-zinc-500 border-b border-zinc-800">
                      <th className="pb-3 font-medium">Link Name</th>
                      <th className="pb-3 font-medium">Source</th>
                      <th className="pb-3 font-medium text-right">Views</th>
                      <th className="pb-3 font-medium text-right">Started</th>
                      <th className="pb-3 font-medium text-right">Completed</th>
                      <th className="pb-3 font-medium text-right">Scheduled</th>
                      <th className="pb-3 font-medium text-right">Conv. Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {analytics.links.map(link => (
                      <tr key={link.id} className="hover:bg-zinc-800/30">
                        <td className="py-3 font-medium">{link.name}</td>
                        <td className="py-3 text-sm text-zinc-400 capitalize">{link.source}</td>
                        <td className="py-3 text-right">{link.views}</td>
                        <td className="py-3 text-right">{link.started}</td>
                        <td className="py-3 text-right text-blue-400">{link.completed}</td>
                        <td className="py-3 text-right text-green-400">{link.scheduled}</td>
                        <td className="py-3 text-right font-medium text-firestone-orange">{link.conversion_rate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rep Performance Tab */}
      {activeTab === "performance" && (
        <div className="space-y-6">
          {/* Overview Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <Users className="w-4 h-4" />
                Active Reps
              </div>
              <p className="text-3xl font-bold">{performance?.total_reps || salesReps.filter(r => r.role !== 'admin').length}</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <Clock className="w-4 h-4 text-blue-400" />
                Avg Response
              </div>
              <p className="text-3xl font-bold text-blue-400">{performance?.avg_response_time || '—'}</p>
              <p className="text-xs text-zinc-500">minutes</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <Target className="w-4 h-4 text-green-400" />
                Team Close Rate
              </div>
              <p className="text-3xl font-bold text-green-400">{performance?.team_close_rate || 0}%</p>
            </div>
            <div className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 text-zinc-500 text-sm mb-1">
                <DollarSign className="w-4 h-4 text-firestone-orange" />
                Total Revenue
              </div>
              <p className="text-3xl font-bold text-firestone-orange">${(performance?.total_revenue || 0).toLocaleString()}</p>
            </div>
          </div>

          {/* Top Performers */}
          <div className="glass-card rounded-xl p-6">
            <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
              <Award className="w-5 h-5 text-yellow-400" />
              Rep Performance Rankings
            </h2>
            
            {performance?.reps && performance.reps.length > 0 ? (
              <div className="space-y-3">
                {performance.reps.map((rep, index) => {
                  const isTopPerformer = index < 3;
                  const medalColors = ['text-yellow-400', 'text-zinc-400', 'text-amber-600'];
                  
                  return (
                    <div 
                      key={rep.id}
                      className={`p-4 rounded-xl border ${
                        isTopPerformer ? 'bg-gradient-to-r from-zinc-800/50 to-zinc-900/50 border-zinc-700' : 'bg-zinc-800/30 border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          {/* Rank */}
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                            isTopPerformer 
                              ? 'bg-gradient-to-br from-firestone-orange to-firestone-amber text-white' 
                              : 'bg-zinc-700 text-zinc-400'
                          }`}>
                            {isTopPerformer ? (
                              <Medal className={`w-5 h-5 ${medalColors[index]}`} />
                            ) : (
                              <span>{index + 1}</span>
                            )}
                          </div>
                          
                          {/* Rep Info */}
                          <div>
                            <h3 className="font-semibold text-lg">{rep.name}</h3>
                            <p className="text-sm text-zinc-500">{rep.leads_received || 0} leads assigned</p>
                          </div>
                        </div>
                        
                        {/* Stats */}
                        <div className="flex items-center gap-6">
                          {/* Response Time */}
                          <div className="text-center">
                            <div className={`flex items-center justify-center gap-1 ${
                              (rep.avg_response_minutes || 0) <= 15 ? 'text-green-400' : 
                              (rep.avg_response_minutes || 0) <= 60 ? 'text-yellow-400' : 'text-red-400'
                            }`}>
                              <Clock className="w-4 h-4" />
                              <span className="font-bold">{rep.avg_response_minutes || '—'}</span>
                            </div>
                            <p className="text-xs text-zinc-500">Avg Response</p>
                          </div>
                          
                          {/* Contact Rate */}
                          <div className="text-center">
                            <p className="font-bold text-blue-400">{rep.contact_rate || 0}%</p>
                            <p className="text-xs text-zinc-500">Contact Rate</p>
                          </div>
                          
                          {/* Close Rate */}
                          <div className="text-center">
                            <p className="font-bold text-green-400">{rep.close_rate || 0}%</p>
                            <p className="text-xs text-zinc-500">Close Rate</p>
                          </div>
                          
                          {/* Conversion Trend */}
                          <div className="text-center">
                            {(rep.trend || 0) >= 0 ? (
                              <div className="flex items-center gap-1 text-green-400">
                                <TrendingUp className="w-4 h-4" />
                                <span className="font-bold">+{rep.trend || 0}%</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 text-red-400">
                                <TrendingDown className="w-4 h-4" />
                                <span className="font-bold">{rep.trend}%</span>
                              </div>
                            )}
                            <p className="text-xs text-zinc-500">vs Last Month</p>
                          </div>
                        </div>
                      </div>
                      
                      {/* Progress Bar */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs text-zinc-500 mb-1">
                          <span>Conversion Progress</span>
                          <span>{rep.leads_converted || 0} / {rep.leads_received || 0} converted</span>
                        </div>
                        <div className="h-2 bg-zinc-700 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-firestone-orange to-firestone-amber rounded-full transition-all"
                            style={{ width: `${Math.min((rep.close_rate || 0), 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Users className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
                <p className="text-zinc-500">No performance data yet</p>
                <p className="text-sm text-zinc-600">Performance metrics will appear once leads are assigned</p>
              </div>
            )}
          </div>

          {/* Coaching Opportunities */}
          {performance?.coaching_tips && performance.coaching_tips.length > 0 && (
            <div className="glass-card rounded-xl p-6">
              <h2 className="font-heading font-semibold text-lg mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-400" />
                Coaching Opportunities
              </h2>
              <div className="space-y-3">
                {performance.coaching_tips.map((tip, index) => (
                  <div key={index} className="flex items-start gap-3 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="w-8 h-8 rounded-lg bg-yellow-500/20 flex items-center justify-center shrink-0">
                      <tip.icon className="w-4 h-4 text-yellow-400" />
                    </div>
                    <div>
                      <p className="font-medium text-yellow-100">{tip.rep_name}</p>
                      <p className="text-sm text-zinc-400">{tip.suggestion}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create/Edit Link Modal */}
      <AnimatePresence>
        {showLinkModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowLinkModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
              data-testid="link-modal"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold">
                  {editingLink ? "Edit QuickQuote Link" : "Create QuickQuote Link"}
                </h2>
                <button
                  onClick={() => setShowLinkModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {/* Link Name */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Link Name *</label>
                  <input
                    type="text"
                    value={linkForm.name}
                    onChange={(e) => setLinkForm({ ...linkForm, name: e.target.value })}
                    placeholder="e.g., Facebook Spring 2026"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="link-name-input"
                  />
                </div>

                {/* Source Selection */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Marketing Source</label>
                  <div className="grid grid-cols-2 gap-2">
                    {SOURCE_OPTIONS.map(source => {
                      const SourceIcon = source.icon;
                      return (
                        <button
                          key={source.id}
                          type="button"
                          onClick={() => setLinkForm({ ...linkForm, source: source.id })}
                          className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${
                            linkForm.source === source.id
                              ? `${source.color} border-2 border-white/30`
                              : "border-zinc-700 hover:border-zinc-600 bg-zinc-800/50"
                          }`}
                        >
                          <SourceIcon className="w-4 h-4 text-white" />
                          <span className="text-sm">{source.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Description</label>
                  <input
                    type="text"
                    value={linkForm.description}
                    onChange={(e) => setLinkForm({ ...linkForm, description: e.target.value })}
                    placeholder="Internal notes about this link"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                  />
                </div>

                {/* Assign To (Rep Selection) */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Assign Leads To</label>
                  <div className="space-y-2">
                    {/* Company Option */}
                    <button
                      type="button"
                      onClick={() => setLinkForm({ ...linkForm, assigned_rep_id: null })}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all ${
                        linkForm.assigned_rep_id === null
                          ? "bg-blue-500/20 border-2 border-blue-500"
                          : "border-zinc-700 hover:border-zinc-600 bg-zinc-800/50"
                      }`}
                      data-testid="assign-company"
                    >
                      <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center">
                        <Users className="w-4 h-4 text-white" />
                      </div>
                      <div className="text-left">
                        <span className="font-medium">Company (Round-Robin)</span>
                        <p className="text-xs text-zinc-500">Rotates through Lead Carousel</p>
                      </div>
                    </button>
                    
                    {/* Rep Options */}
                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                      {salesReps.filter(r => r.role !== 'admin').map(rep => (
                        <button
                          key={rep.id}
                          type="button"
                          onClick={() => setLinkForm({ ...linkForm, assigned_rep_id: rep.id })}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all ${
                            linkForm.assigned_rep_id === rep.id
                              ? "bg-firestone-orange/20 border-2 border-firestone-orange"
                              : "border-zinc-700 hover:border-zinc-600 bg-zinc-800/50"
                          }`}
                          data-testid={`assign-rep-${rep.id}`}
                        >
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white text-xs font-bold">
                            {rep.name.charAt(0)}
                          </div>
                          <span className="text-sm truncate">{rep.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Custom Heading */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Custom Heading</label>
                  <input
                    type="text"
                    value={linkForm.custom_heading}
                    onChange={(e) => setLinkForm({ ...linkForm, custom_heading: e.target.value })}
                    placeholder="Get Your Free Roof Estimate"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                  />
                </div>

                {/* Calendar Link */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Calendar Booking Link</label>
                  <input
                    type="url"
                    value={linkForm.calendar_link}
                    onChange={(e) => setLinkForm({ ...linkForm, calendar_link: e.target.value })}
                    placeholder="https://calendly.com/firestone/..."
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                  />
                  <p className="text-xs text-zinc-600 mt-1">Calendly, Google Calendar, or other booking link</p>
                </div>

                {/* Active Toggle */}
                <div className="flex items-center justify-between p-3 bg-zinc-800/50 rounded-xl">
                  <span className="text-sm">Link Active</span>
                  <button
                    type="button"
                    onClick={() => setLinkForm({ ...linkForm, is_active: !linkForm.is_active })}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      linkForm.is_active ? 'bg-green-500' : 'bg-zinc-700'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      linkForm.is_active ? 'translate-x-6' : 'translate-x-0.5'
                    }`} />
                  </button>
                </div>
              </div>

              <div className="p-6 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  onClick={() => setShowLinkModal(false)}
                  className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveLink}
                  className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
                  data-testid="save-link-btn"
                >
                  {editingLink ? "Update Link" : "Create Link"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* QR Code Modal */}
      <AnimatePresence>
        {showQRModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowQRModal(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-md w-full"
              onClick={(e) => e.stopPropagation()}
              data-testid="qr-modal"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-firestone-orange" />
                  QR Code
                </h2>
                <button
                  onClick={() => setShowQRModal(null)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 flex flex-col items-center">
                {/* QR Code */}
                <div className="bg-white p-6 rounded-2xl mb-6" id="qr-code-container">
                  <QRCodeSVG
                    value={`${FRONTEND_URL}/estimate/${showQRModal.slug}`}
                    size={200}
                    level="H"
                    includeMargin={false}
                    bgColor="#ffffff"
                    fgColor="#000000"
                  />
                </div>

                {/* Link Info */}
                <div className="text-center mb-6">
                  <h3 className="font-semibold text-lg mb-1">{showQRModal.name}</h3>
                  <code className="px-3 py-1.5 bg-zinc-800 rounded-lg text-sm text-zinc-400 font-mono">
                    /estimate/{showQRModal.slug}
                  </code>
                </div>

                {/* Full URL */}
                <div className="w-full p-3 bg-zinc-800/50 rounded-xl mb-6">
                  <p className="text-xs text-zinc-500 mb-1">Full URL</p>
                  <p className="text-sm text-zinc-300 break-all font-mono">
                    {FRONTEND_URL}/estimate/{showQRModal.slug}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex gap-3 w-full">
                  <button
                    onClick={() => {
                      const url = `${FRONTEND_URL}/estimate/${showQRModal.slug}`;
                      navigator.clipboard.writeText(url);
                      toast.success("Link copied!");
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                    Copy Link
                  </button>
                  <button
                    onClick={() => {
                      const svg = document.querySelector('#qr-code-container svg');
                      if (svg) {
                        const svgData = new XMLSerializer().serializeToString(svg);
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        const img = new Image();
                        img.onload = () => {
                          canvas.width = img.width;
                          canvas.height = img.height;
                          ctx.fillStyle = '#ffffff';
                          ctx.fillRect(0, 0, canvas.width, canvas.height);
                          ctx.drawImage(img, 0, 0);
                          const pngFile = canvas.toDataURL('image/png');
                          const downloadLink = document.createElement('a');
                          downloadLink.download = `qr-${showQRModal.slug}.png`;
                          downloadLink.href = pngFile;
                          downloadLink.click();
                          toast.success("QR Code downloaded!");
                        };
                        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
                      }
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
                    data-testid="download-qr-btn"
                  >
                    <Download className="w-4 h-4" />
                    Download PNG
                  </button>
                </div>

                {/* Print Tips */}
                <div className="mt-6 p-4 bg-zinc-800/30 rounded-xl w-full">
                  <div className="flex items-start gap-3">
                    <Printer className="w-5 h-5 text-zinc-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium mb-1">Print Tips</p>
                      <p className="text-xs text-zinc-500">
                        Use this QR code on door hangers, business cards, flyers, and yard signs. 
                        Homeowners can scan it with their phone to get an instant estimate.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Setup Modal */}
      <AnimatePresence>
        {showQuickSetupModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowQuickSetupModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-lg w-full"
              onClick={(e) => e.stopPropagation()}
              data-testid="quick-setup-modal"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <h2 className="font-heading text-xl font-bold">Quick Setup</h2>
                    <p className="text-sm text-zinc-500">Create links for all salespeople</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowQuickSetupModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {/* What this does */}
                <div className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-xl">
                  <p className="text-sm text-zinc-300">
                    This will create a <strong>personal estimator link</strong> for each salesperson on your team. 
                    Each link will route leads directly to that rep — perfect for business cards and door hangers!
                  </p>
                </div>

                {/* Reps Preview */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Will create links for:</label>
                  <div className="flex flex-wrap gap-2">
                    {salesReps.filter(r => r.role !== 'admin').map(rep => (
                      <div key={rep.id} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white text-xs font-bold">
                          {rep.name.charAt(0)}
                        </div>
                        <span className="text-sm">{rep.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Source Selection */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Default Marketing Source</label>
                  <select
                    value={quickSetupForm.source}
                    onChange={(e) => setQuickSetupForm({ ...quickSetupForm, source: e.target.value })}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-purple-500 focus:outline-none"
                  >
                    {SOURCE_OPTIONS.map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                {/* Calendar Link Template */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Calendar Link Template (Optional)</label>
                  <input
                    type="text"
                    value={quickSetupForm.calendar_link_template}
                    onChange={(e) => setQuickSetupForm({ ...quickSetupForm, calendar_link_template: e.target.value })}
                    placeholder="https://calendly.com/firestone-{rep_slug}"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-purple-500 focus:outline-none"
                  />
                  <p className="text-xs text-zinc-600 mt-1">
                    Use <code className="text-purple-400">{"{rep_slug}"}</code> for rep name (e.g., jake-justice)
                  </p>
                </div>

                {/* Include Company Link */}
                <div className="flex items-center justify-between p-3 bg-zinc-800/50 rounded-xl">
                  <div>
                    <span className="text-sm font-medium">Also create Company link</span>
                    <p className="text-xs text-zinc-500">Round-robin link that rotates through all reps</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuickSetupForm({ ...quickSetupForm, include_company_link: !quickSetupForm.include_company_link })}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      quickSetupForm.include_company_link ? 'bg-purple-500' : 'bg-zinc-700'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white rounded-full transition-transform ${
                      quickSetupForm.include_company_link ? 'translate-x-6' : 'translate-x-0.5'
                    }`} />
                  </button>
                </div>
              </div>

              <div className="p-6 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  onClick={() => setShowQuickSetupModal(false)}
                  className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleQuickSetup}
                  disabled={quickSetupLoading}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-medium disabled:opacity-50"
                  data-testid="run-quick-setup-btn"
                >
                  {quickSetupLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      Create All Links
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default QuickQuotePage;
