import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone, RefreshCw, User, Clock, AlertCircle,
  CheckCircle, X, MessageCircle, Bell
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const LeadCarouselCard = ({ currentUser, onLeadContacted }) => {
  const [loading, setLoading] = useState(true);
  const [carouselData, setCarouselData] = useState(null);
  const [currentLead, setCurrentLead] = useState(null);
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [contactingLead, setContactingLead] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(null);

  useEffect(() => {
    if (currentUser?.id) {
      fetchCarouselStatus();
      fetchPendingLead();
    }
  }, [currentUser]);

  // Timer for 1-hour deadline
  useEffect(() => {
    if (!currentLead?.assigned_at) return;

    const interval = setInterval(() => {
      const assignedAt = new Date(currentLead.assigned_at);
      const deadline = new Date(assignedAt.getTime() + 60 * 60 * 1000); // 1 hour
      const now = new Date();
      const remaining = deadline - now;

      if (remaining <= 0) {
        setTimeRemaining("OVERDUE");
      } else {
        const mins = Math.floor(remaining / 60000);
        const secs = Math.floor((remaining % 60000) / 1000);
        setTimeRemaining(`${mins}:${secs.toString().padStart(2, '0')}`);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [currentLead]);

  const fetchCarouselStatus = async () => {
    try {
      const res = await axios.get(`${API}/lead-carousel/config`);
      const data = res.data;
      
      // Find current user's position
      const salespeople = data.salespeople || [];
      const userIndex = salespeople.findIndex(s => s.rep_id === currentUser.id);
      const currentPointer = data.current_pointer || 0;
      
      setCarouselData({
        position: userIndex >= 0 ? userIndex + 1 : null,
        total_reps: salespeople.length,
        is_your_turn: userIndex === currentPointer,
        next_up: salespeople[currentPointer]?.name || "Unknown"
      });
    } catch (err) {
      console.error("Failed to fetch carousel:", err);
    }
    setLoading(false);
  };

  const fetchPendingLead = async () => {
    try {
      const res = await axios.get(`${API}/lead-carousel/assignments`, {
        params: {
          rep_id: currentUser.id,
          status: "pending",
          limit: 1
        }
      });
      
      if (res.data.assignments?.length > 0) {
        setCurrentLead(res.data.assignments[0]);
        setShowLeadModal(true);
      }
    } catch (err) {
      console.error("Failed to fetch pending lead:", err);
    }
  };

  const handleCallLead = async () => {
    if (!currentLead) return;

    // Open phone dialer
    const phoneNumber = currentLead.lead_phone?.replace(/\D/g, '');
    if (phoneNumber) {
      window.location.href = `tel:${phoneNumber}`;
    }

    // Mark as contacted
    setContactingLead(true);
    try {
      await axios.post(`${API}/lead-carousel/assignments/${currentLead.lead_id}/contact`, {
        contact_method: "call",
        notes: `Called from Lead Carousel at ${new Date().toLocaleTimeString()}`
      });

      toast.success("Call logged! First contact recorded.", {
        icon: "📞",
        duration: 4000
      });

      setShowLeadModal(false);
      setCurrentLead(null);
      fetchCarouselStatus();

      if (onLeadContacted) {
        onLeadContacted(currentLead);
      }
    } catch (err) {
      toast.error("Failed to log contact");
    }
    setContactingLead(false);
  };

  const handleTextLead = async () => {
    if (!currentLead) return;

    // Open SMS
    const phoneNumber = currentLead.lead_phone?.replace(/\D/g, '');
    if (phoneNumber) {
      window.location.href = `sms:${phoneNumber}`;
    }

    // Mark as contacted
    setContactingLead(true);
    try {
      await axios.post(`${API}/lead-carousel/assignments/${currentLead.lead_id}/contact`, {
        contact_method: "text",
        notes: `Texted from Lead Carousel at ${new Date().toLocaleTimeString()}`
      });

      toast.success("Text logged! First contact recorded.", {
        icon: "💬",
        duration: 4000
      });

      setShowLeadModal(false);
      setCurrentLead(null);
      fetchCarouselStatus();

      if (onLeadContacted) {
        onLeadContacted(currentLead);
      }
    } catch (err) {
      toast.error("Failed to log contact");
    }
    setContactingLead(false);
  };

  if (loading) return null;

  return (
    <>
      {/* Carousel Card */}
      <div className="bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:border-firestone-orange/50 hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all">
        <h2 className="font-semibold text-sm flex items-center gap-2 mb-3">
          <div className="w-6 h-6 rounded-lg bg-cyan-500/20 flex items-center justify-center">
            <RefreshCw className="w-3.5 h-3.5 text-cyan-500" />
          </div>
          Lead Carousel
        </h2>
        
        <div className="flex items-center justify-between gap-4">
          <div className="shrink-0">
            <p className="text-2xl font-bold text-white">
              #{carouselData?.position || "-"}
            </p>
            <p className="text-[10px] text-zinc-500">
              of {carouselData?.total_reps || 0} reps
            </p>
          </div>
          
          {carouselData?.is_your_turn ? (
            <div className="flex flex-col items-end gap-1">
              <div className="px-3 py-1.5 bg-firestone-orange/20 text-firestone-orange rounded-lg text-xs font-bold animate-pulse">
                YOUR TURN!
              </div>
              {currentLead && (
                <button
                  onClick={() => setShowLeadModal(true)}
                  className="text-xs text-firestone-orange hover:text-firestone-amber flex items-center gap-1"
                >
                  <Bell className="w-3 h-3" />
                  New Lead!
                </button>
              )}
            </div>
          ) : (
            <div className="text-right min-w-0">
              <p className="text-xs text-zinc-400 whitespace-nowrap">Next up:</p>
              <p className="text-sm text-zinc-100 truncate">{carouselData?.next_up || "—"}</p>
            </div>
          )}
        </div>
      </div>

      {/* Lead Notification Modal */}
      <AnimatePresence>
        {showLeadModal && currentLead && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
            onClick={() => setShowLeadModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 max-w-md w-full"
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-firestone-orange/20 flex items-center justify-center animate-pulse">
                    <Bell className="w-6 h-6 text-firestone-orange" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">New Lead Assigned!</h3>
                    <p className="text-xs text-zinc-400">Contact within 1 hour</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowLeadModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>

              {/* Timer */}
              <div className={`p-3 rounded-xl mb-4 ${
                timeRemaining === "OVERDUE" 
                  ? 'bg-red-500/20 border border-red-500/30' 
                  : 'bg-orange-500/10 border border-orange-500/30'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-zinc-300 flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Time to Contact:
                  </span>
                  <span className={`font-mono font-bold text-lg ${
                    timeRemaining === "OVERDUE" ? 'text-red-400' : 'text-orange-400'
                  }`}>
                    {timeRemaining || "--:--"}
                  </span>
                </div>
                {timeRemaining === "OVERDUE" && (
                  <p className="text-xs text-red-400 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    -2000 pts penalty applied!
                  </p>
                )}
              </div>

              {/* Lead Info */}
              <div className="bg-zinc-800/50 rounded-xl p-4 mb-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-firestone-orange/20 flex items-center justify-center">
                    <User className="w-5 h-5 text-firestone-orange" />
                  </div>
                  <div>
                    <p className="font-bold text-white">{currentLead.lead_name}</p>
                    <p className="text-xs text-zinc-400 capitalize">
                      Source: {currentLead.source}
                    </p>
                  </div>
                </div>
                
                {currentLead.lead_phone && (
                  <div className="flex items-center gap-2 text-zinc-300">
                    <Phone className="w-4 h-4 text-firestone-orange" />
                    <span>{currentLead.lead_phone}</span>
                  </div>
                )}
                
                {currentLead.notes && (
                  <p className="text-sm text-zinc-400 italic">
                    "{currentLead.notes}"
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleCallLead}
                  disabled={contactingLead || !currentLead.lead_phone}
                  className="flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-firestone-orange to-red-500 hover:from-firestone-orange hover:to-red-600 disabled:opacity-50 rounded-xl text-white font-bold transition-all shadow-lg shadow-firestone-orange/30"
                  data-testid="call-lead-btn"
                >
                  <Phone className="w-5 h-5" />
                  Call Now
                </button>
                <button
                  onClick={handleTextLead}
                  disabled={contactingLead || !currentLead.lead_phone}
                  className="flex items-center justify-center gap-2 py-4 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-50 rounded-xl text-white font-bold transition-all border border-zinc-600"
                  data-testid="text-lead-btn"
                >
                  <MessageCircle className="w-5 h-5" />
                  Text
                </button>
              </div>

              <p className="text-center text-xs text-zinc-500 mt-3">
                Contact logged automatically when you call or text
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default LeadCarouselCard;
