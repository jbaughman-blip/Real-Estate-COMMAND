import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Target, Trophy, DollarSign, TrendingUp, Gift, 
  ChevronRight, Lock, Unlock, CheckCircle, Star,
  Zap, Award, Crown, Flame, Loader2, Flag, Medal,
  Users, Calendar, Crosshair
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

// Milestone icons mapping - CoD Killstreaks
const milestoneIcons = {
  "First Blood": Zap,
  "Double Kill": Target,
  "UAV": Target,
  "Care Package": Gift,
  "Predator Missile": Flame,
  "AC-130": Flame,
  "NUKE": Crown
};

const GoalsTrackerPage = ({ currentUser }) => {
  const [loading, setLoading] = useState(true);
  const [repData, setRepData] = useState(null);
  const [milestones, setMilestones] = useState([]);
  const [allRanks, setAllRanks] = useState([]);
  const [races, setRaces] = useState([]);
  const [bounties, setBounties] = useState([]);

  useEffect(() => {
    if (currentUser?.id) {
      fetchData();
    }
  }, [currentUser]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [repRes, milestonesRes, racesRes, bountiesRes] = await Promise.all([
        fetch(`${API}/ranks/rep/${currentUser.id}`),
        fetch(`${API}/ranks/milestones/${currentUser.id}`),
        fetch(`${API}/ranks/races`),
        fetch(`${API}/ranks/bounties`)
      ]);
      
      const repJson = await repRes.json();
      const milestonesJson = await milestonesRes.json();
      const racesJson = await racesRes.json();
      const bountiesJson = await bountiesRes.json();
      
      setRepData(repJson);
      setMilestones(milestonesJson.milestones || []);
      setAllRanks(repJson.all_ranks || []);
      setRaces(racesJson.races || []);
      setBounties(bountiesJson.bounties || []);
    } catch (error) {
      console.error("Failed to fetch goals data:", error);
      toast.error("Failed to load goals data");
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-firestone-orange animate-spin" />
      </div>
    );
  }

  const { stats, rank, milestones: milestoneData } = repData || {};
  const ytdRevenue = stats?.ytd_revenue || 0;
  const totalBonusEarned = milestoneData?.total_bonus_earned || 0;
  const nextMilestone = milestoneData?.next;

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      {/* Header */}
      <div className="bg-gradient-to-b from-zinc-900 to-zinc-950 px-4 py-6 border-b border-zinc-800">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Target className="w-7 h-7 text-firestone-orange" />
            Goals & Incentives
          </h1>
          <p className="text-zinc-400 mt-1">Track your progress and earn cash bonuses</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Current Stats Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-br from-zinc-900 to-zinc-800 rounded-2xl p-6 border border-zinc-700"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-zinc-400 text-sm">Your YTD Revenue</p>
              <p className="text-4xl font-bold text-white">${ytdRevenue.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <div 
                className="text-3xl p-3 rounded-xl"
                style={{ backgroundColor: `${rank?.color}20` }}
              >
                {rank?.icon}
              </div>
              <p 
                className="font-bold mt-1"
                style={{ color: rank?.color }}
              >
                {rank?.current}
              </p>
            </div>
          </div>

          {/* Progress to next rank */}
          {rank?.next_rank && (
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-zinc-400">Progress to {rank.next_rank}</span>
                <span className="text-firestone-orange">{rank.progress_percent}%</span>
              </div>
              <div className="h-3 bg-zinc-700 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${rank.progress_percent}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="h-full bg-gradient-to-r from-firestone-orange to-firestone-amber rounded-full"
                />
              </div>
              <p className="text-xs text-zinc-500 mt-2">
                ${rank.revenue_to_next.toLocaleString()} more to rank up
              </p>
            </div>
          )}

          {rank?.is_prestige && (
            <div className="mt-4 p-4 bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border border-yellow-500/50 rounded-xl">
              <p className="text-yellow-400 font-bold flex items-center gap-2">
                <Crown className="w-5 h-5" />
                PRESTIGE STATUS ACHIEVED!
              </p>
              <p className="text-yellow-200/70 text-sm mt-1">
                You've reached the pinnacle. You are a legend.
              </p>
            </div>
          )}
        </motion.div>

        {/* Total Bonuses Earned */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30 rounded-2xl p-6"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-green-400 text-sm flex items-center gap-2">
                <Gift className="w-4 h-4" />
                Total Bonuses Earned
              </p>
              <p className="text-3xl font-bold text-green-400">${totalBonusEarned.toLocaleString()}</p>
            </div>
            {nextMilestone && (
              <div className="text-right">
                <p className="text-zinc-400 text-sm">Next Bonus</p>
                <p className="text-xl font-bold text-white">${nextMilestone.bonus.toLocaleString()}</p>
                <p className="text-xs text-zinc-500">at ${nextMilestone.revenue.toLocaleString()}</p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Monthly Incentives - Truck Bonus */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-zinc-900/50 rounded-2xl border border-zinc-800 p-6"
        >
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-400" />
            Monthly Incentives
          </h2>
          
          {/* Calculate monthly revenue (simplified - would need backend support for actual monthly tracking) */}
          {(() => {
            const monthlyRevenue = stats?.monthly_revenue || 0;
            const truckBonus = monthlyRevenue >= 100000 ? 500 : monthlyRevenue >= 50000 ? 250 : 0;
            const nextTruckTarget = monthlyRevenue >= 100000 ? null : monthlyRevenue >= 50000 ? 100000 : 50000;
            const progress = nextTruckTarget ? (monthlyRevenue / nextTruckTarget) * 100 : 100;
            
            return (
              <div className="space-y-4">
                {/* Truck Bonus Card */}
                <div className={`p-4 rounded-xl border ${
                  truckBonus > 0 
                    ? "bg-gradient-to-r from-blue-500/10 to-cyan-500/10 border-blue-500/30" 
                    : "bg-zinc-800/30 border-zinc-700"
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${truckBonus > 0 ? "bg-blue-500/20" : "bg-zinc-700"}`}>
                        <span className="text-2xl">🛻</span>
                      </div>
                      <div>
                        <p className="font-bold text-white">Monthly Truck Bonus</p>
                        <p className="text-xs text-zinc-400">
                          {monthlyRevenue >= 100000 
                            ? "Maximum bonus achieved!" 
                            : `$${(nextTruckTarget - monthlyRevenue).toLocaleString()} more to ${nextTruckTarget === 50000 ? "qualify" : "upgrade"}`
                          }
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-2xl font-bold ${truckBonus > 0 ? "text-blue-400" : "text-zinc-500"}`}>
                        ${truckBonus}
                      </p>
                      <p className="kpi-label">this month</p>
                    </div>
                  </div>
                  
                  {nextTruckTarget && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-zinc-500">Progress to ${nextTruckTarget.toLocaleString()}</span>
                        <span className="text-blue-400">{Math.round(progress)}%</span>
                      </div>
                      <div className="h-2 bg-zinc-700 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(progress, 100)}%` }}
                          className="h-full bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full"
                        />
                      </div>
                    </div>
                  )}
                  
                  {/* Bonus Tiers */}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className={`p-2 rounded-lg text-center ${
                      monthlyRevenue >= 50000 ? "bg-green-500/20 border border-green-500/30" : "bg-zinc-800/50"
                    }`}>
                      <p className="text-xs text-zinc-400">$50K+</p>
                      <p className={`font-bold ${monthlyRevenue >= 50000 ? "text-green-400" : "text-zinc-500"}`}>$250</p>
                    </div>
                    <div className={`p-2 rounded-lg text-center ${
                      monthlyRevenue >= 100000 ? "bg-green-500/20 border border-green-500/30" : "bg-zinc-800/50"
                    }`}>
                      <p className="text-xs text-zinc-400">$100K+</p>
                      <p className={`font-bold ${monthlyRevenue >= 100000 ? "text-green-400" : "text-zinc-500"}`}>$500</p>
                    </div>
                  </div>
                </div>

                {/* Direct Mail Bonus */}
                {(() => {
                  const directMailTarget = 50000;
                  const directMailProgress = (monthlyRevenue / directMailTarget) * 100;
                  const directMailUnlocked = monthlyRevenue >= directMailTarget;
                  
                  return (
                    <div className={`p-4 rounded-xl border ${
                      directMailUnlocked 
                        ? "bg-gradient-to-r from-purple-500/10 to-pink-500/10 border-purple-500/30" 
                        : "bg-zinc-800/30 border-zinc-700"
                    }`}>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${directMailUnlocked ? "bg-purple-500/20" : "bg-zinc-700"}`}>
                            <span className="text-2xl">📬</span>
                          </div>
                          <div>
                            <p className="font-bold text-white">Paid Personal Direct Mail</p>
                            <p className="text-xs text-zinc-400">
                              {directMailUnlocked 
                                ? "Direct mail campaign paid!" 
                                : `$${(directMailTarget - monthlyRevenue).toLocaleString()} more to unlock`
                              }
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`text-2xl font-bold ${directMailUnlocked ? "text-purple-400" : "text-zinc-500"}`}>
                            {directMailUnlocked ? "✓" : "$50K"}
                          </p>
                          <p className="text-xs text-zinc-500">sales goal</p>
                        </div>
                      </div>
                      
                      {!directMailUnlocked && (
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-zinc-500">Progress to $50K</span>
                            <span className="text-purple-400">{Math.round(directMailProgress)}%</span>
                          </div>
                          <div className="h-2 bg-zinc-700 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(directMailProgress, 100)}%` }}
                              className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })()}
        </motion.div>

        {/* Cash Milestones */}
        <div>
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-green-400" />
            Cash Bonus Milestones
          </h2>
          <div className="space-y-3">
            {milestones.map((milestone, index) => {
              const Icon = milestoneIcons[milestone.title] || Gift;
              const isEarned = milestone.earned;
              
              return (
                <motion.div
                  key={milestone.revenue}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`relative overflow-hidden rounded-xl border ${
                    isEarned 
                      ? "bg-green-500/10 border-green-500/30" 
                      : "bg-zinc-900/50 border-zinc-800"
                  }`}
                >
                  <div className="p-4 flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${
                      isEarned ? "bg-green-500/20" : "bg-zinc-800"
                    }`}>
                      {isEarned ? (
                        <CheckCircle className="w-6 h-6 text-green-400" />
                      ) : (
                        <Icon className="w-6 h-6 text-zinc-500" />
                      )}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className={`font-bold ${isEarned ? "text-green-400" : "text-white"}`}>
                          {milestone.title}
                        </p>
                        {isEarned && (
                          <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full">
                            EARNED
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-400">{milestone.description}</p>
                      
                      {!isEarned && (
                        <div className="mt-2">
                          <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-zinc-600 rounded-full transition-all duration-500"
                              style={{ width: `${milestone.progress}%` }}
                            />
                          </div>
                          <p className="text-xs text-zinc-500 mt-1">
                            {milestone.progress.toFixed(0)}% complete
                          </p>
                        </div>
                      )}
                    </div>
                    
                    <div className="text-right">
                      <p className={`text-xl font-bold ${
                        isEarned ? "text-green-400" : "text-firestone-orange"
                      }`}>
                        ${milestone.bonus.toLocaleString()}
                      </p>
                      <p className="text-xs text-zinc-500">
                        at ${milestone.revenue.toLocaleString()}
                      </p>
                    </div>
                  </div>
                  
                  {/* Progress overlay for non-earned */}
                  {!isEarned && (
                    <div 
                      className="absolute inset-0 bg-gradient-to-r from-firestone-orange/5 to-transparent pointer-events-none"
                      style={{ width: `${milestone.progress}%` }}
                    />
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Rank Progression */}
        <div>
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-firestone-orange" />
            Rank Progression
          </h2>
          <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 p-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {allRanks.map((r, index) => {
                const isCurrentRank = r.rank === rank?.current;
                const isAchieved = ytdRevenue >= r.min_revenue;
                
                return (
                  <motion.div
                    key={r.rank}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.03 }}
                    className={`p-3 rounded-xl text-center transition-all ${
                      isCurrentRank 
                        ? "bg-firestone-orange/20 border-2 border-firestone-orange ring-2 ring-firestone-orange/30" 
                        : isAchieved 
                          ? "bg-zinc-800/50 border border-zinc-700" 
                          : "bg-zinc-900/50 border border-zinc-800 opacity-50"
                    }`}
                  >
                    <div className="text-2xl mb-1">{r.icon}</div>
                    <p 
                      className={`text-xs font-bold ${isCurrentRank ? "text-firestone-orange" : "text-zinc-400"}`}
                      style={{ color: isAchieved ? r.color : undefined }}
                    >
                      {r.rank}
                    </p>
                    <p className="text-[10px] text-zinc-600 mt-1">
                      ${r.min_revenue.toLocaleString()}
                    </p>
                    {isCurrentRank && (
                      <p className="text-[10px] text-firestone-orange mt-1 font-bold">YOU</p>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RACES - First to hit wins */}
        <div>
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Flag className="w-5 h-5 text-yellow-500" />
            Races
            <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded-full ml-2">
              FIRST TO WIN
            </span>
          </h2>
          <p className="text-sm text-zinc-400 mb-4">Only one salesman can claim each race! Jobs, Google Reviews, and Facebook Reviews.</p>
          <div className="space-y-3">
            {races.map((race, index) => {
              const isWinner = race.winner?.id === currentUser?.id;
              const isClaimed = race.is_claimed;
              
              return (
                <motion.div
                  key={race.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`relative overflow-hidden rounded-xl border ${
                    isWinner 
                      ? "bg-yellow-500/10 border-yellow-500/50 ring-2 ring-yellow-500/30" 
                      : isClaimed
                        ? "bg-zinc-900/30 border-zinc-800 opacity-60"
                        : "bg-zinc-900/50 border-zinc-800"
                  }`}
                >
                  <div className="p-4 flex items-center gap-4">
                    <div className={`p-3 rounded-xl ${
                      isWinner ? "bg-yellow-500/20" : isClaimed ? "bg-zinc-800" : race.category === "reviews" ? "bg-blue-500/20" : "bg-firestone-orange/20"
                    }`}>
                      {isWinner ? (
                        <Trophy className="w-6 h-6 text-yellow-500" />
                      ) : isClaimed ? (
                        <Lock className="w-6 h-6 text-zinc-500" />
                      ) : race.category === "reviews" ? (
                        <span className="text-2xl">{race.icon || "⭐"}</span>
                      ) : (
                        <Flag className="w-6 h-6 text-firestone-orange" />
                      )}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className={`font-bold ${isWinner ? "text-yellow-400" : "text-white"}`}>
                          {race.title}
                        </p>
                        {isWinner && (
                          <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full animate-pulse">
                            YOU WON!
                          </span>
                        )}
                        {isClaimed && !isWinner && (
                          <span className="text-xs bg-zinc-700 text-zinc-400 px-2 py-0.5 rounded-full">
                            CLAIMED
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-400">{race.description}</p>
                      
                      {isClaimed && race.winner && !isWinner && (
                        <p className="text-xs text-zinc-500 mt-1">
                          Won by <span className="text-white">{race.winner.name}</span>
                        </p>
                      )}
                      
                      {!isClaimed && race.current_leader && (
                        <div className="mt-2">
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-zinc-500">
                              Leader: <span className="text-white">{race.current_leader.name}</span> ({race.current_leader.count || race.current_leader.jobs} {race.category === "reviews" ? "reviews" : "jobs"})
                            </span>
                            <span className="text-firestone-orange">{race.leader_progress?.toFixed(0)}%</span>
                          </div>
                          <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-firestone-orange rounded-full transition-all duration-500"
                              style={{ width: `${race.leader_progress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <div className="text-right">
                      <p className={`text-xl font-bold ${
                        isWinner ? "text-yellow-400" : isClaimed ? "text-zinc-500" : "text-firestone-orange"
                      }`}>
                        ${race.bonus.toLocaleString()}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {race.threshold} {race.category === "reviews" ? "reviews" : "jobs"}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* END OF YEAR BOUNTY REWARDS */}
        <div>
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-purple-500" />
            End of Year Bounty Rewards
            <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-1 rounded-full ml-2">
              DEC 31
            </span>
          </h2>
          <p className="text-sm text-zinc-400 mb-4">Winners determined at year end - keep pushing!</p>
          <div className="space-y-3">
            {bounties.map((bounty, index) => {
              const isLeading = bounty.current_leader?.id === currentUser?.id;
              
              return (
                <motion.div
                  key={bounty.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`relative overflow-hidden rounded-xl border ${
                    isLeading 
                      ? "bg-purple-500/10 border-purple-500/50" 
                      : "bg-zinc-900/50 border-zinc-800"
                  }`}
                >
                  <div className="p-4 flex items-center gap-4">
                    <div className={`p-3 rounded-xl text-2xl ${
                      isLeading ? "bg-purple-500/20" : "bg-zinc-800"
                    }`}>
                      {bounty.icon}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className={`font-bold ${isLeading ? "text-purple-400" : "text-white"}`}>
                          {bounty.title}
                        </p>
                        {isLeading && (
                          <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full">
                            YOU'RE LEADING
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-400">{bounty.description}</p>
                      
                      {bounty.current_leader && (
                        <p className="text-xs text-zinc-500 mt-1">
                          Current Leader: <span className={isLeading ? "text-purple-400" : "text-white"}>
                            {bounty.current_leader.name}
                          </span>
                          {bounty.current_leader.display && (
                            <span className="text-firestone-orange ml-1">
                              ({bounty.current_leader.display})
                            </span>
                          )}
                        </p>
                      )}
                      {!bounty.current_leader && (
                        <p className="text-xs text-zinc-500 mt-1">No leader yet - be the first!</p>
                      )}
                    </div>
                    
                    <div className="text-right">
                      <p className={`text-xl font-bold ${isLeading ? "text-purple-400" : "text-firestone-orange"}`}>
                        ${bounty.bonus.toLocaleString()}
                      </p>
                      <p className="text-xs text-zinc-500">bounty</p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GoalsTrackerPage;
