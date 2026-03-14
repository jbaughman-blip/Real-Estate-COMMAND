import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Camera, User, MapPin, Phone, Mail, X, Plus, Upload,
  FileText, Send, Check, Image as ImageIcon, Trash2, Mic
} from "lucide-react";
import { toast } from "sonner";
import AddressAutocomplete from "./AddressAutocomplete";
import VoiceToText from "./VoiceToText";

const CompanyCamWidget = ({ currentUser, API, onJobCreated }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [step, setStep] = useState(1); // 1: Lead Info, 2: Photos, 3: Generate Report
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const [leadInfo, setLeadInfo] = useState({
    name: "",
    address: "",
    city: "",
    state: "OH",
    zip_code: "",
    phone: "",
    email: "",
    notes: "",
  });

  const [photos, setPhotos] = useState([]);
  const [reportNotes, setReportNotes] = useState("");

  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      if (file.size > 5 * 1024 * 1024) {
        toast.error("Image must be less than 5MB");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setPhotos(prev => [...prev, {
          id: Date.now() + Math.random(),
          file_name: file.name,
          data: event.target.result,
          category: "inspection",
          notes: ""
        }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (id) => {
    setPhotos(photos.filter(p => p.id !== id));
  };

  const updatePhotoNotes = (id, notes) => {
    setPhotos(photos.map(p => p.id === id ? { ...p, notes } : p));
  };

  const handleSubmit = async () => {
    if (!leadInfo.name || !leadInfo.address) {
      toast.error("Name and address are required");
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Create contact in CRM
      const contactRes = await axios.post(`${API}/contacts`, {
        rep_id: currentUser.id,
        name: leadInfo.name,
        address: leadInfo.address,
        city: leadInfo.city,
        state: leadInfo.state,
        zip_code: leadInfo.zip_code,
        phone: leadInfo.phone,
        email: leadInfo.email,
        notes: leadInfo.notes,
        status: "lead",
        visibility: "personal",
        source: "CompanyCam Widget"
      });

      const contactId = contactRes.data.id;

      // 2. Upload photos
      for (const photo of photos) {
        await axios.post(`${API}/photos`, {
          contact_id: contactId,
          rep_id: currentUser.id,
          image_data: photo.data,
          title: photo.file_name,
          description: photo.notes,
          category: photo.category,
        });
      }

      // 3. Generate inspection report
      if (photos.length > 0) {
        await axios.post(`${API}/inspection-reports`, {
          contact_id: contactId,
          rep_id: currentUser.id,
          notes: reportNotes,
          photo_count: photos.length,
          send_email: leadInfo.email ? true : false,
        });
      }

      toast.success("Job card created successfully!");
      
      // Reset form
      setLeadInfo({ name: "", address: "", city: "", state: "OH", zip_code: "", phone: "", email: "", notes: "" });
      setPhotos([]);
      setReportNotes("");
      setStep(1);
      setIsExpanded(false);
      
      // Callback to refresh CRM
      onJobCreated?.();
    } catch (e) {
      console.error("Error creating job:", e);
      toast.error("Failed to create job card");
    }
    setIsSubmitting(false);
  };

  const sendInspectionReport = async () => {
    if (!leadInfo.email) {
      toast.error("Customer email required to send report");
      return;
    }
    await handleSubmit();
  };

  return (
    <div className="glass-card rounded-xl overflow-hidden" data-testid="companycam-widget">
      {/* Header - Always Visible */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-zinc-800/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center">
            <Camera className="w-5 h-5 text-white" />
          </div>
          <div className="text-left">
            <h3 className="font-heading font-semibold">Quick Inspection</h3>
            <p className="text-xs text-zinc-500">Add lead, photos & generate report</p>
          </div>
        </div>
        <motion.div
          animate={{ rotate: isExpanded ? 45 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <Plus className="w-5 h-5 text-zinc-400" />
        </motion.div>
      </button>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-zinc-800"
          >
            {/* Progress Steps */}
            <div className="flex items-center justify-center gap-2 p-4 bg-zinc-900/50">
              {[1, 2, 3].map((s) => (
                <button
                  key={s}
                  onClick={() => setStep(s)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    step === s
                      ? "bg-firestone-orange text-white"
                      : step > s
                      ? "bg-green-500/20 text-green-400"
                      : "bg-zinc-800 text-zinc-500"
                  }`}
                >
                  {step > s ? <Check className="w-3 h-3" /> : s}
                  {s === 1 && "Lead Info"}
                  {s === 2 && "Photos"}
                  {s === 3 && "Report"}
                </button>
              ))}
            </div>

            <div className="p-4">
              {/* Step 1: Lead Info */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="text-xs text-zinc-500 block mb-1">Customer Name *</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          type="text"
                          value={leadInfo.name}
                          onChange={(e) => setLeadInfo({ ...leadInfo, name: e.target.value })}
                          className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange"
                          placeholder="John Smith"
                        />
                      </div>
                    </div>
                    <div className="col-span-2">
                      <label className="text-xs text-zinc-500 block mb-1">Address *</label>
                      <AddressAutocomplete
                        value={leadInfo.address}
                        onChange={(value) => setLeadInfo({ ...leadInfo, address: value })}
                        onAddressSelect={(details) => {
                          setLeadInfo({
                            ...leadInfo,
                            address: details.address || details.formatted?.split(",")[0] || leadInfo.address,
                            city: details.city || leadInfo.city,
                            state: details.state || leadInfo.state,
                            zip_code: details.zip_code || leadInfo.zip_code,
                          });
                        }}
                        placeholder="Start typing or use GPS..."
                        API={API}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-1">City</label>
                      <input
                        type="text"
                        value={leadInfo.city}
                        onChange={(e) => setLeadInfo({ ...leadInfo, city: e.target.value })}
                        className="w-full px-3 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange"
                        placeholder="Medina"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-zinc-500 block mb-1">State</label>
                        <input
                          type="text"
                          value={leadInfo.state}
                          onChange={(e) => setLeadInfo({ ...leadInfo, state: e.target.value })}
                          className="w-full px-3 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange"
                          placeholder="OH"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-zinc-500 block mb-1">ZIP</label>
                        <input
                          type="text"
                          value={leadInfo.zip_code}
                          onChange={(e) => setLeadInfo({ ...leadInfo, zip_code: e.target.value })}
                          className="w-full px-3 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange"
                          placeholder="44256"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-1">Phone</label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          type="tel"
                          value={leadInfo.phone}
                          onChange={(e) => setLeadInfo({ ...leadInfo, phone: e.target.value })}
                          className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange"
                          placeholder="(330) 555-1234"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-zinc-500 block mb-1">Email</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                        <input
                          type="email"
                          value={leadInfo.email}
                          onChange={(e) => setLeadInfo({ ...leadInfo, email: e.target.value })}
                          className="w-full pl-10 pr-4 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange"
                          placeholder="john@email.com"
                        />
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setStep(2)}
                    disabled={!leadInfo.name || !leadInfo.address}
                    className="w-full py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50"
                  >
                    Next: Add Photos
                  </button>
                </div>
              )}

              {/* Step 2: Photos */}
              {step === 2 && (
                <div className="space-y-4">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-zinc-700 rounded-lg p-6 text-center cursor-pointer hover:border-firestone-orange transition-colors"
                  >
                    <Upload className="w-8 h-8 text-zinc-500 mx-auto mb-2" />
                    <p className="text-sm text-zinc-400">Click to upload photos</p>
                    <p className="text-xs text-zinc-600">or drag and drop</p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />

                  {/* Photo Grid with Voice Captions */}
                  {photos.length > 0 && (
                    <div className="space-y-3">
                      {photos.map((photo, index) => (
                        <div key={photo.id} className="p-3 bg-zinc-800/50 rounded-lg">
                          <div className="flex gap-3">
                            <div className="relative w-20 h-20 shrink-0">
                              <img
                                src={photo.data}
                                alt={photo.file_name}
                                className="w-full h-full object-cover rounded-lg"
                              />
                              <button
                                onClick={() => removePhoto(photo.id)}
                                className="absolute -top-2 -right-2 p-1 bg-red-500 rounded-full shadow-lg"
                              >
                                <X className="w-3 h-3 text-white" />
                              </button>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-zinc-500 mb-1">Photo {index + 1}</p>
                              <VoiceToText
                                onTranscript={(text) => updatePhotoNotes(photo.id, text)}
                                placeholder="Add voice caption..."
                                className="text-sm"
                              />
                              {photo.notes && (
                                <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{photo.notes}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => setStep(1)}
                      className="flex-1 py-3 bg-zinc-800 text-white rounded-lg font-medium"
                    >
                      Back
                    </button>
                    <button
                      onClick={() => setStep(3)}
                      className="flex-1 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                    >
                      Next: Generate Report
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Generate Report */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="bg-zinc-900/50 rounded-lg p-4">
                    <h4 className="font-medium mb-2">Inspection Summary</h4>
                    <div className="space-y-1 text-sm text-zinc-400">
                      <p><span className="text-zinc-500">Customer:</span> {leadInfo.name}</p>
                      <p><span className="text-zinc-500">Address:</span> {leadInfo.address}</p>
                      <p><span className="text-zinc-500">Photos:</span> {photos.length} uploaded</p>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-zinc-500 block mb-1">Inspection Notes</label>
                    <textarea
                      value={reportNotes}
                      onChange={(e) => setReportNotes(e.target.value)}
                      className="w-full px-3 py-2.5 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm resize-none focus:border-firestone-orange"
                      rows={3}
                      placeholder="Add notes about the inspection..."
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => setStep(2)}
                      className="flex-1 py-3 bg-zinc-800 text-white rounded-lg font-medium"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleSubmit}
                      disabled={isSubmitting}
                      className="flex-1 py-3 bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          Create Job Card
                        </>
                      )}
                    </button>
                  </div>

                  {leadInfo.email && (
                    <button
                      onClick={sendInspectionReport}
                      disabled={isSubmitting}
                      className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium flex items-center justify-center gap-2"
                    >
                      <Send className="w-4 h-4" />
                      Create & Email Report to Customer
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CompanyCamWidget;
