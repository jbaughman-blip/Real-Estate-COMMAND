import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Camera, MapPin, Clock, Tag, Image as ImageIcon, Building,
  Calendar, ChevronLeft, ChevronRight, Maximize2, X, Download
} from "lucide-react";

const PhotoReportView = ({ token, API }) => {
  const [report, setReport] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const res = await axios.get(`${API}/photo-reports/${token}`);
        setReport(res.data.report);
        setPhotos(res.data.photos || []);
      } catch (e) {
        setError("This report link is invalid or has expired.");
      }
      setIsLoading(false);
    };
    fetchReport();
  }, [API, token]);

  const categories = {
    inspection: { label: "Inspection", color: "bg-blue-500" },
    damage: { label: "Damage", color: "bg-red-500" },
    before: { label: "Before", color: "bg-yellow-500" },
    during: { label: "During", color: "bg-purple-500" },
    after: { label: "After", color: "bg-green-500" },
    materials: { label: "Materials", color: "bg-orange-500" },
    other: { label: "Other", color: "bg-zinc-500" },
  };

  const navigatePhoto = (direction) => {
    if (!selectedPhoto) return;
    const currentIndex = photos.findIndex(p => p.id === selectedPhoto.id);
    let newIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1;
    if (newIndex >= photos.length) newIndex = 0;
    if (newIndex < 0) newIndex = photos.length - 1;
    setSelectedPhoto(photos[newIndex]);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-16 h-16 border-4 border-orange-500/30 border-t-orange-500 rounded-full"
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center p-4">
        <div className="text-center">
          <Camera className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
          <h1 className="font-bold text-xl text-white mb-2">Report Not Found</h1>
          <p className="text-zinc-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black text-white">
      {/* Header */}
      <header className="bg-zinc-900/80 border-b border-zinc-800 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="logo-bordered inline-block">
            <img 
              src="/firestone-logo-full.png" 
              alt="Firestone Roofing" 
              className="h-10 w-auto object-contain"
            />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Report Info */}
        <div className="mb-8">
          <h1 className="text-2xl md:text-3xl font-bold mb-2">{report?.title}</h1>
          <div className="flex flex-wrap gap-4 text-sm text-zinc-400">
            {report?.project_address && (
              <span className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                {report.project_address}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {new Date(report?.created_at).toLocaleDateString()}
            </span>
            <span className="flex items-center gap-1">
              <ImageIcon className="w-4 h-4" />
              {photos.length} photos
            </span>
          </div>
          {report?.report_type && (
            <span className="inline-block mt-3 px-3 py-1 bg-orange-500/20 text-orange-400 rounded-full text-xs capitalize">
              {report.report_type.replace("_", " ")} Report
            </span>
          )}
        </div>

        {/* Photo Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {photos.map((photo, index) => (
            <motion.div
              key={photo.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => setSelectedPhoto(photo)}
              className="group relative aspect-square rounded-xl overflow-hidden cursor-pointer bg-zinc-800"
            >
              <img
                src={photo.image_data}
                alt={photo.title || "Photo"}
                className="w-full h-full object-cover transition-transform group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <p className="font-medium text-sm truncate">{photo.title || "Photo"}</p>
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1">
                    {photo.category && (
                      <span className={`px-1.5 py-0.5 rounded ${categories[photo.category]?.color || 'bg-zinc-700'}`}>
                        {categories[photo.category]?.label || photo.category}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button className="absolute top-2 right-2 p-1.5 bg-black/50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </div>

        {photos.length === 0 && (
          <div className="text-center py-12">
            <ImageIcon className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No photos in this report</p>
          </div>
        )}
      </main>

      {/* Lightbox */}
      {selectedPhoto && (
        <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center">
          <button
            onClick={() => setSelectedPhoto(null)}
            className="absolute top-4 right-4 p-2 bg-zinc-800 hover:bg-zinc-700 rounded-full"
          >
            <X className="w-6 h-6" />
          </button>
          
          <button
            onClick={() => navigatePhoto("prev")}
            className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-zinc-800 hover:bg-zinc-700 rounded-full"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          
          <button
            onClick={() => navigatePhoto("next")}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-zinc-800 hover:bg-zinc-700 rounded-full"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          <div className="max-w-5xl max-h-[90vh] mx-4">
            <img
              src={selectedPhoto.image_data}
              alt={selectedPhoto.title || "Photo"}
              className="max-w-full max-h-[80vh] object-contain rounded-lg"
            />
            <div className="mt-4 text-center">
              <h3 className="font-bold text-lg">{selectedPhoto.title || "Photo"}</h3>
              {selectedPhoto.description && (
                <p className="text-zinc-400 mt-1">{selectedPhoto.description}</p>
              )}
              <div className="flex items-center justify-center gap-4 mt-3 text-sm text-zinc-500">
                {selectedPhoto.category && (
                  <span className={`px-2 py-1 rounded ${categories[selectedPhoto.category]?.color || 'bg-zinc-700'}`}>
                    {categories[selectedPhoto.category]?.label || selectedPhoto.category}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {new Date(selectedPhoto.timestamp).toLocaleString()}
                </span>
                {selectedPhoto.latitude && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    GPS Tagged
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="bg-zinc-900/80 border-t border-zinc-800 py-6 mt-12">
        <div className="max-w-6xl mx-auto px-4 text-center text-sm text-zinc-500">
          <div className="logo-bordered inline-block mx-auto mb-3 opacity-80">
            <img 
              src="/firestone-logo-full.png" 
              alt="Firestone Roofing" 
              className="h-8 w-auto object-contain"
            />
          </div>
          <p>Photo documentation by Firestone Restorations</p>
          <p className="mt-1">© {new Date().getFullYear()} All rights reserved</p>
        </div>
      </footer>
    </div>
  );
};

export default PhotoReportView;
