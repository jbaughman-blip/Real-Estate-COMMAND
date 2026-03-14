import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Ruler, MapPin, Clock, DollarSign, Download, RefreshCw,
  CheckCircle2, AlertCircle, Loader2, ExternalLink, Zap,
  Home, Layers, Triangle, ArrowRight
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

const RoofrMeasurements = ({ contact, onUpdate }) => {
  const [loading, setLoading] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [orders, setOrders] = useState([]);
  const [pricing, setPricing] = useState(null);
  const [selectedPriority, setSelectedPriority] = useState("standard");
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    fetchData();
  }, [contact?.id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ordersRes, pricingRes, statusRes] = await Promise.all([
        axios.get(`${API}/api/roofr/job/${contact?.id}/measurements`),
        axios.get(`${API}/api/roofr/pricing`),
        axios.get(`${API}/api/roofr/status`)
      ]);
      setOrders(ordersRes.data.orders || []);
      setPricing(pricingRes.data);
      setStatus(statusRes.data);
    } catch (err) {
      console.error("Failed to load RoofR data:", err);
    }
    setLoading(false);
  };

  const orderMeasurement = async () => {
    if (!contact?.address) {
      toast.error("Job address is required for measurements");
      return;
    }

    setOrdering(true);
    try {
      const res = await axios.post(`${API}/api/roofr/order`, {
        job_id: contact.id,
        address: contact.address,
        city: contact.city || "",
        state: contact.state || "OH",
        zip_code: contact.zip_code || "",
        roof_type: "residential",
        priority: selectedPriority,
        notes: `Job: ${contact.name}`
      });

      toast.success(`Measurement ordered! ${res.data.estimated_delivery}`);
      setShowOrderForm(false);
      fetchData();
      if (onUpdate) onUpdate();
    } catch (err) {
      toast.error("Failed to order measurement");
    }
    setOrdering(false);
  };

  const viewReport = async (orderId) => {
    try {
      const res = await axios.get(`${API}/api/roofr/report/${orderId}`);
      
      if (res.data.demo_mode) {
        toast.info("Demo mode - showing sample measurements");
      }
      
      // Could open in modal or new tab
      console.log("Report data:", res.data);
      toast.success("Report loaded - check console for data");
    } catch (err) {
      toast.error("Failed to load report");
    }
  };

  const getStatusBadge = (orderStatus) => {
    const statusConfig = {
      pending: { color: "bg-yellow-500/20 text-yellow-400", icon: Clock },
      processing: { color: "bg-blue-500/20 text-blue-400", icon: Loader2 },
      demo_processing: { color: "bg-purple-500/20 text-purple-400", icon: Zap },
      completed: { color: "bg-green-500/20 text-green-400", icon: CheckCircle2 },
      api_error: { color: "bg-red-500/20 text-red-400", icon: AlertCircle },
      connection_error: { color: "bg-red-500/20 text-red-400", icon: AlertCircle }
    };
    
    const config = statusConfig[orderStatus] || statusConfig.pending;
    const Icon = config.icon;
    
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
        <Icon className={`w-3 h-3 ${orderStatus === 'processing' ? 'animate-spin' : ''}`} />
        {orderStatus.replace(/_/g, " ")}
      </span>
    );
  };

  const latestOrder = orders[0];
  const hasCompletedOrder = orders.some(o => o.status === "completed" || o.status === "demo_processing");

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
            <Ruler className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-white">RoofR Measurements</h3>
            <p className="text-xs text-zinc-500">Pay-as-you-go aerial measurements</p>
          </div>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="p-2 text-zinc-400 hover:text-white transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Quick Stats if we have measurements */}
      {hasCompletedOrder && latestOrder?.measurements && (
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-zinc-800/50 rounded-lg p-3 text-center">
            <Layers className="w-5 h-5 text-cyan-400 mx-auto mb-1" />
            <p className="text-lg font-bold text-white">{latestOrder.measurements.total_squares || "—"}</p>
            <p className="text-xs text-zinc-500">Total SQ</p>
          </div>
          <div className="bg-zinc-800/50 rounded-lg p-3 text-center">
            <Triangle className="w-5 h-5 text-cyan-400 mx-auto mb-1" />
            <p className="text-lg font-bold text-white">{latestOrder.measurements.predominant_pitch || "—"}</p>
            <p className="text-xs text-zinc-500">Pitch</p>
          </div>
          <div className="bg-zinc-800/50 rounded-lg p-3 text-center">
            <Home className="w-5 h-5 text-cyan-400 mx-auto mb-1" />
            <p className="text-lg font-bold text-white">{latestOrder.measurements.facets || "—"}</p>
            <p className="text-xs text-zinc-500">Facets</p>
          </div>
        </div>
      )}

      {/* Order History */}
      {orders.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-zinc-500 font-medium">Recent Orders</p>
          {orders.slice(0, 3).map((order) => (
            <div key={order.id} className="bg-zinc-800/50 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-zinc-500" />
                  <span className="text-sm text-white truncate max-w-[200px]">{order.address}</span>
                </div>
                {getStatusBadge(order.status)}
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>{new Date(order.ordered_at).toLocaleDateString()}</span>
                <div className="flex items-center gap-2">
                  <span className="capitalize">{order.priority}</span>
                  <span>•</span>
                  <span>${order.cost?.toFixed(2)}</span>
                </div>
              </div>
              {(order.status === "completed" || order.status === "demo_processing") && (
                <button
                  onClick={() => viewReport(order.id)}
                  className="mt-2 w-full flex items-center justify-center gap-2 py-2 bg-cyan-500/20 text-cyan-400 rounded-lg text-sm hover:bg-cyan-500/30 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  View Report
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Order Button / Form */}
      <AnimatePresence>
        {showOrderForm ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-zinc-800/50 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-white">Order Measurement</h4>
                <button
                  onClick={() => setShowOrderForm(false)}
                  className="text-zinc-500 hover:text-white"
                >
                  ×
                </button>
              </div>

              {/* Address Preview */}
              <div className="bg-zinc-900/50 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="w-4 h-4 text-cyan-400" />
                  <span className="text-sm font-medium text-white">Property Address</span>
                </div>
                <p className="text-sm text-zinc-400">{contact?.address || "No address on file"}</p>
              </div>

              {/* Priority Selection */}
              <div className="space-y-2">
                <p className="text-sm font-medium text-zinc-400">Delivery Speed</p>
                <div className="grid grid-cols-3 gap-2">
                  {pricing?.tiers?.map((tier) => (
                    <button
                      key={tier.id}
                      onClick={() => setSelectedPriority(tier.id)}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        selectedPriority === tier.id
                          ? "border-cyan-500 bg-cyan-500/10"
                          : "border-zinc-700 hover:border-zinc-600"
                      }`}
                    >
                      <p className="font-bold text-white">${tier.price}</p>
                      <p className="text-xs text-zinc-400">{tier.name}</p>
                      <p className="text-xs text-cyan-400 mt-1">{tier.delivery}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Order Button */}
              <button
                onClick={orderMeasurement}
                disabled={ordering || !contact?.address}
                className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-lg font-medium disabled:opacity-50 hover:opacity-90 transition-opacity"
              >
                {ordering ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Ruler className="w-5 h-5" />
                    Order Measurement - ${pricing?.tiers?.find(t => t.id === selectedPriority)?.price || 15}
                  </>
                )}
              </button>

              {!status?.configured && (
                <p className="text-xs text-center text-yellow-400">
                  Demo mode - API key not configured
                </p>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setShowOrderForm(true)}
            className="w-full relative bg-gradient-to-br from-cyan-500 via-cyan-600 to-blue-700 rounded-xl p-4 shadow-lg shadow-cyan-500/20 overflow-hidden hover:shadow-xl hover:shadow-cyan-500/30 transition-all duration-300 group"
          >
            {/* Shine effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
            
            <div className="relative flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-inner">
                  <Ruler className="w-6 h-6 text-white" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-white">Order RoofR Measurement</p>
                  <p className="text-xs text-white/70">From $15 • 24-48hr delivery</p>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-white/70 group-hover:translate-x-1 transition-transform" />
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Features List */}
      {!hasCompletedOrder && (
        <div className="text-xs text-zinc-500 space-y-1">
          <p className="font-medium text-zinc-400">Included in every report:</p>
          <ul className="grid grid-cols-2 gap-1">
            <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-cyan-500" /> Total squares</li>
            <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-cyan-500" /> Pitch per facet</li>
            <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-cyan-500" /> Ridge/hip/valley</li>
            <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-cyan-500" /> Material calcs</li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default RoofrMeasurements;
