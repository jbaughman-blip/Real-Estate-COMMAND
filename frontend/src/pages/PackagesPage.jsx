import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  Award, Star, Shield, Check, Calculator, ChevronRight, Sparkles
} from "lucide-react";

const PackagesPage = ({ currentUser, API, setActiveTab }) => {
  const [packages, setPackages] = useState(null);
  const [selectedPackage, setSelectedPackage] = useState("better");
  const [squares, setSquares] = useState(25);
  const [addons, setAddons] = useState([]);
  const [calculation, setCalculation] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const addonOptions = [
    { type: "gutters", label: "Gutter Replacement", unit: "linear ft", defaultQty: 150 },
    { type: "skylights", label: "Skylight Service", unit: "each", defaultQty: 1 },
    { type: "chimney_flashing", label: "Chimney Flashing", unit: "each", defaultQty: 1 },
    { type: "satellite_reset", label: "Satellite Dish Reset", unit: "each", defaultQty: 1 },
  ];

  useEffect(() => {
    const fetchPackages = async () => {
      try {
        const res = await axios.get(`${API}/packages`);
        setPackages(res.data);
      } catch (e) {
        console.error("Error fetching packages:", e);
      }
    };
    fetchPackages();
  }, [API]);

  const calculatePrice = async () => {
    setIsCalculating(true);
    try {
      const res = await axios.post(`${API}/packages/calculate`, {
        package_type: selectedPackage,
        squares: squares,
        addons: addons
      });
      setCalculation(res.data);
    } catch (e) {
      toast.error("Failed to calculate price");
    }
    setIsCalculating(false);
  };

  const toggleAddon = (addonType) => {
    const existing = addons.find(a => a.type === addonType);
    if (existing) {
      setAddons(addons.filter(a => a.type !== addonType));
    } else {
      const option = addonOptions.find(o => o.type === addonType);
      setAddons([...addons, { type: addonType, quantity: option.defaultQty }]);
    }
  };

  const updateAddonQty = (addonType, qty) => {
    setAddons(addons.map(a => a.type === addonType ? { ...a, quantity: qty } : a));
  };

  const createProposal = () => {
    if (calculation) {
      // Store calculation in sessionStorage for proposal page
      sessionStorage.setItem('packageCalculation', JSON.stringify(calculation));
      setActiveTab('proposals');
    }
  };

  const getPackageIcon = (type) => {
    switch (type) {
      case "good": return <Shield className="w-8 h-8" />;
      case "better": return <Star className="w-8 h-8" />;
      case "best": return <Sparkles className="w-8 h-8" />;
      default: return <Award className="w-8 h-8" />;
    }
  };

  const getPackageColor = (type) => {
    switch (type) {
      case "good": return "from-zinc-600 to-zinc-700";
      case "better": return "from-firestone-orange to-firestone-amber";
      case "best": return "from-yellow-500 to-amber-600";
      default: return "from-zinc-600 to-zinc-700";
    }
  };

  if (!packages) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="packages-page">
      {/* Header */}
      <div className="text-center">
        <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center justify-center gap-3">
          <Award className="w-8 h-8 text-firestone-orange" />
          Roofing Packages
        </h1>
        <p className="text-zinc-500 text-sm mt-1">Choose the perfect package for your customer</p>
      </div>

      {/* Package Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {Object.entries(packages).map(([key, pkg]) => (
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={() => setSelectedPackage(key)}
            className={`relative cursor-pointer rounded-2xl overflow-hidden transition-all ${
              selectedPackage === key 
                ? "ring-2 ring-firestone-orange scale-105" 
                : "hover:scale-102"
            }`}
          >
            {/* Popular Badge */}
            {key === "better" && (
              <div className="absolute top-4 right-4 bg-firestone-orange text-white text-xs font-bold px-3 py-1 rounded-full">
                MOST POPULAR
              </div>
            )}
            
            {/* Header */}
            <div className={`bg-gradient-to-br ${getPackageColor(key)} p-6 text-white`}>
              <div className="flex items-center gap-3 mb-2">
                {getPackageIcon(key)}
                <div>
                  <h2 className="font-heading text-2xl font-bold">{pkg.name}</h2>
                  <p className="text-sm opacity-80">{pkg.tagline}</p>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-3xl font-heading font-bold">${pkg.base_price_per_sq}</p>
                <p className="text-sm opacity-80">per square</p>
              </div>
            </div>

            {/* Body */}
            <div className="bg-zinc-900 p-6">
              <p className="text-sm text-zinc-400 mb-4">{pkg.description}</p>
              
              <div className="mb-4">
                <p className="text-xs text-zinc-500 mb-2">WARRANTY</p>
                <p className="text-sm font-medium text-firestone-orange">{pkg.warranty}</p>
              </div>

              <div className="mb-4">
                <p className="text-xs text-zinc-500 mb-2">SHINGLE</p>
                <p className="text-sm font-medium">{pkg.shingle}</p>
              </div>

              <div>
                <p className="text-xs text-zinc-500 mb-2">FEATURES</p>
                <ul className="space-y-2">
                  {pkg.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Check className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                      <span className="text-zinc-300">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Calculator Section */}
      <div className="glass-card rounded-xl p-6">
        <h3 className="font-heading text-xl font-bold mb-4 flex items-center gap-2">
          <Calculator className="w-5 h-5 text-firestone-orange" />
          Price Calculator
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Inputs */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-2">Roof Size (Squares)</label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="10"
                  max="60"
                  value={squares}
                  onChange={(e) => setSquares(parseInt(e.target.value))}
                  className="flex-1"
                />
                <input
                  type="number"
                  value={squares}
                  onChange={(e) => setSquares(parseInt(e.target.value) || 10)}
                  className="w-20 px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-center"
                />
              </div>
              <p className="text-xs text-zinc-500 mt-1">1 square = 100 sq ft</p>
            </div>

            <div>
              <label className="block text-sm text-zinc-400 mb-2">Add-Ons</label>
              <div className="space-y-2">
                {addonOptions.map(option => {
                  const isSelected = addons.some(a => a.type === option.type);
                  const addon = addons.find(a => a.type === option.type);
                  return (
                    <div key={option.type} className="flex items-center gap-3">
                      <button
                        onClick={() => toggleAddon(option.type)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                          isSelected 
                            ? "bg-firestone-orange/20 text-firestone-orange border border-firestone-orange/30" 
                            : "bg-zinc-900/50 border border-zinc-800 text-zinc-400 hover:border-zinc-700"
                        }`}
                      >
                        <Check className={`w-4 h-4 ${isSelected ? "opacity-100" : "opacity-0"}`} />
                        {option.label}
                      </button>
                      {isSelected && (
                        <input
                          type="number"
                          value={addon?.quantity || option.defaultQty}
                          onChange={(e) => updateAddonQty(option.type, parseInt(e.target.value) || 1)}
                          className="w-20 px-2 py-1 bg-zinc-900/50 border border-zinc-800 rounded text-sm text-center"
                        />
                      )}
                      {isSelected && <span className="text-xs text-zinc-500">{option.unit}</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              onClick={calculatePrice}
              disabled={isCalculating}
              className="w-full py-3 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium flex items-center justify-center gap-2"
            >
              {isCalculating ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Calculator className="w-5 h-5" />
                  Calculate Price
                </>
              )}
            </button>
          </div>

          {/* Result */}
          <div>
            {calculation ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-zinc-900/50 rounded-xl p-6"
              >
                <h4 className="font-heading font-bold mb-4">
                  {calculation.package.name} Package Estimate
                </h4>

                <div className="space-y-2 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">{squares} squares × ${calculation.package.base_price_per_sq}</span>
                    <span>${calculation.base_price.toFixed(2)}</span>
                  </div>
                  {calculation.addons.map((addon, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-zinc-400">{addon.type.replace("_", " ")} ({addon.quantity})</span>
                      <span>${addon.price.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-zinc-800 pt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">Subtotal</span>
                    <span>${calculation.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-400">Tax (7.25%)</span>
                    <span>${calculation.tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-heading text-2xl font-bold pt-2">
                    <span>Total</span>
                    <span className="text-firestone-orange">${calculation.total.toFixed(2)}</span>
                  </div>
                </div>

                <button
                  onClick={createProposal}
                  className="w-full mt-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium flex items-center justify-center gap-2"
                >
                  Create Proposal
                  <ChevronRight className="w-5 h-5" />
                </button>
              </motion.div>
            ) : (
              <div className="bg-zinc-900/50 rounded-xl p-6 flex flex-col items-center justify-center h-full text-center">
                <Calculator className="w-12 h-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500">Enter roof size and click calculate to see pricing</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PackagesPage;
