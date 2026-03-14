import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Trophy, Crown, Medal, TrendingUp, Users, DollarSign,
  ChevronUp, ChevronDown, Minus, Loader2, Star, Flame,
  Target, Zap, Award, Shield
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const RankLeaderboardPage = ({ currentUser }) => {
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [year, setYear] = useState(new Date().getFullYear());
  const [selectedRep, setSelectedRep] = useState(null);

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/ranks/leaderboard`);
      const data = await res.json();
      setLeaderboard(data.leaderboard || []);
      setTotalRevenue(data.total_team_revenue || 0);
      setYear(data.year);
    } catch (error) {
      console.error("Failed to fetch leaderboard:", error);
      toast.error("Failed to load leaderboard");
    }
    setLoading(false);
  };

  // Position badge styling
  const getPositionStyle = (position) => {
    switch (position) {
      case 1:
        return {
          bg: "bg-gradient-to-br from-yellow-400 to-amber-600",
          text: "text-black",
          icon: Crown,
          glow: "shadow-lg shadow-yellow-500/50"
        };
      case 2:
        return {
          bg: "bg-gradient-to-br from-gray-300 to-gray-500",
          text: "text-black",
          icon: Medal,
          glow: "shadow-lg shadow-gray-400/50"
        };
      case 3:
        return {
          bg: "bg-gradient-to-br from-amber-600 to-amber-800",
          text: "text-white",
          icon: Medal,
          glow: "shadow-lg shadow-amber-600/50"
        };
      default:
        return {
          bg: "bg-zinc-800",
          text: "text-zinc-400",
          icon: null,
          glow: ""
        };
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-firestone-orange animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      {/* Header with CoD style */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-firestone-orange/20 via-zinc-950 to-zinc-950" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iIzI3MjcyYSIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')] opacity-30" />
        
        <div className="relative px-4 py-8 text-center">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center gap-3 mb-4"
          >
            <Trophy className="w-10 h-10 text-firestone-orange" />
            <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
              RANK LEADERBOARD
            </h1>
            <Trophy className="w-10 h-10 text-firestone-orange" />
          </motion.div>
          
          <p className="text-zinc-400 text-lg">{year} Season</p>
          
          {/* Team Total */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="mt-6 inline-block bg-zinc-900/80 backdrop-blur border border-zinc-700 rounded-2xl px-8 py-4"
          >
            <p className="text-zinc-400 text-sm">TEAM TOTAL REVENUE</p>
            <p className="text-4xl font-black text-firestone-orange">
              ${totalRevenue.toLocaleString()}
            </p>
          </motion.div>
        </div>
      </div>

      {/* Top 3 Podium */}
      {leaderboard.length >= 3 && (
        <div className="px-4 py-6">
          <div className="max-w-2xl mx-auto flex items-end justify-center gap-2 md:gap-4">
            {/* 2nd Place */}
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="flex-1 max-w-[140px]"
            >
              <div className="bg-gradient-to-b from-gray-400 to-gray-600 rounded-t-xl p-3 text-center">
                <div className="w-12 h-12 mx-auto bg-zinc-900 rounded-full flex items-center justify-center text-2xl mb-2 border-2 border-gray-400">
                  {leaderboard[1].rank_icon}
                </div>
                <p className="text-white font-bold text-sm truncate">{leaderboard[1].name}</p>
                <p className="text-gray-200 text-xs">{leaderboard[1].rank}</p>
                <p className="text-white font-bold mt-1">${(leaderboard[1].ytd_revenue / 1000).toFixed(0)}K</p>
              </div>
              <div className="bg-gray-500 h-20 rounded-b-lg flex items-center justify-center">
                <span className="text-4xl font-black text-white/80">2</span>
              </div>
            </motion.div>

            {/* 1st Place */}
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="flex-1 max-w-[160px]"
            >
              <div className="bg-gradient-to-b from-yellow-400 to-amber-600 rounded-t-xl p-4 text-center relative">
                <Crown className="w-8 h-8 text-yellow-900 absolute -top-4 left-1/2 -translate-x-1/2" />
                <div className="w-16 h-16 mx-auto bg-zinc-900 rounded-full flex items-center justify-center text-3xl mb-2 border-4 border-yellow-400 shadow-lg shadow-yellow-500/50">
                  {leaderboard[0].rank_icon}
                </div>
                <p className="text-black font-black text-base truncate">{leaderboard[0].name}</p>
                <p className="text-yellow-900 text-sm font-bold">{leaderboard[0].rank}</p>
                <p className="text-black font-black text-xl mt-1">${(leaderboard[0].ytd_revenue / 1000).toFixed(0)}K</p>
              </div>
              <div className="bg-amber-600 h-28 rounded-b-lg flex items-center justify-center">
                <span className="text-5xl font-black text-white/90">1</span>
              </div>
            </motion.div>

            {/* 3rd Place */}
            <motion.div
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="flex-1 max-w-[140px]"
            >
              <div className="bg-gradient-to-b from-amber-600 to-amber-800 rounded-t-xl p-3 text-center">
                <div className="w-12 h-12 mx-auto bg-zinc-900 rounded-full flex items-center justify-center text-2xl mb-2 border-2 border-amber-600">
                  {leaderboard[2].rank_icon}
                </div>
                <p className="text-white font-bold text-sm truncate">{leaderboard[2].name}</p>
                <p className="text-amber-200 text-xs">{leaderboard[2].rank}</p>
                <p className="text-white font-bold mt-1">${(leaderboard[2].ytd_revenue / 1000).toFixed(0)}K</p>
              </div>
              <div className="bg-amber-800 h-16 rounded-b-lg flex items-center justify-center">
                <span className="text-3xl font-black text-white/70">3</span>
              </div>
            </motion.div>
          </div>
        </div>
      )}

      {/* Full Leaderboard */}
      <div className="px-4 py-6">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-firestone-orange" />
            Full Rankings
          </h2>
          
          <div className="space-y-2">
            {leaderboard.map((rep, index) => {
              const posStyle = getPositionStyle(rep.position);
              const isCurrentUser = rep.id === currentUser?.id;
              const PositionIcon = posStyle.icon;
              
              return (
                <motion.div
                  key={rep.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => setSelectedRep(selectedRep === rep.id ? null : rep.id)}
                  className={`relative overflow-hidden rounded-xl border cursor-pointer transition-all ${
                    isCurrentUser 
                      ? "bg-firestone-orange/10 border-firestone-orange/50 ring-1 ring-firestone-orange/30" 
                      : "bg-zinc-900/50 border-zinc-800 hover:border-zinc-700"
                  } ${rep.is_prestige ? "ring-2 ring-yellow-500/50" : ""}`}
                >
                  <div className="p-4 flex items-center gap-4">
                    {/* Position Badge */}
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center font-black text-lg ${posStyle.bg} ${posStyle.text} ${posStyle.glow}`}>
                      {PositionIcon ? <PositionIcon className="w-5 h-5" /> : rep.position}
                    </div>
                    
                    {/* Rank Icon */}
                    <div 
                      className="w-12 h-12 rounded-full flex items-center justify-center text-2xl border-2"
                      style={{ 
                        borderColor: rep.rank_color,
                        backgroundColor: `${rep.rank_color}20`
                      }}
                    >
                      {rep.rank_icon}
                    </div>
                    
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`font-bold truncate ${isCurrentUser ? "text-firestone-orange" : "text-white"}`}>
                          {rep.name}
                        </p>
                        {isCurrentUser && (
                          <span className="text-[10px] bg-firestone-orange/20 text-firestone-orange px-2 py-0.5 rounded-full font-bold">
                            YOU
                          </span>
                        )}
                        {rep.is_prestige && (
                          <span className="text-[10px] bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full font-bold animate-pulse">
                            PRESTIGE
                          </span>
                        )}
                      </div>
                      <p 
                        className="text-sm font-medium"
                        style={{ color: rep.rank_color }}
                      >
                        {rep.rank}
                      </p>
                    </div>
                    
                    {/* Revenue */}
                    <div className="text-right">
                      <p className="text-lg font-bold text-white">
                        ${rep.ytd_revenue.toLocaleString()}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {rep.jobs_completed} jobs
                      </p>
                    </div>
                  </div>
                  
                  {/* Expanded Details */}
                  <AnimatePresence>
                    {selectedRep === rep.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="border-t border-zinc-800 overflow-hidden"
                      >
                        <div className="p-4 bg-zinc-900/50">
                          <div className="grid grid-cols-3 gap-4 text-center">
                            <div>
                              <p className="text-zinc-500 text-xs">Revenue</p>
                              <p className="text-white font-bold">${rep.ytd_revenue.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-zinc-500 text-xs">Jobs</p>
                              <p className="text-white font-bold">{rep.jobs_completed}</p>
                            </div>
                            <div>
                              <p className="text-zinc-500 text-xs">Leads</p>
                              <p className="text-white font-bold">{rep.leads}</p>
                            </div>
                          </div>
                          
                          {rep.next_rank && (
                            <div className="mt-4">
                              <div className="flex justify-between text-xs mb-1">
                                <span className="text-zinc-500">Progress to {rep.next_rank}</span>
                                <span className="text-firestone-orange">{rep.progress_to_next}%</span>
                              </div>
                              <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-gradient-to-r from-firestone-orange to-firestone-amber rounded-full"
                                  style={{ width: `${rep.progress_to_next}%` }}
                                />
                              </div>
                              <p className="text-[10px] text-zinc-600 mt-1">
                                ${rep.revenue_to_next.toLocaleString()} to rank up
                              </p>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  
                  {/* Prestige glow effect */}
                  {rep.is_prestige && (
                    <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/10 via-transparent to-yellow-500/10 pointer-events-none animate-pulse" />
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Rank Legend */}
      <div className="px-4 py-6">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5 text-firestone-orange" />
            Rank Requirements
          </h2>
          <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 p-4 overflow-x-auto">
            <div className="flex gap-2 min-w-max pb-2">
              {[
                { rank: "Recruit", rev: "$0", icon: "🎖️", color: "#6B7280" },
                { rank: "Private", rev: "$25K", icon: "🔰", color: "#9CA3AF" },
                { rank: "PFC", rev: "$50K", icon: "⚔️", color: "#D1D5DB" },
                { rank: "Specialist", rev: "$75K", icon: "🛡️", color: "#34D399" },
                { rank: "Corporal", rev: "$100K", icon: "🎯", color: "#10B981" },
                { rank: "Sergeant", rev: "$150K", icon: "💪", color: "#3B82F6" },
                { rank: "SSG", rev: "$200K", icon: "🔥", color: "#2563EB" },
                { rank: "SFC", rev: "$275K", icon: "⚡", color: "#8B5CF6" },
                { rank: "MSG", rev: "$350K", icon: "💎", color: "#7C3AED" },
                { rank: "1SG", rev: "$450K", icon: "👑", color: "#EC4899" },
                { rank: "SGM", rev: "$550K", icon: "🏅", color: "#F59E0B" },
                { rank: "CSM", rev: "$650K", icon: "🎖️", color: "#F97316" },
                { rank: "LT", rev: "$750K", icon: "⭐", color: "#EF4444" },
                { rank: "CPT", rev: "$850K", icon: "🌟", color: "#DC2626" },
                { rank: "MAJ", rev: "$925K", icon: "💫", color: "#B91C1C" },
                { rank: "GEN", rev: "$975K", icon: "🦅", color: "#991B1B" },
                { rank: "PRESTIGE", rev: "$1M", icon: "🏆", color: "#FFD700" },
              ].map((r, i) => (
                <div 
                  key={r.rank}
                  className="text-center px-3 py-2 rounded-lg bg-zinc-800/50 min-w-[70px]"
                >
                  <div className="text-xl">{r.icon}</div>
                  <p className="text-[10px] font-bold" style={{ color: r.color }}>{r.rank}</p>
                  <p className="text-[9px] text-zinc-500">{r.rev}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RankLeaderboardPage;
