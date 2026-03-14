import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target, Users, MessageCircle, Bell, Calendar, Trophy, Flame,
  TrendingUp, Zap, Star, Skull, CheckCircle2, Share2, Home, DollarSign
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

// Daily Goals - checkbox style
const DEFAULT_DAILY_GOALS = [
  { id: "update_clients", label: "Update All Clients", icon: Users, color: "text-blue-500" },
  { id: "social_outreach", label: "Reach Out to 5 People on Socials", icon: MessageCircle, color: "text-pink-500" },
  { id: "nudge_claims", label: "Nudge All Claims", icon: Bell, color: "text-yellow-500" },
  { id: "set_appointment", label: "Set 1 Appointment", icon: Calendar, color: "text-green-500" },
];

// Weekly Goals - progress tracking
const DEFAULT_WEEKLY_GOALS = [
  { id: "self_gen_leads", label: "Self Gen 10 Leads", icon: Target, target: 10, color: "text-firestone-orange" },
  { id: "close_replacement", label: "Close 1 Full Replacement", icon: DollarSign, target: 1, color: "text-green-500" },
  { id: "knock_doors", label: "Knock 50 Doors", icon: Home, target: 50, color: "text-blue-500" },
  { id: "social_posts", label: "Make 2 Social Media Posts", icon: Share2, target: 2, color: "text-purple-500" },
];

const DailyMissionPage = ({ currentUser }) => {
  const [todayLog, setTodayLog] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dailyGoals, setDailyGoals] = useState(DEFAULT_DAILY_GOALS.map(g => ({ ...g, completed: false })));
  const [weeklyGoals, setWeeklyGoals] = useState(DEFAULT_WEEKLY_GOALS.map(g => ({ ...g, current: 0 })));
  const [killStreak, setKillStreak] = useState(0);
  const [bestKillStreak, setBestKillStreak] = useState(0);
  const [todayComplete, setTodayComplete] = useState(false);
  const [weeklyStats, setWeeklyStats] = useState([]);
  const [showStreakCelebration, setShowStreakCelebration] = useState(false);

  const today = new Date().toISOString().split("T")[0];
  const weekStart = getWeekStart();

  function getWeekStart() {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff)).toISOString().split("T")[0];
  }

  // Fetch today's log
  const fetchTodayLog = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/mission-log/${currentUser?.id}/${today}`);
      if (res.ok) {
        const data = await res.json();
        setTodayLog(data.log);
        if (data.log?.daily_goals) {
          setDailyGoals(prev => prev.map(g => ({
            ...g,
            completed: data.log.daily_goals[g.id]?.completed || false
          })));
        }
        if (data.log?.weekly_goals) {
          setWeeklyGoals(prev => prev.map(g => ({
            ...g,
            current: data.log.weekly_goals[g.id]?.current || 0
          })));
        }
      } else {
        // Initialize with defaults
        setDailyGoals(DEFAULT_DAILY_GOALS.map(g => ({ ...g, completed: false })));
        setWeeklyGoals(DEFAULT_WEEKLY_GOALS.map(g => ({ ...g, current: 0 })));
      }
    } catch (error) {
      console.error("Error fetching log:", error);
    }
    setIsLoading(false);
  }, [currentUser?.id, currentUser?.name, today]);

  // Fetch streak and weekly stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/mission-log/${currentUser?.id}/stats`);
      if (res.ok) {
        const data = await res.json();
        const prevStreak = killStreak;
        setKillStreak(data.kill_streak || 0);
        setBestKillStreak(data.best_kill_streak || 0);
        setTodayComplete(data.today_complete || false);
        setWeeklyStats(data.weekly || []);
        
        // Show celebration if streak increased
        if (data.kill_streak > prevStreak && data.kill_streak > 0) {
          setShowStreakCelebration(true);
          setTimeout(() => setShowStreakCelebration(false), 3000);
        }
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  }, [currentUser?.id, killStreak]);

  useEffect(() => {
    fetchTodayLog();
    fetchStats();
  }, [fetchTodayLog, fetchStats]);

  // Toggle daily goal completion
  const toggleDailyGoal = async (goalId) => {
    const updatedGoals = dailyGoals.map(g => 
      g.id === goalId ? { ...g, completed: !g.completed } : g
    );
    setDailyGoals(updatedGoals);

    try {
      await fetch(`${API}/api/mission-log/${currentUser?.id}/${today}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          daily_goals: updatedGoals.reduce((acc, g) => {
            acc[g.id] = { completed: g.completed };
            return acc;
          }, {})
        })
      });
      
      // Check if all daily goals complete
      const allComplete = updatedGoals.every(g => g.completed);
      if (allComplete && !todayComplete) {
        setTimeout(fetchStats, 500);
      }
    } catch (error) {
      console.error("Error updating goal:", error);
    }
  };

  // Update weekly goal progress
  const updateWeeklyGoal = async (goalId, delta) => {
    const updatedGoals = weeklyGoals.map(g => 
      g.id === goalId ? { ...g, current: Math.max(0, (g.current || 0) + delta) } : g
    );
    setWeeklyGoals(updatedGoals);

    try {
      await fetch(`${API}/api/mission-log/${currentUser?.id}/${today}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekly_goals: updatedGoals.reduce((acc, g) => {
            acc[g.id] = { target: g.target, current: g.current || 0 };
            return acc;
          }, {}),
          week_start: weekStart
        })
      });
    } catch (error) {
      console.error("Error updating weekly goal:", error);
    }
  };

  // Calculate daily progress
  const dailyProgress = dailyGoals.length > 0 
    ? Math.round((dailyGoals.filter(g => g.completed).length / dailyGoals.length) * 100)
    : 0;

  // Calculate weekly progress  
  const weeklyProgress = weeklyGoals.length > 0
    ? Math.round(weeklyGoals.reduce((sum, g) => sum + Math.min(100, ((g.current || 0) / g.target) * 100), 0) / weeklyGoals.length)
    : 0;

  return (
    <div className="space-y-6 pb-24">
      {/* Kill Streak Celebration Overlay */}
      <AnimatePresence>
        {showStreakCelebration && (
          <motion.div
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.5 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
            onClick={() => setShowStreakCelebration(false)}
          >
            <motion.div
              initial={{ y: 50 }}
              animate={{ y: 0 }}
              className="text-center"
            >
              <motion.div
                animate={{ 
                  scale: [1, 1.2, 1],
                  rotate: [0, -10, 10, 0]
                }}
                transition={{ duration: 0.5, repeat: 2 }}
              >
                <Skull className="w-24 h-24 mx-auto text-red-500 mb-4" />
              </motion.div>
              <h2 className="text-4xl font-heading font-black text-white mb-2">KILL STREAK!</h2>
              <p className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500">
                {killStreak} DAYS
              </p>
              <p className="text-zinc-400 mt-4">Mission Complete - Keep dominating!</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold flex items-center gap-2">
            <Target className="w-7 h-7 text-firestone-orange" />
            Daily Mission
          </h1>
          <p className="text-sm text-zinc-500">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
        </div>
      </div>

      {/* Kill Streak Card */}
      <motion.div
        className={`relative overflow-hidden rounded-2xl p-6 ${
          killStreak > 0
            ? "bg-gradient-to-br from-red-950/50 via-orange-950/50 to-yellow-950/50 border border-red-500/30"
            : "glass-card"
        }`}
        animate={killStreak >= 7 ? { boxShadow: ["0 0 20px rgba(239,68,68,0.3)", "0 0 40px rgba(239,68,68,0.5)", "0 0 20px rgba(239,68,68,0.3)"] } : {}}
        transition={{ duration: 2, repeat: Infinity }}
      >
        {/* Background flames for high streaks */}
        {killStreak >= 3 && (
          <div className="absolute inset-0 opacity-10">
            <div className="absolute bottom-0 left-1/4 w-16 h-24 bg-gradient-to-t from-red-500 to-transparent rounded-full blur-xl animate-pulse" />
            <div className="absolute bottom-0 right-1/3 w-12 h-20 bg-gradient-to-t from-orange-500 to-transparent rounded-full blur-xl animate-pulse delay-300" />
            <div className="absolute bottom-0 right-1/4 w-14 h-22 bg-gradient-to-t from-yellow-500 to-transparent rounded-full blur-xl animate-pulse delay-150" />
          </div>
        )}

        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
              killStreak > 0 
                ? "bg-gradient-to-br from-red-500 to-orange-500" 
                : "bg-zinc-800"
            }`}>
              {killStreak > 0 ? (
                <Skull className="w-8 h-8 text-white" />
              ) : (
                <Flame className="w-8 h-8 text-zinc-600" />
              )}
            </div>
            <div>
              <p className="text-sm text-zinc-400 uppercase tracking-wider font-medium">Kill Streak</p>
              <div className="flex items-baseline gap-2">
                <span className={`text-4xl font-black ${
                  killStreak > 0 
                    ? "text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-orange-400 to-yellow-400" 
                    : "text-zinc-600"
                }`}>
                  {killStreak}
                </span>
                <span className="text-lg text-zinc-500">days</span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-zinc-500 mb-1">Personal Best</p>
            <div className="flex items-center gap-1 justify-end">
              <Trophy className="w-4 h-4 text-yellow-500" />
              <span className="text-xl font-bold text-yellow-500">{bestKillStreak}</span>
            </div>
            {killStreak >= bestKillStreak && killStreak > 0 && (
              <span className="text-xs text-green-400 font-medium">NEW RECORD!</span>
            )}
          </div>
        </div>

        {/* Streak milestones */}
        {killStreak > 0 && (
          <div className="mt-4 pt-4 border-t border-white/10">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-zinc-400">Streak Bonuses:</span>
              <div className="flex gap-2">
                {killStreak >= 3 && (
                  <span className="px-2 py-0.5 bg-orange-500/20 text-orange-400 rounded-full text-xs font-medium">
                    🔥 On Fire
                  </span>
                )}
                {killStreak >= 7 && (
                  <span className="px-2 py-0.5 bg-red-500/20 text-red-400 rounded-full text-xs font-medium">
                    💀 Unstoppable
                  </span>
                )}
                {killStreak >= 14 && (
                  <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded-full text-xs font-medium">
                    👑 Legend
                  </span>
                )}
                {killStreak >= 30 && (
                  <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-400 rounded-full text-xs font-medium">
                    ⭐ Godlike
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {killStreak === 0 && (
          <p className="mt-3 text-sm text-zinc-500">
            Complete all your daily goals to start a kill streak!
          </p>
        )}
      </motion.div>

      {/* Daily Goals - Checkbox style */}
      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold flex items-center gap-2">
            <Target className="w-5 h-5 text-firestone-orange" />
            Today's Goals
          </h3>
          <span className={`text-sm font-medium px-3 py-1 rounded-full ${
            dailyProgress === 100 ? "bg-green-500/20 text-green-400" : "bg-zinc-800 text-zinc-400"
          }`}>
            {dailyGoals.filter(g => g.completed).length}/{dailyGoals.length} Complete
          </span>
        </div>

        <div className="space-y-3">
          {dailyGoals.map(goal => (
            <motion.button
              key={goal.id}
              onClick={() => toggleDailyGoal(goal.id)}
              className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all ${
                goal.completed 
                  ? "bg-green-500/10 border border-green-500/30" 
                  : "bg-zinc-800/50 border border-zinc-700/50 hover:border-zinc-600"
              }`}
              whileTap={{ scale: 0.98 }}
              data-testid={`daily-goal-${goal.id}`}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                goal.completed ? "bg-green-500" : "bg-zinc-700"
              }`}>
                {goal.completed ? (
                  <CheckCircle2 className="w-5 h-5 text-white" />
                ) : (
                  <goal.icon className={`w-5 h-5 ${goal.color}`} />
                )}
              </div>
              <span className={`flex-1 text-left font-medium ${
                goal.completed ? "text-green-400 line-through" : "text-white"
              }`}>
                {goal.label}
              </span>
              {goal.completed && (
                <span className="text-xs text-green-400 font-medium">Done!</span>
              )}
            </motion.button>
          ))}
        </div>

        {dailyProgress === 100 && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-lg"
          >
            <Star className="w-5 h-5 text-green-500" />
            <p className="text-sm text-green-400">
              All daily goals complete! {todayComplete ? `Kill streak: ${killStreak} days!` : "Keep it up!"}
            </p>
          </motion.div>
        )}
      </div>

      {/* Weekly Goals - Progress tracking */}
      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-blue-500" />
            Weekly Goals
          </h3>
          <span className="text-sm text-zinc-500">
            {weeklyProgress}% Complete
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {weeklyGoals.map(goal => {
            const progress = Math.min(100, ((goal.current || 0) / goal.target) * 100);
            const isComplete = progress >= 100;
            
            return (
              <div
                key={goal.id}
                className={`p-4 rounded-xl ${isComplete ? "bg-green-500/10 border border-green-500/30" : "bg-zinc-800/50"}`}
              >
                <div className="flex items-center gap-2 mb-3">
                  <goal.icon className={`w-5 h-5 ${goal.color}`} />
                  <span className="text-sm font-medium flex-1">{goal.label}</span>
                </div>

                <div className="flex items-baseline gap-1 mb-2">
                  <span className="text-2xl font-bold">{goal.current || 0}</span>
                  <span className="text-sm text-zinc-500">/ {goal.target}</span>
                </div>

                {/* Progress Bar */}
                <div className="h-2 bg-zinc-700 rounded-full overflow-hidden mb-3">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    className={`h-full rounded-full ${isComplete ? "bg-green-500" : "bg-blue-500"}`}
                  />
                </div>

                {/* Quick +/- Buttons */}
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => updateWeeklyGoal(goal.id, -1)}
                    className="w-10 h-10 bg-zinc-700 hover:bg-zinc-600 rounded-lg flex items-center justify-center text-xl font-bold"
                    data-testid={`decrement-${goal.id}`}
                  >
                    -
                  </button>
                  <span className={`text-sm ${isComplete ? "text-green-500" : "text-zinc-500"}`}>
                    {Math.round(progress)}%
                  </span>
                  <button
                    onClick={() => updateWeeklyGoal(goal.id, 1)}
                    className="w-10 h-10 bg-blue-500 hover:bg-blue-400 rounded-lg flex items-center justify-center text-xl font-bold"
                    data-testid={`increment-${goal.id}`}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weekly Overview */}
      {weeklyStats.length > 0 && (
        <div className="glass-card rounded-xl p-6">
          <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-firestone-orange" />
            This Week's Kill Streak Progress
          </h3>
          <div className="flex items-end justify-between h-24 gap-2">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, i) => {
              const stat = weeklyStats[i];
              const height = stat ? Math.min(100, stat.progress) : 0;
              const isToday = i === new Date().getDay() - 1;
              const isComplete = stat?.completed;
              
              return (
                <div key={day} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full h-20 bg-zinc-800 rounded-lg overflow-hidden flex items-end relative">
                    <div
                      className={`w-full transition-all duration-500 ${
                        isComplete 
                          ? "bg-gradient-to-t from-red-500 to-orange-500" 
                          : isToday 
                            ? "bg-firestone-orange" 
                            : "bg-zinc-600"
                      }`}
                      style={{ height: `${height}%` }}
                    />
                    {isComplete && (
                      <div className="absolute top-1 left-1/2 -translate-x-1/2">
                        <Skull className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>
                  <span className={`text-xs ${
                    isComplete 
                      ? "text-red-400 font-bold" 
                      : isToday 
                        ? "text-firestone-orange font-bold" 
                        : "text-zinc-500"
                  }`}>
                    {day}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-zinc-500 mt-3 text-center">
            <Skull className="w-3 h-3 inline mr-1" />
            = Mission Complete (counts toward kill streak)
          </p>
        </div>
      )}
    </div>
  );
};

export default DailyMissionPage;
