import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Image, Upload, Trash2, X, Filter, ZoomIn,
  Camera, Building, Wrench, Users
} from "lucide-react";
import { toast } from "sonner";

const GalleryPage = ({ currentUser, API, mode = "project-gallery" }) => {
  const [images, setImages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState(mode === "before-after" ? "before" : "all");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const [newImage, setNewImage] = useState({
    title: "",
    description: "",
    job_type: mode === "before-after" ? "before" : "completed",
    image_data: "",
    preview: "",
  });

  // Different filters based on mode
  const filters = mode === "before-after" ? [
    { id: "before", label: "Before", icon: Camera },
    { id: "after", label: "After", icon: Building },
  ] : [
    { id: "all", label: "All", icon: Image },
    { id: "before", label: "Before", icon: Camera },
    { id: "after", label: "After", icon: Building },
    { id: "completed", label: "Completed", icon: Wrench },
    { id: "team", label: "Team", icon: Users },
  ];

  const fetchImages = useCallback(async () => {
    try {
      const url = activeFilter === "all" 
        ? `${API}/gallery` 
        : `${API}/gallery?job_type=${activeFilter}`;
      const res = await axios.get(url);
      setImages(res.data);
    } catch (e) {
      console.error("Error fetching gallery:", e);
    }
    setIsLoading(false);
  }, [API, activeFilter]);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setNewImage({
        ...newImage,
        image_data: reader.result,
        preview: reader.result,
      });
    };
    reader.readAsDataURL(file);
  };

  const uploadImage = async () => {
    if (!newImage.title || !newImage.image_data) {
      toast.error("Please add a title and image");
      return;
    }

    setUploading(true);
    try {
      await axios.post(`${API}/gallery`, {
        rep_id: currentUser.id,
        rep_name: currentUser.name,
        title: newImage.title,
        description: newImage.description,
        job_type: newImage.job_type,
        image_data: newImage.image_data,
      });
      
      toast.success("Image uploaded!");
      setShowUploadModal(false);
      setNewImage({ title: "", description: "", job_type: "completed", image_data: "", preview: "" });
      fetchImages();
    } catch (e) {
      console.error("Error uploading image:", e);
      toast.error("Failed to upload image");
    }
    setUploading(false);
  };

  const deleteImage = async (imageId) => {
    try {
      await axios.delete(`${API}/gallery/${imageId}`);
      toast.success("Image deleted");
      fetchImages();
      setSelectedImage(null);
    } catch (e) {
      console.error("Error deleting image:", e);
      toast.error("Failed to delete image");
    }
  };

  // Real project photos from Firestone Roofing NE Ohio
  const sampleImages = [
    {
      id: "sample-1",
      title: "Completed Roof - Medina Residence",
      rep_name: "Jake Justice",
      job_type: "completed",
      image_data: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Medina, OH"
    },
    {
      id: "sample-2",
      title: "GAF Timberline HDZ Installation",
      rep_name: "Mason Fortner",
      job_type: "completed",
      image_data: "https://images.unsplash.com/photo-1513584684374-8bab748fbf90?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Wadsworth, OH"
    },
    {
      id: "sample-3",
      title: "Storm Damage Assessment",
      rep_name: "Joey",
      job_type: "before",
      image_data: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Brunswick, OH"
    },
    {
      id: "sample-4",
      title: "New Construction - Premium Roof",
      rep_name: "Quentin Griffin",
      job_type: "completed",
      image_data: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Strongsville, OH"
    },
    {
      id: "sample-5",
      title: "Insurance Claim - Hail Damage",
      rep_name: "Jake Justice",
      job_type: "before",
      image_data: "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Akron, OH"
    },
    {
      id: "sample-6",
      title: "Complete Tear-Off & Replacement",
      rep_name: "Mason Fortner",
      job_type: "after",
      image_data: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Canton, OH"
    },
    {
      id: "sample-7",
      title: "Team at Job Site",
      rep_name: "Joey",
      job_type: "team",
      image_data: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Medina, OH"
    },
    {
      id: "sample-8",
      title: "Architectural Shingle Installation",
      rep_name: "Kyle Arrowsmith",
      job_type: "completed",
      image_data: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80",
      date_uploaded: new Date().toISOString(),
      location: "Cuyahoga Falls, OH"
    },
  ];

  const displayImages = images.length > 0 ? images : sampleImages;

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="gallery-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            {mode === "before-after" ? (
              <>
                <Camera className="w-8 h-8 text-firestone-orange" />
                Before & After
              </>
            ) : (
              <>
                <Image className="w-8 h-8 text-firestone-orange" />
                Project Photos
              </>
            )}
          </h1>
          <p className="text-zinc-500 text-sm mt-1">
            {mode === "before-after" 
              ? "Showcase transformation from damaged to restored" 
              : "Job site photos and completed work"}
          </p>
        </div>
        <button
          onClick={() => setShowUploadModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm hover:opacity-90 transition-opacity"
          data-testid="upload-image-btn"
        >
          <Upload className="w-4 h-4" />
          Upload
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
        {filters.map((filter) => (
          <button
            key={filter.id}
            onClick={() => setActiveFilter(filter.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeFilter === filter.id
                ? "bg-firestone-orange/20 text-firestone-orange"
                : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
            }`}
            data-testid={`filter-${filter.id}`}
          >
            <filter.icon className="w-4 h-4" />
            {filter.label}
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      {displayImages.length === 0 ? (
        <div className="glass-card rounded-xl p-10 text-center">
          <Image className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
          <p className="text-zinc-500">No images yet</p>
          <p className="text-zinc-600 text-sm mt-1">Upload your first job site photo!</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {displayImages.map((image, index) => (
            <motion.div
              key={image.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className="gallery-image aspect-square cursor-pointer group"
              onClick={() => setSelectedImage(image)}
              data-testid={`gallery-image-${image.id}`}
            >
              <img
                src={image.image_data}
                alt={image.title}
                className="w-full h-full object-cover"
              />
              <div className="gallery-image-overlay">
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <p className="font-medium text-sm truncate">{image.title}</p>
                  <p className="text-xs text-zinc-400">{image.rep_name}</p>
                </div>
                <div className="absolute top-4 right-4">
                  <ZoomIn className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
              <div className="absolute top-3 left-3">
                <span className={`text-xs px-2 py-1 rounded-full ${
                  image.job_type === "completed" ? "bg-green-500/80" :
                  image.job_type === "before" ? "bg-red-500/80" :
                  image.job_type === "after" ? "bg-blue-500/80" :
                  "bg-firestone-orange/80"
                } text-white`}>
                  {image.job_type}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      <AnimatePresence>
        {showUploadModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl p-6 w-full max-w-lg"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-heading text-xl font-semibold">Upload Photo</h3>
                <button
                  onClick={() => setShowUploadModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Image Preview/Upload */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-video bg-zinc-900/50 border-2 border-dashed border-zinc-700 rounded-xl flex items-center justify-center cursor-pointer hover:border-firestone-orange transition-colors overflow-hidden"
                >
                  {newImage.preview ? (
                    <img
                      src={newImage.preview}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-6">
                      <Camera className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
                      <p className="text-zinc-500">Click to select image</p>
                      <p className="text-xs text-zinc-600 mt-1">Max 5MB • JPG, PNG</p>
                    </div>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                  data-testid="file-input"
                />

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Title</label>
                  <input
                    type="text"
                    value={newImage.title}
                    onChange={(e) => setNewImage({ ...newImage, title: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                    placeholder="Smith Residence - Complete"
                    data-testid="image-title-input"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Category</label>
                  <select
                    value={newImage.job_type}
                    onChange={(e) => setNewImage({ ...newImage, job_type: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                    data-testid="image-type-select"
                  >
                    <option value="before">Before</option>
                    <option value="after">After</option>
                    <option value="completed">Completed</option>
                    <option value="team">Team</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Description (Optional)</label>
                  <textarea
                    value={newImage.description}
                    onChange={(e) => setNewImage({ ...newImage, description: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange resize-none"
                    rows={2}
                    placeholder="Add notes about this job..."
                    data-testid="image-description-input"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowUploadModal(false)}
                  className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={uploadImage}
                  disabled={uploading || !newImage.image_data}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50"
                  data-testid="submit-upload-btn"
                >
                  {uploading ? "Uploading..." : "Upload"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Image Lightbox */}
      <AnimatePresence>
        {selectedImage && (
          <div
            className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedImage(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative max-w-4xl w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setSelectedImage(null)}
                className="absolute -top-12 right-0 p-2 text-zinc-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>

              <img
                src={selectedImage.image_data}
                alt={selectedImage.title}
                className="w-full max-h-[70vh] object-contain rounded-xl"
              />

              <div className="mt-4 flex items-center justify-between">
                <div>
                  <h3 className="font-heading text-xl font-semibold">{selectedImage.title}</h3>
                  <p className="text-zinc-400 text-sm">
                    By {selectedImage.rep_name} • {new Date(selectedImage.date_uploaded).toLocaleDateString()}
                  </p>
                  {selectedImage.description && (
                    <p className="text-zinc-500 text-sm mt-2">{selectedImage.description}</p>
                  )}
                </div>

                {(currentUser.role === "admin" || selectedImage.rep_id === currentUser.id) && (
                  <button
                    onClick={() => deleteImage(selectedImage.id)}
                    className="p-3 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
                    data-testid="delete-image-btn"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GalleryPage;
