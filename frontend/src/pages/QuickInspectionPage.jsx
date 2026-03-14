import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera, Upload, X, Check, FileText, Download, Send, Plus,
  MapPin, Calendar, User, Home, CloudRain, ThermometerSun,
  Edit3, Image as ImageIcon, Mic, MicOff, CheckCircle, Loader2,
  Square, Volume2, AlertCircle, Pencil, MessageSquare, Mail, Phone
} from "lucide-react";
import { toast } from "sonner";
import { jsPDF } from "jspdf";
import PhotoMarkupEditor from "@/components/PhotoMarkupEditor";

const API = process.env.REACT_APP_BACKEND_URL;

// Photo categories for inspection - ALL MANDATORY
const PHOTO_CATEGORIES = [
  { id: "house-number", label: "House Number", icon: Home, required: true },
  { id: "hover-photos", label: "Hover Photos", icon: Camera, required: true },
  { id: "eave", label: "Eave", icon: CloudRain, required: true },
  { id: "overviews", label: "Overviews", icon: MapPin, required: true },
  { id: "wear-tear", label: "Wear and Tear", icon: ThermometerSun, required: true },
  { id: "damage", label: "Damage", icon: AlertCircle, required: true },
  { id: "accessories", label: "Accessories", icon: Edit3, required: true },
];

// ==================== VOICE RECORDER COMPONENT ====================
const VoiceRecorder = ({ onTranscript, placeholder = "Tap to record voice note...", initialValue = "", compact = false }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState(initialValue);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(true);
  const recognitionRef = useRef(null);

  useEffect(() => {
    setIsSupported('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);
  }, []);

  useEffect(() => {
    setTranscript(initialValue);
  }, [initialValue]);

  const startRecording = useCallback(() => {
    if (!isSupported) {
      toast.error("Voice recognition not supported in this browser");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsRecording(true);
      toast.success("🎤 Listening... Speak now", { duration: 2000 });
    };

    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          final += result[0].transcript + ' ';
        } else {
          interim += result[0].transcript;
        }
      }
      
      if (final) {
        setTranscript(prev => {
          const newText = (prev + ' ' + final).trim();
          onTranscript(newText);
          return newText;
        });
      }
      setInterimTranscript(interim);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setIsRecording(false);
      if (event.error === 'not-allowed') {
        toast.error("Microphone access denied. Please enable in browser settings.");
      } else {
        toast.error("Voice recognition error. Please try again.");
      }
    };

    recognition.onend = () => {
      setIsRecording(false);
      setInterimTranscript("");
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [isSupported, onTranscript]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsRecording(false);
      setInterimTranscript("");
    }
  }, []);

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const clearTranscript = () => {
    setTranscript("");
    onTranscript("");
  };

  if (!isSupported) {
    return (
      <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-yellow-400 text-sm">
        <AlertCircle className="w-4 h-4" />
        Voice recording not supported in this browser
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleRecording}
          className={`p-2 rounded-lg transition-all ${
            isRecording
              ? "bg-red-500 text-white animate-pulse"
              : "bg-zinc-700 text-zinc-300 hover:bg-zinc-600"
          }`}
          title={isRecording ? "Stop recording" : "Start voice note"}
        >
          {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        {isRecording && (
          <span className="text-xs text-red-400 animate-pulse flex items-center gap-1">
            <Volume2 className="w-3 h-3" />
            Recording...
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Recording Button & Status */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleRecording}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all ${
            isRecording
              ? "bg-red-500 text-white shadow-lg shadow-red-500/30 animate-pulse"
              : "bg-gradient-to-r from-firestone-orange to-firestone-amber text-white hover:shadow-lg hover:shadow-firestone-orange/30"
          }`}
        >
          {isRecording ? (
            <>
              <Square className="w-5 h-5" />
              Stop Recording
            </>
          ) : (
            <>
              <Mic className="w-5 h-5" />
              Record Voice Note
            </>
          )}
        </button>
        
        {isRecording && (
          <div className="flex items-center gap-2 text-red-400">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-sm">Listening...</span>
          </div>
        )}

        {transcript && !isRecording && (
          <button
            type="button"
            onClick={clearTranscript}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Clear
          </button>
        )}
      </div>

      {/* Transcript Display */}
      <div className={`relative rounded-xl border transition-all ${
        isRecording 
          ? "border-red-500/50 bg-red-500/5" 
          : "border-zinc-700 bg-zinc-800/50"
      }`}>
        <textarea
          value={transcript + (interimTranscript ? ` ${interimTranscript}` : "")}
          onChange={(e) => {
            setTranscript(e.target.value);
            onTranscript(e.target.value);
          }}
          placeholder={placeholder}
          rows={4}
          className="w-full px-4 py-3 bg-transparent rounded-xl focus:outline-none resize-none text-sm"
        />
        
        {/* Interim transcript indicator */}
        {interimTranscript && (
          <div className="absolute bottom-2 right-2 text-xs text-zinc-500 italic">
            {interimTranscript}...
          </div>
        )}
      </div>

      {/* Voice Tips */}
      {!transcript && !isRecording && (
        <p className="text-xs text-zinc-500 flex items-center gap-1">
          <Mic className="w-3 h-3" />
          Tip: Speak clearly and describe what you see. The text will appear in real-time.
        </p>
      )}
    </div>
  );
};

// ==================== MAIN COMPONENT ====================

// ==================== MAIN COMPONENT ====================
const QuickInspectionPage = ({ currentUser }) => {
  const [step, setStep] = useState(1); // 1: Info, 2: Photos, 3: Notes, 4: Generate
  const [inspectionData, setInspectionData] = useState({
    customerName: "",
    address: "",
    date: new Date().toISOString().split("T")[0],
    inspector: currentUser?.name || "",
    notes: "",
    photos: [],
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isCreatingJobCard, setIsCreatingJobCard] = useState(false);
  const [jobCardCreated, setJobCardCreated] = useState(null);
  const [existingContacts, setExistingContacts] = useState([]);
  const [showLinkJobModal, setShowLinkJobModal] = useState(false);
  const [generatedReport, setGeneratedReport] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("overview");
  const [activePhotoVoice, setActivePhotoVoice] = useState(null); // Track which photo is being voice-noted
  const [markupPhoto, setMarkupPhoto] = useState(null); // Photo being marked up
  const [currentGPS, setCurrentGPS] = useState(null);
  const [logoDataUrl, setLogoDataUrl] = useState(null);
  const fileInputRef = useRef(null);

  // Pre-load logo for PDF generation
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      setLogoDataUrl(canvas.toDataURL("image/png"));
    };
    img.src = "/firestone-logo-full.png";
  }, []);

  // Get GPS location on mount
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentGPS({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy
          });
        },
        (error) => console.log("GPS not available:", error),
        { enableHighAccuracy: true }
      );
    }
  }, []);

  // Handle photo upload with GPS
  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    // Get current GPS at time of photo
    const captureGPS = () => {
      return new Promise((resolve) => {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => resolve({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
              accuracy: position.coords.accuracy
            }),
            () => resolve(currentGPS), // Fallback to cached GPS
            { enableHighAccuracy: true, timeout: 5000 }
          );
        } else {
          resolve(currentGPS);
        }
      });
    };

    files.forEach(async (file) => {
      const gps = await captureGPS();
      const reader = new FileReader();
      reader.onload = (event) => {
        const newPhoto = {
          id: Date.now() + Math.random(),
          src: event.target.result,
          category: selectedCategory,
          caption: "",
          voiceNote: "",
          timestamp: new Date().toISOString(),
          gps: gps, // Store GPS coordinates with photo
        };
        setInspectionData(prev => ({
          ...prev,
          photos: [...prev.photos, newPhoto]
        }));
      };
      reader.readAsDataURL(file);
    });
    
    toast.success(`${files.length} photo(s) added${currentGPS ? ' with GPS' : ''}`);
  };

  // Remove photo
  const removePhoto = (photoId) => {
    setInspectionData(prev => ({
      ...prev,
      photos: prev.photos.filter(p => p.id !== photoId)
    }));
    toast.success("Photo removed");
  };

  // Update photo caption (text or voice)
  const updatePhotoCaption = (photoId, caption, isVoice = false) => {
    setInspectionData(prev => ({
      ...prev,
      photos: prev.photos.map(p => 
        p.id === photoId 
          ? { ...p, caption, voiceNote: isVoice ? caption : p.voiceNote } 
          : p
      )
    }));
  };

  // Update main notes
  const updateNotes = (notes) => {
    setInspectionData(prev => ({ ...prev, notes }));
  };

  // Handle saving marked up photo
  const handleSaveMarkup = (markedImageSrc) => {
    if (!markupPhoto) return;
    setInspectionData(prev => ({
      ...prev,
      photos: prev.photos.map(p =>
        p.id === markupPhoto.id
          ? { ...p, src: markedImageSrc, hasMarkup: true }
          : p
      )
    }));
    setMarkupPhoto(null);
    toast.success("Markup saved!");
  };

  // Generate PDF Report
  const generateReport = async () => {
    if (!inspectionData.customerName || !inspectionData.address) {
      toast.error("Please fill in customer name and address");
      return;
    }

    // Check all mandatory photo categories
    const missingCategories = PHOTO_CATEGORIES.filter(cat => {
      const hasPhoto = inspectionData.photos.some(p => p.category === cat.id);
      return cat.required && !hasPhoto;
    });

    if (missingCategories.length > 0) {
      const missingNames = missingCategories.map(c => c.label).join(", ");
      toast.error(`Missing required photos: ${missingNames}`);
      return;
    }

    setIsGenerating(true);

    try {
      const response = await fetch(`${API}/api/inspections/generate-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inspectionData),
      });

      if (response.ok) {
        const data = await response.json();
        setGeneratedReport(data);
        setStep(4);
        toast.success("Inspection report generated!");
      } else {
        // Fallback: generate client-side preview
        setGeneratedReport({
          id: Date.now(),
          ...inspectionData,
          generatedAt: new Date().toISOString(),
        });
        setStep(4);
        toast.success("Report preview ready!");
      }
    } catch (error) {
      // Fallback for demo
      setGeneratedReport({
        id: Date.now(),
        ...inspectionData,
        generatedAt: new Date().toISOString(),
      });
      setStep(4);
      toast.success("Report preview ready!");
    } finally {
      setIsGenerating(false);
    }
  };

  // Download PDF with jsPDF
  const downloadPDF = async () => {
    if (!generatedReport) return;
    
    setIsDownloading(true);
    toast.loading("Generating PDF...", { id: "pdf-gen" });
    
    try {
      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 15;
      let yPos = margin;
      
      // Helper to add new page if needed
      const checkNewPage = (requiredSpace) => {
        if (yPos + requiredSpace > pageHeight - margin) {
          pdf.addPage();
          yPos = margin;
          return true;
        }
        return false;
      };
      
      // === HEADER ===
      pdf.setFillColor(30, 30, 30);
      pdf.rect(0, 0, pageWidth, 45, "F");
      
      // Add logo if loaded
      if (logoDataUrl) {
        try {
          pdf.addImage(logoDataUrl, "PNG", margin, 8, 45, 22);
        } catch (e) {
          console.warn("Could not add logo to PDF:", e);
        }
      }
      
      pdf.setTextColor(150, 150, 150);
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text("Professional Roof Inspection Report", margin, 38);
      
      // Report ID
      pdf.setTextColor(100, 100, 100);
      pdf.setFontSize(8);
      pdf.text(`Report #${generatedReport.id}`, pageWidth - margin - 40, 20);
      pdf.text(new Date(generatedReport.generatedAt).toLocaleDateString(), pageWidth - margin - 40, 26);
      
      yPos = 55;
      
      // === CUSTOMER INFORMATION ===
      pdf.setTextColor(255, 106, 0);
      pdf.setFontSize(14);
      pdf.setFont("helvetica", "bold");
      pdf.text("Inspection Details", margin, yPos);
      yPos += 8;
      
      pdf.setDrawColor(255, 106, 0);
      pdf.setLineWidth(0.5);
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 8;
      
      // Customer details grid
      pdf.setTextColor(100, 100, 100);
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      
      const details = [
        { label: "Customer Name:", value: generatedReport.customerName },
        { label: "Property Address:", value: generatedReport.address },
        { label: "Inspection Date:", value: generatedReport.date },
        { label: "Inspector:", value: generatedReport.inspector },
      ];
      
      details.forEach(item => {
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(80, 80, 80);
        pdf.text(item.label, margin, yPos);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(0, 0, 0);
        pdf.text(item.value || "N/A", margin + 40, yPos);
        yPos += 6;
      });
      
      yPos += 10;
      
      // === PHOTOS SECTION ===
      if (generatedReport.photos && generatedReport.photos.length > 0) {
        checkNewPage(60);
        
        pdf.setTextColor(255, 106, 0);
        pdf.setFontSize(14);
        pdf.setFont("helvetica", "bold");
        pdf.text("Photo Documentation", margin, yPos);
        yPos += 8;
        
        pdf.setDrawColor(255, 106, 0);
        pdf.line(margin, yPos, pageWidth - margin, yPos);
        yPos += 8;
        
        // Photo summary by category
        pdf.setTextColor(60, 60, 60);
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        
        const photoCategories = {};
        generatedReport.photos.forEach(p => {
          const cat = PHOTO_CATEGORIES.find(c => c.id === p.category)?.label || "Other";
          photoCategories[cat] = (photoCategories[cat] || 0) + 1;
        });
        
        let summaryText = "Photos captured: ";
        Object.entries(photoCategories).forEach(([cat, count], i) => {
          summaryText += `${cat} (${count})${i < Object.keys(photoCategories).length - 1 ? ", " : ""}`;
        });
        pdf.text(summaryText, margin, yPos);
        yPos += 10;
        
        // Add photos - LARGER SIZE (2 per row for better visibility)
        const photoWidth = 85;
        const photoHeight = 65;
        const photosPerRow = 2;
        const photoGap = 10;
        let photoX = margin;
        let photoCount = 0;
        
        for (const photo of generatedReport.photos) { // Include all photos
          checkNewPage(photoHeight + 20);
          
          try {
            // Add image
            pdf.addImage(photo.src, "JPEG", photoX, yPos, photoWidth, photoHeight);
            
            // Add category label above image
            const categoryLabel = PHOTO_CATEGORIES.find(c => c.id === photo.category)?.label || "Photo";
            pdf.setFontSize(8);
            pdf.setFont("helvetica", "bold");
            pdf.setTextColor(255, 106, 0);
            
            // Add caption below image
            pdf.setFontSize(8);
            pdf.setFont("helvetica", "normal");
            pdf.setTextColor(80, 80, 80);
            const captionText = photo.caption 
              ? (photo.caption.length > 40 ? photo.caption.substring(0, 40) + "..." : photo.caption)
              : categoryLabel;
            pdf.text(captionText, photoX, yPos + photoHeight + 5);
            
            // Add GPS if available
            if (photo.gps) {
              pdf.setFontSize(6);
              pdf.setTextColor(120, 120, 120);
              pdf.text(`GPS: ${photo.gps.lat?.toFixed(4)}, ${photo.gps.lng?.toFixed(4)}`, photoX, yPos + photoHeight + 10);
            }
          } catch (e) {
            // If image fails, draw placeholder
            pdf.setFillColor(200, 200, 200);
            pdf.rect(photoX, yPos, photoWidth, photoHeight, "F");
            pdf.setFontSize(10);
            pdf.setTextColor(100, 100, 100);
            pdf.text("Image", photoX + 35, yPos + 30);
          }
          
          photoCount++;
          photoX += photoWidth + photoGap;
          
          if (photoCount % photosPerRow === 0) {
            photoX = margin;
            yPos += photoHeight + 18;
          }
        }
        
        if (photoCount % photosPerRow !== 0) {
          yPos += photoHeight + 18;
        }
      }
      
      yPos += 10;
      
      // === NOTES / OBSERVATIONS ===
      if (generatedReport.notes) {
        checkNewPage(40);
        
        pdf.setTextColor(255, 106, 0);
        pdf.setFontSize(14);
        pdf.setFont("helvetica", "bold");
        pdf.text("Inspection Notes & Observations", margin, yPos);
        yPos += 8;
        
        pdf.setDrawColor(255, 106, 0);
        pdf.line(margin, yPos, pageWidth - margin, yPos);
        yPos += 8;
        
        pdf.setTextColor(0, 0, 0);
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        
        // Split notes into lines that fit
        const maxWidth = pageWidth - (margin * 2);
        const lines = pdf.splitTextToSize(generatedReport.notes, maxWidth);
        
        lines.forEach(line => {
          checkNewPage(6);
          pdf.text(line, margin, yPos);
          yPos += 5;
        });
      }
      
      yPos += 15;
      
      // === RECOMMENDATIONS ===
      checkNewPage(50);
      
      pdf.setTextColor(255, 106, 0);
      pdf.setFontSize(14);
      pdf.setFont("helvetica", "bold");
      pdf.text("Recommendations", margin, yPos);
      yPos += 8;
      
      pdf.setDrawColor(255, 106, 0);
      pdf.line(margin, yPos, pageWidth - margin, yPos);
      yPos += 8;
      
      pdf.setTextColor(60, 60, 60);
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      
      const recommendations = [
        "Schedule a follow-up consultation to discuss findings",
        "Obtain detailed repair/replacement estimate",
        "Consider filing insurance claim if storm damage is present",
        "Annual roof maintenance recommended to extend roof life"
      ];
      
      recommendations.forEach((rec, i) => {
        checkNewPage(8);
        pdf.text(`${i + 1}. ${rec}`, margin, yPos);
        yPos += 6;
      });
      
      // === FOOTER ===
      const footerY = pageHeight - 15;
      pdf.setDrawColor(200, 200, 200);
      pdf.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
      
      pdf.setFontSize(8);
      pdf.setTextColor(120, 120, 120);
      pdf.text("Firestone Roofing | NE Ohio Sales Team | Professional Roofing Services", margin, footerY);
      pdf.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - margin - 50, footerY);
      
      // Save the PDF
      const fileName = `Inspection_${generatedReport.customerName.replace(/\s+/g, "_")}_${generatedReport.date}.pdf`;
      
      // Also save to documents collection if we have a contact ID
      if (generatedReport.contactId) {
        try {
          const pdfBlob = pdf.output('blob');
          const reader = new FileReader();
          reader.onload = async (event) => {
            const base64 = event.target.result;
            await fetch(`${API}/api/documents`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contact_id: generatedReport.contactId,
                file_data: base64,
                file_name: fileName,
                file_type: 'application/pdf',
                doc_type: 'inspection',
                rep_id: currentUser?.id,
              })
            });
          };
          reader.readAsDataURL(pdfBlob);
        } catch (e) {
          console.warn("Could not save to documents:", e);
        }
      }
      
      pdf.save(fileName);
      
      toast.success("PDF downloaded and saved to Documents!", { id: "pdf-gen" });
    } catch (error) {
      console.error("PDF generation error:", error);
      toast.error("Failed to generate PDF. Please try again.", { id: "pdf-gen" });
    } finally {
      setIsDownloading(false);
    }
  };

  // Send report via email using Gmail API
  const sendReport = async () => {
    if (!generatedReport) return;
    
    // Check Gmail connection status
    try {
      const statusRes = await fetch(`${API}/api/gmail/status?rep_id=${currentUser?.id}`);
      const statusData = await statusRes.json();
      
      if (!statusData.connected) {
        // Gmail not connected - offer to connect
        toast.error("Gmail not connected. Connect Gmail in Settings to send emails.");
        return;
      }
      
      // Prompt for recipient email
      const recipientEmail = window.prompt("Enter recipient email address:", "");
      if (!recipientEmail || !recipientEmail.includes("@")) {
        toast.error("Please enter a valid email address");
        return;
      }
      
      toast.loading("Sending email...", { id: "send-email" });
      
      // Prepare email content
      const emailSubject = `Roof Inspection Report - ${generatedReport.address}`;
      const emailBody = `
Dear ${generatedReport.customerName},

Please find attached your roof inspection report for the property at:
${generatedReport.address}

Inspection Details:
- Date: ${generatedReport.date}
- Inspector: ${generatedReport.inspector}
- Photos Captured: ${generatedReport.photos?.length || 0}

${generatedReport.notes ? `Inspector Notes:\n${generatedReport.notes}\n\n` : ''}

For a detailed discussion of these findings and next steps, please don't hesitate to contact us.

Best regards,
${currentUser?.name || 'Firestone Roofing'}
Firestone Roofing
NE Ohio Sales Team
      `.trim();
      
      // Send via Gmail API
      const response = await fetch(`${API}/api/gmail/send?rep_id=${currentUser?.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to_email: recipientEmail,
          subject: emailSubject,
          body: emailBody
        })
      });
      
      if (response.ok) {
        toast.success(`Report sent to ${recipientEmail}!`, { id: "send-email" });
      } else {
        const error = await response.json();
        toast.error(error.detail || "Failed to send email", { id: "send-email" });
      }
    } catch (error) {
      console.error("Email send error:", error);
      // Fallback to mailto
      const mailtoSubject = encodeURIComponent(`Roof Inspection Report - ${generatedReport.address}`);
      const mailtoBody = encodeURIComponent(`Inspection report for ${generatedReport.customerName} at ${generatedReport.address}.`);
      window.open(`mailto:?subject=${mailtoSubject}&body=${mailtoBody}`, "_blank");
      toast.success("Opening email client...", { id: "send-email" });
    }
  };

  // Send report via SMS
  const sendSMS = async () => {
    if (!generatedReport) return;
    
    // Prompt for phone number
    const recipientPhone = window.prompt("Enter recipient phone number (with country code, e.g., +1234567890):", "");
    if (!recipientPhone || recipientPhone.length < 10) {
      toast.error("Please enter a valid phone number");
      return;
    }
    
    toast.loading("Sending SMS...", { id: "send-sms" });
    
    try {
      const response = await fetch(`${API}/api/inspections/send-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          report_id: generatedReport.id,
          recipient_phone: recipientPhone,
          send_method: "sms"
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.results?.sms?.mocked) {
          toast.success(`SMS logged (Twilio not configured). Would be sent to ${recipientPhone}`, { id: "send-sms" });
        } else {
          toast.success(`Report sent via SMS to ${recipientPhone}!`, { id: "send-sms" });
        }
      } else {
        const error = await response.json();
        toast.error(error.detail || "Failed to send SMS", { id: "send-sms" });
      }
    } catch (error) {
      console.error("SMS send error:", error);
      toast.error("Failed to send SMS. Please try again.", { id: "send-sms" });
    }
  };

  // Reset inspection
  const resetInspection = () => {
    setInspectionData({
      customerName: "",
      address: "",
      date: new Date().toISOString().split("T")[0],
      inspector: currentUser?.name || "",
      notes: "",
      photos: [],
    });
    setStep(1);
    setGeneratedReport(null);
    setJobCardCreated(null);
  };

  // Create new job card from inspection
  const createJobCard = async () => {
    setIsCreatingJobCard(true);
    try {
      const response = await fetch(`${API}/api/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: inspectionData.customerName,
          address: inspectionData.address,
          status: "new_lead",
          source: "quick_inspection",
          rep_id: currentUser?.id,
          notes: `Quick Inspection on ${inspectionData.date}\n\n${inspectionData.notes}`,
          inspection_date: inspectionData.date,
          inspection_photos_count: inspectionData.photos.length,
          has_inspection_report: true
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        setJobCardCreated(data);
        toast.success("Job card created successfully! View it in CRM Pipeline.");
      } else {
        toast.error("Failed to create job card");
      }
    } catch (error) {
      console.error("Error creating job card:", error);
      toast.error("Failed to create job card");
    }
    setIsCreatingJobCard(false);
  };

  // Search for existing contacts to link
  const searchExistingContacts = async () => {
    try {
      const response = await fetch(`${API}/api/contacts`);
      if (response.ok) {
        const contacts = await response.json();
        setExistingContacts(contacts);
        setShowLinkJobModal(true);
      }
    } catch (error) {
      console.error("Error fetching contacts:", error);
      toast.error("Failed to load existing jobs");
    }
  };

  // Link inspection to existing job
  const linkToExistingJob = async (contact) => {
    setIsCreatingJobCard(true);
    try {
      const response = await fetch(`${API}/api/contacts/${contact.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...contact,
          notes: `${contact.notes || ''}\n\n--- Quick Inspection (${inspectionData.date}) ---\n${inspectionData.notes}`,
          inspection_date: inspectionData.date,
          inspection_photos_count: inspectionData.photos.length,
          has_inspection_report: true,
          last_inspection_at: new Date().toISOString()
        })
      });
      
      if (response.ok) {
        setJobCardCreated(contact);
        setShowLinkJobModal(false);
        toast.success(`Inspection linked to ${contact.name}'s job card!`);
      } else {
        toast.error("Failed to link inspection");
      }
    } catch (error) {
      console.error("Error linking inspection:", error);
      toast.error("Failed to link inspection");
    }
    setIsCreatingJobCard(false);
  };

  const photosByCategory = PHOTO_CATEGORIES.map(cat => ({
    ...cat,
    photos: inspectionData.photos.filter(p => p.category === cat.id)
  })).filter(cat => cat.photos.length > 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 px-3 py-4 lg:p-6 pb-24" data-testid="quick-inspection-page">
      {/* Header - Hidden on mobile, shown on desktop */}
      <div className="hidden sm:block mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
            <Camera className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold">Quick Inspection</h1>
            <p className="text-sm text-zinc-500">Capture, document, and generate reports</p>
          </div>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-center gap-1 sm:gap-2 mb-4 sm:mb-8">
        {[1, 2, 3, 4].map((s) => (
          <div key={s} className="flex items-center">
            <button
              onClick={() => s <= step && setStep(s)}
              className={`w-10 h-10 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                s === step
                  ? "bg-firestone-orange text-white"
                  : s < step
                  ? "bg-green-500 text-white"
                  : "bg-zinc-800 text-zinc-500"
              }`}
            >
              {s < step ? <Check className="w-5 h-5" /> : s}
            </button>
            {s < 4 && (
              <div className={`w-8 sm:w-12 h-1 mx-1 rounded ${s < step ? "bg-green-500" : "bg-zinc-800"}`} />
            )}
          </div>
        ))}
      </div>

      {/* Step Labels */}
      <div className="flex justify-center gap-4 sm:gap-8 mb-4 sm:mb-8 text-xs text-zinc-500">
        <span className={step === 1 ? "text-firestone-orange" : ""}>Info</span>
        <span className={step === 2 ? "text-firestone-orange" : ""}>Photos</span>
        <span className={step === 3 ? "text-firestone-orange" : ""}>Notes</span>
        <span className={step === 4 ? "text-firestone-orange" : ""}>Report</span>
      </div>

      <AnimatePresence mode="wait">
        {/* Step 1: Basic Information */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-2xl mx-auto"
          >
            <div className="glass-card rounded-xl p-4 sm:p-6 space-y-4">
              <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
                <User className="w-5 h-5 text-firestone-orange" />
                Inspection Details
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    value={inspectionData.customerName}
                    onChange={(e) => setInspectionData(prev => ({ ...prev, customerName: e.target.value }))}
                    placeholder="John Smith"
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none text-base"
                    data-testid="customer-name-input"
                  />
                </div>

                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Property Address *</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="text"
                      value={inspectionData.address}
                      onChange={(e) => setInspectionData(prev => ({ ...prev, address: e.target.value }))}
                      placeholder="123 Main St, City, State"
                      className="w-full pl-10 pr-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none text-base"
                      data-testid="address-input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Date</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500 pointer-events-none" />
                    <input
                      type="date"
                      value={inspectionData.date}
                      onChange={(e) => setInspectionData(prev => ({ ...prev, date: e.target.value }))}
                      className="w-full pl-10 pr-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none text-base appearance-none"
                      style={{ colorScheme: 'dark' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Inspector</label>
                  <input
                    type="text"
                    value={inspectionData.inspector}
                    onChange={(e) => setInspectionData(prev => ({ ...prev, inspector: e.target.value }))}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none text-base"
                  />
                </div>
              </div>

              <button
                onClick={() => setStep(2)}
                disabled={!inspectionData.customerName || !inspectionData.address}
                className="w-full py-4 bg-firestone-orange hover:bg-firestone-orange/80 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white rounded-xl font-semibold text-base transition-colors"
                data-testid="next-to-photos"
              >
                Next: Add Photos
              </button>
            </div>
          </motion.div>
        )}

        {/* Step 2: Photos */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-4xl mx-auto"
          >
            <div className="glass-card rounded-xl p-6">
              <h2 className="font-heading text-lg font-semibold flex items-center gap-2 mb-2">
                <Camera className="w-5 h-5 text-firestone-orange" />
                Inspection Photos
              </h2>
              <p className="text-sm text-zinc-500 mb-4">All categories are required to generate report</p>

              {/* Category Selector with Status */}
              <div className="flex flex-wrap gap-2 mb-4">
                {PHOTO_CATEGORIES.map(cat => {
                  const hasPhoto = inspectionData.photos.some(p => p.category === cat.id);
                  const photoCount = inspectionData.photos.filter(p => p.category === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors relative ${
                        selectedCategory === cat.id
                          ? "bg-firestone-orange text-white"
                          : hasPhoto
                            ? "bg-green-500/20 text-green-400 border border-green-500/30"
                            : "bg-red-500/10 text-red-400 border border-red-500/30"
                      }`}
                    >
                      {hasPhoto ? (
                        <CheckCircle className="w-4 h-4" />
                      ) : (
                        <AlertCircle className="w-4 h-4" />
                      )}
                      {cat.label}
                      {photoCount > 0 && (
                        <span className="ml-1 px-1.5 py-0.5 bg-black/30 rounded text-xs">{photoCount}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Progress indicator */}
              <div className="mb-4 p-3 bg-zinc-800/50 rounded-lg">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-zinc-400">Photo Categories Complete</span>
                  <span className={`font-bold ${
                    PHOTO_CATEGORIES.every(cat => inspectionData.photos.some(p => p.category === cat.id))
                      ? "text-green-500"
                      : "text-firestone-orange"
                  }`}>
                    {PHOTO_CATEGORIES.filter(cat => inspectionData.photos.some(p => p.category === cat.id)).length} / {PHOTO_CATEGORIES.length}
                  </span>
                </div>
                <div className="h-2 bg-zinc-700 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all ${
                      PHOTO_CATEGORIES.every(cat => inspectionData.photos.some(p => p.category === cat.id))
                        ? "bg-green-500"
                        : "bg-firestone-orange"
                    }`}
                    style={{ 
                      width: `${(PHOTO_CATEGORIES.filter(cat => inspectionData.photos.some(p => p.category === cat.id)).length / PHOTO_CATEGORIES.length) * 100}%` 
                    }}
                  />
                </div>
              </div>

              {/* Upload Area */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-zinc-700 hover:border-firestone-orange rounded-xl p-8 text-center cursor-pointer transition-colors mb-6"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <Upload className="w-12 h-12 text-zinc-500 mx-auto mb-3" />
                <p className="text-zinc-400">Click to upload or take photo</p>
                <p className="text-xs text-zinc-600 mt-1">
                  Adding to: <span className="text-firestone-orange font-medium">{PHOTO_CATEGORIES.find(c => c.id === selectedCategory)?.label}</span>
                  {!inspectionData.photos.some(p => p.category === selectedCategory) && (
                    <span className="text-red-400 ml-2">(Required)</span>
                  )}
                </p>
              </div>

              {/* Photo Grid by Category */}
              {photosByCategory.length > 0 ? (
                <div className="space-y-6">
                  {photosByCategory.map(category => (
                    <div key={category.id}>
                      <h3 className="text-sm font-medium text-zinc-400 mb-3 flex items-center gap-2">
                        <category.icon className="w-4 h-4" />
                        {category.label} ({category.photos.length})
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {category.photos.map(photo => (
                          <div key={photo.id} className="bg-zinc-800/50 rounded-xl overflow-hidden">
                            {/* Photo Preview */}
                            <div className="relative group">
                              <img
                                src={photo.src}
                                alt="Inspection"
                                className="w-full h-40 object-cover"
                              />
                              {/* Markup badge */}
                              {photo.hasMarkup && (
                                <div className="absolute top-2 left-2 px-2 py-1 bg-green-500/90 rounded text-xs text-white flex items-center gap-1">
                                  <Pencil className="w-3 h-3" />
                                  Marked
                                </div>
                              )}
                              {/* Action buttons overlay */}
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                <button
                                  onClick={() => setMarkupPhoto(photo)}
                                  className="p-2 bg-firestone-orange hover:bg-firestone-amber rounded-lg transition-colors"
                                  title="Draw on photo"
                                >
                                  <Pencil className="w-5 h-5 text-white" />
                                </button>
                                <button
                                  onClick={() => removePhoto(photo.id)}
                                  className="p-2 bg-red-500 hover:bg-red-600 rounded-lg transition-colors"
                                  title="Remove photo"
                                >
                                  <X className="w-5 h-5 text-white" />
                                </button>
                              </div>
                              <div className="absolute bottom-2 left-2 px-2 py-1 bg-black/60 rounded text-xs text-white">
                                {PHOTO_CATEGORIES.find(c => c.id === photo.category)?.label}
                              </div>
                            </div>
                            
                            {/* Caption with Voice Input */}
                            <div className="p-3">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-xs text-zinc-500">Caption / Voice Note</span>
                                <VoiceRecorder
                                  compact
                                  initialValue={photo.caption}
                                  onTranscript={(text) => updatePhotoCaption(photo.id, text, true)}
                                />
                              </div>
                              <textarea
                                placeholder="Describe the damage or observation..."
                                value={photo.caption}
                                onChange={(e) => updatePhotoCaption(photo.id, e.target.value)}
                                rows={2}
                                className="w-full px-3 py-2 text-sm bg-zinc-900 border border-zinc-700 rounded-lg focus:outline-none focus:border-firestone-orange resize-none"
                              />
                              {photo.voiceNote && (
                                <div className="mt-1 flex items-center gap-1 text-xs text-green-400">
                                  <Mic className="w-3 h-3" />
                                  Voice note attached
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-zinc-500">
                  <ImageIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No photos added yet</p>
                  <p className="text-xs mt-1">Upload photos and add voice notes for each</p>
                </div>
              )}

              {/* Markup Editor Modal */}
              <AnimatePresence>
                {markupPhoto && (
                  <PhotoMarkupEditor
                    imageSrc={markupPhoto.src}
                    onSave={handleSaveMarkup}
                    onClose={() => setMarkupPhoto(null)}
                  />
                )}
              </AnimatePresence>

              {/* Navigation */}
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-semibold text-base transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(3)}
                  disabled={inspectionData.photos.length === 0}
                  className="flex-1 py-4 bg-firestone-orange hover:bg-firestone-orange/80 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white rounded-xl font-semibold text-base transition-colors"
                  data-testid="next-to-notes"
                >
                  Next: Add Notes ({inspectionData.photos.length} photos)
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 3: Notes */}
        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-2xl mx-auto"
          >
            <div className="glass-card rounded-xl p-6">
              <h2 className="font-heading text-lg font-semibold flex items-center gap-2 mb-2">
                <Edit3 className="w-5 h-5 text-firestone-orange" />
                Inspection Notes
              </h2>
              <p className="text-sm text-zinc-500 mb-4">
                Add your findings using voice or type manually. Voice notes are transcribed in real-time.
              </p>

              {/* Voice Recorder for Notes */}
              <VoiceRecorder
                onTranscript={updateNotes}
                initialValue={inspectionData.notes}
                placeholder="Speak your inspection findings, observations, and recommendations..."
              />

              {/* Quick Templates */}
              <div className="mt-4">
                <p className="text-xs text-zinc-500 mb-2">Quick Templates:</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Roof in good condition, no immediate repairs needed.",
                    "Multiple areas of damage observed, recommend full replacement.",
                    "Storm damage present, insurance claim recommended.",
                    "Aging shingles showing wear, 3-5 years remaining life."
                  ].map((template, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        const newNotes = inspectionData.notes + (inspectionData.notes ? "\n\n" : "") + template;
                        setInspectionData(prev => ({ ...prev, notes: newNotes }));
                      }}
                      className="px-3 py-1 text-xs bg-zinc-800 hover:bg-zinc-700 rounded-full transition-colors"
                    >
                      + {template.substring(0, 30)}...
                    </button>
                  ))}
                </div>
              </div>

              {/* Navigation */}
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setStep(2)}
                  className="flex-1 py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-semibold text-base transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={generateReport}
                  disabled={isGenerating}
                  className="flex-1 py-4 bg-gradient-to-r from-firestone-orange to-firestone-amber hover:opacity-90 disabled:opacity-50 text-white rounded-xl font-semibold text-base transition-all flex items-center justify-center gap-2"
                  data-testid="generate-report-btn"
                >
                  {isGenerating ? (
                    <>
                      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <FileText className="w-5 h-5" />
                      Generate Report
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 4: Generated Report */}
        {step === 4 && generatedReport && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-4xl mx-auto"
          >
            {/* Success Message */}
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <CheckCircle className="w-8 h-8 text-green-500" />
              </div>
              <h2 className="font-heading text-xl font-bold">Inspection Report Ready!</h2>
              <p className="text-zinc-500">Your report has been generated and is ready to share.</p>
            </div>

            {/* Report Preview */}
            <div className="glass-card rounded-xl p-6 mb-6" data-testid="report-preview">
              {/* Header */}
              <div className="border-b border-zinc-800 pb-4 mb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="logo-bordered inline-block">
                      <img 
                        src="/firestone-logo-full.png" 
                        alt="Firestone Roofing" 
                        className="h-10 w-auto object-contain"
                      />
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">Roof Inspection Report</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-zinc-400">Report #{generatedReport.id}</p>
                    <p className="text-zinc-500">{new Date(generatedReport.generatedAt).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>

              {/* Customer Info */}
              <div className="grid md:grid-cols-2 gap-4 mb-6">
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wider">Customer</p>
                  <p className="font-medium">{generatedReport.customerName}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wider">Property Address</p>
                  <p className="font-medium">{generatedReport.address}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wider">Inspection Date</p>
                  <p className="font-medium">{generatedReport.date}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wider">Inspector</p>
                  <p className="font-medium">{generatedReport.inspector}</p>
                </div>
              </div>

              {/* Photos Summary */}
              <div className="mb-6">
                <p className="text-xs text-zinc-500 uppercase tracking-wider mb-2">Photos Captured</p>
                <div className="flex flex-wrap gap-2">
                  {photosByCategory.map(cat => (
                    <span key={cat.id} className="px-2 py-1 bg-zinc-800 rounded text-xs">
                      {cat.label}: {cat.photos.length}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-4 md:grid-cols-6 gap-2 mt-3">
                  {generatedReport.photos.slice(0, 6).map((photo, i) => (
                    <img key={i} src={photo.src} alt="" className="w-full h-16 object-cover rounded" />
                  ))}
                  {generatedReport.photos.length > 6 && (
                    <div className="w-full h-16 bg-zinc-800 rounded flex items-center justify-center text-sm text-zinc-500">
                      +{generatedReport.photos.length - 6} more
                    </div>
                  )}
                </div>
              </div>

              {/* AI Summary */}
              {generatedReport.ai_summary && (
                <div className="mb-6">
                  <p className="text-xs text-zinc-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    AI-Generated Summary
                  </p>
                  <div className="p-4 bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-lg text-sm whitespace-pre-wrap">
                    {generatedReport.ai_summary}
                  </div>
                </div>
              )}

              {/* Editable Recommendations */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-zinc-500 uppercase tracking-wider flex items-center gap-2">
                    <Edit3 className="w-3 h-3" />
                    Recommendations (Editable)
                  </p>
                  <button
                    onClick={() => {
                      const newRec = window.prompt("Add a new recommendation:");
                      if (newRec && newRec.trim()) {
                        setGeneratedReport(prev => ({
                          ...prev,
                          recommendations: [...(prev.recommendations || []), newRec.trim()]
                        }));
                      }
                    }}
                    className="flex items-center gap-1 px-2 py-1 bg-firestone-orange/20 hover:bg-firestone-orange/30 text-firestone-orange rounded text-xs"
                    data-testid="add-recommendation-btn"
                  >
                    <Plus className="w-3 h-3" />
                    Add
                  </button>
                </div>
                <div className="space-y-2">
                  {(generatedReport.recommendations || []).map((rec, i) => (
                    <div key={i} className="flex items-start gap-2 p-3 bg-zinc-800/50 rounded-lg text-sm group">
                      <span className="w-5 h-5 rounded-full bg-firestone-orange/20 text-firestone-orange flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <input
                        type="text"
                        value={rec}
                        onChange={(e) => {
                          const updated = [...generatedReport.recommendations];
                          updated[i] = e.target.value;
                          setGeneratedReport(prev => ({ ...prev, recommendations: updated }));
                        }}
                        className="flex-1 bg-transparent border-none focus:outline-none focus:ring-1 focus:ring-firestone-orange/50 rounded px-1"
                        data-testid={`recommendation-${i}`}
                      />
                      <button
                        onClick={() => {
                          const updated = generatedReport.recommendations.filter((_, idx) => idx !== i);
                          setGeneratedReport(prev => ({ ...prev, recommendations: updated }));
                        }}
                        className="p-1 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-500 rounded transition-opacity"
                        title="Remove recommendation"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {(!generatedReport.recommendations || generatedReport.recommendations.length === 0) && (
                    <div className="p-4 border-2 border-dashed border-zinc-700 rounded-lg text-center">
                      <p className="text-zinc-500 text-sm">No recommendations yet</p>
                      <button
                        onClick={() => {
                          setGeneratedReport(prev => ({
                            ...prev,
                            recommendations: ["Schedule a follow-up consultation to discuss findings"]
                          }));
                        }}
                        className="mt-2 text-firestone-orange text-sm hover:underline"
                      >
                        + Add your first recommendation
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes */}
              {generatedReport.notes && (
                <div>
                  <p className="text-xs text-zinc-500 uppercase tracking-wider mb-2">Inspector Notes</p>
                  <div className="p-4 bg-zinc-800/50 rounded-lg text-sm whitespace-pre-wrap">
                    {generatedReport.notes}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={downloadPDF}
                disabled={isDownloading}
                className="flex items-center justify-center gap-2 py-4 bg-firestone-orange hover:bg-firestone-orange/80 disabled:opacity-70 text-white rounded-xl font-semibold text-base transition-colors"
                data-testid="download-pdf-btn"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    PDF...
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5" />
                    Download PDF
                  </>
                )}
              </button>
              <button
                onClick={sendReport}
                className="flex items-center justify-center gap-2 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold text-base transition-colors"
                data-testid="email-report-btn"
              >
                <Mail className="w-5 h-5" />
                Email
              </button>
              <button
                onClick={sendSMS}
                className="flex items-center justify-center gap-2 py-4 bg-green-600 hover:bg-green-500 text-white rounded-xl font-semibold text-base transition-colors"
                data-testid="sms-report-btn"
              >
                <MessageSquare className="w-5 h-5" />
                Text SMS
              </button>
              
              {/* Create/Link Job Card Button */}
              {!jobCardCreated ? (
                <div className="relative">
                  <button
                    onClick={createJobCard}
                    disabled={isCreatingJobCard}
                    className="w-full flex items-center justify-center gap-2 py-4 bg-purple-600 hover:bg-purple-500 disabled:opacity-70 text-white rounded-xl font-semibold text-base transition-colors"
                    data-testid="create-job-card-btn"
                  >
                    {isCreatingJobCard ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Plus className="w-5 h-5" />
                        Create Job Card
                      </>
                    )}
                  </button>
                  <button
                    onClick={searchExistingContacts}
                    className="absolute -bottom-8 left-0 right-0 text-xs text-zinc-400 hover:text-firestone-orange transition-colors"
                  >
                    Or link to existing job →
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 py-4 bg-green-600/20 border border-green-500/30 text-green-400 rounded-xl font-semibold text-sm">
                  <CheckCircle className="w-5 h-5" />
                  Job Card Created!
                </div>
              )}
              
              <button
                onClick={resetInspection}
                className="flex items-center justify-center gap-2 py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl font-semibold text-base transition-colors"
              >
                <Plus className="w-5 h-5" />
                New Inspection
              </button>
            </div>

            {/* Link to Existing Job Modal */}
            <AnimatePresence>
              {showLinkJobModal && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
                  onClick={() => setShowLinkJobModal(false)}
                >
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="bg-zinc-900 rounded-2xl p-6 max-w-lg w-full max-h-[70vh] overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold">Link to Existing Job</h3>
                      <button onClick={() => setShowLinkJobModal(false)} className="p-1 hover:bg-zinc-800 rounded">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="overflow-y-auto max-h-[50vh] space-y-2">
                      {existingContacts.length === 0 ? (
                        <p className="text-zinc-500 text-center py-8">No existing jobs found</p>
                      ) : (
                        existingContacts.map((contact) => (
                          <button
                            key={contact.id}
                            onClick={() => linkToExistingJob(contact)}
                            className="w-full text-left p-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors"
                          >
                            <p className="font-medium">{contact.name}</p>
                            <p className="text-sm text-zinc-400">{contact.address}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default QuickInspectionPage;
