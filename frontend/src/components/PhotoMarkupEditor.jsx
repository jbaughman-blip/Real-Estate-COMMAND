import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Check, Undo2, Trash2, Circle, Square, ArrowRight,
  Type, Pencil, Minus, Download, RotateCcw, Palette
} from "lucide-react";

// Drawing tools
const TOOLS = [
  { id: "pencil", icon: Pencil, label: "Free Draw" },
  { id: "line", icon: Minus, label: "Line" },
  { id: "arrow", icon: ArrowRight, label: "Arrow" },
  { id: "circle", icon: Circle, label: "Circle" },
  { id: "rectangle", icon: Square, label: "Rectangle" },
  { id: "text", icon: Type, label: "Text" },
];

// Color palette
const COLORS = [
  "#EF4444", // Red
  "#F97316", // Orange
  "#FACC15", // Yellow
  "#22C55E", // Green
  "#3B82F6", // Blue
  "#8B5CF6", // Purple
  "#FFFFFF", // White
  "#000000", // Black
];

// Line widths
const LINE_WIDTHS = [2, 4, 6, 8];

const PhotoMarkupEditor = ({ imageSrc, onSave, onClose }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [ctx, setCtx] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState("pencil");
  const [color, setColor] = useState("#EF4444");
  const [lineWidth, setLineWidth] = useState(4);
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [textInput, setTextInput] = useState("");
  const [textPosition, setTextPosition] = useState(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imageRef = useRef(null);

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d");
    setCtx(context);

    // Load image
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // Set canvas size to match image
      const maxWidth = containerRef.current?.clientWidth - 40 || 800;
      const maxHeight = window.innerHeight - 250;
      
      let width = img.width;
      let height = img.height;
      
      // Scale down if needed
      if (width > maxWidth) {
        const ratio = maxWidth / width;
        width = maxWidth;
        height = height * ratio;
      }
      if (height > maxHeight) {
        const ratio = maxHeight / height;
        height = maxHeight;
        width = width * ratio;
      }
      
      canvas.width = width;
      canvas.height = height;
      
      // Draw image
      context.drawImage(img, 0, 0, width, height);
      imageRef.current = img;
      setImageLoaded(true);
      
      // Save initial state
      saveToHistory();
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Save canvas state to history
  const saveToHistory = () => {
    if (!canvasRef.current) return;
    const imageData = canvasRef.current.toDataURL();
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(imageData);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  // Undo
  const undo = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      loadFromHistory(history[newIndex]);
    }
  };

  // Load canvas state from history
  const loadFromHistory = (dataUrl) => {
    if (!ctx || !canvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = dataUrl;
  };

  // Clear all drawings (reset to original image)
  const clearAll = () => {
    if (!ctx || !imageRef.current || !canvasRef.current) return;
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    ctx.drawImage(imageRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
    saveToHistory();
  };

  // Get mouse/touch position
  const getPosition = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    if (e.touches) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  // Start drawing
  const startDrawing = (e) => {
    if (!ctx) return;
    const pos = getPosition(e);
    
    if (tool === "text") {
      setTextPosition(pos);
      return;
    }
    
    setIsDrawing(true);
    setStartPos(pos);
    
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    
    if (tool === "pencil") {
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
  };

  // Continue drawing
  const draw = (e) => {
    if (!isDrawing || !ctx) return;
    const pos = getPosition(e);
    
    if (tool === "pencil") {
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    }
  };

  // End drawing
  const endDrawing = (e) => {
    if (!ctx) return;
    
    if (tool !== "pencil" && tool !== "text" && isDrawing) {
      const pos = getPosition(e);
      drawShape(startPos, pos);
    }
    
    setIsDrawing(false);
    if (tool !== "text") {
      saveToHistory();
    }
  };

  // Draw shapes
  const drawShape = (start, end) => {
    if (!ctx) return;
    
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    
    switch (tool) {
      case "line":
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        break;
        
      case "arrow":
        // Draw line
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        
        // Draw arrowhead
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const headLength = 15;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLength * Math.cos(angle - Math.PI / 6),
          end.y - headLength * Math.sin(angle - Math.PI / 6)
        );
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLength * Math.cos(angle + Math.PI / 6),
          end.y - headLength * Math.sin(angle + Math.PI / 6)
        );
        ctx.stroke();
        break;
        
      case "circle":
        const radius = Math.sqrt(
          Math.pow(end.x - start.x, 2) + Math.pow(end.y - start.y, 2)
        );
        ctx.beginPath();
        ctx.arc(start.x, start.y, radius, 0, 2 * Math.PI);
        ctx.stroke();
        break;
        
      case "rectangle":
        ctx.beginPath();
        ctx.strokeRect(
          start.x,
          start.y,
          end.x - start.x,
          end.y - start.y
        );
        break;
        
      default:
        break;
    }
  };

  // Add text
  const addText = () => {
    if (!ctx || !textPosition || !textInput.trim()) return;
    
    ctx.font = `${lineWidth * 4}px Arial`;
    ctx.fillStyle = color;
    ctx.fillText(textInput, textPosition.x, textPosition.y);
    
    setTextInput("");
    setTextPosition(null);
    saveToHistory();
  };

  // Save marked image
  const handleSave = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL("image/png");
    onSave(dataUrl);
  };

  // Download image
  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement("a");
    link.download = `marked-photo-${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/90 z-50 flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-zinc-800">
        <h2 className="font-heading text-lg font-semibold text-white flex items-center gap-2">
          <Pencil className="w-5 h-5 text-firestone-orange" />
          Markup Editor
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={handleDownload}
            className="flex items-center gap-2 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-sm"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 bg-firestone-orange hover:bg-firestone-amber text-white rounded-lg text-sm font-medium"
          >
            <Check className="w-4 h-4" />
            Save Markup
          </button>
          <button
            onClick={onClose}
            className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-4 p-3 bg-zinc-900 border-b border-zinc-800">
        {/* Tools */}
        <div className="flex items-center gap-1 bg-zinc-800 rounded-lg p-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTool(t.id)}
              className={`p-2 rounded-lg transition-colors ${
                tool === t.id
                  ? "bg-firestone-orange text-white"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-700"
              }`}
              title={t.label}
            >
              <t.icon className="w-5 h-5" />
            </button>
          ))}
        </div>

        {/* Colors */}
        <div className="flex items-center gap-1">
          <Palette className="w-4 h-4 text-zinc-500 mr-1" />
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-7 h-7 rounded-full border-2 transition-transform ${
                color === c
                  ? "border-white scale-110"
                  : "border-transparent hover:scale-105"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        {/* Line Width */}
        <div className="flex items-center gap-1 bg-zinc-800 rounded-lg p-1">
          {LINE_WIDTHS.map((w) => (
            <button
              key={w}
              onClick={() => setLineWidth(w)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                lineWidth === w
                  ? "bg-firestone-orange text-white"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-700"
              }`}
              title={`${w}px`}
            >
              <div
                className="rounded-full bg-current"
                style={{ width: w + 2, height: w + 2 }}
              />
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 ml-auto">
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            className="flex items-center gap-1 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm"
          >
            <Undo2 className="w-4 h-4" />
            Undo
          </button>
          <button
            onClick={clearAll}
            className="flex items-center gap-1 px-3 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg text-sm"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div 
        ref={containerRef}
        className="flex-1 overflow-auto flex items-center justify-center p-4"
      >
        {!imageLoaded && (
          <div className="text-zinc-500">Loading image...</div>
        )}
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={endDrawing}
          onMouseLeave={endDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={endDrawing}
          className={`max-w-full rounded-lg shadow-2xl ${
            imageLoaded ? "cursor-crosshair" : "hidden"
          }`}
          style={{ touchAction: "none" }}
        />
      </div>

      {/* Text Input Modal */}
      <AnimatePresence>
        {textPosition && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute inset-0 flex items-center justify-center bg-black/50"
            onClick={() => setTextPosition(null)}
          >
            <div
              className="bg-zinc-900 rounded-xl p-4 w-80"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-medium mb-3">Add Text Annotation</h3>
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Enter text..."
                className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none mb-3"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setTextPosition(null)}
                  className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={addText}
                  className="flex-1 py-2 bg-firestone-orange hover:bg-firestone-amber text-white rounded-lg"
                >
                  Add Text
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instructions */}
      <div className="p-2 bg-zinc-900 text-center text-xs text-zinc-500 border-t border-zinc-800">
        {tool === "pencil" && "Click and drag to draw freely"}
        {tool === "line" && "Click and drag to draw a line"}
        {tool === "arrow" && "Click and drag to draw an arrow"}
        {tool === "circle" && "Click and drag to draw a circle"}
        {tool === "rectangle" && "Click and drag to draw a rectangle"}
        {tool === "text" && "Click on the image to add text"}
      </div>
    </motion.div>
  );
};

export default PhotoMarkupEditor;
