import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, ChevronRight, ChevronLeft, Home, User, Phone, Mail,
  CheckCircle, Calendar, ArrowRight, Calculator, Shield, Star,
  Clock, AlertCircle, X, Loader2, Ruler, Building2
} from "lucide-react";
import { toast, Toaster } from "sonner";
import axios from "axios";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

// Multi-step flow with individual question slides
const STEPS = [
  { id: 1, title: "Property", icon: MapPin },
  { id: 2, title: "Project", icon: Home },
  { id: 3, title: "Material", icon: Home },
  { id: 4, title: "Age", icon: Clock },
  { id: 5, title: "Damage", icon: AlertCircle },
  { id: 6, title: "Timeline", icon: Calendar },
  { id: 7, title: "Contact", icon: User },
  { id: 8, title: "Estimate", icon: Calculator },
];

// Question slides configuration
const QUESTION_SLIDES = [
  { id: "project_type", step: 2, label: "What type of project is this?", options: ["Full Replacement", "Repair", "Insurance Claim", "Storm Damage"] },
  { id: "current_material", step: 3, label: "What's your current roof material?", options: ["Asphalt Shingles", "Metal", "Tile", "Wood", "Not Sure"] },
  { id: "roof_age", step: 4, label: "How old is your roof?", options: ["0-5 years", "5-10 years", "10-20 years", "20+ years", "Not Sure"] },
  { id: "known_damage", step: 5, label: "Do you have any known damage?", options: ["Yes, visible damage", "Possible damage", "No damage", "Not Sure"] },
  { id: "timeline", step: 6, label: "When do you want to start?", options: ["ASAP", "1-3 months", "3-6 months", "Just exploring"] }
];

const PublicEstimatorPage = () => {
  const slug = window.location.pathname.split('/').pop();

  // State
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [estimatorData, setEstimatorData] = useState(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [estimate, setEstimate] = useState(null);
  const [error, setError] = useState(null);

  // Form data
  const [formData, setFormData] = useState({
    address: "",
    home_sqft: "",
    roof_squares: 0,
    stories: "",
    project_type: "",
    current_material: "",
    roof_age: "",
    known_damage: "",
    timeline: "",
    name: "",
    email: "",
    phone: "",
    notes: ""
  });

  // Auto-estimate roof squares based on home sqft
  // Formula: home_sqft * 1.12 / 100 (1.12 factor accounts for pitch and overhangs)
  const estimateRoofSquares = useCallback((sqft) => {
    if (!sqft || sqft <= 0) return 0;
    const numSqft = parseInt(sqft);
    // Formula: sqft * 1.12 / 100 = roof squares
    const roofSqft = numSqft * 1.12;
    return Math.ceil(roofSqft / 100);
  }, []);

  // Update roof squares when home sqft changes
  useEffect(() => {
    if (formData.home_sqft) {
      const squares = estimateRoofSquares(formData.home_sqft);
      setFormData(prev => ({ ...prev, roof_squares: squares }));
    }
  }, [formData.home_sqft, estimateRoofSquares]);

  // Fetch estimator config
  useEffect(() => {
    const fetchEstimator = async () => {
      try {
        const res = await axios.get(`${API}/estimator/public/${slug}`);
        setEstimatorData(res.data);
      } catch (err) {
        setError(err.response?.data?.detail || "Estimator not found");
      } finally {
        setLoading(false);
      }
    };
    fetchEstimator();
  }, [slug]);

  // Submit estimate
  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const payload = { link_id: estimatorData.link.id, ...formData };
      const res = await axios.post(`${API}/estimator/public/${slug}/submit`, payload);
      setEstimate(res.data);
      setCurrentStep(8);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to generate estimate");
    } finally {
      setSubmitting(false);
    }
  };

  // Track scheduled click
  const handleScheduleClick = () => {
    if (estimate?.estimate_id) {
      axios.post(`${API}/estimator/public/${slug}/scheduled?estimate_id=${estimate.estimate_id}`).catch(() => {});
    }
  };

  // Validation
  const canProceed = () => {
    switch (currentStep) {
      case 1: return formData.address.trim().length > 5 && formData.home_sqft > 0;
      case 2: return formData.project_type;
      case 3: return formData.current_material;
      case 4: return formData.roof_age;
      case 5: return formData.known_damage;
      case 6: return formData.timeline;
      case 7: return formData.name.trim() && formData.email.includes('@') && formData.phone.length >= 10;
      default: return true;
    }
  };

  // Questions configuration is now defined in QUESTION_SLIDES constant at top

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center p-4">
        <Toaster position="top-center" richColors />
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Estimator Not Available</h1>
          <p className="text-zinc-400">{error}</p>
        </div>
      </div>
    );
  }

  const { link, pricing } = estimatorData;

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" data-testid="public-estimator">
      <Toaster position="top-center" richColors />
      
      {/* Header with Logo */}
      <header className="bg-zinc-900/80 backdrop-blur-lg border-b border-zinc-800 sticky top-0 z-40">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="logo-bordered inline-block">
            <img 
              src="/fr-logo.png" 
              alt="Firestone Roofing" 
              className="h-10 w-auto object-contain"
            />
          </div>
          <div className="flex items-center gap-1 text-xs text-zinc-500">
            <Shield className="w-3 h-3" />
            Free Estimate
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 pb-24">
        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {STEPS.map((step) => {
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            return (
              <div 
                key={step.id} 
                className={`w-2.5 h-2.5 rounded-full transition-all ${
                  isActive ? 'bg-orange-500 w-8' :
                  isCompleted ? 'bg-green-500' :
                  'bg-zinc-700'
                }`}
              />
            );
          })}
        </div>
        
        {/* Step Counter */}
        <div className="text-center mb-4">
          <span className="text-sm text-zinc-500">Step {currentStep} of {STEPS.length}</span>
        </div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          {/* Step 1: Property Info */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 sm:p-8"
            >
              <div className="text-center mb-8">
                <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">
                  {link.custom_heading || "Get Your Free Roof Estimate"}
                </h2>
                <p className="text-zinc-400">
                  {link.custom_subheading || "Find out what a new roof costs in 60 seconds"}
                </p>
              </div>

              <div className="space-y-5">
                {/* Address */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Property Address</label>
                  <div className="relative">
                    <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="text"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      placeholder="123 Main St, Cleveland, OH"
                      className="w-full pl-12 pr-4 py-4 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                      data-testid="address-input"
                    />
                  </div>
                </div>

                {/* Home Size */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Home Size (sq ft)</label>
                  <div className="relative">
                    <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="number"
                      value={formData.home_sqft}
                      onChange={(e) => setFormData({ ...formData, home_sqft: e.target.value })}
                      placeholder="2000"
                      className="w-full pl-12 pr-4 py-4 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                      data-testid="sqft-input"
                    />
                  </div>
                  <p className="text-xs text-zinc-500 mt-2">Don't know your exact size? A rough estimate works fine!</p>
                </div>

                {/* Estimated Roof Size */}
                {formData.roof_squares > 0 && (
                  <div className="bg-gradient-to-r from-orange-500/10 to-amber-500/10 border border-orange-500/30 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-orange-400">Estimated Roof Size</p>
                        <p className="text-2xl font-bold text-white">~{formData.roof_squares} squares</p>
                      </div>
                      <Ruler className="w-8 h-8 text-orange-400" />
                    </div>
                    <p className="text-xs text-zinc-500 mt-2">Calculated: {formData.home_sqft} sq ft × 1.12 = {Math.round(formData.home_sqft * 1.12)} roof sq ft</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Steps 2-6: Question Slides */}
          {QUESTION_SLIDES.map((question) => (
            currentStep === question.step && (
              <motion.div
                key={`step${question.step}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 sm:p-8"
              >
                <div className="text-center mb-8">
                  <h2 className="text-2xl font-bold text-white mb-2">{question.label}</h2>
                  <p className="text-zinc-400 text-sm">Select one option</p>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {question.options.map((option) => (
                    <button
                      key={option}
                      onClick={() => {
                        setFormData({ ...formData, [question.id]: option });
                        // Auto-advance to next step after selection
                        setTimeout(() => setCurrentStep(question.step + 1), 300);
                      }}
                      className={`w-full px-6 py-4 rounded-xl text-lg font-medium transition-all ${
                        formData[question.id] === option
                          ? 'bg-orange-500 text-white scale-[1.02]'
                          : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:scale-[1.01]'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </motion.div>
            )
          ))}

          {/* Step 7: Contact */}
          {currentStep === 7 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 sm:p-8"
            >
              <div className="text-center mb-6">
                <h2 className="text-xl font-bold text-white mb-2">Almost there!</h2>
                <p className="text-zinc-400 text-sm">Enter your info to see your estimate</p>
                {formData.roof_squares > 0 && (
                  <p className="text-orange-400 text-sm mt-2">~{formData.roof_squares} roof squares</p>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="John Smith"
                      className="w-full pl-12 pr-4 py-4 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                      data-testid="name-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="john@example.com"
                      className="w-full pl-12 pr-4 py-4 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                      data-testid="email-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="(555) 123-4567"
                      className="w-full pl-12 pr-4 py-4 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                      data-testid="phone-input"
                    />
                  </div>
                </div>

                <div className="p-4 bg-zinc-800/50 rounded-xl flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-zinc-400">
                    Your information is secure and will only be used to provide your estimate.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 8: Results */}
          {currentStep === 8 && estimate && (
            <motion.div
              key="step8"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-6"
            >
              <div className="bg-gradient-to-br from-orange-500/20 to-amber-500/20 border border-orange-500/30 rounded-2xl p-6 sm:p-8 text-center">
                <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-white mb-2">Your Estimate is Ready!</h2>
                <p className="text-zinc-400 mb-6">Based on ~{estimate.estimate.roof_squares} roof squares</p>
                
                <div className="bg-zinc-900/80 rounded-xl p-6 inline-block">
                  <p className="text-sm text-zinc-400 mb-1">Estimated Price Range</p>
                  <p className="text-4xl sm:text-5xl font-bold text-white">
                    ${estimate.estimate.overall_min.toLocaleString()} – ${estimate.estimate.overall_max.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Package Tiers */}
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4 text-center">Package Options</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {estimate.estimate.by_tier.map((tier, index) => (
                    <div
                      key={tier.name}
                      className={`p-5 rounded-xl border ${
                        index === 1 ? 'bg-orange-500/10 border-orange-500/50' : 'bg-zinc-800/50 border-zinc-700'
                      }`}
                    >
                      {index === 1 && (
                        <div className="flex items-center gap-1 text-orange-500 text-xs font-bold mb-2">
                          <Star className="w-3 h-3" /> RECOMMENDED
                        </div>
                      )}
                      <h4 className="font-bold text-white text-lg">{tier.name}</h4>
                      <p className="text-xs text-zinc-500 mb-3">{tier.description}</p>
                      <p className="text-xl font-bold text-white">
                        ${tier.min.toLocaleString()} – ${tier.max.toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* CTA */}
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 text-center">
                <h3 className="text-lg font-semibold text-white mb-2">Ready for an exact quote?</h3>
                <p className="text-zinc-400 text-sm mb-4">Schedule your free inspection</p>
                <a
                  href={link.calendar_link || "https://calendly.com/firestone"}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleScheduleClick}
                  className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl font-semibold text-lg hover:shadow-lg transition-all"
                >
                  <Calendar className="w-5 h-5" />
                  Schedule Free Inspection
                </a>
                <div className="flex items-center justify-center gap-4 mt-4 text-zinc-500 text-sm">
                  <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> 30-min</span>
                  <span className="flex items-center gap-1"><Shield className="w-4 h-4" /> No obligation</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation */}
        {currentStep < 4 && (
          <div className="flex justify-between mt-8">
            {currentStep > 1 ? (
              <button
                onClick={() => setCurrentStep(prev => prev - 1)}
                className="flex items-center gap-2 px-6 py-3 bg-zinc-800 text-white rounded-xl font-medium hover:bg-zinc-700"
              >
                <ChevronLeft className="w-5 h-5" /> Back
              </button>
            ) : <div />}

            {currentStep < 7 ? (
              <button
                onClick={() => setCurrentStep(prev => prev + 1)}
                disabled={!canProceed()}
                className={`flex items-center gap-2 px-8 py-3 rounded-xl font-medium transition-all ${
                  canProceed()
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:shadow-lg'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
                data-testid="next-btn"
              >
                Continue <ChevronRight className="w-5 h-5" />
              </button>
            ) : currentStep === 7 ? (
              <button
                onClick={handleSubmit}
                disabled={!canProceed() || submitting}
                className={`flex items-center gap-2 px-8 py-3 rounded-xl font-medium transition-all ${
                  canProceed() && !submitting
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:shadow-lg'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
                data-testid="submit-btn"
              >
                {submitting ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> Generating...</>
                ) : (
                  <><Calculator className="w-5 h-5" /> Get My Estimate</>
                )}
              </button>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
};

export default PublicEstimatorPage;
