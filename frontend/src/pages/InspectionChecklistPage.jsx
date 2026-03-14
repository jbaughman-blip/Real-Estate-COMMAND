import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardCheck, Check, X, Camera, ChevronRight, ChevronDown,
  Plus, Edit3, Trash2, Save, AlertTriangle, CheckCircle2,
  XCircle, HelpCircle, Image as ImageIcon
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

// Default checklist items
const DEFAULT_CHECKLIST = [
  {
    category: "Shingles",
    items: [
      { id: "shingles_missing", label: "Missing shingles", required: true },
      { id: "shingles_curling", label: "Curling or buckling", required: true },
      { id: "shingles_cracked", label: "Cracked or broken shingles", required: true },
      { id: "shingles_granules", label: "Granule loss", required: false },
      { id: "shingles_algae", label: "Algae or moss growth", required: false },
    ]
  },
  {
    category: "Flashing",
    items: [
      { id: "flashing_chimney", label: "Chimney flashing condition", required: true },
      { id: "flashing_vents", label: "Vent pipe flashing", required: true },
      { id: "flashing_valleys", label: "Valley flashing", required: true },
      { id: "flashing_wall", label: "Wall step flashing", required: false },
    ]
  },
  {
    category: "Gutters & Drainage",
    items: [
      { id: "gutters_condition", label: "Gutter condition", required: true },
      { id: "gutters_downspouts", label: "Downspouts secure", required: true },
      { id: "gutters_debris", label: "Debris accumulation", required: false },
      { id: "gutters_sagging", label: "Sagging sections", required: false },
    ]
  },
  {
    category: "Ventilation",
    items: [
      { id: "vents_ridge", label: "Ridge vent condition", required: true },
      { id: "vents_soffit", label: "Soffit vents clear", required: true },
      { id: "vents_attic", label: "Attic ventilation adequate", required: false },
      { id: "vents_turbine", label: "Turbine vents functional", required: false },
    ]
  },
  {
    category: "Structure",
    items: [
      { id: "structure_sagging", label: "Roof sagging", required: true },
      { id: "structure_decking", label: "Decking condition", required: true },
      { id: "structure_fascia", label: "Fascia board condition", required: false },
      { id: "structure_soffit", label: "Soffit condition", required: false },
    ]
  },
  {
    category: "Interior Signs",
    items: [
      { id: "interior_stains", label: "Water stains on ceiling", required: false },
      { id: "interior_daylight", label: "Daylight through roof boards", required: false },
      { id: "interior_mold", label: "Mold or moisture in attic", required: false },
    ]
  }
];

// Status options
const STATUS_OPTIONS = [
  { id: "good", label: "Good", icon: CheckCircle2, color: "bg-green-500", textColor: "text-green-500" },
  { id: "fair", label: "Fair", icon: HelpCircle, color: "bg-yellow-500", textColor: "text-yellow-500" },
  { id: "poor", label: "Poor", icon: AlertTriangle, color: "bg-orange-500", textColor: "text-orange-500" },
  { id: "damaged", label: "Damaged", icon: XCircle, color: "bg-red-500", textColor: "text-red-500" },
  { id: "na", label: "N/A", icon: X, color: "bg-zinc-600", textColor: "text-zinc-500" },
];

const InspectionChecklistPage = ({ currentUser }) => {
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);
  const [inspectionData, setInspectionData] = useState({});
  const [expandedCategories, setExpandedCategories] = useState(new Set(["Shingles"]));
  const [isEditing, setIsEditing] = useState(false);
  const [savedChecklists, setSavedChecklists] = useState([]);
  const [showSavedList, setShowSavedList] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [photos, setPhotos] = useState({});

  // Load custom checklist
  const loadCustomChecklist = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/checklist/template?rep_id=${currentUser?.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.template && data.template.length > 0) {
          setChecklist(data.template);
        }
      }
    } catch (error) {
      console.error("Error loading checklist:", error);
    }
  }, [currentUser?.id]);

  // Load saved inspections
  const loadSavedInspections = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/checklist/inspections?rep_id=${currentUser?.id}`);
      if (res.ok) {
        const data = await res.json();
        setSavedChecklists(data.inspections || []);
      }
    } catch (error) {
      console.error("Error loading saved inspections:", error);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadCustomChecklist();
    loadSavedInspections();
  }, [loadCustomChecklist, loadSavedInspections]);

  // Toggle category expansion
  const toggleCategory = (category) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(category)) {
        newSet.delete(category);
      } else {
        newSet.add(category);
      }
      return newSet;
    });
  };

  // Update item status
  const updateItemStatus = (itemId, status) => {
    setInspectionData(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], status }
    }));
  };

  // Update item notes
  const updateItemNotes = (itemId, notes) => {
    setInspectionData(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], notes }
    }));
  };

  // Add photo to item
  const addPhotoToItem = (itemId, photoData) => {
    setPhotos(prev => ({
      ...prev,
      [itemId]: [...(prev[itemId] || []), photoData]
    }));
  };

  // Handle photo upload
  const handlePhotoUpload = (itemId, e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      addPhotoToItem(itemId, event.target.result);
      toast.success("Photo added");
    };
    reader.readAsDataURL(file);
  };

  // Calculate completion percentage
  const calculateCompletion = () => {
    const requiredItems = checklist.flatMap(cat => cat.items.filter(item => item.required));
    const completedRequired = requiredItems.filter(item => inspectionData[item.id]?.status);
    return requiredItems.length > 0 
      ? Math.round((completedRequired.length / requiredItems.length) * 100)
      : 0;
  };

  // Save inspection
  const saveInspection = async () => {
    if (!customerName || !address) {
      toast.error("Please enter customer name and address");
      return;
    }

    const completion = calculateCompletion();
    if (completion < 100) {
      if (!window.confirm("Required items not complete. Save anyway?")) return;
    }

    try {
      const res = await fetch(`${API}/api/checklist/inspections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rep_id: currentUser?.id,
          rep_name: currentUser?.name,
          customer_name: customerName,
          address,
          checklist_data: inspectionData,
          photos,
          completion_percentage: completion
        })
      });

      if (res.ok) {
        toast.success("Inspection saved!");
        loadSavedInspections();
        // Reset form
        setInspectionData({});
        setPhotos({});
        setCustomerName("");
        setAddress("");
      }
    } catch (error) {
      console.error("Error saving inspection:", error);
      toast.error("Failed to save");
    }
  };

  // Save custom template
  const saveCustomTemplate = async () => {
    try {
      await fetch(`${API}/api/checklist/template`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rep_id: currentUser?.id,
          template: checklist
        })
      });
      toast.success("Template saved!");
      setIsEditing(false);
    } catch (error) {
      console.error("Error saving template:", error);
      toast.error("Failed to save template");
    }
  };

  // Add new item to category
  const addItemToCategory = (categoryIndex) => {
    const newItem = {
      id: `custom_${Date.now()}`,
      label: "New Item",
      required: false,
      custom: true
    };
    
    setChecklist(prev => prev.map((cat, i) => 
      i === categoryIndex 
        ? { ...cat, items: [...cat.items, newItem] }
        : cat
    ));
  };

  // Remove item from category
  const removeItem = (categoryIndex, itemIndex) => {
    setChecklist(prev => prev.map((cat, i) => 
      i === categoryIndex 
        ? { ...cat, items: cat.items.filter((_, j) => j !== itemIndex) }
        : cat
    ));
  };

  // Update item label
  const updateItemLabel = (categoryIndex, itemIndex, label) => {
    setChecklist(prev => prev.map((cat, i) => 
      i === categoryIndex 
        ? {
            ...cat,
            items: cat.items.map((item, j) => 
              j === itemIndex ? { ...item, label } : item
            )
          }
        : cat
    ));
  };

  const completion = calculateCompletion();

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold flex items-center gap-2">
            <ClipboardCheck className="w-7 h-7 text-firestone-orange" />
            Inspection Checklist
          </h1>
          <p className="text-sm text-zinc-500">Systematic roof inspection</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowSavedList(!showSavedList)}
            className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm"
          >
            Saved ({savedChecklists.length})
          </button>
          <button
            onClick={() => setIsEditing(!isEditing)}
            className={`px-3 py-2 rounded-xl text-sm ${
              isEditing ? "bg-firestone-orange text-white" : "bg-zinc-800 hover:bg-zinc-700"
            }`}
            data-testid="edit-checklist-btn"
          >
            <Edit3 className="w-4 h-4 inline mr-1" />
            {isEditing ? "Done" : "Customize"}
          </button>
        </div>
      </div>

      {/* Customer Info */}
      <div className="glass-card rounded-xl p-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-zinc-400 mb-1 block">Customer Name *</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="John Smith"
              className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
              data-testid="checklist-customer-name"
            />
          </div>
          <div>
            <label className="text-sm text-zinc-400 mb-1 block">Property Address *</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="123 Main St, City, State"
              className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
              data-testid="checklist-address"
            />
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-zinc-400">Required Items Completion</span>
          <span className={`font-bold ${completion >= 100 ? "text-green-500" : "text-firestone-orange"}`}>
            {completion}%
          </span>
        </div>
        <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${completion}%` }}
            className={`h-full rounded-full ${completion >= 100 ? "bg-green-500" : "bg-firestone-orange"}`}
          />
        </div>
      </div>

      {/* Checklist Categories */}
      <div className="space-y-4">
        {checklist.map((category, catIndex) => (
          <div key={category.category} className="glass-card rounded-xl overflow-hidden">
            {/* Category Header */}
            <button
              onClick={() => toggleCategory(category.category)}
              className="w-full flex items-center justify-between p-4 hover:bg-zinc-800/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  category.items.every(item => inspectionData[item.id]?.status)
                    ? "bg-green-500/20 text-green-500"
                    : "bg-zinc-700 text-zinc-400"
                }`}>
                  {category.items.every(item => inspectionData[item.id]?.status) 
                    ? <Check className="w-5 h-5" />
                    : <span className="text-sm font-bold">{category.items.filter(i => inspectionData[i.id]?.status).length}</span>
                  }
                </div>
                <div className="text-left">
                  <p className="font-medium">{category.category}</p>
                  <p className="text-xs text-zinc-500">{category.items.length} items</p>
                </div>
              </div>
              {expandedCategories.has(category.category) 
                ? <ChevronDown className="w-5 h-5 text-zinc-500" />
                : <ChevronRight className="w-5 h-5 text-zinc-500" />
              }
            </button>

            {/* Category Items */}
            <AnimatePresence>
              {expandedCategories.has(category.category) && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-t border-zinc-800"
                >
                  <div className="p-4 space-y-4">
                    {category.items.map((item, itemIndex) => (
                      <div key={item.id} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {isEditing ? (
                              <>
                                <input
                                  type="text"
                                  value={item.label}
                                  onChange={(e) => updateItemLabel(catIndex, itemIndex, e.target.value)}
                                  className="px-2 py-1 bg-zinc-800 border border-zinc-700 rounded text-sm"
                                />
                                <button
                                  onClick={() => removeItem(catIndex, itemIndex)}
                                  className="p-1 text-red-500 hover:bg-red-500/20 rounded"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="text-sm">{item.label}</span>
                                {item.required && (
                                  <span className="text-xs text-red-400">*</span>
                                )}
                              </>
                            )}
                          </div>

                          {/* Photo Button */}
                          {!isEditing && (
                            <label className="relative cursor-pointer">
                              <div className={`p-2 rounded-lg ${
                                photos[item.id]?.length > 0 
                                  ? "bg-firestone-orange/20 text-firestone-orange" 
                                  : "bg-zinc-800 text-zinc-500 hover:text-zinc-300"
                              }`}>
                                <Camera className="w-4 h-4" />
                                {photos[item.id]?.length > 0 && (
                                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-firestone-orange text-white text-xs rounded-full flex items-center justify-center">
                                    {photos[item.id].length}
                                  </span>
                                )}
                              </div>
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={(e) => handlePhotoUpload(item.id, e)}
                              />
                            </label>
                          )}
                        </div>

                        {/* Status Options */}
                        {!isEditing && (
                          <div className="flex flex-wrap gap-2">
                            {STATUS_OPTIONS.map(option => {
                              const isSelected = inspectionData[item.id]?.status === option.id;
                              return (
                                <button
                                  key={option.id}
                                  onClick={() => updateItemStatus(item.id, option.id)}
                                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                                    isSelected 
                                      ? `${option.color} text-white` 
                                      : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                                  }`}
                                  data-testid={`status-${item.id}-${option.id}`}
                                >
                                  <option.icon className="w-4 h-4" />
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Notes */}
                        {!isEditing && inspectionData[item.id]?.status && (
                          <input
                            type="text"
                            placeholder="Add notes..."
                            value={inspectionData[item.id]?.notes || ""}
                            onChange={(e) => updateItemNotes(item.id, e.target.value)}
                            className="w-full px-3 py-2 bg-zinc-800/50 border border-zinc-700 rounded-lg text-sm focus:border-firestone-orange focus:outline-none"
                          />
                        )}

                        {/* Photo Thumbnails */}
                        {photos[item.id]?.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto">
                            {photos[item.id].map((photo, i) => (
                              <img
                                key={i}
                                src={photo}
                                alt={`${item.label} photo ${i + 1}`}
                                className="w-16 h-16 object-cover rounded-lg"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Add Item Button (Edit Mode) */}
                    {isEditing && (
                      <button
                        onClick={() => addItemToCategory(catIndex)}
                        className="w-full flex items-center justify-center gap-2 py-2 border-2 border-dashed border-zinc-700 hover:border-firestone-orange rounded-lg text-sm text-zinc-500 hover:text-firestone-orange transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        Add Item
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="flex gap-4">
        {isEditing ? (
          <button
            onClick={saveCustomTemplate}
            className="flex-1 flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium hover:opacity-90"
          >
            <Save className="w-5 h-5" />
            Save Template
          </button>
        ) : (
          <button
            onClick={saveInspection}
            className="flex-1 flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium hover:opacity-90"
            data-testid="save-inspection-btn"
          >
            <Save className="w-5 h-5" />
            Save Inspection
          </button>
        )}
      </div>

      {/* Saved Inspections Modal */}
      <AnimatePresence>
        {showSavedList && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end md:items-center justify-center"
            onClick={() => setShowSavedList(false)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="bg-zinc-900 rounded-t-3xl md:rounded-2xl w-full md:max-w-lg max-h-[80vh] overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="text-xl font-heading font-bold">Saved Inspections</h2>
                <button onClick={() => setShowSavedList(false)} className="p-2 hover:bg-zinc-800 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 overflow-y-auto max-h-[60vh]">
                {savedChecklists.length === 0 ? (
                  <p className="text-center text-zinc-500 py-8">No saved inspections</p>
                ) : (
                  <div className="space-y-3">
                    {savedChecklists.map(inspection => (
                      <div
                        key={inspection.id}
                        className="p-4 bg-zinc-800/50 rounded-xl"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-medium">{inspection.customer_name}</p>
                          <span className={`text-sm ${
                            inspection.completion_percentage >= 100 
                              ? "text-green-500" 
                              : "text-firestone-orange"
                          }`}>
                            {inspection.completion_percentage}%
                          </span>
                        </div>
                        <p className="text-sm text-zinc-500">{inspection.address}</p>
                        <p className="text-xs text-zinc-600 mt-1">
                          {new Date(inspection.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default InspectionChecklistPage;
