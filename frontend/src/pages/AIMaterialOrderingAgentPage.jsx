import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  Package, Settings, Activity, BarChart3, Wrench, ShoppingCart,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, Plus, FileText, Calculator, Truck, Building2,
  ClipboardCheck, AlertTriangle, DollarSign, Percent, ArrowRight,
  Eye, Send, Download, CheckSquare, Square, ChevronDown, ChevronUp, Clock
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AIMaterialOrderingAgentPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    auto_generate_po: false,
    require_manager_approval: true,
    approval_threshold: 5000,
    default_supplier: "abc_supply",
    waste_factors: {
      simple: 0,
      moderate: 5,
      complex: 7,
      extreme: 12
    },
    rounding_rule: "up",
    notification_email: "",
    auto_send_to_supplier: false
  });
  const [suppliers, setSuppliers] = useState([
    { id: "abc_supply", name: "ABC Supply", connected: true, method: "api", avgDelivery: "2-3 days" },
    { id: "srs", name: "SRS Distribution", connected: true, method: "email", avgDelivery: "1-2 days" },
    { id: "beacon", name: "Beacon Roofing", connected: false, method: "portal", avgDelivery: "2-4 days" }
  ]);
  const [productCatalog, setProductCatalog] = useState([
    { category: "Shingles", items: 24, configured: true },
    { category: "Underlayment", items: 8, configured: true },
    { category: "Flashing", items: 12, configured: true },
    { category: "Ventilation", items: 6, configured: true },
    { category: "Ridge & Hip", items: 10, configured: true },
    { category: "Fasteners", items: 15, configured: false },
    { category: "Accessories", items: 20, configured: false }
  ]);
  const [recentOrders, setRecentOrders] = useState([
    { id: "PO-2024-001", job: "Smith Residence", supplier: "ABC Supply", total: 4250, status: "delivered", date: "2024-02-20" },
    { id: "PO-2024-002", job: "Johnson Reroof", supplier: "SRS", total: 6800, status: "pending_approval", date: "2024-02-24" },
    { id: "PO-2024-003", job: "Williams Project", supplier: "ABC Supply", total: 3200, status: "ordered", date: "2024-02-25" }
  ]);
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPOBuilder, setShowPOBuilder] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/material-ordering/config`),
        axios.get(`${API}/api/ai-agents/material-ordering/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/material-ordering/analytics`)
      ]);
      if (configRes.data.config) setConfig(prev => ({ ...prev, ...configRes.data.config }));
      else if (configRes.data.enabled !== undefined) setConfig(prev => ({ ...prev, ...configRes.data }));
      setActivityLog(activityRes.data.logs || []);
      setAnalytics(analyticsRes.data || {});
    } catch (e) {
      console.error("Failed to fetch data:", e);
    }
    setLoading(false);
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      await axios.post(`${API}/api/ai-agents/material-ordering/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "suppliers", label: "Suppliers", icon: Truck },
    { id: "catalog", label: "Product Catalog", icon: Package },
    { id: "packages", label: "Package Mapping", icon: ClipboardCheck },
    { id: "orders", label: "Orders", icon: ShoppingCart },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-material-ordering-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
              <ShoppingCart className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Material Ordering Agent</h1>
              <p className="text-sm text-zinc-400">Automated PO generation from measurements & checklists</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              config.enabled ? "bg-green-500/20 text-green-400" : "bg-zinc-700 text-zinc-400"
            }`}>
              {config.enabled ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {config.enabled ? "Active" : "Inactive"}
            </div>
            
            <button
              onClick={() => {
                setConfig(prev => ({ ...prev, enabled: !prev.enabled }));
                saveConfig();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-cyan-500/20 text-cyan-400"
              }`}
            >
              {config.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {config.enabled ? "Disable" : "Enable"}
            </button>
            
            <button onClick={fetchData} className="p-2 hover:bg-zinc-800 rounded-lg">
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 py-3 border-b border-zinc-800">
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id ? "bg-cyan-500/20 text-cyan-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Setup Tab */}
        {activeTab === "setup" && (
          <div className="max-w-4xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">How It Works</h2>
                <p className="text-sm text-zinc-400">AI-powered material ordering workflow</p>
              </div>
            </div>

            {/* Workflow Steps */}
            <div className="grid md:grid-cols-4 gap-4">
              {[
                { step: 1, title: "Read Measurements", desc: "EagleView, Roofr, or manual reports", icon: FileText, color: "blue" },
                { step: 2, title: "Check Build List", desc: "Exclude unchecked scope items", icon: ClipboardCheck, color: "green" },
                { step: 3, title: "Calculate + Waste", desc: "Apply complexity-based waste factors", icon: Calculator, color: "amber" },
                { step: 4, title: "Generate PO", desc: "Send to supplier for delivery", icon: ShoppingCart, color: "cyan" }
              ].map(item => (
                <div key={item.step} className="relative">
                  <div className={`p-4 bg-${item.color}-500/10 border border-${item.color}-500/30 rounded-xl`}>
                    <div className={`w-8 h-8 rounded-full bg-${item.color}-500/20 flex items-center justify-center mb-3`}>
                      <span className={`text-${item.color}-400 font-bold`}>{item.step}</span>
                    </div>
                    <h3 className="font-medium mb-1">{item.title}</h3>
                    <p className="text-xs text-zinc-400">{item.desc}</p>
                  </div>
                  {item.step < 4 && (
                    <ArrowRight className="hidden md:block absolute top-1/2 -right-3 w-5 h-5 text-zinc-600 -translate-y-1/2" />
                  )}
                </div>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-medium mb-4">Quick Actions</h3>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => setShowPOBuilder(true)}
                  className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-lg font-medium hover:opacity-90"
                >
                  <Plus className="w-4 h-4" />
                  Generate New PO
                </button>
                <button
                  onClick={() => setActiveTab("suppliers")}
                  className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
                >
                  <Truck className="w-4 h-4" />
                  Configure Suppliers
                </button>
                <button
                  onClick={() => setActiveTab("catalog")}
                  className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
                >
                  <Package className="w-4 h-4" />
                  Product Catalog
                </button>
              </div>
            </div>

            {/* Status Overview */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <p className="text-2xl font-bold text-cyan-400">{suppliers.filter(s => s.connected).length}/{suppliers.length}</p>
                <p className="text-sm text-zinc-400">Suppliers Connected</p>
              </div>
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <p className="text-2xl font-bold text-green-400">{productCatalog.filter(c => c.configured).length}/{productCatalog.length}</p>
                <p className="text-sm text-zinc-400">Categories Configured</p>
              </div>
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <p className="text-2xl font-bold text-amber-400">{recentOrders.length}</p>
                <p className="text-sm text-zinc-400">Orders This Month</p>
              </div>
            </div>
          </div>
        )}

        {/* Suppliers Tab */}
        {activeTab === "suppliers" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Supplier Connections</h2>
              <button className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg text-sm font-medium">
                <Plus className="w-4 h-4" />
                Add Supplier
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {suppliers.map(supplier => (
                <div key={supplier.id} className={`p-4 rounded-xl border ${
                  supplier.connected ? "bg-green-500/5 border-green-500/30" : "bg-zinc-900/50 border-zinc-800"
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        supplier.connected ? "bg-green-500/20" : "bg-zinc-800"
                      }`}>
                        <Building2 className={`w-5 h-5 ${supplier.connected ? "text-green-400" : "text-zinc-500"}`} />
                      </div>
                      <div>
                        <h3 className="font-medium">{supplier.name}</h3>
                        <p className="text-xs text-zinc-400">{supplier.avgDelivery}</p>
                      </div>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs ${
                      supplier.connected ? "bg-green-500/20 text-green-400" : "bg-zinc-700 text-zinc-400"
                    }`}>
                      {supplier.connected ? "Connected" : "Not Connected"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-zinc-400">Method: {supplier.method.toUpperCase()}</span>
                    <button className="text-cyan-400 hover:underline">
                      {supplier.connected ? "Configure" : "Connect"}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Default Supplier Setting */}
            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-medium mb-3">Default Supplier</h3>
              <select
                value={config.default_supplier}
                onChange={(e) => setConfig(prev => ({ ...prev, default_supplier: e.target.value }))}
                className="w-full max-w-xs px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
              >
                {suppliers.filter(s => s.connected).map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Product Catalog Tab */}
        {activeTab === "catalog" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Product Catalog</h2>
              <button className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg text-sm font-medium">
                <Plus className="w-4 h-4" />
                Add Category
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-zinc-400 border-b border-zinc-800">
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 font-medium">Products</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {productCatalog.map((cat, idx) => (
                    <tr key={idx} className="hover:bg-zinc-900/50">
                      <td className="py-3 font-medium">{cat.category}</td>
                      <td className="py-3 text-zinc-400">{cat.items} items</td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          cat.configured ? "bg-green-500/20 text-green-400" : "bg-amber-500/20 text-amber-400"
                        }`}>
                          {cat.configured ? "Configured" : "Needs Setup"}
                        </span>
                      </td>
                      <td className="py-3">
                        <button className="text-cyan-400 hover:underline text-sm">Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Package Mapping Tab */}
        {activeTab === "packages" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Package to Product Mapping</h2>
                <p className="text-sm text-zinc-400">Map your Good/Better/Best packages to specific products</p>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {[
                { name: "Good", color: "zinc", products: 12, description: "Standard 3-tab shingles, basic underlayment" },
                { name: "Better", color: "blue", products: 15, description: "Architectural shingles, synthetic underlayment" },
                { name: "Best", color: "amber", products: 18, description: "Designer shingles, premium ice & water" }
              ].map(pkg => (
                <div key={pkg.name} className={`p-4 bg-${pkg.color}-500/10 border border-${pkg.color}-500/30 rounded-xl`}>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-lg">{pkg.name}</h3>
                    <span className="text-sm text-zinc-400">{pkg.products} products</span>
                  </div>
                  <p className="text-sm text-zinc-400 mb-4">{pkg.description}</p>
                  <button className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm">
                    Configure Products
                  </button>
                </div>
              ))}
            </div>

            {/* Sample Product Mapping */}
            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-medium mb-4">Sample Mapping: "Better" Package</h3>
              <div className="space-y-2 text-sm">
                {[
                  { category: "Shingles", product: "GAF Timberline HDZ - Charcoal" },
                  { category: "Underlayment", product: "GAF FeltBuster Synthetic" },
                  { category: "Ridge Cap", product: "GAF TimberTex Ridge Cap" },
                  { category: "Starter Strip", product: "GAF Pro-Start Starter" },
                  { category: "Ice & Water", product: "GAF WeatherWatch Mineral" }
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-zinc-800/50 rounded">
                    <span className="text-zinc-400">{item.category}</span>
                    <span>{item.product}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === "orders" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Purchase Orders</h2>
              <button
                onClick={() => setShowPOBuilder(true)}
                className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                New Order
              </button>
            </div>

            {/* Order Status Tabs */}
            <div className="flex gap-2 border-b border-zinc-800 pb-3">
              {["all", "draft", "scheduled", "sent", "delivered"].map(filter => (
                <button
                  key={filter}
                  className={`px-3 py-1.5 rounded-lg text-sm capitalize ${
                    filter === "all" 
                      ? "bg-cyan-500/20 text-cyan-400" 
                      : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {[
                { id: "PO-2024-001", job: "Smith Residence", supplier: "ABC Supply", total: 4250, status: "delivered", date: "2024-02-20", scheduled: null },
                { id: "PO-2024-002", job: "Johnson Reroof", supplier: "SRS", total: 6800, status: "draft", date: "2024-02-24", scheduled: null },
                { id: "PO-2024-003", job: "Williams Project", supplier: "ABC Supply", total: 3200, status: "scheduled", date: "2024-02-25", scheduled: "2024-02-26 08:00" },
                { id: "PO-2024-004", job: "Brown Repair", supplier: "Beacon", total: 1850, status: "sent", date: "2024-02-25", scheduled: null }
              ].map(order => (
                <div key={order.id} className="flex items-center gap-4 p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    order.status === "delivered" ? "bg-green-500/20" :
                    order.status === "draft" ? "bg-zinc-700" :
                    order.status === "scheduled" ? "bg-amber-500/20" :
                    "bg-blue-500/20"
                  }`}>
                    {order.status === "scheduled" ? (
                      <Clock className={`w-6 h-6 text-amber-400`} />
                    ) : (
                      <ShoppingCart className={`w-6 h-6 ${
                        order.status === "delivered" ? "text-green-400" :
                        order.status === "draft" ? "text-zinc-400" :
                        "text-blue-400"
                      }`} />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">{order.id}</h3>
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        order.status === "delivered" ? "bg-green-500/20 text-green-400" :
                        order.status === "draft" ? "bg-zinc-700 text-zinc-400" :
                        order.status === "scheduled" ? "bg-amber-500/20 text-amber-400" :
                        "bg-blue-500/20 text-blue-400"
                      }`}>
                        {order.status}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-400">{order.job} · {order.supplier}</p>
                    {order.scheduled && (
                      <p className="text-xs text-amber-400 mt-1">
                        <Clock className="w-3 h-3 inline mr-1" />
                        Scheduled: {order.scheduled}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">${order.total.toLocaleString()}</p>
                    <p className="text-xs text-zinc-400">{order.date}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="p-2 hover:bg-zinc-800 rounded-lg" title="View"><Eye className="w-4 h-4" /></button>
                    <button className="p-2 hover:bg-zinc-800 rounded-lg" title="Download"><Download className="w-4 h-4" /></button>
                    {order.status === "draft" && (
                      <button 
                        onClick={() => toast.success("PO sent to supplier!")}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500 hover:bg-cyan-600 rounded-lg text-sm font-medium"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send Now
                      </button>
                    )}
                    {order.status === "scheduled" && (
                      <button 
                        onClick={() => toast.info("Schedule cancelled")}
                        className="px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-sm"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Ordering Settings</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg text-sm font-medium text-white">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            {/* Waste Factors */}
            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-medium mb-4 flex items-center gap-2">
                <Percent className="w-5 h-5 text-cyan-400" />
                Waste Factors by Roof Complexity
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {Object.entries(config.waste_factors).map(([key, value]) => (
                  <div key={key}>
                    <label className="block text-sm text-zinc-400 mb-1 capitalize">{key}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={value}
                        onChange={(e) => setConfig(prev => ({
                          ...prev,
                          waste_factors: { ...prev.waste_factors, [key]: parseInt(e.target.value) || 0 }
                        }))}
                        min={0}
                        max={30}
                        className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-center"
                      />
                      <span className="text-zinc-400">%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Approval Settings */}
            <div className="space-y-4">
              <ToggleField
                label="Require Manager Approval"
                description="Orders above threshold need manager sign-off"
                checked={config.require_manager_approval}
                onChange={(v) => setConfig(prev => ({ ...prev, require_manager_approval: v }))}
              />
              
              {config.require_manager_approval && (
                <div>
                  <label className="block text-sm font-medium mb-2">Approval Threshold ($)</label>
                  <input
                    type="number"
                    value={config.approval_threshold}
                    onChange={(e) => setConfig(prev => ({ ...prev, approval_threshold: parseInt(e.target.value) || 0 }))}
                    className="w-full max-w-xs px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                  />
                  <p className="text-xs text-zinc-500 mt-1">Orders above this amount require approval</p>
                </div>
              )}

              <ToggleField
                label="Auto-Generate PO"
                description="Automatically create PO when job is approved"
                checked={config.auto_generate_po}
                onChange={(v) => setConfig(prev => ({ ...prev, auto_generate_po: v }))}
              />

              <ToggleField
                label="Auto-Send to Supplier"
                description="Automatically send approved POs to supplier"
                checked={config.auto_send_to_supplier}
                onChange={(v) => setConfig(prev => ({ ...prev, auto_send_to_supplier: v }))}
              />
            </div>

            {/* Rounding Rule */}
            <div>
              <label className="block text-sm font-medium mb-2">Quantity Rounding</label>
              <select
                value={config.rounding_rule}
                onChange={(e) => setConfig(prev => ({ ...prev, rounding_rule: e.target.value }))}
                className="w-full max-w-xs px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
              >
                <option value="up">Round Up (Recommended)</option>
                <option value="nearest">Round to Nearest</option>
                <option value="down">Round Down</option>
              </select>
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Order Activity</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <ShoppingCart className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No order activity yet</p>
                <p className="text-sm mt-1">Generate a PO to see activity here</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-cyan-500/20">
                      <ShoppingCart className="w-5 h-5 text-cyan-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Order processed"}</p>
                      <p className="text-sm text-zinc-400">{log.details || ""}</p>
                    </div>
                    <span className="text-xs text-zinc-500 shrink-0">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString() : "Now"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Ordering Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MetricCard label="Total Spend (MTD)" value="$48,250" trend="up" />
              <MetricCard label="Avg Cost per Square" value="$185" trend="down" />
              <MetricCard label="Waste Accuracy" value="96.2%" trend="up" />
              <MetricCard label="Orders This Month" value="12" trend="up" />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Spend by Supplier</h3>
                <div className="space-y-3">
                  <OutcomeBar label="ABC Supply" value={55} amount="$26,537" color="cyan" />
                  <OutcomeBar label="SRS Distribution" value={30} amount="$14,475" color="blue" />
                  <OutcomeBar label="Beacon Roofing" value={15} amount="$7,238" color="purple" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Supplier Performance</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between p-2 bg-zinc-800/50 rounded">
                    <span>ABC Supply</span>
                    <div className="flex items-center gap-2">
                      <span className="text-green-400">98% On-Time</span>
                      <span className="text-zinc-400">·</span>
                      <span>2.1 day avg</span>
                    </div>
                  </div>
                  <div className="flex justify-between p-2 bg-zinc-800/50 rounded">
                    <span>SRS Distribution</span>
                    <div className="flex items-center gap-2">
                      <span className="text-green-400">95% On-Time</span>
                      <span className="text-zinc-400">·</span>
                      <span>1.8 day avg</span>
                    </div>
                  </div>
                  <div className="flex justify-between p-2 bg-zinc-800/50 rounded">
                    <span>Beacon Roofing</span>
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400">88% On-Time</span>
                      <span className="text-zinc-400">·</span>
                      <span>3.2 day avg</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-semibold mb-4">Waste Accuracy Over Time</h3>
              <p className="text-sm text-zinc-400 mb-4">Comparing estimated vs actual material usage</p>
              <div className="grid grid-cols-4 gap-4 text-center">
                {["Week 1", "Week 2", "Week 3", "Week 4"].map((week, idx) => (
                  <div key={week} className="p-3 bg-zinc-800/50 rounded-lg">
                    <p className="text-lg font-bold text-green-400">{94 + idx}%</p>
                    <p className="text-xs text-zinc-400">{week}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PO Builder Modal */}
      {showPOBuilder && (
        <POBuilderModal onClose={() => setShowPOBuilder(false)} suppliers={suppliers} config={config} />
      )}
    </div>
  );
};

// PO Builder Modal Component
const POBuilderModal = ({ onClose, suppliers, config }) => {
  const [step, setStep] = useState(1);
  const [selectedJob, setSelectedJob] = useState(null);
  const [measurements, setMeasurements] = useState(null);
  const [preselectedJobData, setPreselectedJobData] = useState(null);
  const [checklist, setChecklist] = useState([
    { id: 1, item: "Remove existing shingles", checked: true, affects: "labor" },
    { id: 2, item: "Install synthetic underlayment", checked: true, affects: "Underlayment" },
    { id: 3, item: "Install ice & water shield at eaves", checked: true, affects: "Ice & Water" },
    { id: 4, item: "Install drip edge", checked: true, affects: "Flashing" },
    { id: 5, item: "Install new shingles", checked: true, affects: "Shingles" },
    { id: 6, item: "Install ridge vent", checked: false, affects: "Ventilation" },
    { id: 7, item: "Replace pipe boots", checked: true, affects: "Flashing" }
  ]);
  const [lineItems, setLineItems] = useState([]);
  const [complexity, setComplexity] = useState("moderate");
  const [sendOption, setSendOption] = useState("manual");
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("08:00");
  const [selectedSupplier, setSelectedSupplier] = useState(config.default_supplier || "abc_supply");
  const [deliveryNotes, setDeliveryNotes] = useState("");

  // Check for preselected job data from Job Card
  useEffect(() => {
    const storedData = sessionStorage.getItem('poBuilderJobData');
    if (storedData) {
      try {
        const jobData = JSON.parse(storedData);
        setPreselectedJobData(jobData);
        // Auto-select the job
        setSelectedJob({
          id: jobData.jobId,
          name: jobData.jobName,
          address: jobData.address,
          package: jobData.package
        });
        // Use the measurements if available
        if (jobData.measurements) {
          setMeasurements(jobData.measurements);
        }
        // Clear the stored data
        sessionStorage.removeItem('poBuilderJobData');
        // Skip to step 2 if job is preselected
        setStep(2);
      } catch (e) {
        console.error("Failed to parse job data:", e);
      }
    }
  }, []);
  
  // Default measurements (used if no job measurements available)
  const getActiveMeasurements = () => {
    if (measurements) {
      return {
        total_squares: parseFloat(measurements.total_squares) || 28.5,
        ridge_lf: parseFloat(measurements.ridge_lf) || 45,
        valley_lf: parseFloat(measurements.valley_lf) || 32,
        eave_lf: parseFloat(measurements.eave_lf) || 180,
        hip_lf: parseFloat(measurements.hip_lf) || 28,
        drip_lf: parseFloat(measurements.drip_edge_lf || measurements.rake_lf) || 210,
        pipes: parseInt(measurements.pipes) || 4,
        pitch: measurements.pitch || "6/12"
      };
    }
    // Fallback mock data
    return {
      total_squares: 28.5,
      ridge_lf: 45,
      valley_lf: 32,
      eave_lf: 180,
      hip_lf: 28,
      drip_lf: 210,
      pipes: 4,
      pitch: "6/12"
    };
  };

  const generateLineItems = () => {
    const activeMeasurements = getActiveMeasurements();
    const wasteMultiplier = 1 + (config.waste_factors[complexity] || 5) / 100;
    const items = [];
    
    // Only add items for checked checklist items
    const checkedAffects = checklist.filter(c => c.checked).map(c => c.affects);
    
    if (checkedAffects.includes("Shingles")) {
      items.push({
        code: "SHG-HDZ",
        description: "GAF Timberline HDZ Shingles",
        quantity: Math.ceil(activeMeasurements.total_squares * wasteMultiplier),
        unit: "SQ",
        price: 145,
        total: Math.ceil(activeMeasurements.total_squares * wasteMultiplier) * 145
      });
    }
    
    if (checkedAffects.includes("Underlayment")) {
      items.push({
        code: "UND-SYN",
        description: "Synthetic Underlayment",
        quantity: Math.ceil(activeMeasurements.total_squares * wasteMultiplier),
        unit: "SQ",
        price: 45,
        total: Math.ceil(activeMeasurements.total_squares * wasteMultiplier) * 45
      });
    }
    
    if (checkedAffects.includes("Ice & Water")) {
      items.push({
        code: "ICE-WS",
        description: "Ice & Water Shield",
        quantity: Math.ceil((activeMeasurements.eave_lf / 36) * wasteMultiplier),
        unit: "Roll",
        price: 125,
        total: Math.ceil((activeMeasurements.eave_lf / 36) * wasteMultiplier) * 125
      });
    }
    
    if (checkedAffects.includes("Flashing")) {
      items.push({
        code: "DRP-ALU",
        description: "Aluminum Drip Edge",
        quantity: Math.ceil(activeMeasurements.drip_lf / 10),
        unit: "10' pc",
        price: 12,
        total: Math.ceil(activeMeasurements.drip_lf / 10) * 12
      });
      items.push({
        code: "PIP-BOOT",
        description: "Pipe Boot Flashing",
        quantity: activeMeasurements.pipes,
        unit: "EA",
        price: 35,
        total: activeMeasurements.pipes * 35
      });
    }
    
    if (checkedAffects.includes("Ventilation")) {
      items.push({
        code: "RDG-VNT",
        description: "Ridge Vent",
        quantity: Math.ceil(activeMeasurements.ridge_lf / 4),
        unit: "4' pc",
        price: 28,
        total: Math.ceil(activeMeasurements.ridge_lf / 4) * 28
      });
    }
    
    // Ridge cap for all jobs
    items.push({
      code: "RDG-CAP",
      description: "Ridge Cap Shingles",
      quantity: Math.ceil((activeMeasurements.ridge_lf + activeMeasurements.hip_lf) / 25),
      unit: "Bundle",
      price: 65,
      total: Math.ceil((activeMeasurements.ridge_lf + activeMeasurements.hip_lf) / 25) * 65
    });
    
    // Starter strip
    items.push({
      code: "STR-STRIP",
      description: "Starter Strip",
      quantity: Math.ceil(activeMeasurements.eave_lf / 100),
      unit: "Bundle",
      price: 45,
      total: Math.ceil(activeMeasurements.eave_lf / 100) * 45
    });
    
    // Nails
    items.push({
      code: "NAIL-1.25",
      description: "1.25\" Roofing Nails",
      quantity: Math.ceil(activeMeasurements.total_squares / 3),
      unit: "Box",
      price: 48,
      total: Math.ceil(activeMeasurements.total_squares / 3) * 48
    });
    
    setLineItems(items);
  };

  const grandTotal = lineItems.reduce((sum, item) => sum + item.total, 0);
  const activeMeasurements = getActiveMeasurements();

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-zinc-900 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-lg">Generate Purchase Order</h2>
            <p className="text-sm text-zinc-400">Step {step} of 4</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg">
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[70vh]">
          {/* Step 1: Select Job */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="font-medium">Select Job</h3>
              <div className="space-y-2">
                {[
                  { id: 1, name: "Smith Residence", address: "123 Main St", package: "Better" },
                  { id: 2, name: "Johnson Reroof", address: "456 Oak Ave", package: "Best" },
                  { id: 3, name: "Williams Project", address: "789 Pine Rd", package: "Good" }
                ].map(job => (
                  <button
                    key={job.id}
                    onClick={() => {
                      setSelectedJob(job);
                      setMeasurements(mockMeasurements);
                    }}
                    className={`w-full p-4 rounded-xl border text-left transition-colors ${
                      selectedJob?.id === job.id
                        ? "bg-cyan-500/10 border-cyan-500/50"
                        : "bg-zinc-800/50 border-zinc-700 hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{job.name}</p>
                        <p className="text-sm text-zinc-400">{job.address}</p>
                      </div>
                      <span className="px-2 py-1 bg-zinc-700 rounded text-xs">{job.package}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 2: Review Measurements */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Measurements</h3>
                {measurements ? (
                  <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    From Job Data
                  </span>
                ) : (
                  <span className="px-2 py-1 bg-amber-500/20 text-amber-400 rounded text-xs flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Using Estimates
                  </span>
                )}
              </div>

              {/* Measurement source indicator */}
              {preselectedJobData && (
                <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg">
                  <p className="text-sm text-cyan-400">
                    Generating PO for: <strong>{preselectedJobData.jobName}</strong>
                    {preselectedJobData.address && <span className="text-zinc-400"> · {preselectedJobData.address}</span>}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.total_squares}</p>
                  <p className="text-xs text-zinc-400">Total Squares</p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.ridge_lf}</p>
                  <p className="text-xs text-zinc-400">Ridge LF</p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.valley_lf}</p>
                  <p className="text-xs text-zinc-400">Valley LF</p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.eave_lf}</p>
                  <p className="text-xs text-zinc-400">Eave LF</p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.hip_lf}</p>
                  <p className="text-xs text-zinc-400">Hip LF</p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.drip_lf}</p>
                  <p className="text-xs text-zinc-400">Drip Edge LF</p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.pipes}</p>
                  <p className="text-xs text-zinc-400">Pipe Penetrations</p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-lg">
                  <p className="text-2xl font-bold text-cyan-400">{activeMeasurements.pitch}</p>
                  <p className="text-xs text-zinc-400">Roof Pitch</p>
                </div>
              </div>
              
              <div className="mt-4">
                <label className="block text-sm font-medium mb-2">Roof Complexity</label>
                <select
                  value={complexity}
                  onChange={(e) => setComplexity(e.target.value)}
                  className="w-full max-w-xs px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg"
                >
                  <option value="simple">Simple (+{config.waste_factors.simple}% waste)</option>
                  <option value="moderate">Moderate (+{config.waste_factors.moderate}% waste)</option>
                  <option value="complex">Complex (+{config.waste_factors.complex}% waste)</option>
                  <option value="extreme">Extreme (+{config.waste_factors.extreme}% waste)</option>
                </select>
              </div>
            </div>
          )}

          {/* Step 3: Review Build Checklist */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Build Checklist</h3>
                <p className="text-sm text-zinc-400">Unchecked items excluded from PO</p>
              </div>
              <div className="space-y-2">
                {checklist.map(item => (
                  <button
                    key={item.id}
                    onClick={() => setChecklist(prev => prev.map(c => 
                      c.id === item.id ? { ...c, checked: !c.checked } : c
                    ))}
                    className={`w-full p-3 rounded-lg border text-left flex items-center gap-3 transition-colors ${
                      item.checked
                        ? "bg-green-500/10 border-green-500/30"
                        : "bg-zinc-800/30 border-zinc-700 opacity-60"
                    }`}
                  >
                    {item.checked ? (
                      <CheckSquare className="w-5 h-5 text-green-400" />
                    ) : (
                      <Square className="w-5 h-5 text-zinc-500" />
                    )}
                    <span className={item.checked ? "" : "line-through"}>{item.item}</span>
                    <span className="ml-auto text-xs text-zinc-500">{item.affects}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={generateLineItems}
                className="w-full py-3 bg-cyan-500 hover:bg-cyan-600 rounded-lg font-medium mt-4"
              >
                Calculate Materials
              </button>
            </div>
          )}

          {/* Step 4: Review & Submit PO */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Purchase Order Preview</h3>
                <span className="text-2xl font-bold text-green-400">${grandTotal.toLocaleString()}</span>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-zinc-400 border-b border-zinc-800">
                      <th className="pb-2">Code</th>
                      <th className="pb-2">Description</th>
                      <th className="pb-2 text-right">Qty</th>
                      <th className="pb-2">Unit</th>
                      <th className="pb-2 text-right">Price</th>
                      <th className="pb-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {lineItems.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 font-mono text-xs text-zinc-500">{item.code}</td>
                        <td className="py-2">{item.description}</td>
                        <td className="py-2 text-right">{item.quantity}</td>
                        <td className="py-2 text-zinc-400">{item.unit}</td>
                        <td className="py-2 text-right">${item.price}</td>
                        <td className="py-2 text-right font-medium">${item.total.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-zinc-700">
                      <td colSpan={5} className="py-3 text-right font-medium">Grand Total:</td>
                      <td className="py-3 text-right text-lg font-bold text-green-400">${grandTotal.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Supplier Selection */}
              <div className="p-4 bg-zinc-800/50 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Supplier</p>
                    <p className="text-sm text-zinc-400">Select where to send this PO</p>
                  </div>
                  <select
                    value={selectedSupplier}
                    onChange={(e) => setSelectedSupplier(e.target.value)}
                    className="px-3 py-2 bg-zinc-700 border border-zinc-600 rounded-lg text-sm"
                  >
                    {suppliers.filter(s => s.connected).map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                
                {grandTotal > config.approval_threshold && config.require_manager_approval && (
                  <div className="flex items-center gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                    <AlertTriangle className="w-5 h-5 text-amber-400" />
                    <span className="text-sm text-amber-400">
                      Requires manager approval (order over ${config.approval_threshold.toLocaleString()})
                    </span>
                  </div>
                )}
              </div>

              {/* Send Options */}
              <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h4 className="font-medium mb-3">Send Options</h4>
                <div className="space-y-3">
                  {/* Send Method */}
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSendOption("manual")}
                      className={`flex-1 p-3 rounded-lg border text-sm text-left ${
                        sendOption === "manual"
                          ? "bg-cyan-500/10 border-cyan-500/50 text-cyan-400"
                          : "bg-zinc-800/50 border-zinc-700 text-zinc-400"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`w-4 h-4 rounded-full border-2 ${sendOption === "manual" ? "border-cyan-400 bg-cyan-400" : "border-zinc-500"}`} />
                        <span className="font-medium">Save as Draft</span>
                      </div>
                      <p className="text-xs mt-1 ml-6 opacity-70">Review and send manually later</p>
                    </button>
                    
                    <button
                      onClick={() => setSendOption("schedule")}
                      className={`flex-1 p-3 rounded-lg border text-sm text-left ${
                        sendOption === "schedule"
                          ? "bg-cyan-500/10 border-cyan-500/50 text-cyan-400"
                          : "bg-zinc-800/50 border-zinc-700 text-zinc-400"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`w-4 h-4 rounded-full border-2 ${sendOption === "schedule" ? "border-cyan-400 bg-cyan-400" : "border-zinc-500"}`} />
                        <span className="font-medium">Schedule Send</span>
                      </div>
                      <p className="text-xs mt-1 ml-6 opacity-70">Pick a date and time to send</p>
                    </button>
                  </div>

                  {/* Schedule Options */}
                  {sendOption === "schedule" && (
                    <div className="p-3 bg-zinc-800/50 rounded-lg space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1">Send Date</label>
                          <input
                            type="date"
                            value={scheduleDate}
                            onChange={(e) => setScheduleDate(e.target.value)}
                            min={new Date().toISOString().split('T')[0]}
                            className="w-full px-3 py-2 bg-zinc-700 border border-zinc-600 rounded-lg text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1">Send Time</label>
                          <input
                            type="time"
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                            className="w-full px-3 py-2 bg-zinc-700 border border-zinc-600 rounded-lg text-sm"
                          />
                        </div>
                      </div>
                      <p className="text-xs text-zinc-500">
                        PO will be automatically sent to {suppliers.find(s => s.id === selectedSupplier)?.name} at the scheduled time
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Delivery Notes */}
              <div>
                <label className="block text-sm font-medium mb-2">Delivery Notes (Optional)</label>
                <textarea
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Add special instructions, delivery location, contact info..."
                  rows={2}
                  className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-sm resize-none"
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-zinc-800 flex items-center justify-between">
          <button
            onClick={() => setStep(Math.max(1, step - 1))}
            disabled={step === 1}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg disabled:opacity-50"
          >
            Back
          </button>
          
          {step < 4 ? (
            <button
              onClick={() => {
                if (step === 3 && lineItems.length === 0) {
                  generateLineItems();
                }
                setStep(Math.min(4, step + 1));
              }}
              disabled={step === 1 && !selectedJob}
              className="px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg disabled:opacity-50"
            >
              Next
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {sendOption === "manual" ? (
                <button
                  onClick={() => {
                    toast.success("PO saved as draft! You can send it manually from the Orders tab.");
                    onClose();
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-600 rounded-lg"
                >
                  <Save className="w-4 h-4" />
                  Save Draft
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (!scheduleDate) {
                      toast.error("Please select a send date");
                      return;
                    }
                    toast.success(`PO scheduled for ${scheduleDate} at ${scheduleTime}`);
                    onClose();
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 rounded-lg"
                >
                  <Clock className="w-4 h-4" />
                  Schedule PO
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ToggleField = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
    <div>
      <p className="font-medium">{label}</p>
      <p className="text-sm text-zinc-400">{description}</p>
    </div>
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-cyan-500" : "bg-zinc-700"}`}>
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-6" : "translate-x-0.5"}`} />
    </button>
  </div>
);

const MetricCard = ({ label, value, trend }) => (
  <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
    <p className="text-2xl font-bold">{value}</p>
    <p className="text-xs text-zinc-400">{label}</p>
    <span className={`text-xs ${trend === "up" ? "text-green-400" : trend === "down" ? "text-green-400" : "text-zinc-500"}`}>
      {trend === "up" ? "↑ Increasing" : trend === "down" ? "↓ Improving" : ""}
    </span>
  </div>
);

const OutcomeBar = ({ label, value, amount, color }) => {
  const colors = { cyan: "bg-cyan-500", blue: "bg-blue-500", purple: "bg-purple-500" };
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-zinc-400">{amount}</span>
      </div>
      <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
        <div className={`h-full ${colors[color]} rounded-full`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
};

export default AIMaterialOrderingAgentPage;
