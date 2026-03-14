import { useState } from "react";
import { motion } from "framer-motion";
import {
  Package, Check, Download, ExternalLink, Shield, Award, FileText
} from "lucide-react";

// CertainTeed Brochures data
const certainteedBrochures = [
  {
    id: "landmark",
    name: "CertainTeed Landmark",
    description: "Premium architectural shingles with industry-leading durability and style options",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80",
    pdfUrl: "https://www.certainteed.com/resources/Landmark_Sell_Sheet.pdf",
    specs: ["Limited Lifetime Warranty", "Class A Fire Rating", "110 MPH Wind Warranty", "StreakFighter Technology"],
    colors: ["Moire Black", "Weathered Wood", "Georgetown Gray", "Heather Blend", "Burnt Sienna", "Colonial Slate", "Cobblestone Gray", "Driftwood", "Hunter Green", "Pewter"]
  },
  {
    id: "landmark-pro",
    name: "CertainTeed Landmark PRO",
    description: "Max Def colors with enhanced protection and SureNail Technology",
    image: "https://images.unsplash.com/photo-1513584684374-8bab748fbf90?w=400&q=80",
    pdfUrl: "https://www.certainteed.com/resources/Landmark_PRO_Sell_Sheet.pdf",
    specs: ["Limited Lifetime Warranty", "Class A Fire Rating", "130 MPH Wind Warranty", "SureNail Technology", "Max Def Colors"],
    colors: ["Moire Black", "Weathered Wood", "Georgetown Gray", "Heather Blend", "Burnt Sienna", "Colonial Slate", "Cobblestone Gray", "Driftwood", "Pewter", "Resawn Shake", "Silver Birch"]
  }
];

// CertainTeed Products data
const certainteedProducts = [
  {
    id: "landmark",
    name: "Landmark",
    series: "Architectural",
    warranty: "Limited Lifetime",
    windRating: "110 MPH",
    features: ["Dual-layer construction", "StreakFighter algae resistance", "Wide range of colors"],
    colors: [
      { name: "Moire Black", hex: "#1a1a1a" },
      { name: "Weathered Wood", hex: "#6b5a4a" },
      { name: "Georgetown Gray", hex: "#5e6063" },
      { name: "Heather Blend", hex: "#7a6b5c" },
      { name: "Colonial Slate", hex: "#4a5568" },
      { name: "Pewter", hex: "#8c8c8c" },
    ]
  },
  {
    id: "landmark-pro",
    name: "Landmark PRO",
    series: "Premium Architectural",
    warranty: "Limited Lifetime",
    windRating: "130 MPH",
    features: ["SureNail Technology", "Max Def colors", "Enhanced granule adhesion", "NailTrak strip"],
    colors: [
      { name: "Moire Black", hex: "#1a1a1a" },
      { name: "Weathered Wood", hex: "#6b5a4a" },
      { name: "Georgetown Gray", hex: "#5e6063" },
      { name: "Resawn Shake", hex: "#8b7355" },
      { name: "Silver Birch", hex: "#a8a8a8" },
      { name: "Pewter", hex: "#8c8c8c" },
    ]
  },
  {
    id: "landmark-tlpro",
    name: "Landmark TL PRO",
    series: "Triple Laminate",
    warranty: "Limited Lifetime",
    windRating: "130 MPH",
    features: ["Triple-layer construction", "Maximum dimensional look", "SureNail Technology", "Premium Max Def colors"],
    colors: [
      { name: "Moire Black", hex: "#1a1a1a" },
      { name: "Weathered Wood", hex: "#6b5a4a" },
      { name: "Georgetown Gray", hex: "#5e6063" },
      { name: "Aged Bark", hex: "#5d4e37" },
    ]
  }
];

// Warranties data
const certainteedWarranties = [
  {
    name: "SureStart Protection",
    coverage: "5-Star",
    duration: "Limited Lifetime",
    labor: "Included for 5 years",
    description: "Standard warranty with all CertainTeed shingles"
  },
  {
    name: "SureStart PLUS",
    coverage: "4-Star with Integrity Roof System",
    duration: "Limited Lifetime",
    labor: "Included for 15 years",
    description: "Enhanced warranty when using full Integrity Roof System"
  },
  {
    name: "5-Star SureStart PLUS",
    coverage: "5-Star with full system",
    duration: "Limited Lifetime",
    labor: "Included for 25 years",
    description: "Maximum protection with certified contractor installation"
  }
];

const CertainTeedPage = () => {
  const [selectedProduct, setSelectedProduct] = useState(certainteedProducts[0]);
  const [activeTab, setActiveTab] = useState("products");

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="certainteed-page">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
          <Package className="w-8 h-8 text-blue-500" />
          CertainTeed Shingles
        </h1>
        <p className="text-zinc-500 text-sm mt-1">Landmark series products, brochures, and warranty information</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setActiveTab("products")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "products"
              ? "bg-blue-500/20 text-blue-400"
              : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
          }`}
        >
          Products
        </button>
        <button
          onClick={() => setActiveTab("brochures")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "brochures"
              ? "bg-blue-500/20 text-blue-400"
              : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
          }`}
        >
          PDF Brochures
        </button>
        <button
          onClick={() => setActiveTab("warranties")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "warranties"
              ? "bg-blue-500/20 text-blue-400"
              : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
          }`}
        >
          Warranties
        </button>
      </div>

      {/* Products Tab */}
      {activeTab === "products" && (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Product List */}
          <div className="space-y-3">
            {certainteedProducts.map((product) => (
              <button
                key={product.id}
                onClick={() => setSelectedProduct(product)}
                className={`w-full text-left p-4 rounded-xl transition-all ${
                  selectedProduct?.id === product.id
                    ? "bg-blue-500/20 border border-blue-500/50"
                    : "glass-card hover:border-zinc-700"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-heading font-semibold">{product.name}</h3>
                    <p className="text-xs text-zinc-500">{product.series}</p>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-blue-400">
                    <Shield className="w-3 h-3" />
                    {product.windRating}
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Product Details */}
          {selectedProduct && (
            <div className="lg:col-span-2 glass-card rounded-xl p-6">
              <div className="flex items-start justify-between mb-6">
                <div>
                  <h2 className="font-heading text-2xl font-bold">{selectedProduct.name}</h2>
                  <p className="text-zinc-500">{selectedProduct.series}</p>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-2 text-blue-400 mb-1">
                    <Award className="w-4 h-4" />
                    <span className="text-sm font-medium">{selectedProduct.warranty}</span>
                  </div>
                  <p className="text-xs text-zinc-500">Wind: {selectedProduct.windRating}</p>
                </div>
              </div>

              {/* Features */}
              <div className="mb-6">
                <h4 className="font-heading font-semibold mb-3">Features</h4>
                <div className="grid md:grid-cols-2 gap-2">
                  {selectedProduct.features.map((feature, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-sm">
                      <Check className="w-4 h-4 text-green-500 shrink-0" />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <div>
                <h4 className="font-heading font-semibold mb-3">Available Colors</h4>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                  {selectedProduct.colors.map((color, idx) => (
                    <div key={idx} className="text-center">
                      <div
                        className="w-12 h-12 rounded-lg mx-auto mb-1 border border-zinc-700"
                        style={{ backgroundColor: color.hex }}
                      />
                      <p className="text-xs text-zinc-400">{color.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PDF Brochures Tab */}
      {activeTab === "brochures" && (
        <div className="space-y-6">
          <p className="text-zinc-400">Download official CertainTeed product brochures and spec sheets to share with customers.</p>
          
          <div className="grid md:grid-cols-2 gap-6">
            {certainteedBrochures.map((brochure) => (
              <motion.div
                key={brochure.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card rounded-xl overflow-hidden"
              >
                {/* Image */}
                <div className="relative h-48">
                  <img
                    src={brochure.image}
                    alt={brochure.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <h3 className="font-heading font-bold text-lg">{brochure.name}</h3>
                  </div>
                </div>
                
                {/* Content */}
                <div className="p-4 space-y-4">
                  <p className="text-sm text-zinc-400">{brochure.description}</p>
                  
                  {/* Specs */}
                  <div className="space-y-1">
                    {brochure.specs.map((spec, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs">
                        <Check className="w-3 h-3 text-green-500" />
                        <span className="text-zinc-300">{spec}</span>
                      </div>
                    ))}
                  </div>
                  
                  {/* Colors */}
                  <div>
                    <p className="text-xs text-zinc-500 mb-2">Available Colors:</p>
                    <div className="flex flex-wrap gap-1">
                      {brochure.colors.slice(0, 5).map((color, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 bg-zinc-800 rounded text-[10px] text-zinc-400"
                        >
                          {color}
                        </span>
                      ))}
                      {brochure.colors.length > 5 && (
                        <span className="px-2 py-0.5 bg-zinc-800 rounded text-[10px] text-zinc-500">
                          +{brochure.colors.length - 5} more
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
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Download PDF
                    </a>
                    <a
                      href="https://www.certainteed.com/residential-roofing/products/shingles/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
          
          {/* Additional Resources */}
          <div className="glass-card rounded-xl p-6">
            <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
              <FileText className="w-5 h-5 text-blue-500" />
              Additional Resources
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
                  <p className="text-xs text-zinc-500">Full catalog of all documents</p>
                </div>
              </a>
              <a
                href="https://www.certainteed.com/residential-roofing/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg hover:bg-zinc-800 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                  <Package className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <p className="font-medium text-sm">CertainTeed Roofing</p>
                  <p className="text-xs text-zinc-500">Official product listings</p>
                </div>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Warranties Tab */}
      {activeTab === "warranties" && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            {certainteedWarranties.map((warranty, index) => (
              <motion.div
                key={warranty.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className={`glass-card rounded-xl p-6 ${
                  index === 2 ? "border-blue-500/50 bg-blue-500/5" : ""
                }`}
              >
                {index === 2 && (
                  <span className="inline-block px-2 py-1 bg-blue-500 text-white text-xs rounded-full mb-3">
                    BEST VALUE
                  </span>
                )}
                <h3 className="font-heading font-bold text-lg mb-1">{warranty.name}</h3>
                <p className="text-xs text-zinc-500 mb-4">{warranty.coverage}</p>
                
                <div className="space-y-3 mb-4">
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-green-500" />
                    <span>{warranty.duration}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Check className="w-4 h-4 text-green-500" />
                    <span>{warranty.labor}</span>
                  </div>
                </div>
                
                <p className="text-xs text-zinc-500">{warranty.description}</p>
              </motion.div>
            ))}
          </div>

          {/* Certified Contractor Badge */}
          <div className="glass-card rounded-xl p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="font-heading font-bold text-lg mb-2">CertainTeed SELECT ShingleMaster</h3>
            <p className="text-zinc-400 text-sm max-w-md mx-auto">
              Firestone Roofing is a CertainTeed certified contractor, authorized to offer the full range of CertainTeed warranties including the premium 5-Star SureStart PLUS coverage.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CertainTeedPage;
