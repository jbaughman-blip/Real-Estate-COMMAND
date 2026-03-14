import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, Ruler, RotateCcw, Trash2, Check, Save,
  ZoomIn, ZoomOut, Layers, MousePointer2, Pentagon,
  Info, AlertCircle, Calculator, Copy, Loader2
} from "lucide-react";
import { toast } from "sonner";

// Google Maps configuration
const GOOGLE_MAPS_API_KEY = ""; // Will use free OSM tiles as fallback

const SatelliteMeasurement = ({ onMeasurementComplete }) => {
  // State
  const [address, setAddress] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [mapCenter, setMapCenter] = useState(null); // { lat, lng }
  const [zoom, setZoom] = useState(19);
  const [isDrawing, setIsDrawing] = useState(false);
  const [points, setPoints] = useState([]); // Array of {x, y, lat, lng}
  const [polygonClosed, setPolygonClosed] = useState(false);
  const [calculatedArea, setCalculatedArea] = useState(null);
  const [roofSquares, setRoofSquares] = useState(null);
  const [savedMeasurements, setSavedMeasurements] = useState([]);
  const [showInstructions, setShowInstructions] = useState(true);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 500 });

  // Update canvas size when container resizes
  useEffect(() => {
    const updateCanvasSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setCanvasSize({ width: rect.width, height: rect.height });
      }
    };
    
    updateCanvasSize();
    window.addEventListener("resize", updateCanvasSize);
    
    // Use ResizeObserver if available
    let resizeObserver;
    if (containerRef.current && window.ResizeObserver) {
      resizeObserver = new ResizeObserver(updateCanvasSize);
      resizeObserver.observe(containerRef.current);
    }
    
    return () => {
      window.removeEventListener("resize", updateCanvasSize);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [mapCenter]);

  // Geocode address using Nominatim (OpenStreetMap)
  const geocodeAddress = async (searchAddress) => {
    setIsSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchAddress)}&limit=1`,
        { headers: { "User-Agent": "FirestoneRestorations/1.0" } }
      );
      const data = await response.json();
      
      if (data && data.length > 0) {
        const { lat, lon, display_name } = data[0];
        setMapCenter({ lat: parseFloat(lat), lng: parseFloat(lon) });
        setAddress(display_name);
        toast.success("Location found!");
        // Reset drawing when new location is loaded
        resetDrawing();
      } else {
        toast.error("Address not found. Please try a more specific address.");
      }
    } catch (error) {
      console.error("Geocoding error:", error);
      toast.error("Failed to find address. Please try again.");
    } finally {
      setIsSearching(false);
    }
  };

  // Get satellite tile URL (using ESRI World Imagery - free satellite tiles)
  const getSatelliteTileUrl = (lat, lng, zoomLevel) => {
    // Convert lat/lng to tile coordinates
    const n = Math.pow(2, zoomLevel);
    const x = Math.floor((lng + 180) / 360 * n);
    const y = Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n);
    
    // ESRI World Imagery (free satellite tiles)
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoomLevel}/${y}/${x}`;
  };

  // Generate multiple tiles for the view
  const generateTileGrid = useCallback(() => {
    if (!mapCenter) return [];
    
    const tiles = [];
    const n = Math.pow(2, zoom);
    const centerX = (mapCenter.lng + 180) / 360 * n;
    const centerY = (1 - Math.log(Math.tan(mapCenter.lat * Math.PI / 180) + 1 / Math.cos(mapCenter.lat * Math.PI / 180)) / Math.PI) / 2 * n;
    
    // Generate 3x3 grid of tiles centered on location
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tileX = Math.floor(centerX) + dx;
        const tileY = Math.floor(centerY) + dy;
        
        // Calculate tile position offset
        const offsetX = (tileX - centerX + 0.5) * 256 + canvasSize.width / 2;
        const offsetY = (tileY - centerY + 0.5) * 256 + canvasSize.height / 2;
        
        tiles.push({
          x: tileX,
          y: tileY,
          url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${tileY}/${tileX}`,
          offsetX,
          offsetY
        });
      }
    }
    
    return tiles;
  }, [mapCenter, zoom, canvasSize]);

  // Convert pixel to lat/lng
  const pixelToLatLng = useCallback((px, py) => {
    if (!mapCenter) return null;
    
    const n = Math.pow(2, zoom);
    const centerX = (mapCenter.lng + 180) / 360 * n;
    const centerY = (1 - Math.log(Math.tan(mapCenter.lat * Math.PI / 180) + 1 / Math.cos(mapCenter.lat * Math.PI / 180)) / Math.PI) / 2 * n;
    
    // Pixel offset from center
    const dx = (px - canvasSize.width / 2) / 256;
    const dy = (py - canvasSize.height / 2) / 256;
    
    const tileX = centerX + dx;
    const tileY = centerY + dy;
    
    // Convert back to lat/lng
    const lng = tileX / n * 360 - 180;
    const latRad = Math.atan(Math.sinh(Math.PI * (1 - 2 * tileY / n)));
    const lat = latRad * 180 / Math.PI;
    
    return { lat, lng };
  }, [mapCenter, zoom, canvasSize]);

  // Calculate area of polygon using Shoelace formula (in square meters)
  const calculatePolygonArea = useCallback((polygonPoints) => {
    if (polygonPoints.length < 3) return 0;
    
    // Use Haversine-based area calculation for geographic coordinates
    const R = 6371000; // Earth radius in meters
    
    let area = 0;
    const n = polygonPoints.length;
    
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const lat1 = polygonPoints[i].lat * Math.PI / 180;
      const lat2 = polygonPoints[j].lat * Math.PI / 180;
      const dLng = (polygonPoints[j].lng - polygonPoints[i].lng) * Math.PI / 180;
      
      area += dLng * (2 + Math.sin(lat1) + Math.sin(lat2));
    }
    
    area = Math.abs(area * R * R / 2);
    return area;
  }, []);

  // Handle canvas click for drawing
  const handleCanvasClick = useCallback((e) => {
    if (!isDrawing || !mapCenter || polygonClosed) return;
    
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Check if clicking near first point to close polygon
    if (points.length >= 3) {
      const firstPoint = points[0];
      const distance = Math.sqrt(Math.pow(x - firstPoint.x, 2) + Math.pow(y - firstPoint.y, 2));
      
      if (distance < 15) {
        // Close polygon
        setPolygonClosed(true);
        const area = calculatePolygonArea(points);
        setCalculatedArea(area);
        // Convert to square feet and then to roofing squares (1 square = 100 sq ft)
        const sqFeet = area * 10.7639; // m² to sq ft
        setRoofSquares(Math.ceil(sqFeet / 100));
        setIsDrawing(false);
        toast.success("Polygon closed! Area calculated.");
        return;
      }
    }
    
    // Add new point
    const latLng = pixelToLatLng(x, y);
    if (latLng) {
      setPoints(prev => [...prev, { x, y, ...latLng }]);
    }
  }, [isDrawing, mapCenter, polygonClosed, points, pixelToLatLng, calculatePolygonArea]);

  // Reset drawing
  const resetDrawing = () => {
    setPoints([]);
    setPolygonClosed(false);
    setCalculatedArea(null);
    setRoofSquares(null);
    setIsDrawing(false);
  };

  // Draw on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);
    
    // Draw polygon
    if (points.length > 0) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      
      if (polygonClosed) {
        ctx.closePath();
        ctx.fillStyle = "rgba(232, 86, 58, 0.3)";
        ctx.fill();
      }
      
      ctx.strokeStyle = "#E8563A";
      ctx.lineWidth = 3;
      ctx.stroke();
      
      // Draw points
      points.forEach((point, index) => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, index === 0 ? 8 : 6, 0, Math.PI * 2);
        ctx.fillStyle = index === 0 ? "#E8563A" : "#fff";
        ctx.fill();
        ctx.strokeStyle = "#E8563A";
        ctx.lineWidth = 2;
        ctx.stroke();
        
        // First point indicator
        if (index === 0 && points.length >= 3 && !polygonClosed) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 15, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(232, 86, 58, 0.5)";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
    }
  }, [points, polygonClosed, canvasSize]);

  // Save measurement
  const saveMeasurement = () => {
    if (!calculatedArea || !roofSquares) return;
    
    const measurement = {
      id: Date.now(),
      address,
      lat: mapCenter?.lat,
      lng: mapCenter?.lng,
      area_sqft: Math.round(calculatedArea * 10.7639),
      squares: roofSquares,
      points: points.map(p => ({ lat: p.lat, lng: p.lng })),
      timestamp: new Date().toISOString()
    };
    
    setSavedMeasurements(prev => [...prev, measurement]);
    toast.success(`Saved: ${roofSquares} squares`);
    
    if (onMeasurementComplete) {
      onMeasurementComplete(measurement);
    }
  };

  // Copy squares to clipboard
  const copySquares = () => {
    if (roofSquares) {
      navigator.clipboard.writeText(roofSquares.toString());
      toast.success("Roof squares copied!");
    }
  };

  const tiles = generateTileGrid();

  return (
    <div className="space-y-4">
      {/* Instructions Banner */}
      <AnimatePresence>
        {showInstructions && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/30 rounded-xl p-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="font-medium text-blue-400 mb-1">How to Measure a Roof</h4>
                  <ol className="text-sm text-zinc-400 space-y-1">
                    <li>1. Enter the property address and click "Find Location"</li>
                    <li>2. Click "Start Drawing" and click on the corners of the roof</li>
                    <li>3. Click near the first point (orange) to close the shape</li>
                    <li>4. The area will be calculated automatically in roofing squares</li>
                  </ol>
                </div>
              </div>
              <button
                onClick={() => setShowInstructions(false)}
                className="text-zinc-500 hover:text-zinc-300"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Address Search */}
      <div className="glass-card rounded-xl p-4">
        <h4 className="font-medium mb-3 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-firestone-orange" />
          Property Address
        </h4>
        <div className="flex gap-2">
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && geocodeAddress(address)}
            placeholder="Enter address (e.g., 123 Main St, Cleveland, OH)"
            className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2.5 text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-firestone-orange focus:border-transparent"
          />
          <button
            onClick={() => geocodeAddress(address)}
            disabled={isSearching || !address.trim()}
            className="px-4 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50 flex items-center gap-2"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MapPin className="w-4 h-4" />
            )}
            Find Location
          </button>
        </div>
      </div>

      {/* Map & Drawing Area */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-medium flex items-center gap-2">
            <Layers className="w-4 h-4 text-firestone-orange" />
            Satellite View
          </h4>
          
          {/* Controls */}
          <div className="flex items-center gap-2">
            {/* Zoom controls */}
            <div className="flex items-center gap-1 bg-zinc-800 rounded-lg p-1">
              <button
                onClick={() => setZoom(z => Math.min(21, z + 1))}
                className="p-1.5 hover:bg-zinc-700 rounded"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-xs text-zinc-400 px-2">{zoom}</span>
              <button
                onClick={() => setZoom(z => Math.max(15, z - 1))}
                className="p-1.5 hover:bg-zinc-700 rounded"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>
            
            {/* Drawing controls */}
            {mapCenter && (
              <>
                {!isDrawing && !polygonClosed && (
                  <button
                    onClick={() => setIsDrawing(true)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm font-medium"
                  >
                    <Pentagon className="w-4 h-4" />
                    Start Drawing
                  </button>
                )}
                
                {isDrawing && (
                  <button
                    onClick={() => setIsDrawing(false)}
                    className="flex items-center gap-2 px-3 py-1.5 bg-yellow-600 hover:bg-yellow-500 text-white rounded-lg text-sm font-medium"
                  >
                    <MousePointer2 className="w-4 h-4" />
                    Pause
                  </button>
                )}
                
                <button
                  onClick={resetDrawing}
                  className="flex items-center gap-2 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 text-white rounded-lg text-sm font-medium"
                  title="Clear drawing"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </button>
              </>
            )}
          </div>
        </div>

        {/* Map Container */}
        <div
          ref={containerRef}
          className="relative bg-zinc-900 rounded-lg overflow-hidden"
          style={{ height: "500px" }}
        >
          {mapCenter ? (
            <>
              {/* Satellite tiles */}
              <div className="absolute inset-0 overflow-hidden">
                {tiles.map((tile, idx) => (
                  <img
                    key={`${tile.x}-${tile.y}-${idx}`}
                    src={tile.url}
                    alt=""
                    className="absolute"
                    style={{
                      left: tile.offsetX - 128,
                      top: tile.offsetY - 128,
                      width: 256,
                      height: 256
                    }}
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                ))}
              </div>
              
              {/* Drawing canvas overlay */}
              <canvas
                ref={canvasRef}
                width={canvasSize.width}
                height={canvasSize.height}
                onClick={handleCanvasClick}
                className={`absolute inset-0 ${isDrawing ? "cursor-crosshair" : "cursor-default"}`}
                style={{ width: "100%", height: "100%" }}
              />
              
              {/* Center marker */}
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none">
                <div className="w-3 h-3 bg-firestone-orange rounded-full border-2 border-white shadow-lg" />
              </div>
              
              {/* Drawing hint */}
              {isDrawing && points.length === 0 && (
                <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-black/80 text-white text-sm px-4 py-2 rounded-lg">
                  Click to place first point
                </div>
              )}
              
              {isDrawing && points.length >= 3 && !polygonClosed && (
                <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-black/80 text-white text-sm px-4 py-2 rounded-lg">
                  Click near the orange point to close the shape
                </div>
              )}
              
              {/* Attribution */}
              <div className="absolute bottom-2 right-2 text-xs text-white/60 bg-black/50 px-2 py-1 rounded">
                Imagery: Esri
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-zinc-500">
              <div className="text-center">
                <MapPin className="w-16 h-16 mx-auto mb-4 text-zinc-700" />
                <p>Enter an address above to load satellite imagery</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {calculatedArea !== null && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-xl p-4"
        >
          <h4 className="font-medium mb-4 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-firestone-orange" />
            Measurement Results
          </h4>
          
          <div className="grid md:grid-cols-3 gap-4">
            {/* Area in sq ft */}
            <div className="bg-zinc-800/50 rounded-lg p-4 text-center">
              <p className="text-sm text-zinc-500 mb-1">Area</p>
              <p className="text-2xl font-bold">{Math.round(calculatedArea * 10.7639).toLocaleString()}</p>
              <p className="text-sm text-zinc-500">sq ft</p>
            </div>
            
            {/* Roofing squares */}
            <div className="bg-firestone-orange/10 border border-firestone-orange/30 rounded-lg p-4 text-center">
              <p className="text-sm text-firestone-orange/70 mb-1">Roofing Squares</p>
              <p className="text-3xl font-bold text-firestone-orange">{roofSquares}</p>
              <p className="text-sm text-zinc-500">squares</p>
            </div>
            
            {/* Points */}
            <div className="bg-zinc-800/50 rounded-lg p-4 text-center">
              <p className="text-sm text-zinc-500 mb-1">Points Drawn</p>
              <p className="text-2xl font-bold">{points.length}</p>
              <p className="text-sm text-zinc-500">vertices</p>
            </div>
          </div>
          
          {/* Actions */}
          <div className="flex gap-2 mt-4">
            <button
              onClick={copySquares}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg font-medium"
            >
              <Copy className="w-4 h-4" />
              Copy Squares
            </button>
            <button
              onClick={saveMeasurement}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
            >
              <Save className="w-4 h-4" />
              Save Measurement
            </button>
          </div>
          
          {/* Note */}
          <div className="mt-4 flex items-start gap-2 text-xs text-zinc-500">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <p>This is an estimate based on satellite imagery. Actual roof measurements may vary due to pitch, overhangs, and other factors. Add 10-15% for waste.</p>
          </div>
        </motion.div>
      )}

      {/* Saved Measurements */}
      {savedMeasurements.length > 0 && (
        <div className="glass-card rounded-xl p-4">
          <h4 className="font-medium mb-3 flex items-center gap-2">
            <Ruler className="w-4 h-4 text-firestone-orange" />
            Saved Measurements ({savedMeasurements.length})
          </h4>
          <div className="space-y-2">
            {savedMeasurements.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between bg-zinc-800/50 rounded-lg p-3"
              >
                <div>
                  <p className="font-medium text-sm">{m.address.split(",")[0]}</p>
                  <p className="text-xs text-zinc-500">
                    {m.area_sqft.toLocaleString()} sq ft • {m.squares} squares
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-firestone-orange">{m.squares} sq</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(m.squares.toString());
                      toast.success("Copied!");
                    }}
                    className="p-1.5 hover:bg-zinc-700 rounded"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SatelliteMeasurement;
