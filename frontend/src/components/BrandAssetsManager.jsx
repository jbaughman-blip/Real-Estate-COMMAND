import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { 
  Upload, Folder, Trash2, Download, Archive, Image, 
  Plus, X, Check, Loader2, FolderOpen, FileImage,
  MoreVertical, Edit2, Eye, Clock, Tag
} from "lucide-react";
import { toast } from "sonner";

const BrandAssetsManager = ({ API }) => {
  const [activeFolder, setActiveFolder] = useState("logos");
  const [assets, setAssets] = useState({
    logos: [],
    images: [],
    archived: []
  });
  const [isUploading, setIsUploading] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const fileInputRef = useRef(null);

  const folders = [
    { id: "logos", name: "Logos", icon: FileImage, color: "text-blue-400", bgColor: "bg-blue-500/20" },
    { id: "images", name: "Branded Images", icon: Image, color: "text-green-400", bgColor: "bg-green-500/20" },
    { id: "archived", name: "Archived Posts", icon: Archive, color: "text-zinc-400", bgColor: "bg-zinc-500/20" },
  ];

  useEffect(() => {
    fetchAssets();
  }, []);

  const fetchAssets = async () => {
    try {
      const response = await axios.get(`${API}/brand-assets`);
      if (response.data) {
        setAssets({
          logos: response.data.logos || [],
          images: response.data.images || [],
          archived: response.data.archived || []
        });
      }
    } catch (err) {
      // Initialize with empty arrays if API doesn't exist yet
      console.log("Brand assets API not available yet");
    }
  };

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setIsUploading(true);
    
    for (const file of files) {
      try {
        // Convert to base64
        const base64 = await fileToBase64(file);
        
        const assetData = {
          id: `asset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: file.name,
          type: activeFolder,
          data: base64,
          mimeType: file.type,
          size: file.size,
          uploadedAt: new Date().toISOString(),
          tags: []
        };

        // Try to save to API
        try {
          await axios.post(`${API}/brand-assets`, assetData);
        } catch (apiErr) {
          console.log("API save failed, storing locally");
        }

        // Update local state
        setAssets(prev => ({
          ...prev,
          [activeFolder]: [...prev[activeFolder], assetData]
        }));

        toast.success(`Uploaded ${file.name}`);
      } catch (err) {
        toast.error(`Failed to upload ${file.name}`);
      }
    }

    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
    });
  };

  const handleDelete = async (assetId) => {
    try {
      await axios.delete(`${API}/brand-assets/${assetId}`);
    } catch (err) {
      console.log("API delete failed");
    }

    setAssets(prev => ({
      ...prev,
      [activeFolder]: prev[activeFolder].filter(a => a.id !== assetId)
    }));
    toast.success("Asset deleted");
    setSelectedAsset(null);
  };

  const handleArchive = async (asset) => {
    // Move from current folder to archived
    const sourceFolder = asset.type;
    
    const updatedAsset = {
      ...asset,
      type: "archived",
      archivedAt: new Date().toISOString(),
      originalFolder: sourceFolder
    };

    try {
      await axios.put(`${API}/brand-assets/${asset.id}`, updatedAsset);
    } catch (err) {
      console.log("API update failed");
    }

    setAssets(prev => ({
      ...prev,
      [sourceFolder]: prev[sourceFolder].filter(a => a.id !== asset.id),
      archived: [...prev.archived, updatedAsset]
    }));
    toast.success("Moved to archive");
  };

  const handleRestore = async (asset) => {
    const targetFolder = asset.originalFolder || "images";
    
    const updatedAsset = {
      ...asset,
      type: targetFolder,
      archivedAt: null
    };

    try {
      await axios.put(`${API}/brand-assets/${asset.id}`, updatedAsset);
    } catch (err) {
      console.log("API update failed");
    }

    setAssets(prev => ({
      ...prev,
      archived: prev.archived.filter(a => a.id !== asset.id),
      [targetFolder]: [...prev[targetFolder], updatedAsset]
    }));
    toast.success("Restored from archive");
  };

  const handleDownload = (asset) => {
    const link = document.createElement("a");
    link.href = asset.data;
    link.download = asset.name;
    link.click();
    toast.success("Download started");
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const currentAssets = assets[activeFolder] || [];

  return (
    <div className="space-y-6" data-testid="brand-assets-manager">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Folder className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Brand Assets</h2>
            <p className="text-sm text-zinc-500">Upload and manage your logos, images, and archived posts</p>
          </div>
        </div>
        
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-medium rounded-xl shadow-lg shadow-blue-500/30 hover:shadow-xl transition-all disabled:opacity-50"
          data-testid="upload-asset-btn"
        >
          {isUploading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Upload className="w-5 h-5" />
          )}
          Upload
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>

      {/* Folder Tabs */}
      <div className="flex gap-2">
        {folders.map((folder) => (
          <button
            key={folder.id}
            onClick={() => setActiveFolder(folder.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
              activeFolder === folder.id
                ? `${folder.bgColor} ${folder.color} border border-current/30`
                : "bg-zinc-800/50 text-zinc-400 hover:text-white hover:bg-zinc-800"
            }`}
            data-testid={`folder-${folder.id}`}
          >
            <folder.icon className="w-4 h-4" />
            {folder.name}
            <span className={`px-1.5 py-0.5 rounded text-xs ${
              activeFolder === folder.id ? "bg-white/20" : "bg-zinc-700"
            }`}>
              {assets[folder.id]?.length || 0}
            </span>
          </button>
        ))}
      </div>

      {/* Assets Grid */}
      <div className="bg-zinc-900/60 rounded-2xl border border-zinc-800 p-5 min-h-[400px]">
        {currentAssets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center mb-4">
              <FolderOpen className="w-8 h-8 text-zinc-600" />
            </div>
            <h3 className="text-lg font-medium text-zinc-400 mb-2">No assets yet</h3>
            <p className="text-sm text-zinc-600 mb-4">
              {activeFolder === "archived" 
                ? "Archived posts will appear here"
                : "Upload your first asset to get started"
              }
            </p>
            {activeFolder !== "archived" && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add {activeFolder === "logos" ? "Logo" : "Image"}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            <AnimatePresence>
              {currentAssets.map((asset) => (
                <motion.div
                  key={asset.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="group relative bg-zinc-800/50 rounded-xl overflow-hidden border border-zinc-700/50 hover:border-zinc-600 transition-all"
                >
                  {/* Image */}
                  <div 
                    className="aspect-square bg-zinc-900 flex items-center justify-center cursor-pointer"
                    onClick={() => { setSelectedAsset(asset); setShowPreview(true); }}
                  >
                    <img
                      src={asset.data}
                      alt={asset.name}
                      className="w-full h-full object-contain p-2"
                    />
                  </div>

                  {/* Overlay Actions */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button
                      onClick={() => { setSelectedAsset(asset); setShowPreview(true); }}
                      className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                      title="Preview"
                    >
                      <Eye className="w-5 h-5 text-white" />
                    </button>
                    <button
                      onClick={() => handleDownload(asset)}
                      className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                      title="Download"
                    >
                      <Download className="w-5 h-5 text-white" />
                    </button>
                    {activeFolder !== "archived" ? (
                      <button
                        onClick={() => handleArchive(asset)}
                        className="p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors"
                        title="Archive"
                      >
                        <Archive className="w-5 h-5 text-white" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleRestore(asset)}
                        className="p-2 bg-green-500/50 hover:bg-green-500/70 rounded-lg transition-colors"
                        title="Restore"
                      >
                        <FolderOpen className="w-5 h-5 text-white" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(asset.id)}
                      className="p-2 bg-red-500/50 hover:bg-red-500/70 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-5 h-5 text-white" />
                    </button>
                  </div>

                  {/* Info */}
                  <div className="p-3">
                    <p className="text-sm font-medium text-white truncate" title={asset.name}>
                      {asset.name}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">
                      {formatFileSize(asset.size)}
                    </p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Preview Modal */}
      <AnimatePresence>
        {showPreview && selectedAsset && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setShowPreview(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-zinc-900 rounded-2xl max-w-4xl max-h-[90vh] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <div>
                  <h3 className="font-medium text-white">{selectedAsset.name}</h3>
                  <p className="text-sm text-zinc-500">
                    {formatFileSize(selectedAsset.size)} • Uploaded {new Date(selectedAsset.uploadedAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={() => setShowPreview(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>

              {/* Image */}
              <div className="p-4 bg-zinc-950 flex items-center justify-center max-h-[60vh]">
                <img
                  src={selectedAsset.data}
                  alt={selectedAsset.name}
                  className="max-w-full max-h-full object-contain"
                />
              </div>

              {/* Actions */}
              <div className="p-4 border-t border-zinc-800 flex gap-3">
                <button
                  onClick={() => handleDownload(selectedAsset)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl transition-colors"
                >
                  <Download className="w-5 h-5" />
                  Download
                </button>
                {activeFolder !== "archived" ? (
                  <button
                    onClick={() => { handleArchive(selectedAsset); setShowPreview(false); }}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl transition-colors"
                  >
                    <Archive className="w-5 h-5" />
                    Archive
                  </button>
                ) : (
                  <button
                    onClick={() => { handleRestore(selectedAsset); setShowPreview(false); }}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl transition-colors"
                  >
                    <FolderOpen className="w-5 h-5" />
                    Restore
                  </button>
                )}
                <button
                  onClick={() => { handleDelete(selectedAsset.id); setShowPreview(false); }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-xl transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default BrandAssetsManager;
