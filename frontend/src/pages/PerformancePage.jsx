import { useState } from "react";
import { BarChart3, DollarSign, TrendingUp } from "lucide-react";
import AnalyticsPage from "./AnalyticsPage";
import ProfitabilityPage from "./ProfitabilityPage";

const PerformancePage = ({ currentUser }) => {
  const [activeSection, setActiveSection] = useState("analytics");

  const sections = [
    { id: "analytics", label: "My Performance", icon: BarChart3, description: "Personal sales metrics" },
    { id: "profitability", label: "Profitability", icon: DollarSign, description: "Job profit analysis" },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="performance-page">
      {/* Header with section tabs */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-green-400" />
              Performance Center
            </h1>
            <p className="text-sm text-zinc-400">Track your metrics and profitability</p>
          </div>
        </div>
        
        {/* Section Tabs */}
        <div className="flex gap-2 mt-4">
          {sections.map(section => (
            <button
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                activeSection === section.id
                  ? "bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg shadow-green-500/30"
                  : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 hover:text-white border border-zinc-700/50"
              }`}
              data-testid={`section-${section.id}`}
            >
              <section.icon className="w-4 h-4" />
              {section.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-0">
        {activeSection === "analytics" && <AnalyticsPage currentUser={currentUser} />}
        {activeSection === "profitability" && <ProfitabilityPage currentUser={currentUser} />}
      </div>
    </div>
  );
};

export default PerformancePage;
