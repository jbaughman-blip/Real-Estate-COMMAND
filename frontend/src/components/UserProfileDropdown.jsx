import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  User, Settings, Calendar, Shield, Key, Users, RefreshCw,
  FileText, Mail, Zap, LogOut, ChevronDown, Briefcase,
  ExternalLink, Bell, Sliders, Palette
} from "lucide-react";

const UserProfileDropdown = ({ currentUser, onNavigate, onLogout }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const isAdmin = currentUser?.role === "admin" || 
                  currentUser?.role === "sales_manager" ||
                  currentUser?.name === "Joey" ||
                  currentUser?.name === "Quentin Griffin";

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleNavigate = (tabId) => {
    onNavigate(tabId);
    setIsOpen(false);
  };

  const menuSections = [
    {
      id: "profile",
      label: "MY ACCOUNT",
      show: true,
      items: [
        { id: "my-profile", label: "My Profile", icon: User },
        { id: "time-off", label: "Time Off Requests", icon: Calendar },
      ]
    },
    {
      id: "admin",
      label: "ADMINISTRATION",
      show: isAdmin,
      items: [
        { id: "team-management", label: "Team Management", icon: Users },
        { id: "security", label: "Security Center", icon: Shield },
        { id: "service-keys", label: "Service Keys", icon: Key },
        { id: "lead-sources", label: "Lead Sources", icon: RefreshCw },
      ]
    },
    {
      id: "integrations",
      label: "INTEGRATIONS",
      show: isAdmin,
      items: [
        { id: "integrations", label: "Integration Settings", icon: Settings },
        { id: "email-templates", label: "Email Templates", icon: FileText },
        { id: "email-automations", label: "Email Automations", icon: Mail },
        { id: "automations", label: "Comm Automations", icon: Zap },
        { id: "automation-center", label: "Automation Center", icon: Sliders },
      ]
    },
    {
      id: "pm",
      label: "MANAGEMENT",
      show: isAdmin,
      items: [
        { id: "pm-portal", label: "Project Manager Portal", icon: Briefcase },
        { id: "invoice-history", label: "Invoice History", icon: FileText },
      ]
    }
  ];

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Button - User Info */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2 p-2 rounded-xl hover:bg-zinc-800/50 transition-colors group"
        data-testid="user-profile-dropdown-trigger"
      >
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold shrink-0">
          {currentUser?.name?.charAt(0) || "U"}
        </div>
        <div className="flex-1 min-w-0 text-left">
          <p className="font-medium text-sm truncate">{currentUser?.name}</p>
          <p className="text-[10px] text-zinc-500">
            {isAdmin ? "Admin" : "Team Member"} · Online
          </p>
        </div>
        <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-full mt-2 bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl shadow-black/50 z-50 overflow-hidden"
            data-testid="user-profile-dropdown-menu"
          >
            {/* User Header */}
            <div className="p-4 bg-gradient-to-r from-firestone-orange/10 to-transparent border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold text-lg">
                  {currentUser?.name?.charAt(0) || "U"}
                </div>
                <div>
                  <p className="font-semibold">{currentUser?.name}</p>
                  <p className="text-xs text-zinc-400">{currentUser?.email || "team@firestonerestorations.com"}</p>
                </div>
              </div>
            </div>

            {/* Menu Sections */}
            <div className="max-h-[60vh] overflow-y-auto py-2">
              {menuSections.filter(section => section.show).map((section, idx) => (
                <div key={section.id}>
                  {idx > 0 && <div className="h-px bg-zinc-800 my-2" />}
                  <div className="px-4 py-1.5">
                    <p className="text-[10px] font-bold text-zinc-500 tracking-wider">{section.label}</p>
                  </div>
                  {section.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => handleNavigate(item.id)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800/50 hover:text-white transition-colors"
                      data-testid={`dropdown-${item.id}`}
                    >
                      <item.icon className="w-4 h-4 text-zinc-500" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              ))}

              {/* Footer Items */}
              <div className="h-px bg-zinc-800 my-2" />
              <button
                onClick={() => handleNavigate("policies")}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800/50 hover:text-white transition-colors"
                data-testid="dropdown-policies"
              >
                <FileText className="w-4 h-4 text-zinc-500" />
                <span>Policies & Guidelines</span>
              </button>
              <button
                onClick={() => {
                  setIsOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                data-testid="dropdown-logout"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default UserProfileDropdown;
