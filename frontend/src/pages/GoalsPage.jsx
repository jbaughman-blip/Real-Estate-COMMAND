import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target, Trophy, TrendingUp, Plus, Edit2, Trash2, Check, X,
  Calendar, Users, User, DollarSign, FileText, Award,
  Gift, Settings, Send
} from "lucide-react";
import { toast } from "sonner";

// Goal Categories - Simplified: Revenue, Leads, Claims, Proposals
const GOAL_CATEGORIES = [
  { id: "revenue", label: "Revenue", icon: DollarSign, color: "text-green-400", bgColor: "bg-green-500", unit: "$", prefix: "$" },
  { id: "leads", label: "Leads Generated", icon: Users, color: "text-blue-400", bgColor: "bg-blue-500", unit: "#", prefix: "" },
  { id: "claims", label: "Claims Filed", icon: FileText, color: "text-purple-400", bgColor: "bg-purple-500", unit: "#", prefix: "" },
  { id: "proposals", label: "Retail Proposals Sent", icon: Send, color: "text-orange-400", bgColor: "bg-orange-500", unit: "#", prefix: "" },
];

// Default Incentive Benchmarks - Simplified with Target and Award
const DEFAULT_BENCHMARKS = {
  revenue: { target: 50000, award: 500 },
  leads: { target: 20, award: 200 },
  claims: { target: 10, award: 150 },
  proposals: { target: 15, award: 175 },
};

const GoalsPage = ({ currentUser, reps = [] }) => {
  const [activeView, setActiveView] = useState("weekly");
  const [activeScope, setActiveScope] = useState("team");
  const [goals, setGoals] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBenchmarkModal, setShowBenchmarkModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [benchmarks, setBenchmarks] = useState(DEFAULT_BENCHMARKS);
  const [formData, setFormData] = useState({
    title: "",
    category: "revenue",
    target: 0,
    current: 0,
    period: "weekly",
    scope: "team",
    assignee: "",
    description: "",
  });

  // Load goals and benchmarks from localStorage
  useEffect(() => {
    // Load goals
    const savedGoals = localStorage.getItem("firestone_goals_v3");
    if (savedGoals) {
      setGoals(JSON.parse(savedGoals));
    } else {
      // Initialize with sample goals
      const sampleGoals = [
        {
          id: "1",
          title: "Weekly Team Revenue",
          category: "revenue",
          target: 50000,
          current: 32500,
          period: "weekly",
          scope: "team",
          description: "Close $50K in revenue this week",
          createdAt: new Date().toISOString(),
        },
        {
          id: "2",
          title: "Monthly Leads Target",
          category: "leads",
          target: 100,
          current: 67,
          period: "monthly",
          scope: "team",
          description: "Generate 100 new leads this month",
          createdAt: new Date().toISOString(),
        },
        {
          id: "3",
          title: "Weekly Claims Filed",
          category: "claims",
          target: 15,
          current: 8,
          period: "weekly",
          scope: "team",
          description: "File 15 insurance claims this week",
          createdAt: new Date().toISOString(),
        },
      ];
      setGoals(sampleGoals);
      localStorage.setItem("firestone_goals_v3", JSON.stringify(sampleGoals));
    }
    
    // Load benchmarks
    const savedBenchmarks = localStorage.getItem("firestone_benchmarks_v2");
    if (savedBenchmarks) {
      setBenchmarks(JSON.parse(savedBenchmarks));
    }
  }, [currentUser]);

  const saveGoals = (newGoals) => {
    setGoals(newGoals);
    localStorage.setItem("firestone_goals_v3", JSON.stringify(newGoals));
  };

  const saveBenchmarks = (newBenchmarks) => {
    setBenchmarks(newBenchmarks);
    localStorage.setItem("firestone_benchmarks_v2", JSON.stringify(newBenchmarks));
    toast.success("Benchmarks saved!");
  };

  const filteredGoals = goals.filter(g => 
    g.period === activeView && g.scope === activeScope
  );

  // Check if target is hit
  const isTargetHit = (goal) => {
    const benchmark = benchmarks[goal.category];
    if (!benchmark) return false;
    return goal.current >= benchmark.target;
  };

  const getProgress = (goal) => {
    if (goal.target === 0) return 0;
    return Math.min(100, Math.round((goal.current / goal.target) * 100));
  };

  const getProgressColor = (progress) => {
    if (progress >= 100) return "bg-green-500";
    if (progress >= 75) return "bg-blue-500";
    if (progress >= 50) return "bg-yellow-500";
    if (progress >= 25) return "bg-orange-500";
    return "bg-red-500";
  };

  const formatValue = (value, category) => {
    const cat = GOAL_CATEGORIES.find(c => c.id === category);
    if (!cat) return value;
    if (cat.prefix === "$") return `$${value.toLocaleString()}`;
    return value.toLocaleString();
  };

  const handleSubmit = () => {
    if (!formData.title || formData.target <= 0) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (editingGoal) {
      const updated = goals.map(g => 
        g.id === editingGoal.id ? { ...g, ...formData } : g
      );
      saveGoals(updated);
      toast.success("Goal updated!");
    } else {
      const newGoal = {
        id: Date.now().toString(),
        ...formData,
        createdAt: new Date().toISOString(),
      };
      saveGoals([...goals, newGoal]);
      toast.success("Goal added!");
    }

    setShowAddModal(false);
    setEditingGoal(null);
    resetForm();
  };

  const handleDelete = (goalId) => {
    if (!window.confirm("Delete this goal?")) return;
    const updated = goals.filter(g => g.id !== goalId);
    saveGoals(updated);
    toast.success("Goal deleted");
  };

  const updateProgress = (goalId, newCurrent) => {
    const updated = goals.map(g => 
      g.id === goalId ? { ...g, current: newCurrent } : g
    );
    saveGoals(updated);
    toast.success("Progress updated!");
  };

  const resetForm = () => {
    setFormData({
      title: "",
      category: "revenue",
      target: 0,
      current: 0,
      period: activeView,
      scope: activeScope,
      assignee: activeScope === "individual" ? (currentUser?.name || "") : "",
      description: "",
    });
  };

  const openEdit = (goal) => {
    setEditingGoal(goal);
    setFormData({
      title: goal.title,
      category: goal.category,
      target: goal.target,
      current: goal.current,
      period: goal.period,
      scope: goal.scope,
      assignee: goal.assignee || "",
      description: goal.description || "",
    });
    setShowAddModal(true);
  };

  // Stats summary
  const teamStats = {
    totalGoals: filteredGoals.length,
    completed: filteredGoals.filter(g => getProgress(g) >= 100).length,
    avgProgress: filteredGoals.length > 0 
      ? Math.round(filteredGoals.reduce((sum, g) => sum + getProgress(g), 0) / filteredGoals.length)
      : 0,
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 p-4 lg:p-6" data-testid="goals-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
            <Target className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold">Goals Tracker</h1>
            <p className="text-sm text-zinc-500">Track revenue, leads, and claims</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowBenchmarkModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-medium transition-colors"
            data-testid="benchmarks-btn"
          >
            <Gift className="w-5 h-5 text-yellow-400" />
            <span className="hidden sm:inline">Incentives</span>
          </button>
          <button
            onClick={() => {
              resetForm();
              setEditingGoal(null);
              setShowAddModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium shadow-lg hover:shadow-firestone-orange/20 transition-shadow"
            data-testid="add-goal-btn"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden sm:inline">Add Goal</span>
          </button>
        </div>
      </div>

      {/* View Toggles */}
      <div className="flex flex-wrap gap-4 mb-6">
        {/* Period Toggle */}
        <div className="flex gap-1 p-1 bg-zinc-900 rounded-xl">
          <button
            onClick={() => setActiveView("weekly")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all ${
              activeView === "weekly"
                ? "bg-firestone-orange text-white shadow-lg"
                : "text-zinc-400 hover:text-white"
            }`}
            data-testid="weekly-tab"
          >
            <Calendar className="w-4 h-4" />
            Weekly
          </button>
          <button
            onClick={() => setActiveView("monthly")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all ${
              activeView === "monthly"
                ? "bg-firestone-orange text-white shadow-lg"
                : "text-zinc-400 hover:text-white"
            }`}
            data-testid="monthly-tab"
          >
            <Calendar className="w-4 h-4" />
            Monthly
          </button>
        </div>

        {/* Scope Toggle */}
        <div className="flex gap-1 p-1 bg-zinc-900 rounded-xl">
          <button
            onClick={() => setActiveScope("team")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all ${
              activeScope === "team"
                ? "bg-blue-500 text-white shadow-lg"
                : "text-zinc-400 hover:text-white"
            }`}
            data-testid="team-scope"
          >
            <Users className="w-4 h-4" />
            Team Goals
          </button>
          <button
            onClick={() => setActiveScope("individual")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium transition-all ${
              activeScope === "individual"
                ? "bg-purple-500 text-white shadow-lg"
                : "text-zinc-400 hover:text-white"
            }`}
            data-testid="individual-scope"
          >
            <User className="w-4 h-4" />
            Individual Goals
          </button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="glass-card rounded-xl p-4 text-center">
          <Target className="w-6 h-6 text-firestone-orange mx-auto mb-2" />
          <p className="text-2xl font-bold">{teamStats.totalGoals}</p>
          <p className="text-xs text-zinc-500">Active Goals</p>
        </div>
        <div className="glass-card rounded-xl p-4 text-center">
          <Trophy className="w-6 h-6 text-green-400 mx-auto mb-2" />
          <p className="text-2xl font-bold">{teamStats.completed}</p>
          <p className="text-xs text-zinc-500">Completed</p>
        </div>
        <div className="glass-card rounded-xl p-4 text-center">
          <TrendingUp className="w-6 h-6 text-blue-400 mx-auto mb-2" />
          <p className="text-2xl font-bold">{teamStats.avgProgress}%</p>
          <p className="text-xs text-zinc-500">Avg Progress</p>
        </div>
      </div>

      {/* Incentive Benchmarks Table */}
      <div className="glass-card rounded-xl p-5 mb-6" data-testid="benchmarks-summary">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-yellow-400" />
            <h3 className="font-semibold text-lg">Incentive Benchmarks</h3>
          </div>
          <button
            onClick={() => setShowBenchmarkModal(true)}
            className="text-sm text-firestone-orange hover:text-firestone-amber flex items-center gap-1"
          >
            <Settings className="w-4 h-4" />
            Edit
          </button>
        </div>
        
        {/* Clean Benchmark Table */}
        <div className="bg-zinc-800/50 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-zinc-800 text-left text-sm">
                <th className="px-4 py-3 font-medium text-zinc-400">Benchmark</th>
                <th className="px-4 py-3 font-medium text-zinc-400 text-right">Target</th>
                <th className="px-4 py-3 font-medium text-zinc-400 text-right">Award</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-700/50">
              {GOAL_CATEGORIES.map(cat => {
                const benchmark = benchmarks[cat.id];
                // Check if any goal in this category has hit the target
                const categoryGoals = goals.filter(g => g.category === cat.id);
                const hasHitTarget = categoryGoals.some(g => g.current >= (benchmark?.target || 0));
                
                return (
                  <tr 
                    key={cat.id} 
                    className={`transition-colors ${hasHitTarget ? 'bg-green-500/10' : 'hover:bg-zinc-800/30'}`}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 ${cat.bgColor} rounded-lg flex items-center justify-center`}>
                          <cat.icon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="font-medium">{cat.label}</p>
                          {hasHitTarget && (
                            <p className="text-xs text-green-400 flex items-center gap-1">
                              <Check className="w-3 h-3" /> Target Hit!
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="text-lg font-semibold">
                        {cat.prefix}{benchmark?.target?.toLocaleString() || 0}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className={`text-lg font-bold ${hasHitTarget ? 'text-green-400' : 'text-yellow-400'}`}>
                        ${benchmark?.award?.toLocaleString() || 0}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Goals Grid */}
      {filteredGoals.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGoals.map((goal, index) => {
            const progress = getProgress(goal);
            const category = GOAL_CATEGORIES.find(c => c.id === goal.category);
            const isCompleted = progress >= 100;
            const benchmark = benchmarks[goal.category];
            const hitBenchmark = goal.current >= (benchmark?.target || Infinity);

            return (
              <motion.div
                key={goal.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`glass-card rounded-xl p-5 relative ${isCompleted ? "border border-green-500/50 bg-green-500/5" : ""} ${hitBenchmark ? "ring-2 ring-yellow-500/50" : ""}`}
                data-testid={`goal-card-${goal.id}`}
              >
                {/* Award Badge when target hit */}
                {hitBenchmark && (
                  <div className="absolute -top-2 -right-2 w-10 h-10 bg-gradient-to-br from-yellow-500 to-amber-500 rounded-full flex items-center justify-center shadow-lg" title={`Award: $${benchmark?.award || 0}`}>
                    <Trophy className="w-5 h-5 text-white" />
                  </div>
                )}
                
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    {isCompleted ? (
                      <div className="w-10 h-10 bg-green-500 rounded-xl flex items-center justify-center shadow-lg">
                        <Check className="w-5 h-5 text-white" />
                      </div>
                    ) : (
                      <div className={`w-10 h-10 ${category?.bgColor || 'bg-zinc-700'} rounded-xl flex items-center justify-center`}>
                        {category?.icon && <category.icon className="w-5 h-5 text-white" />}
                      </div>
                    )}
                    <div>
                      <h3 className="font-heading font-semibold text-sm">{goal.title}</h3>
                      <p className={`text-xs ${category?.color || 'text-zinc-500'}`}>{category?.label}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openEdit(goal)}
                      className="p-1.5 hover:bg-zinc-700 rounded-lg transition-colors"
                      data-testid={`edit-goal-${goal.id}`}
                    >
                      <Edit2 className="w-4 h-4 text-zinc-500" />
                    </button>
                    <button
                      onClick={() => handleDelete(goal.id)}
                      className="p-1.5 hover:bg-red-500/20 rounded-lg transition-colors"
                      data-testid={`delete-goal-${goal.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-zinc-400">Progress</span>
                    <span className={`font-bold ${isCompleted ? "text-green-400" : "text-white"}`}>
                      {progress}%
                    </span>
                  </div>
                  <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.5 }}
                      className={`h-full ${getProgressColor(progress)} rounded-full`}
                    />
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-zinc-800/50 rounded-lg p-3 text-center">
                    <p className="text-xs text-zinc-500 mb-1">Current</p>
                    <p className="font-bold text-lg">{formatValue(goal.current, goal.category)}</p>
                  </div>
                  <div className="bg-zinc-800/50 rounded-lg p-3 text-center">
                    <p className="text-xs text-zinc-500 mb-1">Target</p>
                    <p className="font-bold text-lg">{formatValue(goal.target, goal.category)}</p>
                  </div>
                </div>

                {/* Quick Update */}
                <div className="flex gap-2">
                  <input
                    type="number"
                    defaultValue={goal.current}
                    onBlur={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      if (val !== goal.current) {
                        updateProgress(goal.id, val);
                      }
                    }}
                    className="flex-1 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                    placeholder="Update progress"
                    data-testid={`progress-input-${goal.id}`}
                  />
                  <button
                    onClick={() => updateProgress(goal.id, goal.target)}
                    className="px-3 py-2 bg-green-500/20 text-green-400 rounded-lg text-sm hover:bg-green-500/30 transition-colors"
                    title="Mark as complete"
                    data-testid={`complete-btn-${goal.id}`}
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>

                {/* Assignee for individual goals */}
                {goal.scope === "individual" && goal.assignee && (
                  <p className="text-xs text-zinc-500 mt-3 flex items-center gap-1 pt-3 border-t border-zinc-800">
                    <User className="w-3 h-3" />
                    Assigned to: <span className="text-zinc-300">{goal.assignee}</span>
                  </p>
                )}

                {/* Award Display when hit */}
                {hitBenchmark && (
                  <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between bg-yellow-500/10 -mx-5 -mb-5 px-5 py-3 rounded-b-xl">
                    <span className="text-sm text-yellow-400 flex items-center gap-2">
                      <Award className="w-4 h-4" />
                      Benchmark Hit!
                    </span>
                    <span className="text-lg font-bold text-green-400">+${benchmark?.award?.toLocaleString() || 0}</span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16 glass-card rounded-xl">
          <Target className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No {activeView} {activeScope} goals yet</h3>
          <p className="text-zinc-500 mb-6">Create your first goal to start tracking progress</p>
          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
            data-testid="add-first-goal-btn"
          >
            Add Goal
          </button>
        </div>
      )}

      {/* Add/Edit Goal Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
              data-testid="goal-modal"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold">
                  {editingGoal ? "Edit Goal" : "Add New Goal"}
                </h2>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                  data-testid="close-modal-btn"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {/* Title */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Goal Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g., Weekly Revenue Target"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                    data-testid="goal-title-input"
                  />
                </div>

                {/* Category Selection */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Goal Category *</label>
                  <div className="grid grid-cols-1 gap-2">
                    {GOAL_CATEGORIES.map(cat => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, category: cat.id })}
                        className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
                          formData.category === cat.id
                            ? `border-2 ${cat.bgColor.replace('bg-', 'border-')} bg-zinc-800`
                            : "border-zinc-700 hover:border-zinc-600"
                        }`}
                        data-testid={`category-${cat.id}`}
                      >
                        <div className={`w-10 h-10 ${cat.bgColor} rounded-lg flex items-center justify-center`}>
                          <cat.icon className="w-5 h-5 text-white" />
                        </div>
                        <div className="text-left flex-1">
                          <p className="font-medium text-sm">{cat.label}</p>
                          <p className="text-xs text-zinc-500">
                            {cat.unit === "$" ? "Dollar amount" : "Count"}
                          </p>
                        </div>
                        {formData.category === cat.id && (
                          <Check className={`w-5 h-5 ${cat.color}`} />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target & Current */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1.5">
                      Target {GOAL_CATEGORIES.find(c => c.id === formData.category)?.unit === "$" ? "($)" : "(#)"} *
                    </label>
                    <input
                      type="number"
                      value={formData.target}
                      onChange={(e) => setFormData({ ...formData, target: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                      data-testid="goal-target-input"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1.5">Current Progress</label>
                    <input
                      type="number"
                      value={formData.current}
                      onChange={(e) => setFormData({ ...formData, current: parseFloat(e.target.value) || 0 })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                      data-testid="goal-current-input"
                    />
                  </div>
                </div>

                {/* Period */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Period</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, period: "weekly" })}
                      className={`flex-1 py-2.5 rounded-xl font-medium transition-all ${
                        formData.period === "weekly"
                          ? "bg-firestone-orange text-white"
                          : "bg-zinc-800 text-zinc-400 hover:text-white"
                      }`}
                      data-testid="period-weekly"
                    >
                      Weekly
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, period: "monthly" })}
                      className={`flex-1 py-2.5 rounded-xl font-medium transition-all ${
                        formData.period === "monthly"
                          ? "bg-firestone-orange text-white"
                          : "bg-zinc-800 text-zinc-400 hover:text-white"
                      }`}
                      data-testid="period-monthly"
                    >
                      Monthly
                    </button>
                  </div>
                </div>

                {/* Scope */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Scope</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, scope: "team", assignee: "" })}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium transition-all ${
                        formData.scope === "team"
                          ? "bg-blue-500 text-white"
                          : "bg-zinc-800 text-zinc-400 hover:text-white"
                      }`}
                      data-testid="scope-team"
                    >
                      <Users className="w-4 h-4" />
                      Team
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, scope: "individual" })}
                      className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-medium transition-all ${
                        formData.scope === "individual"
                          ? "bg-purple-500 text-white"
                          : "bg-zinc-800 text-zinc-400 hover:text-white"
                      }`}
                      data-testid="scope-individual"
                    >
                      <User className="w-4 h-4" />
                      Individual
                    </button>
                  </div>
                </div>

                {/* Assignee (for individual) */}
                {formData.scope === "individual" && (
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1.5">Assign To</label>
                    <select
                      value={formData.assignee}
                      onChange={(e) => setFormData({ ...formData, assignee: e.target.value })}
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                      data-testid="assignee-select"
                    >
                      <option value="">Select team member</option>
                      {reps.map(rep => (
                        <option key={rep._id || rep.name} value={rep.name}>{rep.name}</option>
                      ))}
                      {reps.length === 0 && (
                        <>
                          <option value="Joey">Joey</option>
                          <option value="Jake Justice">Jake Justice</option>
                          <option value="Quentin Griffin">Quentin Griffin</option>
                          <option value="Mason Fortner">Mason Fortner</option>
                        </>
                      )}
                    </select>
                  </div>
                )}

                {/* Description */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1.5">Description (optional)</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={2}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none resize-none"
                    placeholder="Additional details about this goal..."
                    data-testid="goal-description"
                  />
                </div>
              </div>

              <div className="p-6 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                  data-testid="cancel-goal-btn"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
                  data-testid="submit-goal-btn"
                >
                  {editingGoal ? "Update Goal" : "Add Goal"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Incentive Benchmarks Modal */}
      <AnimatePresence>
        {showBenchmarkModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowBenchmarkModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-lg w-full"
              onClick={(e) => e.stopPropagation()}
              data-testid="benchmark-modal"
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-yellow-500 to-amber-500 rounded-xl flex items-center justify-center">
                    <Gift className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-heading text-xl font-bold">Incentive Benchmarks</h2>
                    <p className="text-sm text-zinc-500">Set targets and awards for each category</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowBenchmarkModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                {/* Clean Editable Table */}
                <div className="bg-zinc-800/50 rounded-xl overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-zinc-800 text-left text-sm">
                        <th className="px-4 py-3 font-medium text-zinc-400">Benchmark</th>
                        <th className="px-4 py-3 font-medium text-zinc-400 w-32">Target</th>
                        <th className="px-4 py-3 font-medium text-zinc-400 w-32">Award ($)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-700/50">
                      {GOAL_CATEGORIES.map(cat => {
                        const benchmark = benchmarks[cat.id] || { target: 0, award: 0 };
                        
                        return (
                          <tr key={cat.id} className="hover:bg-zinc-800/30">
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-3">
                                <div className={`w-9 h-9 ${cat.bgColor} rounded-lg flex items-center justify-center`}>
                                  <cat.icon className="w-4 h-4 text-white" />
                                </div>
                                <span className="font-medium">{cat.label}</span>
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <div className="relative">
                                {cat.prefix && (
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">{cat.prefix}</span>
                                )}
                                <input
                                  type="number"
                                  value={benchmark.target}
                                  onChange={(e) => {
                                    const newBenchmarks = { ...benchmarks };
                                    newBenchmarks[cat.id] = {
                                      ...newBenchmarks[cat.id],
                                      target: parseFloat(e.target.value) || 0
                                    };
                                    setBenchmarks(newBenchmarks);
                                  }}
                                  className={`w-full px-3 py-2 bg-zinc-700 border border-zinc-600 rounded-lg text-sm focus:border-firestone-orange focus:outline-none ${cat.prefix ? 'pl-7' : ''}`}
                                  data-testid={`benchmark-target-${cat.id}`}
                                />
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
                                <input
                                  type="number"
                                  value={benchmark.award}
                                  onChange={(e) => {
                                    const newBenchmarks = { ...benchmarks };
                                    newBenchmarks[cat.id] = {
                                      ...newBenchmarks[cat.id],
                                      award: parseFloat(e.target.value) || 0
                                    };
                                    setBenchmarks(newBenchmarks);
                                  }}
                                  className="w-full pl-7 pr-3 py-2 bg-zinc-700 border border-zinc-600 rounded-lg text-sm focus:border-yellow-500 focus:outline-none"
                                  data-testid={`benchmark-award-${cat.id}`}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <p className="text-xs text-zinc-500 mt-4">
                  When a salesperson hits a target, their award will be highlighted on goal cards.
                </p>
              </div>

              <div className="p-6 border-t border-zinc-800 flex justify-between">
                <button
                  onClick={() => {
                    setBenchmarks(DEFAULT_BENCHMARKS);
                    toast.success("Benchmarks reset to defaults");
                  }}
                  className="px-4 py-2 text-zinc-400 hover:text-white text-sm transition-colors"
                >
                  Reset to Defaults
                </button>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowBenchmarkModal(false)}
                    className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      saveBenchmarks(benchmarks);
                      setShowBenchmarkModal(false);
                    }}
                    className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium"
                    data-testid="save-benchmarks-btn"
                  >
                    Save Benchmarks
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GoalsPage;
