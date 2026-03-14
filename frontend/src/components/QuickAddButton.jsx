import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, UserPlus, Camera, FileText, X } from "lucide-react";

const QuickAddButton = ({ onNewLead, onPhotos, onDocument }) => {
  const [isOpen, setIsOpen] = useState(false);

  const actions = [
    { id: "lead", label: "New Lead", icon: UserPlus, color: "bg-blue-500", action: onNewLead },
    { id: "photos", label: "Photos", icon: Camera, color: "bg-green-500", action: onPhotos },
    { id: "document", label: "Document", icon: FileText, color: "bg-purple-500", action: onDocument },
  ];

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-lg ${
          isOpen 
            ? "bg-zinc-700 rotate-45" 
            : "bg-gradient-to-r from-firestone-orange to-firestone-amber hover:scale-105"
        }`}
        data-testid="quick-add-btn"
      >
        <Plus className="w-5 h-5 text-white" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-40"
            />
            
            {/* Menu */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -10 }}
              className="absolute right-0 top-12 z-50 bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl overflow-hidden min-w-[180px]"
            >
              {actions.map((action, index) => (
                <motion.button
                  key={action.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => {
                    action.action?.();
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-800 transition-colors"
                  data-testid={`quick-add-${action.id}`}
                >
                  <div className={`w-8 h-8 rounded-lg ${action.color} flex items-center justify-center`}>
                    <action.icon className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium text-sm">{action.label}</span>
                </motion.button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default QuickAddButton;
