import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Package, Shield, ChevronDown, Check, ExternalLink, Star, Info,
  FileText, Download, Award, Layers, Send, MessageSquare, Mail
} from "lucide-react";
import { toast } from "sonner";

// ==================== AI-GENERATED SHINGLE IMAGES ====================
const shingleImages = {
  "charcoal": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/05b839be340ee51858233d49049409fad0a5ca9f812a7b7bbe92308b8d6ed4d9.png",
  "weathered-wood": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/c630138aa1c6bd3c26670d4858e4fb302f2230acb65811a275fc349bb2b24a34.png",
  "slate": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/a5cae011fa115e5718cd0da4fc50867c32151e1c8e5d604263cb936ac6c78c.png",
  "barkwood": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/987ceddce8cdfb2a009d8ab69cf82652cd93b15a9a0b27d702b60262914f70d8.png",
  "hickory": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/a3bcd5a700af29d1308bd2753f4628bdf9cb9bbbecb28c735c52857486d76e99.png",
  "driftwood": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/11bb9eb3fd00f5920da34f9ab78889305f12f2f9d3c244072b3beb1895320e18.png",
  "mission-brown": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/46f2e9d27edcb126b9e9f25ef694ba7b940fff49940c7e39f6c1a0da13ae7612.png",
  "pewter-gray": "https://static.prod-images.emergentagent.com/jobs/ea147d8f-866a-434d-9679-c751ee24b62e/images/6927cbd81dcff07f642d322ecdfee819088b48ca45935bf3cbb59934684e8657.png",
};

// ==================== PRODUCT DATA BY TIER ====================
// Updated: Good = NS, Better = Landmark + HDZ, Best = Landmark Pro + UHDZ
const productsByTier = {
  good: {
    tier: "Good",
    description: "Quality roofing at an affordable price point",
    color: "from-zinc-600 to-zinc-700",
    borderColor: "border-zinc-500",
    products: [
      {
        id: "timberline-ns",
        brand: "GAF",
        name: "Timberline NS",
        subtitle: "Natural Shadow",
        description: "Classic architectural shingles with dimensional wood-shake look",
        warranty: {
          name: "GAF Silver Pledge",
          years: "Lifetime Limited",
          coverage: "50-year non-prorated + 25-year workmanship",
          windSpeed: "130 mph",
          details: ["Lifetime shingle warranty", "25-year workmanship", "Tear-off costs covered"]
        },
        colors: [
          { id: "charcoal", name: "Charcoal", base: "#3a3a3a", highlight: "#5a5a5a" },
          { id: "weathered-wood", name: "Weathered Wood", base: "#8B7355", highlight: "#A08060" },
          { id: "hickory", name: "Hickory", base: "#654321", highlight: "#8B6914" },
          { id: "slate", name: "Slate", base: "#4A5568", highlight: "#718096" },
          { id: "pewter-gray", name: "Pewter Gray", base: "#6B7280", highlight: "#9CA3AF" },
          { id: "barkwood", name: "Barkwood", base: "#5D4E37", highlight: "#8B7355" },
        ]
      }
    ]
  },
  better: {
    tier: "Better",
    description: "Enhanced protection with premium features",
    color: "from-blue-600 to-blue-700",
    borderColor: "border-blue-500",
    products: [
      {
        id: "landmark",
        brand: "CertainTeed",
        name: "Landmark",
        subtitle: "Premium Architectural",
        description: "Max Def color technology for vibrant, true-to-life colors",
        warranty: {
          name: "CertainTeed SureStart",
          years: "Lifetime Limited",
          coverage: "10-year SureStart",
          windSpeed: "110 mph",
          details: ["Lifetime shingle warranty", "10-year SureStart protection", "Algae resistance"]
        },
        colors: [
          { id: "charcoal", name: "Charcoal Black", base: "#2D2D2D", highlight: "#4A4A4A" },
          { id: "weathered-wood", name: "Weathered Wood", base: "#8B7355", highlight: "#A08060" },
          { id: "driftwood", name: "Driftwood", base: "#9C8B7A", highlight: "#B8A99A" },
          { id: "hickory", name: "Heather Blend", base: "#6B5B4F", highlight: "#8B7B6F" },
          { id: "pewter-gray", name: "Georgetown Gray", base: "#5F6368", highlight: "#80868B" },
          { id: "mission-brown", name: "Moire Black", base: "#1A1A1A", highlight: "#3D3D3D" },
        ]
      },
      {
        id: "timberline-hdz",
        brand: "GAF",
        name: "Timberline HDZ",
        subtitle: "High Definition Zone",
        description: "America's #1 selling shingle with LayerLock technology and StrikeZone nailing",
        warranty: {
          name: "GAF Silver Pledge",
          years: "Lifetime Limited",
          coverage: "50-year non-prorated + 25-year workmanship",
          windSpeed: "130 mph",
          details: ["Lifetime shingle warranty", "25-year workmanship coverage", "Tear-off coverage included", "Non-prorated for 50 years"]
        },
        colors: [
          { id: "charcoal", name: "Charcoal", base: "#3a3a3a", highlight: "#5a5a5a" },
          { id: "weathered-wood", name: "Weathered Wood", base: "#8B7355", highlight: "#A08060" },
          { id: "hickory", name: "Hickory", base: "#654321", highlight: "#8B6914" },
          { id: "slate", name: "Slate", base: "#4A5568", highlight: "#718096" },
          { id: "barkwood", name: "Barkwood", base: "#5D4E37", highlight: "#8B7355" },
          { id: "pewter-gray", name: "Pewter Gray", base: "#6B7280", highlight: "#9CA3AF" },
          { id: "driftwood", name: "Shakewood", base: "#7B6B5B", highlight: "#9B8B7B" },
          { id: "mission-brown", name: "Mission Brown", base: "#4A3728", highlight: "#6B5240" },
        ]
      }
    ]
  },
  best: {
    tier: "Best",
    description: "Ultimate protection with maximum warranty coverage",
    color: "from-firestone-orange to-firestone-amber",
    borderColor: "border-firestone-orange",
    products: [
      {
        id: "landmark-pro",
        brand: "CertainTeed",
        name: "Landmark Pro",
        subtitle: "Premium Max Def Colors",
        description: "Enhanced Max Def colors with algae-resistant technology",
        warranty: {
          name: "CertainTeed SureStart",
          years: "Lifetime Limited",
          coverage: "10-year full replacement",
          windSpeed: "110 mph",
          details: ["Lifetime shingle warranty", "10-year SureStart protection", "Full replacement for 10 years"]
        },
        colors: [
          { id: "charcoal", name: "Charcoal Black", base: "#2D2D2D", highlight: "#4A4A4A" },
          { id: "weathered-wood", name: "Weathered Wood", base: "#8B7355", highlight: "#A08060" },
          { id: "driftwood", name: "Driftwood", base: "#9C8B7A", highlight: "#B8A99A" },
          { id: "hickory", name: "Max Def Resawn Shake", base: "#6B5B4F", highlight: "#8B7B6F" },
          { id: "pewter-gray", name: "Pewter", base: "#5F6368", highlight: "#80868B" },
          { id: "slate", name: "Atlantic Blue", base: "#3D5A80", highlight: "#5D7A9D" },
          { id: "mission-brown", name: "Burnt Sienna", base: "#8B4513", highlight: "#A0522D" },
        ]
      },
      {
        id: "timberline-uhdz",
        brand: "GAF",
        name: "Timberline UHDZ",
        subtitle: "Ultra High Definition Zone",
        description: "Maximum definition with ultra-dimensional appearance and enhanced curb appeal",
        warranty: {
          name: "GAF Silver Pledge",
          years: "Lifetime Limited",
          coverage: "50-year non-prorated + 25-year workmanship",
          windSpeed: "130 mph",
          details: ["Lifetime shingle warranty", "25-year workmanship", "Tear-off coverage included", "Master Elite installation"]
        },
        colors: [
          { id: "charcoal", name: "Charcoal", base: "#3a3a3a", highlight: "#5a5a5a" },
          { id: "weathered-wood", name: "Weathered Wood", base: "#8B7355", highlight: "#A08060" },
          { id: "hickory", name: "Hickory", base: "#654321", highlight: "#8B6914" },
          { id: "slate", name: "Slate", base: "#4A5568", highlight: "#718096" },
          { id: "barkwood", name: "Barkwood", base: "#5D4E37", highlight: "#8B7355" },
          { id: "driftwood", name: "Shakewood", base: "#7B6B5B", highlight: "#9B8B7B" },
        ]
      }
    ]
  }
};

// ==================== BROCHURES DATA ====================
const gafBrochures = [
  {
    id: "timberline-ns",
    name: "GAF Timberline NS",
    description: "Natural Shadow - Classic architectural style with dimensional look",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80",
    pdfUrl: "https://www.gaf.com/en-us/document-library/documents/productdocuments/residentialroofingdocuments/shingledocuments/timberlineshingledocuments/timberlineamericanharvest/timberlineamericanharvestsellsheet",
    specs: ["25-Year Limited Warranty", "Class A Fire Rating", "110 MPH Wind Warranty"],
    colors: ["Charcoal", "Weathered Wood", "Pewter Gray", "Slate", "Shakewood"]
  },
  {
    id: "timberline-hdz",
    name: "GAF Timberline HDZ",
    description: "High Definition - America's #1 Selling Shingle with LayerLock Technology",
    image: "https://images.unsplash.com/photo-1513584684374-8bab748fbf90?w=400&q=80",
    pdfUrl: "https://www.gaf.com/en-us/document-library/documents/productdocuments/residentialroofingdocuments/shingledocuments/timberlineshingledocuments/timberlinehdz/gaf_timberline_hdz_sell_sheet",
    specs: ["Lifetime Limited Warranty", "Class A Fire Rating", "130 MPH Wind Warranty", "LayerLock Technology"],
    colors: ["Charcoal", "Weathered Wood", "Pewter Gray", "Slate", "Barkwood", "Hickory", "Shakewood", "Mission Brown"]
  },
  {
    id: "timberline-uhdz",
    name: "GAF Timberline UHDZ",
    description: "Ultra High Definition - Premium dimensional shingles with exceptional depth",
    image: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=400&q=80",
    pdfUrl: "https://www.gaf.com/en-us/document-library/documents/productdocuments/residentialroofingdocuments/shingledocuments/timberlineshingledocuments/timberlineuhdz/timberlineuhdzsellsheet",
    specs: ["Lifetime Limited Warranty", "Class A Fire Rating", "130 MPH Wind Warranty", "LayerLock Technology", "Ultra HD Color"],
    colors: ["Charcoal", "Weathered Wood", "Pewter Gray", "Fox Hollow Gray", "Barkwood", "Appalachian Sky"]
  }
];

const certainteedBrochures = [
  {
    id: "landmark",
    name: "CertainTeed Landmark",
    description: "Premium architectural shingles with Max Def color technology",
    image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=400&q=80",
    pdfUrl: "https://www.certainteed.com/resources/30-25-1700-residential-roofing-brochure/",
    specs: ["Lifetime Limited Warranty", "Class A Fire Rating", "110 MPH Wind Warranty", "StreakFighter Algae Protection"],
    colors: ["Charcoal Black", "Weathered Wood", "Driftwood", "Heather Blend", "Georgetown Gray", "Moire Black"]
  },
  {
    id: "landmark-pro",
    name: "CertainTeed Landmark Pro",
    description: "Enhanced Max Def colors with superior weather protection",
    image: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=400&q=80",
    pdfUrl: "https://www.certainteed.com/resources/30-25-1700-residential-roofing-brochure/",
    specs: ["Lifetime Limited Warranty", "Class A Fire Rating", "110 MPH Wind Warranty", "15-Year StreakFighter", "Max Def Colors"],
    colors: ["Charcoal Black", "Weathered Wood", "Driftwood", "Resawn Shake", "Pewter", "Atlantic Blue", "Burnt Sienna"]
  },
  {
    id: "landmark-premium",
    name: "CertainTeed Landmark Premium",
    description: "Triple-layer luxury shingles for maximum curb appeal",
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=400&q=80",
    pdfUrl: "https://www.certainteed.com/resources/30-25-1700-residential-roofing-brochure/",
    specs: ["Lifetime Limited Warranty", "Class A Fire Rating", "130 MPH Wind Warranty", "20-Year StreakFighter", "Triple Laminate"],
    colors: ["Black Granite", "Weathered Wood", "Colonial Slate", "Aged Bark", "Cedar Blend"]
  }
];

// ==================== WARRANTIES DATA ====================
// Only Silver Pledge and SureStart warranties offered
const warranties = {
  gaf: [
    {
      name: "GAF Silver Pledge",
      tier: "Our Recommended",
      duration: "Lifetime Limited",
      coverage: "50-year non-prorated + 25-year workmanship",
      windSpeed: "130 mph",
      workmanship: "25 years",
      transferable: "Yes, reduced coverage",
      requirements: "4 qualifying GAF accessories + GAF Master Elite Contractor",
      highlights: ["50-year non-prorated coverage", "25-year workmanship", "Tear-off costs covered", "Master Elite installation"],
      color: "from-firestone-orange to-firestone-amber"
    }
  ],
  certainteed: [
    {
      name: "CertainTeed SureStart",
      tier: "Standard",
      duration: "Lifetime Limited",
      coverage: "10-year full replacement coverage",
      windSpeed: "110 mph",
      workmanship: "None",
      transferable: "Yes, prorated",
      requirements: "CertainTeed shingles installed by any contractor",
      highlights: ["10-year SureStart protection", "Full replacement for 10 years", "Prorated after 10 years"],
      color: "from-blue-600 to-blue-700"
    }
  ]
};

// ==================== COMPONENTS ====================

// Color Swatch with AI-generated image
const ColorSwatch = ({ color, selected, onClick, size = "md" }) => {
  const sizes = {
    sm: "w-10 h-10",
    md: "w-14 h-14",
    lg: "w-20 h-20"
  };
  
  const hasRealImage = shingleImages[color.id];
  
  return (
    <button
      onClick={onClick}
      className={`relative rounded-lg overflow-hidden transition-all ${sizes[size]} ${
        selected ? "ring-2 ring-firestone-orange ring-offset-2 ring-offset-zinc-900 scale-110" : "hover:scale-105"
      }`}
      title={color.name}
      data-testid={`color-${color.id}`}
    >
      {hasRealImage ? (
        <img 
          src={shingleImages[color.id]} 
          alt={color.name}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(135deg, ${color.base} 0%, ${color.highlight} 100%)`
          }}
        />
      )}
      {selected && (
        <div className="absolute inset-0 flex items-center justify-center bg-firestone-orange/30">
          <Check className="w-5 h-5 text-white drop-shadow-lg" />
        </div>
      )}
    </button>
  );
};

// Warranty Badge
const WarrantyBadge = ({ warranty, tierColor }) => (
  <div className={`bg-gradient-to-r ${tierColor} rounded-lg p-4`}>
    <div className="flex items-center gap-2 mb-2">
      <Shield className="w-5 h-5 text-white" />
      <span className="font-bold text-white">{warranty.name}</span>
    </div>
    <div className="grid grid-cols-2 gap-2 text-xs text-white/90">
      <div>
        <span className="opacity-70">Coverage:</span>
        <p className="font-medium">{warranty.years}</p>
      </div>
      <div>
        <span className="opacity-70">Wind Speed:</span>
        <p className="font-medium">{warranty.windSpeed}</p>
      </div>
    </div>
  </div>
);

// Product Card
const ProductCard = ({ product, tierColor, borderColor }) => {
  const [expanded, setExpanded] = useState(false);
  const [selectedColor, setSelectedColor] = useState(product.colors[0]);
  
  return (
    <motion.div
      layout
      className={`bg-zinc-900/80 rounded-xl border ${borderColor} overflow-hidden`}
    >
      {/* Header */}
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div>
            <span className="text-xs text-zinc-500 uppercase tracking-wider">{product.brand}</span>
            <h3 className="font-heading text-xl font-bold">{product.name}</h3>
            <p className="text-sm text-firestone-orange">{product.subtitle}</p>
          </div>
          <a
            href={product.brand === "GAF" 
              ? "https://www.gaf.com/en-us/roofing-products/residential-roofing-products/shingles" 
              : "https://www.certainteed.com/residential-roofing/products/"
            }
            target="_blank"
            rel="noopener noreferrer"
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ExternalLink className="w-4 h-4 text-zinc-500" />
          </a>
        </div>
        <p className="text-sm text-zinc-400 mb-4">{product.description}</p>
        
        {/* Warranty Badge */}
        <WarrantyBadge warranty={product.warranty} tierColor={tierColor} />
      </div>
      
      {/* Color Selection */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 flex items-center justify-between bg-zinc-800/50 hover:bg-zinc-800 transition-colors"
        data-testid={`expand-colors-${product.id}`}
      >
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            {product.colors.slice(0, 4).map(color => (
              <div
                key={color.id}
                className="w-6 h-6 rounded-full border-2 border-zinc-900"
                style={{ background: color.base }}
              />
            ))}
            {product.colors.length > 4 && (
              <div className="w-6 h-6 rounded-full border-2 border-zinc-900 bg-zinc-700 flex items-center justify-center text-[10px]">
                +{product.colors.length - 4}
              </div>
            )}
          </div>
          <span className="text-sm text-zinc-400">{product.colors.length} Colors Available</span>
        </div>
        <ChevronDown className={`w-5 h-5 text-zinc-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>
      
      {/* Expanded Color Grid */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-4 bg-zinc-800/30">
              <div className="flex flex-wrap gap-3 mb-4">
                {product.colors.map(color => (
                  <ColorSwatch
                    key={color.id}
                    color={color}
                    selected={selectedColor.id === color.id}
                    onClick={() => setSelectedColor(color)}
                  />
                ))}
              </div>
              {selectedColor && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-zinc-500">Selected:</span>
                  <span className="font-medium text-white">{selectedColor.name}</span>
                  {shingleImages[selectedColor.id] && (
                    <span className="text-xs px-2 py-0.5 bg-green-500/20 text-green-400 rounded">Real Photo</span>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// Tier Section
const TierSection = ({ tierKey, tierData }) => {
  const [expanded, setExpanded] = useState(false);
  
  return (
    <div className="mb-8">
      {/* Tier Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between mb-4 group"
        data-testid={`tier-${tierKey}`}
      >
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${tierData.color} flex items-center justify-center`}>
            {tierKey === "good" && <Star className="w-6 h-6 text-white" />}
            {tierKey === "better" && <><Star className="w-5 h-5 text-white" /><Star className="w-5 h-5 text-white -ml-2" /></>}
            {tierKey === "best" && <><Star className="w-4 h-4 text-white" /><Star className="w-5 h-5 text-white -ml-1" /><Star className="w-4 h-4 text-white -ml-1" /></>}
          </div>
          <div className="text-left">
            <h2 className="font-heading text-2xl font-bold">{tierData.tier}</h2>
            <p className="text-sm text-zinc-500">{tierData.description}</p>
          </div>
        </div>
        <ChevronDown className={`w-6 h-6 text-zinc-400 transition-transform ${expanded ? '' : '-rotate-90'}`} />
      </button>
      
      {/* Products Grid */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="grid md:grid-cols-2 gap-4"
          >
            {tierData.products.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                tierColor={tierData.color}
                borderColor={tierData.borderColor}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Brochure Card
const BrochureCard = ({ brochure, brand }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="glass-card rounded-xl overflow-hidden"
  >
    {/* Image */}
    <div className="relative h-40">
      <img
        src={brochure.image}
        alt={brochure.name}
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
      <div className="absolute top-3 left-3">
        <span className={`px-2 py-1 text-xs font-medium rounded ${
          brand === "GAF" ? "bg-red-500/80" : "bg-blue-500/80"
        }`}>{brand}</span>
      </div>
      <div className="absolute bottom-3 left-3 right-3">
        <h3 className="font-heading font-bold text-lg">{brochure.name}</h3>
      </div>
    </div>
    
    {/* Content */}
    <div className="p-4 space-y-3">
      <p className="text-sm text-zinc-400">{brochure.description}</p>
      
      {/* Specs */}
      <div className="space-y-1">
        {brochure.specs.slice(0, 3).map((spec, idx) => (
          <div key={idx} className="flex items-center gap-2 text-xs">
            <Check className="w-3 h-3 text-green-500 shrink-0" />
            <span className="text-zinc-300">{spec}</span>
          </div>
        ))}
      </div>
      
      {/* Colors */}
      <div>
        <p className="text-xs text-zinc-500 mb-1">Colors:</p>
        <div className="flex flex-wrap gap-1">
          {brochure.colors.slice(0, 4).map((color, idx) => (
            <span key={idx} className="px-2 py-0.5 bg-zinc-800 rounded text-[10px] text-zinc-400">
              {color}
            </span>
          ))}
          {brochure.colors.length > 4 && (
            <span className="px-2 py-0.5 bg-zinc-800 rounded text-[10px] text-zinc-500">
              +{brochure.colors.length - 4}
            </span>
          )}
        </div>
      </div>
      
      {/* Actions */}
      <div className="flex gap-2 pt-2">
        <a
          href={brochure.pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </a>
      </div>
    </div>
  </motion.div>
);

// Warranty Card
const WarrantyCard = ({ warranty, index }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: index * 0.05 }}
    className={`glass-card rounded-xl p-5 border ${
      warranty.tier === "Ultimate" || warranty.tier === "Premium" 
        ? "border-firestone-orange/50" 
        : "border-zinc-800"
    }`}
  >
    <div className="flex items-start justify-between mb-3">
      <div>
        <span className={`text-xs uppercase tracking-wider ${
          warranty.tier === "Ultimate" ? "text-firestone-orange" :
          warranty.tier === "Premium" ? "text-yellow-400" :
          warranty.tier === "Enhanced" ? "text-purple-400" :
          warranty.tier === "Standard" ? "text-blue-400" :
          "text-zinc-500"
        }`}>
          {warranty.tier}
        </span>
        <h3 className="font-heading text-lg font-bold mt-1">{warranty.name}</h3>
      </div>
      {(warranty.tier === "Ultimate" || warranty.tier === "Premium") && (
        <div className={`p-2 rounded-lg ${
          warranty.tier === "Ultimate" ? "bg-firestone-orange/20" : "bg-yellow-500/20"
        }`}>
          <Award className={`w-5 h-5 ${
            warranty.tier === "Ultimate" ? "text-firestone-orange" : "text-yellow-400"
          }`} />
        </div>
      )}
    </div>

    <p className="text-sm text-zinc-400 mb-4">{warranty.coverage}</p>

    <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
      <div>
        <span className="text-zinc-500 text-xs">Duration</span>
        <p className="text-zinc-300">{warranty.duration}</p>
      </div>
      <div>
        <span className="text-zinc-500 text-xs">Wind Speed</span>
        <p className={`font-medium ${warranty.windSpeed === "UNLIMITED" ? "text-firestone-orange" : "text-zinc-300"}`}>
          {warranty.windSpeed}
        </p>
      </div>
      <div>
        <span className="text-zinc-500 text-xs">Workmanship</span>
        <p className="text-zinc-300">{warranty.workmanship}</p>
      </div>
      <div>
        <span className="text-zinc-500 text-xs">Transferable</span>
        <p className="text-zinc-300">{warranty.transferable}</p>
      </div>
    </div>

    <div className="text-xs text-zinc-500 mb-3">
      <span className="font-medium text-zinc-400">Requirements:</span>
      <p className="mt-1">{warranty.requirements}</p>
    </div>

    <div className="pt-3 border-t border-zinc-800">
      <ul className="space-y-1">
        {warranty.highlights.map((highlight, i) => (
          <li key={i} className="flex items-center gap-2 text-xs">
            <Check className="w-3 h-3 text-green-500 shrink-0" />
            <span className="text-zinc-400">{highlight}</span>
          </li>
        ))}
      </ul>
    </div>
  </motion.div>
);

// ==================== MAIN PAGE ====================
const ProductsPage = () => {
  const [activeSection, setActiveSection] = useState("shingles");
  const [showGatewayModal, setShowGatewayModal] = useState(false);
  const [gatewayProduct, setGatewayProduct] = useState(null);

  const sections = [
    { id: "shingles", label: "Shingles by Tier", icon: Layers },
    { id: "gaf-brochures", label: "GAF Brochures", icon: FileText },
    { id: "certainteed-brochures", label: "CertainTeed Brochures", icon: FileText },
    { id: "warranties", label: "Warranties", icon: Shield },
    { id: "gateway", label: "Send to Customer", icon: Send },
  ];

  // Gateway send function (placeholder)
  const sendViaGateway = (type, productName) => {
    setGatewayProduct({ type, name: productName });
    setShowGatewayModal(true);
  };

  const handleGatewaySend = (method, contact) => {
    toast.success(`${gatewayProduct?.name} ${gatewayProduct?.type} sent via ${method} to ${contact}`);
    setShowGatewayModal(false);
    setGatewayProduct(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 p-4 lg:p-6" data-testid="products-page">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <Package className="w-8 h-8 text-firestone-orange" />
          <h1 className="font-heading text-3xl font-bold">Products</h1>
        </div>
        <p className="text-zinc-500">
          Complete product catalog with shingles, brochures, and warranty information
        </p>
      </div>
      
      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {sections.map((section) => (
          <button
            key={section.id}
            onClick={() => setActiveSection(section.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeSection === section.id
                ? "bg-firestone-orange/20 text-firestone-orange"
                : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
            }`}
            data-testid={`section-${section.id}`}
          >
            <section.icon className="w-4 h-4" />
            {section.label}
          </button>
        ))}
      </div>

      {/* ==================== SHINGLES BY TIER ==================== */}
      {activeSection === "shingles" && (
        <div>
          {/* Info Banner */}
          <div className="bg-zinc-800/50 rounded-xl p-4 mb-6 flex items-start gap-3">
            <Info className="w-5 h-5 text-firestone-orange shrink-0 mt-0.5" />
            <div className="text-sm text-zinc-400">
              <p className="font-medium text-white mb-1">Good/Better/Best Tier System</p>
              <p>Products are organized by tier to help match customer needs and budget. Each tier includes specific warranty coverage and features. Colors with a green "Real Photo" badge show actual product photography.</p>
            </div>
          </div>
          
          {/* Tier Sections */}
          <div className="space-y-6">
            <TierSection tierKey="good" tierData={productsByTier.good} />
            <TierSection tierKey="better" tierData={productsByTier.better} />
            <TierSection tierKey="best" tierData={productsByTier.best} />
          </div>
        </div>
      )}

      {/* ==================== GAF BROCHURES ==================== */}
      {activeSection === "gaf-brochures" && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
              <FileText className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold">GAF Brochures</h2>
              <p className="text-sm text-zinc-500">Official GAF product brochures and spec sheets</p>
            </div>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            {gafBrochures.map((brochure) => (
              <BrochureCard key={brochure.id} brochure={brochure} brand="GAF" />
            ))}
          </div>
          
          {/* Additional Resources */}
          <div className="glass-card rounded-xl p-6">
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <ExternalLink className="w-5 h-5 text-firestone-orange" />
              Additional GAF Resources
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <a
                href="https://www.gaf.com/en-us/document-library"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="font-medium text-sm">GAF Document Library</p>
                  <p className="text-xs text-zinc-500">Full catalog of all GAF documents</p>
                </div>
              </a>
              <a
                href="https://www.gaf.com/en-us/roofing-products/residential-roofing-products/shingles"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <Package className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <p className="font-medium text-sm">GAF Product Page</p>
                  <p className="text-xs text-zinc-500">Official shingle product listings</p>
                </div>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CERTAINTEED BROCHURES ==================== */}
      {activeSection === "certainteed-brochures" && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <FileText className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold">CertainTeed Brochures</h2>
              <p className="text-sm text-zinc-500">Official CertainTeed product brochures and spec sheets</p>
            </div>
          </div>
          
          <div className="grid md:grid-cols-3 gap-6">
            {certainteedBrochures.map((brochure) => (
              <BrochureCard key={brochure.id} brochure={brochure} brand="CertainTeed" />
            ))}
          </div>
          
          {/* Additional Resources */}
          <div className="glass-card rounded-xl p-6">
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <ExternalLink className="w-5 h-5 text-firestone-orange" />
              Additional CertainTeed Resources
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <a
                href="https://www.certainteed.com/resources/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <FileText className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="font-medium text-sm">CertainTeed Resource Center</p>
                  <p className="text-xs text-zinc-500">Full catalog of all CertainTeed documents</p>
                </div>
              </a>
              <a
                href="https://www.certainteed.com/residential-roofing/products/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <Package className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <p className="font-medium text-sm">CertainTeed Products</p>
                  <p className="text-xs text-zinc-500">Official roofing product listings</p>
                </div>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ==================== WARRANTIES ==================== */}
      {activeSection === "warranties" && (
        <div className="space-y-8">
          {/* GAF Warranties */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center">
                <Shield className="w-5 h-5 text-red-400" />
              </div>
              <div>
                <h2 className="font-heading text-xl font-bold">GAF Warranties</h2>
                <p className="text-sm text-zinc-500">Complete warranty options from Standard to WindProven</p>
              </div>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {warranties.gaf.map((warranty, index) => (
                <WarrantyCard key={warranty.name} warranty={warranty} index={index} />
              ))}
            </div>
          </div>

          {/* CertainTeed Warranties */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                <Shield className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h2 className="font-heading text-xl font-bold">CertainTeed Warranties</h2>
                <p className="text-sm text-zinc-500">SureStart to Integrity Roof System coverage</p>
              </div>
            </div>
            
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {warranties.certainteed.map((warranty, index) => (
                <WarrantyCard key={warranty.name} warranty={warranty} index={index} />
              ))}
            </div>
          </div>

          {/* Certified Contractor Badge */}
          <div className="glass-card rounded-xl p-6 text-center">
            <div className="w-16 h-16 bg-firestone-orange/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8 text-firestone-orange" />
            </div>
            <h3 className="font-heading text-lg font-semibold mb-2">GAF Master Elite & CertainTeed SELECT ShingleMaster</h3>
            <p className="text-zinc-500 text-sm max-w-lg mx-auto">
              Firestone Roofing is certified by both GAF and CertainTeed, authorized to offer the full range of premium warranties including GAF Golden Pledge and CertainTeed Integrity Roof System coverage.
            </p>
          </div>
        </div>
      )}

      {/* ==================== GATEWAY - SEND TO CUSTOMER ==================== */}
      {activeSection === "gateway" && (
        <div className="space-y-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
              <Send className="w-5 h-5 text-firestone-orange" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold">Send to Customer</h2>
              <p className="text-sm text-zinc-500">Send brochures and warranty info via text or email</p>
            </div>
          </div>

          {/* Info Banner */}
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-blue-400 mb-1">Gateway Integration</p>
              <p className="text-zinc-400">This feature will integrate with your messaging gateway service. Configure your gateway credentials in Integration Settings to enable text and email delivery.</p>
            </div>
          </div>

          {/* Brochures to Send */}
          <div>
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-zinc-400" />
              Product Brochures
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...gafBrochures, ...certainteedBrochures].map((brochure) => (
                <div key={brochure.id} className="glass-card rounded-xl p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{brochure.name}</p>
                      <p className="text-xs text-zinc-500">{brochure.description.substring(0, 50)}...</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => sendViaGateway("brochure", brochure.name)}
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg text-sm transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Text
                    </button>
                    <button
                      onClick={() => sendViaGateway("brochure", brochure.name)}
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-sm transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                      Email
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Warranty Docs to Send */}
          <div>
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <Shield className="w-5 h-5 text-zinc-400" />
              Warranty Information
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...warranties.gaf, ...warranties.certainteed].map((warranty) => (
                <div key={warranty.name} className="glass-card rounded-xl p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-medium">{warranty.name}</p>
                      <p className="text-xs text-zinc-500">{warranty.coverage.substring(0, 40)}...</p>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded ${
                      warranty.tier === "Ultimate" || warranty.tier === "Premium" 
                        ? "bg-firestone-orange/20 text-firestone-orange"
                        : "bg-zinc-700 text-zinc-400"
                    }`}>
                      {warranty.tier}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => sendViaGateway("warranty", warranty.name)}
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg text-sm transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Text
                    </button>
                    <button
                      onClick={() => sendViaGateway("warranty", warranty.name)}
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-sm transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                      Email
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Gateway Send Modal */}
      <AnimatePresence>
        {showGatewayModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowGatewayModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-md w-full p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-heading text-lg font-bold mb-4">
                Send {gatewayProduct?.type}: {gatewayProduct?.name}
              </h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Recipient Contact</label>
                  <input
                    type="text"
                    placeholder="Phone number or email address"
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                    id="gateway-recipient"
                  />
                </div>
                
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                  <p className="text-xs text-yellow-400">
                    <strong>Gateway not configured.</strong> Connect your messaging service in Integration Settings to enable this feature.
                  </p>
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowGatewayModal(false)}
                  className="flex-1 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    const recipient = document.getElementById('gateway-recipient')?.value || 'customer';
                    handleGatewaySend('Gateway', recipient);
                  }}
                  className="flex-1 py-2.5 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
                >
                  Send
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProductsPage;
