import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  Camera, Upload, MapPin, Clock, Tag, Share2, Folder, Grid,
  List, Search, Filter, Plus, X, Image as ImageIcon, Edit2,
  Trash2, Download, ExternalLink, RefreshCw, Loader2, Navigation
} from "lucide-react";

const PhotoDocPage = ({ currentUser, API }) => {
  const [photos, setPhotos] = useState([]);
  const [projects, setProjects] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [reports, setReports] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("projects");
  const [selectedProject, setSelectedProject] = useState(null);
  const [viewMode, setViewMode] = useState("grid");
  const [showUpload, setShowUpload] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  
  // Upload form
  const [uploadData, setUploadData] = useState({
    title: "",
    description: "",
    category: "inspection",
    project_address: "",
    contact_id: "",
    tags: []
  });
  const [previewImage, setPreviewImage] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [location, setLocation] = useState(null);
  const fileInputRef = useRef(null);
  
  // Report creation
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [reportTitle, setReportTitle] = useState("");
  const [reportType, setReportType] = useState("inspection");

  const categories = [
    { id: "inspection", label: "Inspection", color: "bg-blue-500" },
    { id: "damage", label: "Damage", color: "bg-red-500" },
    { id: "before", label: "Before", color: "bg-yellow-500" },
    { id: "during", label: "During", color: "bg-purple-500" },
    { id: "after", label: "After", color: "bg-green-500" },
    { id: "materials", label: "Materials", color: "bg-orange-500" },
    { id: "other", label: "Other", color: "bg-zinc-500" },
  ];

  const fetchData = useCallback(async () => {
    try {
      const [photosRes, projectsRes, contactsRes, reportsRes] = await Promise.all([
        axios.get(`${API}/photos?rep_id=${currentUser.id}`),
        axios.get(`${API}/photos/projects?rep_id=${currentUser.id}`),
        axios.get(`${API}/contacts?rep_id=${currentUser.id}`),
        axios.get(`${API}/photo-reports?rep_id=${currentUser.id}`)
      ]);
      setPhotos(photosRes.data || []);
      setProjects(projectsRes.data || []);
      setContacts(contactsRes.data || []);
      setReports(reportsRes.data || []);
    } catch (e) {
      console.error("Error fetching data:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Get current location
  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
          toast.success("Location captured!");
        },
        (error) => {
          console.error("Location error:", error);
          toast.error("Could not get location");
        }
      );
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result);
      };
      reader.readAsDataURL(file);
      
      // Auto-get location when taking photo
      getLocation();
    }
  };

  const handleUpload = async () => {
    if (!previewImage) {
      toast.error("Please select a photo");
      return;
    }
    if (!uploadData.project_address && !uploadData.contact_id) {
      toast.error("Please enter an address or select a contact");
      return;
    }

    setIsUploading(true);
    try {
      // Get address from contact if selected
      let address = uploadData.project_address;
      if (uploadData.contact_id && !address) {
        const contact = contacts.find(c => c.id === uploadData.contact_id);
        address = contact?.address || "";
      }

      await axios.post(`${API}/photos`, {
        rep_id: currentUser.id,
        contact_id: uploadData.contact_id || null,
        project_address: address,
        image_data: previewImage,
        title: uploadData.title || "Photo",
        description: uploadData.description,
        category: uploadData.category,
        tags: uploadData.tags,
        latitude: location?.latitude,
        longitude: location?.longitude
      });
      
      toast.success("Photo uploaded!");
      setShowUpload(false);
      resetUploadForm();
      fetchData();
    } catch (e) {
      toast.error("Failed to upload photo");
    }
    setIsUploading(false);
  };

  const resetUploadForm = () => {
    setPreviewImage(null);
    setUploadData({
      title: "",
      description: "",
      category: "inspection",
      project_address: "",
      contact_id: "",
      tags: []
    });
    setLocation(null);
  };

  const deletePhoto = async (photoId) => {
    if (!window.confirm("Delete this photo?")) return;
    try {
      await axios.delete(`${API}/photos/${photoId}?rep_id=${currentUser.id}`);
      toast.success("Photo deleted");
      fetchData();
    } catch (e) {
      toast.error("Failed to delete photo");
    }
  };

  const togglePhotoSelection = (photoId) => {
    setSelectedPhotos(prev => 
      prev.includes(photoId) 
        ? prev.filter(id => id !== photoId)
        : [...prev, photoId]
    );
  };

  const createReport = async () => {
    if (selectedPhotos.length === 0) {
      toast.error("Please select at least one photo");
      return;
    }
    if (!reportTitle.trim()) {
      toast.error("Please enter a report title");
      return;
    }

    try {
      const firstPhoto = photos.find(p => p.id === selectedPhotos[0]);
      const res = await axios.post(`${API}/photo-reports`, {
        rep_id: currentUser.id,
        contact_id: firstPhoto?.contact_id,
        project_address: firstPhoto?.project_address,
        title: reportTitle,
        photo_ids: selectedPhotos,
        report_type: reportType
      });
      
      toast.success("Report created!");
      setShowReport(false);
      setSelectedPhotos([]);
      setReportTitle("");
      fetchData();
      
      // Copy share link
      navigator.clipboard.writeText(res.data.share_url);
      toast.success("Share link copied to clipboard!");
    } catch (e) {
      toast.error("Failed to create report");
    }
  };

  const filteredPhotos = photos.filter(photo => {
    const matchesSearch = photo.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         photo.project_address?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !categoryFilter || photo.category === categoryFilter;
    const matchesProject = !selectedProject || photo.project_address === selectedProject;
    return matchesSearch && matchesCategory && matchesProject;
  });

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="photo-doc-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Camera className="w-8 h-8 text-firestone-orange" />
            Photo Documentation
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Capture, organize, and share job site photos</p>
        </div>
        <div className="flex gap-2">
          {selectedPhotos.length > 0 && (
            <button
              onClick={() => setShowReport(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium"
            >
              <Share2 className="w-4 h-4" />
              Create Report ({selectedPhotos.length})
            </button>
          )}
          <button onClick={fetchData} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg">
            <RefreshCw className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowUpload(true)}
            className="flex items-center gap-2 px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
          >
            <Camera className="w-4 h-4" />
            Add Photo
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold">{photos.length}</p>
          <p className="text-xs text-zinc-500">Total Photos</p>
        </div>
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold">{projects.length}</p>
          <p className="text-xs text-zinc-500">Projects</p>
        </div>
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold">{reports.length}</p>
          <p className="text-xs text-zinc-500">Reports</p>
        </div>
        <div className="stat-card p-4">
          <p className="text-2xl font-heading font-bold">
            {photos.filter(p => p.category === "inspection").length}
          </p>
          <p className="text-xs text-zinc-500">Inspections</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-zinc-800 pb-2">
        <button
          onClick={() => { setActiveTab("projects"); setSelectedProject(null); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium ${
            activeTab === "projects" ? "bg-firestone-orange text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Folder className="w-4 h-4 inline mr-2" />
          Projects
        </button>
        <button
          onClick={() => { setActiveTab("all"); setSelectedProject(null); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium ${
            activeTab === "all" ? "bg-firestone-orange text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          <ImageIcon className="w-4 h-4 inline mr-2" />
          All Photos
        </button>
        <button
          onClick={() => setActiveTab("reports")}
          className={`px-4 py-2 rounded-lg text-sm font-medium ${
            activeTab === "reports" ? "bg-firestone-orange text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Share2 className="w-4 h-4 inline mr-2" />
          Reports
        </button>
      </div>

      {/* Projects View */}
      {activeTab === "projects" && !selectedProject && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.length === 0 ? (
            <div className="col-span-full glass-card rounded-xl p-12 text-center">
              <Folder className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <h3 className="font-heading text-lg font-semibold mb-2">No Projects Yet</h3>
              <p className="text-zinc-500 text-sm">Upload photos to start organizing by project</p>
            </div>
          ) : (
            projects.map(project => (
              <motion.div
                key={project.address}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => setSelectedProject(project.address)}
                className="glass-card rounded-xl p-4 cursor-pointer hover:border-firestone-orange/30"
              >
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-lg bg-zinc-800 flex items-center justify-center overflow-hidden">
                    {photos.find(p => p.project_address === project.address)?.image_data ? (
                      <img 
                        src={photos.find(p => p.project_address === project.address).image_data}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Folder className="w-8 h-8 text-zinc-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-sm line-clamp-2">{project.address}</h3>
                    <p className="text-xs text-zinc-500 mt-1">{project.photo_count} photos</p>
                    <div className="flex gap-1 mt-2">
                      {project.categories?.slice(0, 3).map(cat => (
                        <span key={cat} className={`text-[10px] px-2 py-0.5 rounded ${
                          categories.find(c => c.id === cat)?.color || 'bg-zinc-700'
                        }`}>
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* All Photos / Project Photos View */}
      {(activeTab === "all" || selectedProject) && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-3 items-center">
            {selectedProject && (
              <button
                onClick={() => setSelectedProject(null)}
                className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm"
              >
                ← Back to Projects
              </button>
            )}
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search photos..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
                />
              </div>
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
            <div className="flex gap-1">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 rounded-lg ${viewMode === "grid" ? "bg-firestone-orange text-white" : "bg-zinc-800"}`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 rounded-lg ${viewMode === "list" ? "bg-firestone-orange text-white" : "bg-zinc-800"}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Photo Grid */}
          <div className={viewMode === "grid" 
            ? "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
            : "space-y-3"
          }>
            {filteredPhotos.length === 0 ? (
              <div className="col-span-full glass-card rounded-xl p-12 text-center">
                <ImageIcon className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
                <p className="text-zinc-500">No photos found</p>
              </div>
            ) : (
              filteredPhotos.map(photo => (
                <motion.div
                  key={photo.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`relative group ${viewMode === "grid" 
                    ? "aspect-square rounded-xl overflow-hidden"
                    : "glass-card rounded-xl p-3 flex items-center gap-4"
                  }`}
                >
                  {/* Selection checkbox */}
                  <button
                    onClick={() => togglePhotoSelection(photo.id)}
                    className={`absolute top-2 left-2 z-10 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                      selectedPhotos.includes(photo.id)
                        ? "bg-firestone-orange border-firestone-orange text-white"
                        : "border-white/50 bg-black/50"
                    }`}
                  >
                    {selectedPhotos.includes(photo.id) && <Check className="w-4 h-4" />}
                  </button>

                  {viewMode === "grid" ? (
                    <>
                      <img
                        src={photo.image_data}
                        alt={photo.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="absolute bottom-0 left-0 right-0 p-3">
                          <p className="font-medium text-sm truncate">{photo.title}</p>
                          <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                            <span className={`px-1.5 py-0.5 rounded ${
                              categories.find(c => c.id === photo.category)?.color
                            }`}>
                              {photo.category}
                            </span>
                            {photo.latitude && <MapPin className="w-3 h-3" />}
                          </div>
                        </div>
                        <div className="absolute top-2 right-2 flex gap-1">
                          <button
                            onClick={() => deletePhoto(photo.id)}
                            className="p-1.5 bg-red-500/80 rounded-lg"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <img
                        src={photo.image_data}
                        alt={photo.title}
                        className="w-20 h-20 rounded-lg object-cover"
                      />
                      <div className="flex-1">
                        <p className="font-medium">{photo.title}</p>
                        <p className="text-sm text-zinc-400 truncate">{photo.project_address}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            categories.find(c => c.id === photo.category)?.color
                          }`}>
                            {photo.category}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {new Date(photo.timestamp).toLocaleDateString()}
                          </span>
                          {photo.latitude && (
                            <span className="text-xs text-zinc-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              GPS
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => deletePhoto(photo.id)}
                        className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </motion.div>
              ))
            )}
          </div>
        </>
      )}

      {/* Reports View */}
      {activeTab === "reports" && (
        <div className="space-y-4">
          {reports.length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center">
              <Share2 className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <h3 className="font-heading text-lg font-semibold mb-2">No Reports Yet</h3>
              <p className="text-zinc-500 text-sm">Select photos and create a shareable report</p>
            </div>
          ) : (
            reports.map(report => (
              <motion.div
                key={report.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="glass-card rounded-xl p-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-heading font-semibold">{report.title}</p>
                    <p className="text-sm text-zinc-400">{report.project_address}</p>
                    <p className="text-xs text-zinc-500 mt-1">
                      {report.photo_ids?.length} photos • {new Date(report.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const url = `${window.location.origin}/photo-report/${report.share_token}`;
                        navigator.clipboard.writeText(url);
                        toast.success("Link copied!");
                      }}
                      className="flex items-center gap-2 px-3 py-1.5 bg-blue-600/20 text-blue-400 rounded-lg text-sm"
                    >
                      <Share2 className="w-4 h-4" />
                      Copy Link
                    </button>
                    <a
                      href={`/photo-report/${report.share_token}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm"
                    >
                      <ExternalLink className="w-4 h-4" />
                      View
                    </a>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto glass-card rounded-xl"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h2 className="font-heading font-semibold">Add Photo</h2>
              <button onClick={() => { setShowUpload(false); resetUploadForm(); }} className="p-2 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                ref={fileInputRef}
                onChange={handleFileSelect}
                className="hidden"
              />

              {previewImage ? (
                <div className="relative">
                  <img src={previewImage} alt="Preview" className="w-full h-48 object-cover rounded-lg" />
                  <button
                    onClick={() => setPreviewImage(null)}
                    className="absolute top-2 right-2 p-1 bg-black/50 rounded-full"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  {location && (
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-1 bg-green-500/80 rounded text-xs">
                      <MapPin className="w-3 h-3" />
                      GPS Tagged
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-48 border-2 border-dashed border-zinc-700 rounded-lg flex flex-col items-center justify-center hover:border-firestone-orange transition-colors"
                >
                  <Camera className="w-10 h-10 text-zinc-500 mb-2" />
                  <span className="text-sm text-zinc-400">Take or select photo</span>
                </button>
              )}

              <div>
                <label className="text-sm text-zinc-400">Title</label>
                <input
                  type="text"
                  value={uploadData.title}
                  onChange={(e) => setUploadData({ ...uploadData, title: e.target.value })}
                  placeholder="Photo title..."
                  className="w-full mt-1 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                />
              </div>

              <div>
                <label className="text-sm text-zinc-400">Category</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {categories.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setUploadData({ ...uploadData, category: cat.id })}
                      className={`px-3 py-1.5 rounded-lg text-sm ${
                        uploadData.category === cat.id
                          ? `${cat.color} text-white`
                          : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-zinc-400">Project</label>
                <select
                  value={uploadData.contact_id}
                  onChange={(e) => setUploadData({ ...uploadData, contact_id: e.target.value })}
                  className="w-full mt-1 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                >
                  <option value="">Select a contact...</option>
                  {contacts.map(c => (
                    <option key={c.id} value={c.id}>{c.name} - {c.address}</option>
                  ))}
                </select>
                <p className="text-xs text-zinc-500 mt-1">Or enter address manually:</p>
                <input
                  type="text"
                  value={uploadData.project_address}
                  onChange={(e) => setUploadData({ ...uploadData, project_address: e.target.value })}
                  placeholder="123 Main St, City, OH"
                  className="w-full mt-1 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                />
              </div>

              <div>
                <label className="text-sm text-zinc-400">Description (optional)</label>
                <textarea
                  value={uploadData.description}
                  onChange={(e) => setUploadData({ ...uploadData, description: e.target.value })}
                  placeholder="Notes about this photo..."
                  rows={2}
                  className="w-full mt-1 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg resize-none"
                />
              </div>

              <div className="flex gap-3">
                <button onClick={() => { setShowUpload(false); resetUploadForm(); }} className="flex-1 py-3 bg-zinc-800 rounded-lg">
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={isUploading || !previewImage}
                  className="flex-1 py-3 bg-firestone-orange text-white rounded-lg flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Upload
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Create Report Modal */}
      {showReport && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md glass-card rounded-xl"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h2 className="font-heading font-semibold">Create Photo Report</h2>
              <button onClick={() => setShowReport(false)} className="p-2 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <p className="text-sm text-zinc-400">{selectedPhotos.length} photos selected</p>

              <div>
                <label className="text-sm text-zinc-400">Report Title</label>
                <input
                  type="text"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  placeholder="e.g., Smith Residence - Roof Inspection"
                  className="w-full mt-1 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                />
              </div>

              <div>
                <label className="text-sm text-zinc-400">Report Type</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="w-full mt-1 px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                >
                  <option value="inspection">Inspection Report</option>
                  <option value="progress">Progress Report</option>
                  <option value="completion">Completion Report</option>
                  <option value="damage">Damage Assessment</option>
                </select>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setShowReport(false)} className="flex-1 py-3 bg-zinc-800 rounded-lg">
                  Cancel
                </button>
                <button
                  onClick={createReport}
                  className="flex-1 py-3 bg-blue-600 text-white rounded-lg flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4" />
                  Create & Copy Link
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

// Check icon component
const Check = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
  </svg>
);

export default PhotoDocPage;
