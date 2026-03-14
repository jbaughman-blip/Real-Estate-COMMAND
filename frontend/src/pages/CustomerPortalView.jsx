import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  Home, CheckCircle, Clock, FileText, Image as ImageIcon,
  Download, MapPin, Calendar, DollarSign, AlertCircle, Loader2,
  Camera, Upload, X
} from "lucide-react";

const CustomerPortalView = ({ token, API }) => {
  const [portalData, setPortalData] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [signingDoc, setSigningDoc] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadType, setUploadType] = useState("damage");
  const [previewImage, setPreviewImage] = useState(null);
  const fileInputRef = useRef(null);

  const fetchData = async () => {
    try {
      const [portalRes, photosRes] = await Promise.all([
        axios.get(`${API}/portal/${token}`),
        axios.get(`${API}/portal/${token}/photos`).catch(() => ({ data: [] }))
      ]);
      setPortalData(portalRes.data);
      setPhotos(photosRes.data || []);
    } catch (e) {
      if (e.response?.status === 404) {
        setError("This portal link is invalid or has expired.");
      } else if (e.response?.status === 410) {
        setError("This portal link has expired. Please contact your sales rep for a new link.");
      } else {
        setError("Unable to load portal data. Please try again later.");
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token, API]);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const uploadPhoto = async () => {
    if (!previewImage) {
      toast.error("Please select a photo");
      return;
    }
    
    setUploading(true);
    try {
      await axios.post(`${API}/portal/${token}/upload-photo`, {
        title: uploadTitle || "Damage Photo",
        description: uploadDescription,
        image_data: previewImage,
        photo_type: uploadType
      });
      toast.success("Photo uploaded successfully!");
      setShowUpload(false);
      setPreviewImage(null);
      setUploadTitle("");
      setUploadDescription("");
      fetchData();
    } catch (e) {
      toast.error("Failed to upload photo");
    }
    setUploading(false);
  };

  const signDocument = async (docId) => {
    setSigningDoc(docId);
    try {
      await axios.post(`${API}/portal/${token}/sign-document?document_id=${docId}`, {
        signed_by: portalData.customer.name,
        ip_address: "client"
      });
      toast.success("Document signed successfully!");
      // Refresh data
      fetchData();
    } catch (e) {
      toast.error("Failed to sign document");
    }
    setSigningDoc(null);
  };

  const getStatusStep = (status) => {
    const steps = ["lead", "inspection_scheduled", "approved", "in_progress", "completed"];
    return steps.indexOf(status) + 1;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin mx-auto mb-4" />
          <p className="text-zinc-400">Loading your project details...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center p-4">
        <div className="glass-card rounded-xl p-8 max-w-md text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="font-heading text-xl font-bold mb-2">Portal Unavailable</h1>
          <p className="text-zinc-400 mb-6">{error}</p>
          <a
            href="https://firestoneroofing.com"
            className="inline-block px-6 py-3 bg-firestone-orange text-white rounded-lg font-medium"
          >
            Visit Our Website
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black">
      {/* Header */}
      <header className="bg-zinc-950/80 border-b border-zinc-800 p-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="logo-bordered inline-block">
            <img 
              src="/fr-logo.png" 
              alt="Firestone Roofing" 
              className="h-10 w-auto object-contain"
            />
          </div>
          <div className="text-right">
            <p className="text-sm font-medium">{portalData.customer.name}</p>
            <p className="text-xs text-zinc-500">{portalData.customer.address}</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto p-4 space-y-6">
        {/* Welcome Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-xl p-6"
        >
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
              <Home className="w-8 h-8 text-white" />
            </div>
            <div>
              <h2 className="font-heading text-2xl font-bold">Welcome, {portalData.customer.name.split(" ")[0]}!</h2>
              <p className="text-zinc-400">Track your roofing project progress below.</p>
            </div>
          </div>
        </motion.div>

        {/* Job Status */}
        {portalData.job && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass-card rounded-xl p-6"
          >
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-firestone-orange" />
              Project Status
            </h3>
            
            {/* Progress Steps */}
            <div className="flex items-center justify-between mb-6">
              {["Lead", "Inspection", "Approved", "In Progress", "Completed"].map((step, i) => (
                <div key={step} className="flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
                    getStatusStep(portalData.job.status) > i 
                      ? "bg-green-500 text-white" 
                      : getStatusStep(portalData.job.status) === i + 1
                        ? "bg-firestone-orange text-white"
                        : "bg-zinc-800 text-zinc-500"
                  }`}>
                    {getStatusStep(portalData.job.status) > i ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      i + 1
                    )}
                  </div>
                  <span className="text-xs text-zinc-400">{step}</span>
                </div>
              ))}
            </div>

            {/* Job Details */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-zinc-900/50 rounded-lg p-4">
                <p className="text-xs text-zinc-500 mb-1">Job Type</p>
                <p className="font-medium">{portalData.job.type}</p>
              </div>
              <div className="bg-zinc-900/50 rounded-lg p-4">
                <p className="text-xs text-zinc-500 mb-1">Status</p>
                <p className="font-medium capitalize">{portalData.job.status?.replace("_", " ")}</p>
              </div>
              {portalData.job.date_created && (
                <div className="bg-zinc-900/50 rounded-lg p-4">
                  <p className="text-xs text-zinc-500 mb-1">Start Date</p>
                  <p className="font-medium">{new Date(portalData.job.date_created).toLocaleDateString()}</p>
                </div>
              )}
              {portalData.job.date_completed && (
                <div className="bg-zinc-900/50 rounded-lg p-4">
                  <p className="text-xs text-zinc-500 mb-1">Completion Date</p>
                  <p className="font-medium">{new Date(portalData.job.date_completed).toLocaleDateString()}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Documents */}
        {portalData.documents?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="glass-card rounded-xl p-6"
          >
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-firestone-orange" />
              Documents
            </h3>
            
            <div className="space-y-3">
              {portalData.documents.map(doc => (
                <div key={doc.id} className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-zinc-400" />
                    <div>
                      <p className="font-medium">{doc.document_name}</p>
                      <p className="text-xs text-zinc-500 capitalize">{doc.document_type}</p>
                    </div>
                  </div>
                  {doc.signed ? (
                    <span className="flex items-center gap-1 text-green-400 text-sm">
                      <CheckCircle className="w-4 h-4" />
                      Signed on {new Date(doc.signed_at).toLocaleDateString()}
                    </span>
                  ) : (
                    <button
                      onClick={() => signDocument(doc.id)}
                      disabled={signingDoc === doc.id}
                      className="px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg text-sm font-medium flex items-center gap-2"
                    >
                      {signingDoc === doc.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>Sign Document</>
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Photos Section - With Upload */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="glass-card rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-semibold flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-firestone-orange" />
              Project Photos
            </h3>
            <button
              onClick={() => setShowUpload(true)}
              className="flex items-center gap-2 px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg text-sm font-medium"
            >
              <Camera className="w-4 h-4" />
              Upload Damage Photo
            </button>
          </div>
          
          {photos.length > 0 || portalData.photos?.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {/* Portal photos */}
              {photos.map((photo, i) => (
                <div key={`portal-${i}`} className="relative group">
                  <div className="aspect-square rounded-lg overflow-hidden bg-zinc-800">
                    <img
                      src={photo.image_data}
                      alt={photo.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-black/70 p-2 rounded-b-lg">
                    <p className="text-xs font-medium">{photo.title}</p>
                    <p className="text-xs text-zinc-400 capitalize">{photo.photo_type} - {photo.uploaded_by}</p>
                  </div>
                </div>
              ))}
              {/* Legacy photos */}
              {portalData.photos?.map((photo, i) => (
                <div key={`legacy-${i}`} className="aspect-square rounded-lg overflow-hidden bg-zinc-800">
                  <img
                    src={photo.image_data}
                    alt={photo.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <ImageIcon className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
              <p className="text-zinc-400 text-sm">No photos yet</p>
              <p className="text-zinc-500 text-xs">Upload photos of damage to your property</p>
            </div>
          )}
        </motion.div>

        {/* Photo Upload Modal */}
        {showUpload && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-zinc-900 rounded-xl max-w-md w-full p-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-heading font-semibold">Upload Photo</h3>
                <button onClick={() => setShowUpload(false)} className="p-2 hover:bg-zinc-800 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              {/* File Input */}
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
              />
              
              {previewImage ? (
                <div className="relative mb-4">
                  <img src={previewImage} alt="Preview" className="w-full h-48 object-cover rounded-lg" />
                  <button
                    onClick={() => setPreviewImage(null)}
                    className="absolute top-2 right-2 p-1 bg-black/50 rounded-full"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-48 border-2 border-dashed border-zinc-700 rounded-lg flex flex-col items-center justify-center mb-4 hover:border-firestone-orange transition-colors"
                >
                  <Upload className="w-8 h-8 text-zinc-500 mb-2" />
                  <span className="text-sm text-zinc-400">Click to select photo</span>
                </button>
              )}
              
              <div className="space-y-3 mb-4">
                <div>
                  <label className="text-xs text-zinc-500">Photo Type</label>
                  <select
                    value={uploadType}
                    onChange={(e) => setUploadType(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm mt-1"
                  >
                    <option value="damage">Damage Photo</option>
                    <option value="before">Before (existing condition)</option>
                    <option value="progress">Progress Update</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-zinc-500">Title</label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g., Roof damage from storm"
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-500">Description (optional)</label>
                  <textarea
                    value={uploadDescription}
                    onChange={(e) => setUploadDescription(e.target.value)}
                    placeholder="Describe the damage..."
                    rows={2}
                    className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm mt-1 resize-none"
                  />
                </div>
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => setShowUpload(false)}
                  className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={uploadPhoto}
                  disabled={uploading || !previewImage}
                  className="flex-1 py-3 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Upload
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Invoices */}
        {portalData.invoices?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="glass-card rounded-xl p-6"
          >
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-firestone-orange" />
              Invoices
            </h3>
            
            <div className="space-y-3">
              {portalData.invoices.map(invoice => (
                <div key={invoice.id} className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-lg">
                  <div>
                    <p className="font-medium">{invoice.number}</p>
                    <p className="text-lg font-heading font-bold">${invoice.total.toLocaleString()}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    invoice.status === "paid" 
                      ? "bg-green-500/20 text-green-400" 
                      : "bg-yellow-500/20 text-yellow-400"
                  }`}>
                    {invoice.status}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Contact Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="glass-card rounded-xl p-6 text-center"
        >
          <h3 className="font-heading font-semibold mb-2">Questions?</h3>
          <p className="text-zinc-400 text-sm mb-4">Contact your sales representative for any questions about your project.</p>
          <a
            href="tel:+13305551234"
            className="inline-block px-6 py-3 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
          >
            Call Us
          </a>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800 mt-8 p-4 text-center">
        <p className="text-xs text-zinc-500">
          &copy; {new Date().getFullYear()} Firestone Roofing | NE Ohio | Licensed & Insured
        </p>
      </footer>
    </div>
  );
};

export default CustomerPortalView;
