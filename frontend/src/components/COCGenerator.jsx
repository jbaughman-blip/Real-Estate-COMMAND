import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  FileText, Camera, Upload, X, Send, CheckCircle2,
  Clock, Mail, Image, Trash2, AlertCircle, Loader2,
  Building2, Home, Calendar, User
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const COCGenerator = ({ isOpen, onClose, contact, currentUser, onRefresh }) => {
  const [step, setStep] = useState(1); // 1: Photos, 2: Preview, 3: Email
  const [photos, setPhotos] = useState([]);
  const [notes, setNotes] = useState("");
  const [generating, setGenerating] = useState(false);
  const [cocData, setCocData] = useState(null);
  const [sending, setSending] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [emailData, setEmailData] = useState({
    insuranceEmail: contact?.insurance_email || "",
    homeownerEmail: contact?.email || "",
    sendToInsurance: true,
    sendToHomeowner: true,
    customMessage: ""
  });
  
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // Handle file upload from camera roll
  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          setPhotos(prev => [...prev, {
            id: Date.now() + Math.random(),
            data: event.target.result,
            name: file.name,
            type: 'upload'
          }]);
        };
        reader.readAsDataURL(file);
      }
    });
    e.target.value = '';
  };

  // Start camera stream
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setShowCamera(true);
    } catch (err) {
      console.error("Camera error:", err);
      toast.error("Could not access camera. Please use file upload instead.");
    }
  };

  // Capture photo from camera
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    
    const photoData = canvas.toDataURL('image/jpeg', 0.8);
    setPhotos(prev => [...prev, {
      id: Date.now(),
      data: photoData,
      name: `photo_${Date.now()}.jpg`,
      type: 'camera'
    }]);
    
    toast.success("Photo captured!");
  };

  // Stop camera stream
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCamera(false);
  }, []);

  // Remove photo
  const removePhoto = (photoId) => {
    setPhotos(prev => prev.filter(p => p.id !== photoId));
  };

  // Generate COC
  const generateCOC = async () => {
    if (photos.length === 0) {
      toast.error("Please add at least one photo");
      return;
    }
    
    setGenerating(true);
    try {
      const res = await axios.post(`${API}/coc/generate`, {
        contact_id: contact.id,
        rep_id: currentUser?.id,
        photos: photos.map(p => p.data),
        notes: notes,
        customer_name: contact.name,
        customer_address: contact.address,
        customer_email: contact.email,
        insurance_email: contact.insurance_email
      });
      
      setCocData(res.data.coc);
      setStep(2);
      toast.success("COC generated successfully!");
    } catch (err) {
      console.error("COC generation error:", err);
      toast.error("Failed to generate COC");
    }
    setGenerating(false);
  };

  // Send COC emails
  const sendCOC = async () => {
    if (!emailData.insuranceEmail && emailData.sendToInsurance) {
      toast.error("Please enter insurance company email");
      return;
    }
    if (!emailData.homeownerEmail && emailData.sendToHomeowner) {
      toast.error("Please enter homeowner email");
      return;
    }
    
    setSending(true);
    try {
      const res = await axios.post(`${API}/coc/send`, {
        contact_id: contact.id,
        coc_id: cocData?.id,
        rep_id: currentUser?.id,
        insurance_email: emailData.sendToInsurance ? emailData.insuranceEmail : null,
        homeowner_email: emailData.sendToHomeowner ? emailData.homeownerEmail : null,
        custom_message: emailData.customMessage
      });
      
      setStep(3);
      toast.success("COC sent successfully!");
      
      // Refresh parent data
      if (onRefresh) onRefresh();
      
      // Close after showing success
      setTimeout(() => {
        onClose();
      }, 2000);
      
    } catch (err) {
      console.error("Send COC error:", err);
      toast.error("Failed to send COC");
    }
    setSending(false);
  };

  // Cleanup on close
  const handleClose = () => {
    stopCamera();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-zinc-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="font-heading text-xl font-bold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-green-500" />
              Certificate of Completion
            </h2>
            <p className="text-sm text-zinc-400 mt-0.5">
              {contact?.name} • {contact?.address}
            </p>
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-zinc-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Steps */}
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-4">
          {[
            { num: 1, label: "Add Photos" },
            { num: 2, label: "Preview COC" },
            { num: 3, label: "Sent!" }
          ].map((s, i) => (
            <div key={s.num} className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                step >= s.num 
                  ? "bg-green-500 text-white" 
                  : "bg-zinc-800 text-zinc-500"
              }`}>
                {step > s.num ? <CheckCircle2 className="w-4 h-4" /> : s.num}
              </div>
              <span className={`text-sm ${step >= s.num ? "text-white" : "text-zinc-500"}`}>
                {s.label}
              </span>
              {i < 2 && <div className="w-8 h-0.5 bg-zinc-800 mx-2" />}
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Step 1: Photos */}
          {step === 1 && (
            <div className="space-y-4">
              {/* Camera View */}
              {showCamera && (
                <div className="relative rounded-xl overflow-hidden bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full aspect-video object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4">
                    <button
                      onClick={capturePhoto}
                      className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
                    >
                      <Camera className="w-8 h-8 text-zinc-900" />
                    </button>
                    <button
                      onClick={stopCamera}
                      className="w-12 h-12 bg-red-500 rounded-full flex items-center justify-center shadow-lg"
                    >
                      <X className="w-6 h-6 text-white" />
                    </button>
                  </div>
                </div>
              )}

              {/* Photo Actions */}
              {!showCamera && (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={startCamera}
                    className="flex flex-col items-center gap-2 p-6 bg-zinc-800/50 border-2 border-dashed border-zinc-700 rounded-xl hover:border-green-500/50 hover:bg-green-500/5 transition-colors"
                  >
                    <Camera className="w-8 h-8 text-green-500" />
                    <span className="text-sm font-medium">Take Photo</span>
                    <span className="text-xs text-zinc-500">Use camera</span>
                  </button>
                  
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center gap-2 p-6 bg-zinc-800/50 border-2 border-dashed border-zinc-700 rounded-xl hover:border-blue-500/50 hover:bg-blue-500/5 transition-colors"
                  >
                    <Upload className="w-8 h-8 text-blue-500" />
                    <span className="text-sm font-medium">Upload Photos</span>
                    <span className="text-xs text-zinc-500">From camera roll</span>
                  </button>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  
                  {/* Mobile camera input */}
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </div>
              )}

              {/* Photo Grid */}
              {photos.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-zinc-400 mb-2">
                    Photos ({photos.length})
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((photo) => (
                      <div key={photo.id} className="relative group aspect-square rounded-lg overflow-hidden">
                        <img
                          src={photo.data}
                          alt={photo.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={() => removePhoto(photo.id)}
                          className="absolute top-1 right-1 p-1.5 bg-red-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-zinc-400 mb-2">
                  Additional Notes (Optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any special notes about the completed work..."
                  rows={3}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white resize-none"
                />
              </div>

              {/* Generate Button */}
              <button
                onClick={generateCOC}
                disabled={photos.length === 0 || generating}
                className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white font-bold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Generating COC...
                  </>
                ) : (
                  <>
                    <FileText className="w-5 h-5" />
                    Generate Certificate of Completion
                  </>
                )}
              </button>
            </div>
          )}

          {/* Step 2: Preview & Email */}
          {step === 2 && cocData && (
            <div className="space-y-4">
              {/* COC Preview */}
              <div className="bg-white text-black rounded-xl p-4 max-h-64 overflow-y-auto">
                <div className="whitespace-pre-wrap text-sm">{cocData.content}</div>
              </div>

              {/* Photo Thumbnails */}
              {cocData.photos?.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {cocData.photos.map((photo, i) => (
                    <img
                      key={i}
                      src={photo}
                      alt={`COC Photo ${i + 1}`}
                      className="w-20 h-20 object-cover rounded-lg shrink-0"
                    />
                  ))}
                </div>
              )}

              {/* Email Recipients */}
              <div className="space-y-3 p-4 bg-zinc-800/50 rounded-xl">
                <h3 className="font-medium text-white flex items-center gap-2">
                  <Mail className="w-4 h-4 text-blue-500" />
                  Send COC To
                </h3>

                {/* Insurance Company */}
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="sendInsurance"
                    checked={emailData.sendToInsurance}
                    onChange={(e) => setEmailData({...emailData, sendToInsurance: e.target.checked})}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <label htmlFor="sendInsurance" className="flex items-center gap-2 text-sm font-medium text-white cursor-pointer">
                      <Building2 className="w-4 h-4 text-purple-500" />
                      Insurance Company / Adjuster
                    </label>
                    <input
                      type="email"
                      value={emailData.insuranceEmail}
                      onChange={(e) => setEmailData({...emailData, insuranceEmail: e.target.value})}
                      placeholder="adjuster@insurance.com"
                      disabled={!emailData.sendToInsurance}
                      className="mt-1 w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Homeowner */}
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="sendHomeowner"
                    checked={emailData.sendToHomeowner}
                    onChange={(e) => setEmailData({...emailData, sendToHomeowner: e.target.checked})}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <label htmlFor="sendHomeowner" className="flex items-center gap-2 text-sm font-medium text-white cursor-pointer">
                      <Home className="w-4 h-4 text-green-500" />
                      Homeowner
                    </label>
                    <input
                      type="email"
                      value={emailData.homeownerEmail}
                      onChange={(e) => setEmailData({...emailData, homeownerEmail: e.target.value})}
                      placeholder="homeowner@email.com"
                      disabled={!emailData.sendToHomeowner}
                      className="mt-1 w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Custom Message */}
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">
                    Custom Message (Optional)
                  </label>
                  <textarea
                    value={emailData.customMessage}
                    onChange={(e) => setEmailData({...emailData, customMessage: e.target.value})}
                    placeholder="Add a personal message..."
                    rows={2}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white resize-none"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-3 bg-zinc-800 text-white font-medium rounded-xl hover:bg-zinc-700 transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={sendCOC}
                  disabled={sending || (!emailData.sendToInsurance && !emailData.sendToHomeowner)}
                  className="flex-1 py-3 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-bold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      Send COC
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Success */}
          {step === 3 && (
            <div className="text-center py-8">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4"
              >
                <CheckCircle2 className="w-10 h-10 text-green-500" />
              </motion.div>
              <h3 className="text-xl font-bold text-white mb-2">COC Sent Successfully!</h3>
              <p className="text-zinc-400 mb-4">
                Certificate of Completion has been emailed to:
              </p>
              <div className="space-y-2 text-sm">
                {emailData.sendToInsurance && emailData.insuranceEmail && (
                  <p className="text-purple-400 flex items-center justify-center gap-2">
                    <Building2 className="w-4 h-4" />
                    {emailData.insuranceEmail}
                  </p>
                )}
                {emailData.sendToHomeowner && emailData.homeownerEmail && (
                  <p className="text-green-400 flex items-center justify-center gap-2">
                    <Home className="w-4 h-4" />
                    {emailData.homeownerEmail}
                  </p>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-4">
                PM Portal has been notified. This window will close automatically.
              </p>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default COCGenerator;
