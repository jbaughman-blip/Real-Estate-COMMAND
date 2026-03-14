import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { 
  Image, Sparkles, Download, Copy, RefreshCw, Wand2, 
  Layout, Megaphone, Share2, Presentation, Check, 
  ChevronRight, Loader2, AlertCircle, X
} from "lucide-react";
import { toast } from "sonner";

const MarketingImageGenerator = ({ API }) => {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("professional");
  const [purpose, setPurpose] = useState("marketing");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [showTemplates, setShowTemplates] = useState(true);
  const [error, setError] = useState(null);

  const styles = [
    { id: "professional", name: "Professional", icon: Layout, desc: "Clean, corporate style" },
    { id: "modern", name: "Modern", icon: Sparkles, desc: "Bold, contemporary" },
    { id: "creative", name: "Creative", icon: Wand2, desc: "Artistic, vibrant" },
    { id: "minimalist", name: "Minimalist", icon: Image, desc: "Simple, clean lines" }
  ];

  const purposes = [
    { id: "marketing", name: "Marketing", icon: Megaphone },
    { id: "proposal", name: "Proposal", icon: Presentation },
    { id: "social", name: "Social Media", icon: Share2 }
  ];

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await axios.get(`${API}/images/templates`);
      setTemplates(response.data.templates || []);
    } catch (err) {
      console.error("Failed to fetch templates:", err);
    }
  };

  const handleGenerate = async (customPrompt = null) => {
    const finalPrompt = customPrompt || prompt;
    if (!finalPrompt.trim()) {
      toast.error("Please enter a prompt or select a template");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setGeneratedImage(null);

    try {
      const response = await axios.post(`${API}/images/generate`, {
        prompt: finalPrompt,
        style,
        purpose
      });

      if (response.data.success) {
        setGeneratedImage(response.data.image_base64);
        toast.success("Image generated successfully!");
        setShowTemplates(false);
      } else {
        setError(response.data.message || "Failed to generate image");
        toast.error(response.data.message || "Generation failed");
      }
    } catch (err) {
      const errorMsg = err.response?.data?.detail || "Failed to generate image";
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleTemplateClick = (template) => {
    setPrompt(template.prompt);
    setStyle(template.style);
    setPurpose(template.purpose);
    handleGenerate(template.prompt);
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    
    const link = document.createElement("a");
    link.href = `data:image/png;base64,${generatedImage}`;
    link.download = `firestone-marketing-${Date.now()}.png`;
    link.click();
    toast.success("Image downloaded!");
  };

  const handleCopy = async () => {
    if (!generatedImage) return;
    
    try {
      const blob = await fetch(`data:image/png;base64,${generatedImage}`).then(r => r.blob());
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob })
      ]);
      toast.success("Image copied to clipboard!");
    } catch (err) {
      toast.error("Failed to copy image");
    }
  };

  return (
    <div className="space-y-6" data-testid="marketing-image-generator">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/30">
            <Wand2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">AI Image Generator</h2>
            <p className="text-sm text-zinc-500">Create marketing images with Nano Banana</p>
          </div>
        </div>
        {generatedImage && (
          <button
            onClick={() => { setGeneratedImage(null); setShowTemplates(true); }}
            className="text-zinc-400 hover:text-white transition-colors"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Main Content */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: Prompt & Settings */}
        <div className="space-y-4">
          {/* Prompt Input */}
          <div className="bg-zinc-900/60 rounded-2xl border border-zinc-800 p-5">
            <label className="block text-sm font-medium text-zinc-300 mb-3">
              Describe your image
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A beautiful home with a pristine new roof, golden hour lighting..."
              rows={4}
              className="w-full bg-zinc-800/50 border border-zinc-700 rounded-xl px-4 py-3 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 resize-none"
              data-testid="image-prompt-input"
            />
            
            {/* Style Selection */}
            <div className="mt-4">
              <label className="block text-sm font-medium text-zinc-400 mb-2">Style</label>
              <div className="grid grid-cols-2 gap-2">
                {styles.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setStyle(s.id)}
                    className={`flex items-center gap-2 p-3 rounded-xl text-sm transition-all ${
                      style === s.id
                        ? "bg-purple-500/20 border border-purple-500 text-white"
                        : "bg-zinc-800/50 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-600"
                    }`}
                    data-testid={`style-${s.id}`}
                  >
                    <s.icon className="w-4 h-4" />
                    <span>{s.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Purpose Selection */}
            <div className="mt-4">
              <label className="block text-sm font-medium text-zinc-400 mb-2">Purpose</label>
              <div className="flex gap-2">
                {purposes.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPurpose(p.id)}
                    className={`flex-1 flex items-center justify-center gap-2 p-2.5 rounded-xl text-sm transition-all ${
                      purpose === p.id
                        ? "bg-pink-500/20 border border-pink-500 text-white"
                        : "bg-zinc-800/50 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-600"
                    }`}
                    data-testid={`purpose-${p.id}`}
                  >
                    <p.icon className="w-4 h-4" />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Button */}
            <button
              onClick={() => handleGenerate()}
              disabled={isGenerating || !prompt.trim()}
              className="w-full mt-5 py-3.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 transition-all"
              data-testid="generate-btn"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Generate Image
                </>
              )}
            </button>
          </div>

          {/* Quick Templates */}
          {showTemplates && templates.length > 0 && (
            <div className="bg-zinc-900/60 rounded-2xl border border-zinc-800 p-5">
              <h3 className="text-sm font-medium text-zinc-300 mb-3">Quick Templates</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => handleTemplateClick(template)}
                    disabled={isGenerating}
                    className="w-full flex items-center gap-3 p-3 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors text-left group"
                    data-testid={`template-${template.id}`}
                  >
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center flex-shrink-0">
                      <Image className="w-5 h-5 text-purple-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white text-sm">{template.name}</p>
                      <p className="text-xs text-zinc-500 truncate">{template.description}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-1 transition-all flex-shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Preview */}
        <div className="bg-zinc-900/60 rounded-2xl border border-zinc-800 p-5 flex flex-col">
          <h3 className="text-sm font-medium text-zinc-300 mb-3">Preview</h3>
          
          <div className="flex-1 flex items-center justify-center min-h-[300px] bg-zinc-800/30 rounded-xl border border-zinc-700/50 overflow-hidden">
            <AnimatePresence mode="wait">
              {isGenerating ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center"
                >
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center animate-pulse">
                    <Wand2 className="w-8 h-8 text-white" />
                  </div>
                  <p className="text-zinc-400">Creating your image...</p>
                  <p className="text-xs text-zinc-600 mt-1">This may take 10-30 seconds</p>
                </motion.div>
              ) : generatedImage ? (
                <motion.div
                  key="image"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="w-full h-full"
                >
                  <img
                    src={`data:image/png;base64,${generatedImage}`}
                    alt="Generated marketing image"
                    className="w-full h-full object-contain"
                    data-testid="generated-image"
                  />
                </motion.div>
              ) : error ? (
                <motion.div
                  key="error"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center p-6"
                >
                  <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-red-500/20 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6 text-red-400" />
                  </div>
                  <p className="text-red-400 text-sm">{error}</p>
                  <button
                    onClick={() => setError(null)}
                    className="mt-3 text-xs text-zinc-500 hover:text-white transition-colors"
                  >
                    Dismiss
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="placeholder"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center p-6"
                >
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-zinc-800 flex items-center justify-center">
                    <Image className="w-8 h-8 text-zinc-600" />
                  </div>
                  <p className="text-zinc-500">Your generated image will appear here</p>
                  <p className="text-xs text-zinc-600 mt-1">Enter a prompt or select a template</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action Buttons */}
          {generatedImage && (
            <div className="flex gap-3 mt-4">
              <button
                onClick={handleDownload}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl transition-colors"
                data-testid="download-btn"
              >
                <Download className="w-5 h-5" />
                Download
              </button>
              <button
                onClick={handleCopy}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl transition-colors"
                data-testid="copy-btn"
              >
                <Copy className="w-5 h-5" />
                Copy
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MarketingImageGenerator;
