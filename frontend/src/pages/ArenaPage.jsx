import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Swords, Zap, Trophy, Flame, Star, Target, Crown,
  MessageSquare, Award, TrendingUp, TrendingDown, Send, X
} from "lucide-react";

const ArenaPage = ({ currentUser, API }) => {
  const [reps, setReps] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [trashTalk, setTrashTalk] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("rankings");
  const [showChallengeModal, setShowChallengeModal] = useState(false);
  const [newChallenge, setNewChallenge] = useState({
    opponent_id: "",
    opponent_name: "",
    challenge_type: "revenue",
    target: 5000,
  });
  const [newMessage, setNewMessage] = useState("");

  const fetchData = useCallback(async () => {
    try {
      const [repsRes, challengesRes, trashTalkRes] = await Promise.all([
        axios.get(`${API}/reps`),
        axios.get(`${API}/arena/challenges`),
        axios.get(`${API}/arena/trashtalk`),
      ]);
      setReps(repsRes.data.filter((r) => r.role !== "admin"));
      setChallenges(challengesRes.data);
      setTrashTalk(trashTalkRes.data);
    } catch (e) {
      console.error("Error fetching arena data:", e);
    }
    setIsLoading(false);
  }, [API]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const createChallenge = async () => {
    if (!newChallenge.opponent_id) return;
    try {
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 7);
      
      await axios.post(`${API}/arena/challenges`, {
        challenger_id: currentUser.id,
        challenger_name: currentUser.name,
        ...newChallenge,
        date_ends: endDate.toISOString(),
      });
      setShowChallengeModal(false);
      setNewChallenge({ opponent_id: "", opponent_name: "", challenge_type: "revenue", target: 5000 });
      fetchData();
    } catch (e) {
      console.error("Error creating challenge:", e);
    }
  };

  const postTrashTalk = async () => {
    if (!newMessage.trim()) return;
    try {
      await axios.post(`${API}/arena/trashtalk`, {
        rep_id: currentUser.id,
        rep_name: currentUser.name,
        message: newMessage,
      });
      setNewMessage("");
      fetchData();
    } catch (e) {
      console.error("Error posting trash talk:", e);
    }
  };

  // XP Level system - Call of Duty Style Military Ranks
  const levels = [
    { name: "Recruit", minXP: 0, color: "text-zinc-400", icon: "⭐" },
    { name: "Private", minXP: 1000, color: "text-blue-400", icon: "⭐⭐" },
    { name: "Corporal", minXP: 2500, color: "text-green-400", icon: "🎖️" },
    { name: "Sergeant", minXP: 5000, color: "text-purple-400", icon: "🎖️🎖️" },
    { name: "Lieutenant", minXP: 10000, color: "text-yellow-400", icon: "🏅" },
    { name: "Captain", minXP: 20000, color: "text-orange-400", icon: "🏅🏅" },
    { name: "Major", minXP: 35000, color: "text-red-400", icon: "🌟" },
    { name: "Colonel", minXP: 50000, color: "text-amber-400", icon: "🌟🌟" },
    { name: "General", minXP: 75000, color: "text-firestone-orange", icon: "⚔️" },
    { name: "Commander", minXP: 100000, color: "text-gradient bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent", icon: "👑" },
  ];

  const getLevel = (xp) => {
    for (let i = levels.length - 1; i >= 0; i--) {
      if (xp >= levels[i].minXP) return levels[i];
    }
    return levels[0];
  };

  const getNextLevel = (xp) => {
    for (let i = 0; i < levels.length; i++) {
      if (xp < levels[i].minXP) return levels[i];
    }
    return null;
  };

  // Daily missions (mock data)
  const dailyMissions = [
    { id: 1, name: "Make 5 Calls", xp: 50, progress: 3, target: 5, completed: false },
    { id: 2, name: "Schedule 2 Inspections", xp: 100, progress: 2, target: 2, completed: true },
    { id: 3, name: "Close 1 Deal", xp: 200, progress: 0, target: 1, completed: false },
    { id: 4, name: "Knock 20 Doors", xp: 75, progress: 15, target: 20, completed: false },
  ];

  // Power rankings with streaks
  const rankedReps = [...reps].sort((a, b) => (b.stats?.revenue || 0) - (a.stats?.revenue || 0));

  const tabs = [
    { id: "rankings", label: "Rankings", icon: Trophy },
    { id: "challenges", label: "Challenges", icon: Swords },
    { id: "missions", label: "Missions", icon: Target },
    { id: "trashtalk", label: "Trash Talk", icon: MessageSquare },
  ];

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  const currentXP = currentUser.xp || 0;
  const currentLevel = getLevel(currentXP);
  const nextLevel = getNextLevel(currentXP);
  const xpProgress = nextLevel
    ? ((currentXP - currentLevel.minXP) / (nextLevel.minXP - currentLevel.minXP)) * 100
    : 100;

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="arena-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Swords className="w-8 h-8 text-firestone-orange" />
            The Arena
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Compete, challenge, and dominate</p>
        </div>
      </div>

      {/* XP Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card rounded-xl p-6 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-firestone-orange/10 rounded-full blur-3xl" />
        
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
              <Zap className="w-8 h-8 text-white" />
            </div>
            <div>
              <p className="text-sm text-zinc-500">Current Level</p>
              <p className={`font-heading text-2xl font-bold ${currentLevel.color}`}>
                {currentLevel.name}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-zinc-500">Total XP</p>
            <p className="font-heading text-3xl font-bold">{currentXP.toLocaleString()}</p>
          </div>
        </div>

        {nextLevel && (
          <div>
            <div className="flex justify-between kpi-label !mt-0 mb-2">
              <span>{currentLevel.name}</span>
              <span>{nextLevel.name}</span>
            </div>
            <div className="xp-bar">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${xpProgress}%` }}
                className="xp-bar-fill"
              />
            </div>
            <p className="kpi-label !mt-2">
              {(nextLevel.minXP - currentXP).toLocaleString()} XP to {nextLevel.name}
            </p>
          </div>
        )}
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? "bg-firestone-orange/20 text-firestone-orange"
                : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
            }`}
            data-testid={`arena-tab-${tab.id}`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Rankings Tab */}
      {activeTab === "rankings" && (
        <div className="glass-card rounded-xl p-6">
          <h2 className="font-heading text-xl font-semibold mb-6 flex items-center gap-2">
            <Crown className="w-6 h-6 text-yellow-400" />
            Power Rankings
          </h2>

          <div className="space-y-3">
            {rankedReps.map((rep, index) => {
              const level = getLevel(rep.xp || 0);
              const isHot = rep.hot_streak || Math.random() > 0.7;
              const isCold = !isHot && Math.random() > 0.7;
              
              return (
                <motion.div
                  key={rep.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`flex items-center justify-between p-4 rounded-xl ${
                    index === 0
                      ? "bg-gradient-to-r from-yellow-500/10 to-transparent border border-yellow-500/20"
                      : "bg-zinc-900/50"
                  } ${isHot ? "hot-streak" : ""}`}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-heading font-bold ${
                        index === 0
                          ? "bg-yellow-500 text-black"
                          : index === 1
                          ? "bg-gray-400 text-black"
                          : index === 2
                          ? "bg-amber-700 text-white"
                          : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {index + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{rep.name}</p>
                        {isHot && <Flame className="w-4 h-4 text-red-500" />}
                        {isCold && <TrendingDown className="w-4 h-4 text-blue-400" />}
                      </div>
                      <p className={`text-xs ${level.color}`}>{level.name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-heading font-bold text-lg">
                      ${(rep.stats?.revenue || 0).toLocaleString()}
                    </p>
                    <p className="kpi-label">{rep.xp || 0} XP</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Challenges Tab */}
      {activeTab === "challenges" && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="font-heading text-xl font-semibold">Head-to-Head Challenges</h2>
            <button
              onClick={() => setShowChallengeModal(true)}
              className="px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm"
              data-testid="new-challenge-btn"
            >
              Challenge Someone
            </button>
          </div>

          {challenges.length === 0 ? (
            <div className="glass-card rounded-xl p-10 text-center">
              <Swords className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
              <p className="text-zinc-500">No active challenges</p>
              <p className="text-zinc-600 text-sm">Be the first to throw down the gauntlet!</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {challenges.map((challenge) => (
                <motion.div
                  key={challenge.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="vs-card p-6"
                >
                  <div className="vs-badge">VS</div>
                  <div className="flex justify-between items-center">
                    <div className="text-center">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center text-white text-xl font-bold mx-auto mb-2">
                        {challenge.challenger_name.charAt(0)}
                      </div>
                      <p className="font-medium text-sm">{challenge.challenger_name}</p>
                      <p className="text-firestone-orange font-heading font-bold">
                        ${challenge.challenger_progress.toLocaleString()}
                      </p>
                    </div>
                    <div className="text-center px-6">
                      <p className="kpi-label !mt-0 mb-1">Target</p>
                      <p className="font-heading font-bold text-lg">
                        ${challenge.target.toLocaleString()}
                      </p>
                      <p className="kpi-label">{challenge.challenge_type}</p>
                    </div>
                    <div className="text-center">
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white text-xl font-bold mx-auto mb-2">
                        {challenge.opponent_name.charAt(0)}
                      </div>
                      <p className="font-medium text-sm">{challenge.opponent_name}</p>
                      <p className="text-blue-400 font-heading font-bold">
                        ${challenge.opponent_progress.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Missions Tab */}
      {activeTab === "missions" && (
        <div className="glass-card rounded-xl p-6">
          <h2 className="font-heading text-xl font-semibold mb-6 flex items-center gap-2">
            <Target className="w-6 h-6 text-firestone-orange" />
            Daily Missions
          </h2>

          <div className="space-y-4">
            {dailyMissions.map((mission, index) => (
              <motion.div
                key={mission.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`p-4 rounded-xl ${
                  mission.completed
                    ? "bg-green-500/10 border border-green-500/20"
                    : "bg-zinc-900/50"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    {mission.completed ? (
                      <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center">
                        <Award className="w-4 h-4 text-white" />
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center">
                        <Target className="w-4 h-4 text-zinc-500" />
                      </div>
                    )}
                    <span className="font-medium">{mission.name}</span>
                  </div>
                  <span className="text-firestone-amber font-heading font-bold">
                    +{mission.xp} XP
                  </span>
                </div>
                <div className="ml-11">
                  <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(mission.progress / mission.target) * 100}%` }}
                      className={`h-full rounded-full ${
                        mission.completed ? "bg-green-500" : "bg-firestone-orange"
                      }`}
                    />
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    {mission.progress} / {mission.target}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Trash Talk Tab */}
      {activeTab === "trashtalk" && (
        <div className="glass-card rounded-xl p-6">
          <h2 className="font-heading text-xl font-semibold mb-6 flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-firestone-orange" />
            Trash Talk Board
          </h2>

          {/* Post new message */}
          <div className="flex gap-3 mb-6">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Talk your trash..."
              className="flex-1 px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
              onKeyDown={(e) => e.key === "Enter" && postTrashTalk()}
              data-testid="trash-talk-input"
            />
            <button
              onClick={postTrashTalk}
              className="px-4 py-3 bg-firestone-orange text-white rounded-lg hover:bg-firestone-orange/90 transition-colors"
              data-testid="post-trash-talk-btn"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {trashTalk.length === 0 ? (
              <p className="text-center text-zinc-500 py-6">No trash talk yet. Be the first!</p>
            ) : (
              trashTalk.map((talk, index) => (
                <motion.div
                  key={talk.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.03 }}
                  className="flex items-start gap-3 p-3 bg-zinc-900/50 rounded-lg"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold flex-shrink-0">
                    {talk.rep_name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{talk.rep_name}</span>
                      <span className="text-xs text-zinc-600">
                        {new Date(talk.date_posted).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-zinc-300 mt-1">{talk.message}</p>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Challenge Modal */}
      {showChallengeModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card rounded-2xl p-6 w-full max-w-md"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-heading text-xl font-semibold">Create Challenge</h3>
              <button
                onClick={() => setShowChallengeModal(false)}
                className="p-2 hover:bg-zinc-800 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-zinc-500 block mb-2">Challenge</label>
                <select
                  value={newChallenge.opponent_id}
                  onChange={(e) => {
                    const selected = reps.find((r) => r.id === e.target.value);
                    setNewChallenge({
                      ...newChallenge,
                      opponent_id: e.target.value,
                      opponent_name: selected?.name || "",
                    });
                  }}
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  data-testid="challenge-opponent-select"
                >
                  <option value="">Select opponent</option>
                  {reps
                    .filter((r) => r.id !== currentUser.id)
                    .map((rep) => (
                      <option key={rep.id} value={rep.id}>
                        {rep.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-zinc-500 block mb-2">Challenge Type</label>
                <select
                  value={newChallenge.challenge_type}
                  onChange={(e) =>
                    setNewChallenge({ ...newChallenge, challenge_type: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  data-testid="challenge-type-select"
                >
                  <option value="revenue">Revenue</option>
                  <option value="jobs">Jobs Closed</option>
                  <option value="leads">Leads Generated</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-zinc-500 block mb-2">Target Amount</label>
                <input
                  type="number"
                  value={newChallenge.target}
                  onChange={(e) =>
                    setNewChallenge({ ...newChallenge, target: parseFloat(e.target.value) })
                  }
                  className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                  data-testid="challenge-target-input"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowChallengeModal(false)}
                className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                onClick={createChallenge}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                data-testid="submit-challenge-btn"
              >
                Challenge!
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default ArenaPage;
