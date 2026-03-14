import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { 
  Trophy, TrendingUp, Briefcase, DollarSign, Target, 
  Flame, Crown, Medal, Award, Quote, RefreshCw,
  CheckCircle2, Circle, Home, Users, MessageCircle, Bell,
  Calendar, Share2, Phone, MapPin, Clock,
  ChevronRight, Zap, BarChart3, Percent, Swords, Link2, Copy, Navigation
} from "lucide-react";
import { toast } from "sonner";
import JobCheckIn from "../components/JobCheckIn";
import LeadCarouselCard from "../components/LeadCarouselCard";

const DashboardPage = ({ currentUser, API, setActiveTab }) => {
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [quote, setQuote] = useState("");

  const fetchDashboardData = useCallback(async () => {
    try {
      const [dashRes, quoteRes] = await Promise.all([
        axios.get(`${API}/dashboard/data/${currentUser?.id}`),
        axios.get(`${API}/quotes/random`)
      ]);
      setDashboardData(dashRes.data);
      setQuote(quoteRes.data.quote);
    } catch (e) {
      console.error("Error fetching dashboard data:", e);
    }
    setLoading(false);
  }, [API, currentUser?.id]);

  useEffect(() => {
    if (currentUser?.id) {
      fetchDashboardData();
    }
  }, [fetchDashboardData, currentUser?.id]);

  const refreshQuote = async () => {
    try {
      const res = await axios.get(`${API}/quotes/random`);
      setQuote(res.data.quote);
    } catch (e) {
      console.error("Error fetching quote:", e);
    }
  };

  const toggleDailyGoal = async (goalId, completed) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      await fetch(`${API.replace('/api', '')}/api/mission-log/${currentUser?.id}/${today}/daily-goal`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal_id: goalId, completed: !completed })
      });
      fetchDashboardData();
    } catch (error) {
      toast.error("Failed to update goal");
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  const { daily_mission, weekly_goals, leaderboard, suggested_tasks, performance, upcoming_appointments, lead_carousel, top_quickquote, turf_war } = dashboardData || {};

  const dailyGoals = [
    { id: "update_clients", label: "Update All Clients", icon: Users, color: "text-blue-500", completed: daily_mission?.log?.daily_goals?.update_clients?.completed || false },
    { id: "social_outreach", label: "Reach Out to 5 People on Socials", icon: MessageCircle, color: "text-pink-500", completed: daily_mission?.log?.daily_goals?.social_outreach?.completed || false },
    { id: "nudge_claims", label: "Nudge All Claims", icon: Bell, color: "text-yellow-500", completed: daily_mission?.log?.daily_goals?.nudge_claims?.completed || false },
    { id: "set_appointment", label: "Set 1 Appointment", icon: Calendar, color: "text-green-500", completed: daily_mission?.log?.daily_goals?.set_appointment?.completed || false },
  ];

  const weeklyGoalsList = [
    { id: "self_gen_leads", label: "Self Gen Leads", target: 10, current: weekly_goals?.self_gen_leads || 0, color: "from-orange-500 to-red-500" },
    { id: "close_replacement", label: "Full Replacement", target: 1, current: weekly_goals?.close_replacement || 0, color: "from-green-500 to-emerald-500" },
    { id: "knock_doors", label: "Doors Knocked", target: 50, current: weekly_goals?.knock_doors || 0, color: "from-blue-500 to-cyan-500" },
    { id: "social_posts", label: "Social Posts", target: 2, current: weekly_goals?.social_posts || 0, color: "from-purple-500 to-pink-500" },
  ];

  const dailyProgress = dailyGoals.filter(g => g.completed).length;
  const dailyTotal = dailyGoals.length;

  return (
    <div className="p-4 md:p-6 space-y-5" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-xl md:text-2xl font-bold">
            {new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening"}, {currentUser?.name?.split(' ')[0]}
          </h1>
          <p className="text-zinc-500 text-xs md:text-sm mt-0.5">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>
        <button
          onClick={fetchDashboardData}
          className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          data-testid="refresh-dashboard-btn"
        >
          <RefreshCw className="w-5 h-5 text-zinc-400" />
        </button>
      </div>

      {/* Quick Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <QuickStat icon={DollarSign} label="YTD Revenue" value={`$${(performance?.revenue || 0).toLocaleString()}`} />
        <QuickStat icon={Briefcase} label="Jobs Done" value={performance?.jobs_completed || 0} />
        <QuickStat icon={Target} label="Leads" value={performance?.leads || 0} />
        <QuickStat icon={Percent} label="Close Rate" value={`${performance?.close_rate || 0}%`} />
      </div>

      {/* Main Content - Responsive Grid */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        
        {/* Daily Mission - Full width on mobile */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:col-span-2 xl:col-span-1 bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 order-1 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:border-firestone-orange/50 hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
                <Target className="w-3.5 h-3.5 text-firestone-orange" />
              </div>
              Daily Mission
            </h2>
            <div className="flex items-center gap-2">
              <div className="text-sm font-medium text-zinc-200">
                {dailyProgress}/{dailyTotal}
              </div>
              {dailyProgress === dailyTotal && (
                <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-[10px] font-bold rounded-full">DONE</span>
              )}
            </div>
          </div>
          
          <div className="space-y-2">
            {dailyGoals.map((goal) => (
              <button
                key={goal.id}
                onClick={() => toggleDailyGoal(goal.id, goal.completed)}
                className={`w-full flex items-center gap-2.5 p-2.5 rounded-lg transition-all text-left ${
                  goal.completed 
                    ? "bg-green-500/10 border border-green-500/20" 
                    : "bg-zinc-800/60 border border-zinc-700/50 hover:border-zinc-600"
                }`}
                data-testid={`daily-goal-${goal.id}`}
              >
                {goal.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-zinc-500 shrink-0" />
                )}
                <goal.icon className={`w-3.5 h-3.5 ${goal.color} shrink-0`} />
                <span className={`text-sm ${goal.completed ? "text-green-400/80 line-through" : "text-zinc-100"}`}>
                  {goal.label}
                </span>
              </button>
            ))}
          </div>
        </motion.div>

        {/* Weekly Goals */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 order-2 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:border-firestone-orange/50 hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all"
        >
          <h2 className="font-semibold text-sm flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-lg bg-amber-500/20 flex items-center justify-center">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
            </div>
            Weekly Goals
          </h2>
          
          <div className="space-y-3">
            {weeklyGoalsList.map((goal) => {
              const progress = Math.min((goal.current / goal.target) * 100, 100);
              const isComplete = goal.current >= goal.target;
              
              return (
                <div key={goal.id}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm text-zinc-100">{goal.label}</span>
                    <span className={`text-sm font-bold ${isComplete ? "text-green-400" : "text-white"}`}>
                      {goal.current}/{goal.target}
                    </span>
                  </div>
                  <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full bg-gradient-to-r ${goal.color} transition-all`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Leaderboard */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 order-3 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:border-firestone-orange/50 hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all"
        >
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-yellow-500/20 flex items-center justify-center">
                <Trophy className="w-3.5 h-3.5 text-yellow-500" />
              </div>
              Leaderboard
            </h2>
            <button onClick={() => setActiveTab("leaderboard")} className="text-[10px] text-firestone-orange hover:underline">
              View All
            </button>
          </div>
          
          <div className="space-y-1.5">
            {leaderboard?.slice(0, 5).map((rep, index) => {
              const isCurrentUser = rep.id === currentUser?.id;
              return (
                <div
                  key={rep.id}
                  className={`flex items-center gap-2 p-2 rounded-lg ${
                    isCurrentUser ? "bg-firestone-orange/10 ring-1 ring-firestone-orange/30" : "bg-zinc-800/40"
                  }`}
                >
                  <div className="w-5 flex items-center justify-center shrink-0">
                    {index === 0 ? <Crown className="w-4 h-4 text-yellow-400" /> :
                     index === 1 ? <Medal className="w-4 h-4 text-gray-300" /> :
                     index === 2 ? <Award className="w-4 h-4 text-amber-600" /> :
                     <span className="text-[10px] text-zinc-500 font-bold">{index + 1}</span>}
                  </div>
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                    {rep.name?.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-medium truncate ${isCurrentUser ? "text-firestone-orange" : "text-white"}`}>
                      {rep.name?.split(' ')[0]} {isCurrentUser && <span className="text-[9px] opacity-70">(You)</span>}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-white text-xs">${(rep.revenue/1000).toFixed(0)}k</p>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Turf War Snapshot */}
        {turf_war && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 cursor-pointer hover:border-firestone-orange/50 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all order-4"
            onClick={() => setActiveTab("team-war")}
            data-testid="turf-war-snapshot"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-sm flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-purple-500/20 flex items-center justify-center">
                  <Swords className="w-3.5 h-3.5 text-purple-500" />
                </div>
                Turf War
              </h2>
              <span className="text-[10px] text-purple-400 font-medium">${turf_war.prize_pool?.toLocaleString()} Prize</span>
            </div>
            
            <div className="relative">
              <div className="flex justify-between text-xs mb-1.5">
                <span className={`font-bold flex items-center gap-1 ${turf_war.leader === "bloods" ? "text-red-400" : "text-red-400/70"}`}>
                  {turf_war.leader === "bloods" && <Crown className="w-3 h-3" />}
                  Bloods {turf_war.bloods_pct}%
                </span>
                <span className={`font-bold flex items-center gap-1 ${turf_war.leader === "crips" ? "text-blue-400" : "text-blue-400/70"}`}>
                  {turf_war.crips_pct}% Crips
                  {turf_war.leader === "crips" && <Crown className="w-3 h-3" />}
                </span>
              </div>
              
              <div className="h-3 bg-zinc-800 rounded-full overflow-hidden flex">
                <div className="h-full bg-gradient-to-r from-red-600 to-red-500" style={{ width: `${turf_war.bloods_pct || 50}%` }} />
                <div className="h-full bg-gradient-to-r from-blue-500 to-blue-600" style={{ width: `${turf_war.crips_pct || 50}%` }} />
              </div>
              
              {turf_war.user_team && (
                <p className="text-[10px] text-center mt-2 text-zinc-500">
                  You're on <span className={turf_war.user_team === "bloods" ? "text-red-400" : "text-blue-400"}>
                    {turf_war.user_team === "bloods" ? "Bloods" : "Crips"}
                  </span>
                </p>
              )}
            </div>
          </motion.div>
        )}

        {/* Job Site Check-In */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 order-5 md:col-span-2 lg:col-span-1 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:border-firestone-orange/50 hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all"
          data-testid="checkin-section"
        >
          <h2 className="font-semibold text-sm flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-lg bg-teal-500/20 flex items-center justify-center">
              <Navigation className="w-3.5 h-3.5 text-teal-500" />
            </div>
            Job Site Check-In
          </h2>
          <JobCheckIn currentUser={currentUser} />
        </motion.div>

        {/* Lead Carousel with Call Functionality */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="order-5"
          data-testid="lead-carousel-snapshot"
        >
          <LeadCarouselCard 
            currentUser={currentUser}
            onLeadContacted={() => fetchDashboardData()}
          />
        </motion.div>

        {/* QuickQuote Link */}
        {top_quickquote?.has_link && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 order-6 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:border-firestone-orange/50 hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all"
            data-testid="quickquote-snapshot"
          >
            <h2 className="font-semibold text-sm flex items-center gap-2 mb-3">
              <div className="w-6 h-6 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
                <Link2 className="w-3.5 h-3.5 text-firestone-orange" />
              </div>
              QuickQuote Link
            </h2>
            
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-white">{top_quickquote.submission_count}</p>
                <p className="text-[10px] text-zinc-500">submissions</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(top_quickquote.link_url);
                  toast.success("Link copied!");
                }}
                className="p-2.5 bg-firestone-orange/20 hover:bg-firestone-orange/30 rounded-lg transition-colors"
              >
                <Copy className="w-4 h-4 text-firestone-orange" />
              </button>
            </div>
          </motion.div>
        )}

        {/* Suggested Tasks */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="md:col-span-2 xl:col-span-1 bg-zinc-900/60 border border-firestone-orange/30 rounded-xl p-4 order-7 shadow-[0_0_12px_rgba(232,86,58,0.1)] hover:border-firestone-orange/50 hover:shadow-[0_0_20px_rgba(232,86,58,0.15)] transition-all"
        >
          <h2 className="font-semibold text-sm flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-lg bg-yellow-500/20 flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-yellow-500" />
            </div>
            Suggested Tasks
          </h2>
          
          {suggested_tasks?.length > 0 ? (
            <div className="space-y-2">
              {suggested_tasks.slice(0, 4).map((task, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg cursor-pointer transition-colors ${
                    task.priority === "high" 
                      ? "bg-red-500/10 border border-red-500/20 hover:bg-red-500/15" 
                      : "bg-zinc-800/50 border border-zinc-700/30 hover:bg-zinc-800"
                  }`}
                  onClick={() => {
                    if (task.action === "knocking") setActiveTab("knocking");
                    else if (task.contact_id) setActiveTab("crm");
                  }}
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    task.priority === "high" ? "bg-red-500/20" : "bg-zinc-700/50"
                  }`}>
                    {task.icon === "phone" && <Phone className="w-3.5 h-3.5 text-blue-400" />}
                    {task.icon === "calendar" && <Calendar className="w-3.5 h-3.5 text-green-400" />}
                    {task.icon === "home" && <Home className="w-3.5 h-3.5 text-firestone-orange" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white text-xs truncate">{task.title}</p>
                    <p className="text-[10px] text-zinc-500 truncate">{task.description}</p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-4 text-zinc-500">
              <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-green-500/40" />
              <p className="text-xs">All caught up!</p>
            </div>
          )}
        </motion.div>

        {/* Upcoming Appointments */}
        {upcoming_appointments?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4 order-8"
          >
            <h2 className="font-semibold text-sm flex items-center gap-2 mb-3">
              <div className="w-6 h-6 rounded-lg bg-green-500/20 flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5 text-green-500" />
              </div>
              Upcoming
            </h2>
            
            <div className="space-y-2">
              {upcoming_appointments.slice(0, 3).map((apt, index) => (
                <div key={apt.id || index} className="p-2.5 bg-zinc-800/40 rounded-lg">
                  <p className="font-medium text-white text-xs truncate">{apt.name}</p>
                  <div className="flex items-center gap-1.5 mt-1 text-[10px] text-zinc-400">
                    <Clock className="w-3 h-3" />
                    {new Date(apt.scheduled_date).toLocaleDateString('en-US', { 
                      weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
                    })}
                  </div>
                  {apt.address && (
                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-zinc-500 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {apt.address}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>

      {/* Motivational Quote - Full Width */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="relative bg-gradient-to-r from-firestone-orange/10 via-firestone-amber/5 to-firestone-orange/10 border border-firestone-orange/20 rounded-xl p-4"
      >
        <button
          onClick={refreshQuote}
          className="absolute top-3 right-3 p-1.5 hover:bg-white/5 rounded-lg transition-colors"
          data-testid="refresh-quote-btn"
        >
          <RefreshCw className="w-3.5 h-3.5 text-zinc-500" />
        </button>
        <div className="flex items-start gap-3">
          <Quote className="w-5 h-5 text-firestone-orange/40 shrink-0 mt-0.5" />
          <div>
            <p className="text-zinc-300 italic text-sm leading-relaxed pr-8">{quote}</p>
            <p className="text-[10px] text-zinc-500 mt-2">— Daily Motivation</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

// Quick Stat Component
const QuickStat = ({ icon: Icon, label, value }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    className="relative bg-gradient-to-b from-orange-500 via-orange-600 to-orange-700 rounded-xl p-3 text-center shadow-lg overflow-hidden border border-yellow-500/80"
    style={{
      boxShadow: '0 0 20px rgba(234, 179, 8, 0.3), inset 0 1px 0 rgba(255,255,255,0.1)'
    }}
  >
    <div className="relative">
      <div className="w-12 h-12 rounded-full bg-zinc-900 border-2 border-yellow-500 flex items-center justify-center mx-auto mb-2 shadow-lg">
        <Icon className="w-6 h-6 text-yellow-500" strokeWidth={2} />
      </div>
      <p className="text-lg font-bold text-white drop-shadow-sm">{value}</p>
      <p className="text-[10px] text-white/80 font-medium italic">{label}</p>
    </div>
  </motion.div>
);

export default DashboardPage;
