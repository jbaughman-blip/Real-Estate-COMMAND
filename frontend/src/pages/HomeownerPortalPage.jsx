import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Home, CheckCircle2, Circle, Truck, Calendar, Users, Camera,
  FileText, CreditCard, Clock, MapPin, Phone, Mail, ChevronRight,
  AlertCircle, RefreshCw, Download, ExternalLink, Star, Shield,
  Package, Hammer, ClipboardCheck, PartyPopper
} from "lucide-react";
import { toast, Toaster } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

// Helper to get token from URL path (since we're not using React Router)
const getTokenFromPath = () => {
  const path = window.location.pathname;
  if (path.startsWith('/homeowner-portal/')) {
    return path.replace('/homeowner-portal/', '');
  }
  return null;
};

// Helper to get query params
const getQueryParam = (param) => {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get(param);
};

// Stage icons mapping
const STAGE_ICONS = {
  contract_signed: FileText,
  materials_ordered: Package,
  materials_delivered: Truck,
  crew_scheduled: Calendar,
  in_progress: Hammer,
  final_inspection: ClipboardCheck,
  complete: PartyPopper
};

// Progress Stage Component
const ProgressStage = ({ stage, index, currentIndex, isLast }) => {
  const isComplete = index < currentIndex;
  const isCurrent = index === currentIndex;
  const Icon = STAGE_ICONS[stage.key] || Circle;
  
  return (
    <div className="flex items-center">
      <div className="flex flex-col items-center">
        <motion.div
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
            isComplete 
              ? "bg-green-500 text-white" 
              : isCurrent 
                ? "bg-firestone-orange text-white ring-4 ring-firestone-orange/30" 
                : "bg-zinc-800 text-zinc-500"
          }`}
        >
          {isComplete ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <Icon className="w-5 h-5" />
          )}
        </motion.div>
        <span className={`text-xs mt-2 text-center max-w-[80px] ${
          isCurrent ? "text-firestone-orange font-medium" : isComplete ? "text-green-400" : "text-zinc-500"
        }`}>
          {stage.label}
        </span>
      </div>
      {!isLast && (
        <div className={`w-8 h-0.5 mx-1 mt-[-20px] ${
          isComplete ? "bg-green-500" : "bg-zinc-700"
        }`} />
      )}
    </div>
  );
};

// Photo Gallery Component
const PhotoGallery = ({ photos }) => {
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  
  if (!photos || photos.length === 0) {
    return (
      <div className="text-center py-8 text-zinc-500">
        <Camera className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>No photos uploaded yet</p>
        <p className="text-xs mt-1">Photos will appear here as work progresses</p>
      </div>
    );
  }
  
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {photos.slice(0, 9).map((photo, idx) => (
          <motion.button
            key={idx}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setSelectedPhoto(photo)}
            className="aspect-square rounded-lg overflow-hidden bg-zinc-800 relative group"
          >
            <img 
              src={photo.url || photo.image_url} 
              alt={photo.caption || `Photo ${idx + 1}`}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <span className="text-xs text-white">View</span>
            </div>
          </motion.button>
        ))}
      </div>
      {photos.length > 9 && (
        <p className="text-center text-sm text-zinc-500 mt-3">
          +{photos.length - 9} more photos
        </p>
      )}
      
      {/* Photo Modal */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
            onClick={() => setSelectedPhoto(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="max-w-3xl w-full"
              onClick={e => e.stopPropagation()}
            >
              <img 
                src={selectedPhoto.url || selectedPhoto.image_url}
                alt={selectedPhoto.caption}
                className="w-full rounded-xl"
              />
              {selectedPhoto.caption && (
                <p className="text-white text-center mt-3">{selectedPhoto.caption}</p>
              )}
              {selectedPhoto.timestamp && (
                <p className="text-zinc-500 text-sm text-center mt-1">
                  {new Date(selectedPhoto.timestamp).toLocaleDateString()}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

// Document List Component
const DocumentList = ({ documents }) => {
  if (!documents || documents.length === 0) {
    return (
      <div className="text-center py-6 text-zinc-500">
        <FileText className="w-10 h-10 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No documents available</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-2">
      {documents.map((doc, idx) => (
        <a
          key={idx}
          href={doc.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors"
        >
          <div className="w-10 h-10 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
            <FileText className="w-5 h-5 text-firestone-orange" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{doc.name}</p>
            <p className="text-xs text-zinc-500">{doc.type || "Document"}</p>
          </div>
          <ExternalLink className="w-4 h-4 text-zinc-500" />
        </a>
      ))}
    </div>
  );
};

// Main Homeowner Portal Page
const HomeownerPortalPage = ({ tokenProp }) => {
  // Get token from prop or URL path
  const token = tokenProp || getTokenFromPath();
  const paymentParam = getQueryParam('payment');
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [portalData, setPortalData] = useState(null);
  const [creatingPayment, setCreatingPayment] = useState(false);
  
  // Check for payment success
  useEffect(() => {
    if (paymentParam === "success") {
      toast.success("Payment successful! Thank you.");
    }
  }, [paymentParam]);
  
  // Fetch portal data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get(`${API}/api/homeowner-portal/validate/${token}`);
        setPortalData(res.data);
      } catch (err) {
        setError(err.response?.data?.detail || "Unable to load portal");
      }
      setLoading(false);
    };
    
    if (token) {
      fetchData();
    }
  }, [token]);
  
  const handlePayNow = async () => {
    setCreatingPayment(true);
    try {
      const res = await axios.post(`${API}/api/homeowner-portal/payment/create-link/${token}`);
      window.location.href = res.data.payment_url;
    } catch (err) {
      toast.error(err.response?.data?.detail || "Unable to create payment link");
      setCreatingPayment(false);
    }
  };
  
  const refreshData = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/api/homeowner-portal/validate/${token}`);
      setPortalData(res.data);
      toast.success("Data refreshed");
    } catch (err) {
      toast.error("Failed to refresh");
    }
    setLoading(false);
  };
  
  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin mx-auto" />
          <p className="text-zinc-500 mt-4">Loading your project...</p>
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-red-500" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-zinc-400">{error}</p>
          <p className="text-sm text-zinc-500 mt-4">
            If you believe this is an error, please contact Firestone Roofing.
          </p>
        </div>
      </div>
    );
  }
  
  const { customer, job, crew, schedule, materials, photos, documents, payments, updates } = portalData;
  const progress = ((job.stage_index + 1) / job.total_stages) * 100;
  
  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      <Toaster position="top-center" richColors />
      
      {/* Header */}
      <header className="bg-zinc-900/80 backdrop-blur-lg border-b border-zinc-800 sticky top-0 z-40">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="logo-bordered inline-block">
            <img 
              src="/fr-logo.png" 
              alt="Firestone Roofing" 
              className="h-8 w-auto object-contain"
            />
          </div>
          <button
            onClick={refreshData}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <RefreshCw className="w-5 h-5 text-zinc-400" />
          </button>
        </div>
      </header>
      
      <main className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Welcome Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-br from-firestone-orange/20 to-amber-500/10 border border-firestone-orange/30 rounded-2xl p-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-firestone-orange/20 flex items-center justify-center flex-shrink-0">
              <Home className="w-6 h-6 text-firestone-orange" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-white">Hi, {customer.name.split(" ")[0]}!</h1>
              <p className="text-sm text-zinc-400 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3" />
                {customer.address}
              </p>
            </div>
          </div>
        </motion.div>
        
        {/* Progress Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-white">Project Progress</h2>
            <span className="text-sm text-firestone-orange font-medium">{Math.round(progress)}%</span>
          </div>
          
          {/* Progress Bar */}
          <div className="h-2 bg-zinc-800 rounded-full overflow-hidden mb-6">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className="h-full bg-gradient-to-r from-firestone-orange to-amber-500 rounded-full"
            />
          </div>
          
          {/* Current Stage Highlight */}
          <div className="bg-firestone-orange/10 border border-firestone-orange/30 rounded-xl p-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-firestone-orange flex items-center justify-center">
                {(() => {
                  const Icon = STAGE_ICONS[job.current_stage] || Circle;
                  return <Icon className="w-5 h-5 text-white" />;
                })()}
              </div>
              <div>
                <p className="text-xs text-firestone-orange uppercase tracking-wide">Current Status</p>
                <p className="font-semibold text-white">{job.stage_label}</p>
              </div>
            </div>
          </div>
          
          {/* Stage Timeline */}
          <div className="flex justify-between overflow-x-auto pb-2">
            {job.stages.map((stage, idx) => (
              <ProgressStage
                key={stage.key}
                stage={stage}
                index={idx}
                currentIndex={job.stage_index}
                isLast={idx === job.stages.length - 1}
              />
            ))}
          </div>
        </motion.div>
        
        {/* Crew & Schedule Card */}
        {(crew || schedule.arrival_date) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4"
          >
            <h2 className="font-semibold text-white mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-firestone-orange" />
              Crew & Schedule
            </h2>
            
            {crew && (
              <div className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-xl mb-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-white font-bold">
                  {crew.lead?.charAt(0) || "C"}
                </div>
                <div>
                  <p className="font-medium text-white">{crew.name}</p>
                  <p className="text-xs text-zinc-500">Lead: {crew.lead}</p>
                </div>
              </div>
            )}
            
            {schedule.arrival_date && (
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-zinc-800/50 rounded-xl">
                  <Calendar className="w-4 h-4 text-zinc-500 mb-1" />
                  <p className="text-xs text-zinc-500">Arrival Date</p>
                  <p className="font-medium text-white text-sm">
                    {new Date(schedule.arrival_date).toLocaleDateString()}
                  </p>
                </div>
                <div className="p-3 bg-zinc-800/50 rounded-xl">
                  <Clock className="w-4 h-4 text-zinc-500 mb-1" />
                  <p className="text-xs text-zinc-500">Time Window</p>
                  <p className="font-medium text-white text-sm">{schedule.arrival_window}</p>
                </div>
              </div>
            )}
          </motion.div>
        )}
        
        {/* Materials Status */}
        {materials.status !== "pending" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4"
          >
            <h2 className="font-semibold text-white mb-3 flex items-center gap-2">
              <Truck className="w-4 h-4 text-firestone-orange" />
              Materials
            </h2>
            
            <div className={`p-3 rounded-xl ${
              materials.status === "delivered" 
                ? "bg-green-500/10 border border-green-500/30" 
                : "bg-amber-500/10 border border-amber-500/30"
            }`}>
              <div className="flex items-center gap-2">
                {materials.status === "delivered" ? (
                  <CheckCircle2 className="w-5 h-5 text-green-500" />
                ) : (
                  <Truck className="w-5 h-5 text-amber-500" />
                )}
                <span className={`font-medium ${
                  materials.status === "delivered" ? "text-green-400" : "text-amber-400"
                }`}>
                  {materials.status === "delivered" ? "Materials Delivered" : "In Transit"}
                </span>
              </div>
              {materials.delivery_date && (
                <p className="text-sm text-zinc-400 mt-1 ml-7">
                  {materials.status === "delivered" ? "Delivered" : "Expected"}: {new Date(materials.delivery_date).toLocaleDateString()}
                </p>
              )}
            </div>
          </motion.div>
        )}
        
        {/* Photos Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4"
        >
          <h2 className="font-semibold text-white mb-3 flex items-center gap-2">
            <Camera className="w-4 h-4 text-firestone-orange" />
            Project Photos
            {photos.length > 0 && (
              <span className="text-xs bg-zinc-800 px-2 py-0.5 rounded-full text-zinc-400">
                {photos.length}
              </span>
            )}
          </h2>
          <PhotoGallery photos={photos} />
        </motion.div>
        
        {/* Documents Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4"
        >
          <h2 className="font-semibold text-white mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-firestone-orange" />
            Documents
          </h2>
          <DocumentList documents={documents} />
        </motion.div>
        
        {/* Payment Section - Sticky at bottom */}
        {payments.balance_due > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="fixed bottom-0 left-0 right-0 bg-zinc-900/95 backdrop-blur-lg border-t border-zinc-800 p-4"
          >
            <div className="max-w-lg mx-auto">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-xs text-zinc-500">Balance Due</p>
                  <p className="text-2xl font-bold text-white">${payments.balance_due.toLocaleString()}</p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handlePayNow}
                  disabled={creatingPayment}
                  className="px-6 py-3 bg-gradient-to-r from-firestone-orange to-amber-500 text-white font-semibold rounded-xl flex items-center gap-2 disabled:opacity-50"
                >
                  {creatingPayment ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5" />
                      Pay Now
                    </>
                  )}
                </motion.button>
              </div>
              
              <div className="flex items-center justify-center gap-2 text-xs text-zinc-500">
                <Shield className="w-3 h-3" />
                Secure payment powered by Stripe
              </div>
            </div>
          </motion.div>
        )}
        
        {/* Completed State */}
        {job.current_stage === "complete" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            className="bg-gradient-to-br from-green-500/20 to-emerald-500/10 border border-green-500/30 rounded-2xl p-6 text-center"
          >
            <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
              <PartyPopper className="w-8 h-8 text-green-500" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Project Complete!</h2>
            <p className="text-zinc-400 text-sm mb-4">
              Thank you for choosing Firestone Roofing. We hope you love your new roof!
            </p>
            <div className="flex items-center justify-center gap-1 text-amber-400">
              {[1, 2, 3, 4, 5].map(i => (
                <Star key={i} className="w-5 h-5 fill-current" />
              ))}
            </div>
            <p className="text-xs text-zinc-500 mt-2">Leave us a review!</p>
          </motion.div>
        )}
      </main>
      
      {/* Footer */}
      <footer className="text-center py-6 text-xs text-zinc-600 mt-8">
        <p>© {new Date().getFullYear()} Firestone Restorations</p>
        <p className="mt-1">Questions? Call us at (555) 123-4567</p>
      </footer>
    </div>
  );
};

export default HomeownerPortalPage;
