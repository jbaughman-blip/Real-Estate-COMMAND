import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Sun, Cloud, CloudRain, Calendar, DollarSign, Target,
  Bell, Quote, RefreshCw, Zap
} from "lucide-react";

const DailyBriefing = ({ currentUser, API, onClose }) => {
  const [briefing, setBriefing] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchBriefing = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/briefing/daily?rep_id=${currentUser.id}`);
      setBriefing(res.data);
    } catch (e) {
      console.error("Error fetching briefing:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchBriefing();
  }, [fetchBriefing]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  const getWeatherIcon = () => {
    if (!briefing?.weather) return <Cloud className="w-8 h-8" />;
    const desc = briefing.weather.description?.toLowerCase() || "";
    if (desc.includes("rain") || desc.includes("drizzle")) return <CloudRain className="w-8 h-8 text-blue-400" />;
    if (desc.includes("clear") || desc.includes("sunny")) return <Sun className="w-8 h-8 text-yellow-400" />;
    return <Cloud className="w-8 h-8 text-gray-400" />;
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg"
      >
        {/* Header */}
        <div className="text-center mb-6">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2 }}
            className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center"
          >
            <Sun className="w-10 h-10 text-white" />
          </motion.div>
          <h1 className="font-heading text-3xl font-bold">{briefing?.greeting}</h1>
          <p className="text-zinc-400 mt-1">{briefing?.date}</p>
        </div>

        {/* Weather Card */}
        {briefing?.weather && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="glass-card p-4 rounded-xl mb-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                {getWeatherIcon()}
                <div>
                  <p className="font-heading text-2xl font-bold">{briefing.weather.temperature}°F</p>
                  <p className="text-sm text-zinc-400">{briefing.weather.description}</p>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                briefing.weather.can_work 
                  ? "bg-firestone-orange/20 text-firestone-orange" 
                  : "bg-red-500/20 text-red-400"
              }`}>
                {briefing.weather.can_work ? "Good to work!" : "Check conditions"}
              </div>
            </div>
          </motion.div>
        )}

        {/* Stats Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="grid grid-cols-2 gap-4 mb-4"
        >
          <div className="glass-card p-4 rounded-xl text-center">
            <Calendar className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
            <p className="font-heading text-2xl font-bold">{briefing?.scheduled_jobs || 0}</p>
            <p className="text-xs text-zinc-500">Scheduled Jobs</p>
          </div>
          <div className="glass-card p-4 rounded-xl text-center">
            <DollarSign className="w-6 h-6 text-firestone-orange mx-auto mb-2" />
            <p className="font-heading text-2xl font-bold">${(briefing?.pending_commissions || 0).toLocaleString()}</p>
            <p className="text-xs text-zinc-500">Pending Commissions</p>
          </div>
          <div className="glass-card p-4 rounded-xl text-center">
            <Target className="w-6 h-6 text-red-500 mx-auto mb-2" />
            <p className="font-heading text-2xl font-bold">{briefing?.active_challenges || 0}</p>
            <p className="text-xs text-zinc-500">Active Challenges</p>
          </div>
          <div className="glass-card p-4 rounded-xl text-center">
            <Bell className="w-6 h-6 text-zinc-400 mx-auto mb-2" />
            <p className="font-heading text-2xl font-bold">{briefing?.unread_notifications || 0}</p>
            <p className="text-xs text-zinc-500">Notifications</p>
          </div>
        </motion.div>

        {/* Quote */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="p-4 bg-firestone-orange/10 border border-firestone-orange/30 rounded-xl mb-6"
        >
          <Quote className="w-5 h-5 text-firestone-orange mb-2" />
          <p className="text-sm italic">"{briefing?.quote}"</p>
        </motion.div>

        {/* CTA Button */}
        <motion.button
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          onClick={onClose}
          className="w-full py-4 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-heading font-semibold text-lg flex items-center justify-center gap-2"
        >
          <Zap className="w-5 h-5" />
          Let's Crush It!
        </motion.button>
      </motion.div>
    </div>
  );
};

export default DailyBriefing;
