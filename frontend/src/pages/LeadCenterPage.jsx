import { useState } from "react";
import { RefreshCw, Calculator, Home, ChevronRight } from "lucide-react";
import LeadCarouselPage from "./LeadCarouselPage";
import QuickQuotePage from "./QuickQuotePage";
import KnockingPage from "./KnockingPage";

const LeadCenterPage = ({ currentUser }) => {
  const [activeSection, setActiveSection] = useState("carousel");

  const sections = [
    { id: "carousel", label: "Lead Carousel", icon: RefreshCw, description: "Round-robin lead assignment" },
    { id: "quickquote", label: "QuickQuote", icon: Calculator, description: "Fast roof estimates" },
    { id: "knocking", label: "Door Knocking", icon: Home, description: "Canvassing routes & tracking" },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="lead-center-page">
      {/* Header with section tabs */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Lead Center</h1>
            <p className="text-sm text-zinc-400">Manage leads, quotes, and canvassing</p>
          </div>
        </div>
        
        {/* Section Tabs */}
        <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
          {sections.map(section => (
            <button
              key={section.id}
              onClick={() => setActiveSection(section.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                activeSection === section.id
                  ? "bg-gradient-to-r from-firestone-orange to-firestone-amber text-white shadow-lg shadow-firestone-orange/30"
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
        {activeSection === "carousel" && <LeadCarouselPage currentUser={currentUser} />}
        {activeSection === "quickquote" && <QuickQuotePage currentUser={currentUser} />}
        {activeSection === "knocking" && <KnockingPage currentUser={currentUser} />}
      </div>
    </div>
  );
};

export default LeadCenterPage;
