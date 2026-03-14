import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Users, Trophy, DollarSign, TrendingUp, Crown, Medal,
  Target, Flame, Zap, Shield, Award, ChevronRight, 
  Calendar, Loader2, Star, MessageCircle, Send, Lock,
  AlertTriangle, Info, Camera, Clock, FileText, Phone, Home
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const TeamCompetitionPage = ({ currentUser }) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [trashTalks, setTrashTalks] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  useEffect(() => {
    fetchTeamData();
    fetchTrashTalk();
  }, []);

  const fetchTeamData = async () => {
    setLoading(true);
    try {
      // Use the new points-based endpoint
      const res = await fetch(`${API}/ranks/teams/points`);
      const json = await res.json();
      setData(json);
    } catch (error) {
      console.error("Failed to fetch team data:", error);
      toast.error("Failed to load team competition data");
    }
    setLoading(false);
  };

  const fetchTrashTalk = async () => {
    try {
      const res = await fetch(`${API}/trash-talk`);
      if (res.ok) {
        const json = await res.json();
        setTrashTalks(json.messages || []);
      }
    } catch (error) {
      console.error("Failed to fetch trash talk:", error);
    }
  };

  const sendTrashTalk = async () => {
    if (!newMessage.trim() || !currentUser) return;
    
    setSendingMessage(true);
    try {
      const res = await fetch(`${API}/trash-talk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rep_id: currentUser.id,
          rep_name: currentUser.name,
          message: newMessage.trim()
        })
      });
      
      if (res.ok) {
        setNewMessage("");
        fetchTrashTalk();
        toast.success("Message sent! 🔥");
      }
    } catch (error) {
      toast.error("Failed to send message");
    }
    setSendingMessage(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-firestone-orange animate-spin" />
      </div>
    );
  }

  const { teams, bonus_pool, qualification_threshold, losing_team_bonus, losing_team_minimum, total_revenue, lead_amount, days_remaining, year } = data || {};
  const winningTeam = teams?.[0];
  const losingTeam = teams?.[1];

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      {/* Epic Header */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-purple-900/30 via-zinc-950 to-zinc-950" />
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-purple-500/20 via-transparent to-transparent" />
        </div>
        
        <div className="relative px-4 py-8 text-center">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="mb-4"
          >
            <div className="inline-flex items-center gap-3 mb-2">
              <Shield className="w-10 h-10 text-red-500" />
              <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">
                TURF WAR
              </h1>
              <Shield className="w-10 h-10 text-blue-500" />
            </div>
            <p className="text-zinc-400 text-lg">{year} End of Year Showdown</p>
          </motion.div>
          
          {/* Prize Pool */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="inline-block bg-gradient-to-r from-yellow-500/20 via-amber-500/20 to-yellow-500/20 border border-yellow-500/50 rounded-2xl px-8 py-4 mb-4"
          >
            <p className="text-yellow-400 text-sm font-bold">💰 PRIZE POOL 💰</p>
            <p className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-amber-500">
              ${bonus_pool?.toLocaleString()}
            </p>
            <p className="text-yellow-200/70 text-sm mt-1">End of Year Bonus</p>
          </motion.div>
          
          {/* Days Remaining */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex items-center justify-center gap-2 text-zinc-400"
          >
            <Calendar className="w-4 h-4" />
            <span className="font-bold text-white">{days_remaining}</span> days remaining
          </motion.div>
        </div>
      </div>

      {/* VS Battle Section */}
      <div className="px-4 py-6">
        <div className="max-w-4xl mx-auto">
          {teams && teams.length >= 2 && (
            <div className="relative">
              {/* Qualification Threshold */}
              <div className="mb-4 text-center">
                <span className="px-3 py-1 bg-purple-500/20 border border-purple-500/30 rounded-full text-sm text-purple-300">
                  Qualification: {(data?.qualification_threshold || 2000000).toLocaleString()} points
                </span>
              </div>
              
              {/* Progress Bar - Points Based */}
              <div className="mb-8">
                <div className="flex justify-between text-sm mb-2">
                  <span className="font-bold" style={{ color: teams[0]?.team_id === 'bloods' ? '#ef4444' : '#3b82f6' }}>
                    {teams[0]?.name} - {(teams[0]?.total_points || 0).toLocaleString()} pts
                    {teams[0]?.is_qualified && <span className="ml-2 text-green-400">✓</span>}
                  </span>
                  <span className="font-bold" style={{ color: teams[1]?.team_id === 'bloods' ? '#ef4444' : '#3b82f6' }}>
                    {(teams[1]?.total_points || 0).toLocaleString()} pts - {teams[1]?.name}
                    {teams[1]?.is_qualified && <span className="ml-2 text-green-400">✓</span>}
                  </span>
                </div>
                <div className="h-6 bg-zinc-800 rounded-full overflow-hidden flex">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${teams[0]?.points_percentage || 50}%` }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="h-full flex items-center justify-end pr-2"
                    style={{ backgroundColor: teams[0]?.team_id === 'bloods' ? '#dc2626' : '#2563eb' }}
                  >
                    <span className="text-xs font-bold text-white">
                      {teams[0]?.points_percentage}%
                    </span>
                  </motion.div>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${teams[1]?.points_percentage || 50}%` }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="h-full flex items-center justify-start pl-2"
                    style={{ backgroundColor: teams[1]?.team_id === 'bloods' ? '#dc2626' : '#2563eb' }}
                  >
                    <span className="text-xs font-bold text-white">
                      {teams[1]?.points_percentage}%
                    </span>
                  </motion.div>
                </div>
                {data?.lead_points > 0 && (
                  <p className="text-center text-sm text-zinc-500 mt-2">
                    <span style={{ color: teams[0]?.is_winning ? (teams[0]?.team_id === 'bloods' ? '#ef4444' : '#3b82f6') : (teams[1]?.team_id === 'bloods' ? '#ef4444' : '#3b82f6') }} className="font-bold">
                      {teams[0]?.is_winning ? teams[0]?.name : teams[1]?.name}
                    </span>
                    {" "}leads by{" "}
                    <span className="text-white font-bold">{data?.lead_points?.toLocaleString()} pts</span>
                  </p>
                )}
              </div>

              {/* Team Cards */}
              <div className="grid md:grid-cols-2 gap-6">
                {teams.map((team, index) => (
                  <motion.div
                    key={team.team_id}
                    initial={{ opacity: 0, x: index === 0 ? -50 : 50 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + index * 0.2 }}
                    className={`relative overflow-hidden rounded-2xl border-2 ${
                      team.is_winning 
                        ? "border-yellow-500/50 shadow-lg shadow-yellow-500/20" 
                        : "border-zinc-700"
                    }`}
                    style={{ borderColor: team.is_winning ? undefined : team.color + "50" }}
                  >
                    {/* Team Header */}
                    <div 
                      className="p-6 text-center"
                      style={{ 
                        background: `linear-gradient(180deg, ${team.color}30 0%, transparent 100%)` 
                      }}
                    >
                      {team.is_winning && (
                        <div className="absolute top-2 right-2">
                          <Crown className="w-8 h-8 text-yellow-500 animate-pulse" />
                        </div>
                      )}
                      
                      <div className="text-4xl mb-2">{team.icon}</div>
                      <h2 
                        className="text-2xl font-black"
                        style={{ color: team.color }}
                      >
                        {team.name}
                      </h2>
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <span className="text-zinc-400 text-sm">Position:</span>
                        {team.position === 1 ? (
                          <span className="bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full text-sm font-bold">
                            #1 LEADING
                          </span>
                        ) : (
                          <span className="bg-zinc-700 text-zinc-400 px-2 py-0.5 rounded-full text-sm font-bold">
                            #{team.position}
                          </span>
                        )}
                      </div>
                    </div>
                    
                    {/* Team Stats */}
                    <div className="p-6 bg-zinc-900/50">
                      {/* Qualification Status */}
                      {!team.is_qualified && (
                        <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                          <div className="flex items-center gap-2 mb-2">
                            <AlertTriangle className="w-4 h-4 text-yellow-500" />
                            <p className="text-yellow-400 text-sm font-bold">NOT QUALIFIED YET</p>
                          </div>
                          <p className="text-xs text-zinc-400">
                            Need ${team.revenue_to_qualify?.toLocaleString()} more to hit $1.5M qualification
                          </p>
                          <div className="mt-2 h-2 bg-zinc-800 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-yellow-500 rounded-full"
                              style={{ width: `${team.qualification_progress}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-zinc-500 mt-1">{team.qualification_progress?.toFixed(1)}% to qualification</p>
                        </div>
                      )}
                      
                      {team.is_qualified && (
                        <div className="mb-4 p-3 bg-green-500/10 border border-green-500/30 rounded-xl">
                          <p className="text-green-400 text-sm font-bold flex items-center gap-2">
                            <Trophy className="w-4 h-4" />
                            QUALIFIED FOR BONUS!
                          </p>
                        </div>
                      )}
                      
                      <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="text-center p-3 bg-zinc-800/50 rounded-xl">
                          <p className="text-zinc-500 text-xs">Team Revenue</p>
                          <p className="text-xl font-bold text-white">
                            ${team.total_revenue.toLocaleString()}
                          </p>
                        </div>
                        <div className="text-center p-3 bg-zinc-800/50 rounded-xl">
                          <p className="text-zinc-500 text-xs">Total Jobs</p>
                          <p className="text-xl font-bold text-white">
                            {team.total_jobs}
                          </p>
                        </div>
                      </div>
                      
                      {/* Bonus Rules Info */}
                      <div 
                        className={`p-4 rounded-xl mb-6 ${!team.is_qualified && team.is_winning ? 'opacity-50' : ''}`}
                        style={{ backgroundColor: team.color + "20" }}
                      >
                        {team.is_winning ? (
                          <>
                            <p className="text-sm font-medium" style={{ color: team.color }}>
                              {team.is_qualified ? 'Total Bonus Pool' : 'Potential Bonus Pool (if qualified)'}
                            </p>
                            <p className="text-3xl font-black text-white">
                              {team.is_qualified ? `$${bonus_pool?.toLocaleString()}` : (
                                <span className="flex items-center gap-2">
                                  <Lock className="w-6 h-6" />
                                  Locked
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-zinc-400 mt-1">
                              Split by each member's % of team revenue
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-medium" style={{ color: team.color }}>
                              Top Performer Bonus
                            </p>
                            <p className="text-3xl font-black text-white">
                              ${losing_team_bonus?.toLocaleString()}
                            </p>
                            <p className="text-xs text-zinc-400 mt-1">
                              Top salesman only (must hit ${(losing_team_minimum/1000).toFixed(0)}K minimum)
                            </p>
                          </>
                        )}
                      </div>
                      
                      {/* Team Members */}
                      <div>
                        <p className="text-sm font-bold text-zinc-400 mb-3">SQUAD</p>
                        <div className="space-y-2">
                          {team.members.map((member, mIndex) => (
                            <div 
                              key={member.id}
                              className={`flex items-center gap-3 p-3 rounded-xl ${
                                member.projected_bonus > 0 
                                  ? 'bg-green-500/10 border border-green-500/30' 
                                  : 'bg-zinc-800/50'
                              }`}
                            >
                              <div className="flex items-center justify-center w-8 h-8 rounded-full bg-zinc-700 text-lg">
                                {member.rank_icon}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-white truncate">
                                  {member.name}
                                  {member.id === currentUser?.id && (
                                    <span className="ml-2 text-[10px] bg-firestone-orange/20 text-firestone-orange px-2 py-0.5 rounded-full">
                                      YOU
                                    </span>
                                  )}
                                  {member.is_top_performer && !team.is_winning && (
                                    <span className="ml-2 text-[10px] bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full">
                                      TOP
                                    </span>
                                  )}
                                </p>
                                <p 
                                  className="text-xs"
                                  style={{ color: member.rank_color }}
                                >
                                  {member.rank}
                                  {team.is_winning && member.revenue_percentage > 0 && (
                                    <span className="text-zinc-500 ml-2">
                                      ({member.revenue_percentage}% of team)
                                    </span>
                                  )}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-white">
                                  ${member.revenue.toLocaleString()}
                                </p>
                                {member.projected_bonus > 0 ? (
                                  <p className="text-xs text-green-400 font-bold">
                                    +${member.projected_bonus.toLocaleString()} bonus
                                  </p>
                                ) : member.is_top_performer && member.revenue_to_qualify > 0 ? (
                                  <p className="text-xs text-yellow-400">
                                    ${member.revenue_to_qualify.toLocaleString()} to qualify
                                  </p>
                                ) : (
                                  <p className="text-xs text-zinc-500">
                                    {member.jobs_completed} jobs
                                  </p>
                                )}
                              </div>
                              {mIndex === 0 && (
                                <Star className="w-4 h-4 text-yellow-500" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Scoring Criteria */}
      <div className="px-4 py-6">
        <div className="max-w-4xl mx-auto">
          <div className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Info className="w-5 h-5 text-purple-400" />
              Points Scoring System
            </h3>
            
            <div className="grid md:grid-cols-2 gap-6">
              {/* Earn Points */}
              <div>
                <p className="font-bold text-green-400 mb-3 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  EARN POINTS
                </p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-green-400" />
                      Revenue
                    </span>
                    <span className="text-white font-bold">1:1 pts</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      High Margin Jobs (&gt;45%)
                    </span>
                    <span className="text-emerald-400 font-bold">1.25x pts</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-400" />
                      Referral Jobs
                    </span>
                    <span className="text-blue-400 font-bold">1.25x pts</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <Camera className="w-4 h-4 text-teal-400" />
                      Yard Sign Photos
                    </span>
                    <span className="text-teal-400 font-bold">+500 pts each</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <Zap className="w-4 h-4 text-yellow-400" />
                      Fast Close (&lt;48hrs)
                    </span>
                    <span className="text-yellow-400 font-bold">2x pts</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-green-400" />
                      Early Check-In (&lt;9 AM)
                    </span>
                    <span className="text-green-400 font-bold">+500 pts</span>
                  </div>
                </div>
              </div>
              
              {/* Lose Points */}
              <div>
                <p className="font-bold text-red-400 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  PENALTIES
                </p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 bg-red-500/5 border border-red-500/20 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-red-400" />
                      Late Check-In (&gt;9 AM)
                    </span>
                    <span className="text-red-400 font-bold">-2000 pts</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-red-500/5 border border-red-500/20 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <Home className="w-4 h-4 text-red-400" />
                      No Yard Sign After Check-In
                    </span>
                    <span className="text-red-400 font-bold">-2000 pts</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-red-500/5 border border-red-500/20 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-red-400" />
                      Late COC (&gt;24hrs after install)
                    </span>
                    <span className="text-red-400 font-bold">-2000 pts</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-red-500/5 border border-red-500/20 rounded-lg">
                    <span className="text-zinc-300 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-red-400" />
                      Slow Lead Contact (&gt;1hr)
                    </span>
                    <span className="text-red-400 font-bold">-2000 pts</span>
                  </div>
                </div>
                
                <div className="mt-4 p-3 bg-purple-500/10 border border-purple-500/30 rounded-lg">
                  <p className="text-sm text-purple-300 flex items-center gap-2">
                    <Target className="w-4 h-4" />
                    <span>
                      <strong>Qualification:</strong> 2,000,000 points to qualify for bonus pool
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* How It Works */}
      <div className="px-4 py-6">
        <div className="max-w-4xl mx-auto">
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Target className="w-5 h-5 text-firestone-orange" />
              How The Bonus Works
            </h3>
            <div className="grid md:grid-cols-2 gap-4 mb-4">
              {/* Winning Team Rules */}
              <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-xl">
                <div className="flex items-center gap-2 mb-3">
                  <Crown className="w-5 h-5 text-green-400" />
                  <p className="font-bold text-green-400">WINNING TEAM</p>
                </div>
                <ul className="space-y-2 text-sm text-zinc-300">
                  <li className="flex items-start gap-2">
                    <span className="text-green-400">•</span>
                    <span>Must hit <span className="text-yellow-400 font-bold">2M points</span> to qualify</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-green-400">•</span>
                    <span><span className="text-green-400 font-bold">$20K</span> pool split by individual's % of team points</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-green-400">•</span>
                    <span>Example: 50% of points = 50% of $20K = <span className="text-green-400">$10K</span></span>
                  </li>
                </ul>
              </div>
              
              {/* Losing Team Rules */}
              <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                <div className="flex items-center gap-2 mb-3">
                  <Medal className="w-5 h-5 text-blue-400" />
                  <p className="font-bold text-blue-400">LOSING TEAM</p>
                </div>
                <ul className="space-y-2 text-sm text-zinc-300">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    <span>Top salesman only gets bonus</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    <span>Must hit <span className="text-yellow-400 font-bold">$750K</span> minimum to qualify</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-400">•</span>
                    <span>Bonus: <span className="text-blue-400 font-bold">$5,000</span></span>
                  </li>
                </ul>
              </div>
            </div>
            
            <div className="p-3 bg-zinc-800/50 rounded-xl text-center">
              <p className="text-sm text-zinc-400">
                🗓️ Final payout on <span className="text-white font-bold">December 31st</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Trash Talk Board */}
      <div className="px-4 py-6">
        <div className="max-w-4xl mx-auto">
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-firestone-orange" />
              Trash Talk Board
              <span className="text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded-full ml-2">
                🔥 LIVE
              </span>
            </h3>
            
            {/* Message Input */}
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && sendTrashTalk()}
                placeholder="Talk your trash... 🗣️"
                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:outline-none focus:border-firestone-orange"
                maxLength={200}
              />
              <button
                onClick={sendTrashTalk}
                disabled={sendingMessage || !newMessage.trim()}
                className="px-6 py-3 bg-firestone-orange hover:bg-firestone-amber disabled:opacity-50 disabled:cursor-not-allowed rounded-xl text-white font-bold transition-colors flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </div>
            
            {/* Messages */}
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {trashTalks.length === 0 ? (
                <div className="text-center py-8 text-zinc-500">
                  <MessageCircle className="w-12 h-12 mx-auto mb-2 opacity-30" />
                  <p>No trash talk yet. Be the first to start! 🔥</p>
                </div>
              ) : (
                trashTalks.map((talk, index) => {
                  // Determine team color based on rep
                  const isBlood = teams?.[0]?.members?.some(m => m.id === talk.rep_id);
                  const teamColor = isBlood ? "#EF4444" : "#3B82F6";
                  const teamName = isBlood ? "Bloods" : "Crips";
                  
                  return (
                    <motion.div
                      key={talk.id || index}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3 bg-zinc-800/50 rounded-xl border-l-4"
                      style={{ borderLeftColor: teamColor }}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-bold text-white flex items-center gap-2">
                            {talk.rep_name}
                            <span 
                              className="text-[10px] px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: teamColor + "20", color: teamColor }}
                            >
                              {teamName}
                            </span>
                          </p>
                          <p className="text-zinc-300 mt-1">{talk.message}</p>
                        </div>
                        <p className="text-xs text-zinc-500">
                          {talk.created_at ? new Date(talk.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </p>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Total Stats */}
      <div className="px-4 py-6">
        <div className="max-w-4xl mx-auto">
          <div className="bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/30 rounded-2xl p-6 text-center">
            <p className="text-purple-400 text-sm font-bold mb-2">COMBINED TEAM REVENUE</p>
            <p className="text-4xl font-black text-white">${total_revenue?.toLocaleString()}</p>
            <p className="text-zinc-400 text-sm mt-2">
              Both teams pushing for ${qualification_threshold?.toLocaleString()} qualification
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeamCompetitionPage;
