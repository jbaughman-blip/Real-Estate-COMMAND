import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  DollarSign, Calculator, Check, Info, ChevronDown, ChevronUp,
  Percent, Calendar, CreditCard, Sparkles, Shield, Clock, AlertCircle
} from "lucide-react";

// GoodLeap Financing Plans from the rate sheet (January 2025)
const FINANCING_PLANS = {
  standard: {
    category: "Standard Installment",
    description: "Fixed monthly payments with competitive rates",
    plans: [
      // 5-Year Plans
      { id: "std_5yr_699", term: 60, termLabel: "5 Year", apr: 6.99, paymentFactor: 0.02019, dealerFee: 11.75 },
      { id: "std_5yr_799", term: 60, termLabel: "5 Year", apr: 7.99, paymentFactor: 0.02069, dealerFee: 9.75 },
      { id: "std_5yr_899", term: 60, termLabel: "5 Year", apr: 8.99, paymentFactor: 0.02119, dealerFee: 8.25 },
      { id: "std_5yr_999", term: 60, termLabel: "5 Year", apr: 9.99, paymentFactor: 0.02170, dealerFee: 6.25 },
      { id: "std_5yr_1099", term: 60, termLabel: "5 Year", apr: 10.99, paymentFactor: 0.02221, dealerFee: 3.75 },
      { id: "std_5yr_1199", term: 60, termLabel: "5 Year", apr: 11.99, paymentFactor: 0.02274, dealerFee: 2.50 },
      { id: "std_5yr_1299", term: 60, termLabel: "5 Year", apr: 12.99, paymentFactor: 0.02327, dealerFee: 0.00 },
      // 7-Year Plans
      { id: "std_7yr_699", term: 84, termLabel: "7 Year", apr: 6.99, paymentFactor: 0.01532, dealerFee: 13.25 },
      { id: "std_7yr_799", term: 84, termLabel: "7 Year", apr: 7.99, paymentFactor: 0.01583, dealerFee: 11.25 },
      { id: "std_7yr_899", term: 84, termLabel: "7 Year", apr: 8.99, paymentFactor: 0.01634, dealerFee: 8.75 },
      { id: "std_7yr_999", term: 84, termLabel: "7 Year", apr: 9.99, paymentFactor: 0.01687, dealerFee: 6.50, popular: true },
      { id: "std_7yr_1099", term: 84, termLabel: "7 Year", apr: 10.99, paymentFactor: 0.01741, dealerFee: 3.75 },
      { id: "std_7yr_1199", term: 84, termLabel: "7 Year", apr: 11.99, paymentFactor: 0.01796, dealerFee: 2.50 },
      { id: "std_7yr_1299", term: 84, termLabel: "7 Year", apr: 12.99, paymentFactor: 0.01852, dealerFee: 0.00 },
      // 10-Year Plans
      { id: "std_10yr_699", term: 120, termLabel: "10 Year", apr: 6.99, paymentFactor: 0.01174, dealerFee: 15.25 },
      { id: "std_10yr_799", term: 120, termLabel: "10 Year", apr: 7.99, paymentFactor: 0.01227, dealerFee: 12.50 },
      { id: "std_10yr_899", term: 120, termLabel: "10 Year", apr: 8.99, paymentFactor: 0.01282, dealerFee: 9.50 },
      { id: "std_10yr_999", term: 120, termLabel: "10 Year", apr: 9.99, paymentFactor: 0.01338, dealerFee: 6.75, popular: true },
      { id: "std_10yr_1099", term: 120, termLabel: "10 Year", apr: 10.99, paymentFactor: 0.01396, dealerFee: 3.75 },
      { id: "std_10yr_1199", term: 120, termLabel: "10 Year", apr: 11.99, paymentFactor: 0.01455, dealerFee: 2.50 },
      { id: "std_10yr_1299", term: 120, termLabel: "10 Year", apr: 12.99, paymentFactor: 0.01515, dealerFee: 0.00 },
      // 12-Year Plans
      { id: "std_12yr_699", term: 144, termLabel: "12 Year", apr: 6.99, paymentFactor: 0.01038, dealerFee: 15.75 },
      { id: "std_12yr_799", term: 144, termLabel: "12 Year", apr: 7.99, paymentFactor: 0.01094, dealerFee: 12.75 },
      { id: "std_12yr_899", term: 144, termLabel: "12 Year", apr: 8.99, paymentFactor: 0.01150, dealerFee: 9.75 },
      { id: "std_12yr_999", term: 144, termLabel: "12 Year", apr: 9.99, paymentFactor: 0.01209, dealerFee: 6.75 },
      { id: "std_12yr_1099", term: 144, termLabel: "12 Year", apr: 10.99, paymentFactor: 0.01269, dealerFee: 3.75 },
      { id: "std_12yr_1199", term: 144, termLabel: "12 Year", apr: 11.99, paymentFactor: 0.01330, dealerFee: 2.50 },
      { id: "std_12yr_1299", term: 144, termLabel: "12 Year", apr: 12.99, paymentFactor: 0.01393, dealerFee: 0.00 },
      // 15-Year Plans
      { id: "std_15yr_699", term: 180, termLabel: "15 Year", apr: 6.99, paymentFactor: 0.00906, dealerFee: 16.75 },
      { id: "std_15yr_799", term: 180, termLabel: "15 Year", apr: 7.99, paymentFactor: 0.00964, dealerFee: 13.25 },
      { id: "std_15yr_899", term: 180, termLabel: "15 Year", apr: 8.99, paymentFactor: 0.01024, dealerFee: 10.25 },
      { id: "std_15yr_999", term: 180, termLabel: "15 Year", apr: 9.99, paymentFactor: 0.01085, dealerFee: 7.25 },
      { id: "std_15yr_1099", term: 180, termLabel: "15 Year", apr: 10.99, paymentFactor: 0.01149, dealerFee: 3.75 },
      { id: "std_15yr_1199", term: 180, termLabel: "15 Year", apr: 11.99, paymentFactor: 0.01214, dealerFee: 2.50 },
      { id: "std_15yr_1299", term: 180, termLabel: "15 Year", apr: 12.99, paymentFactor: 0.01280, dealerFee: 0.00 },
    ]
  },
  promo: {
    category: "No Interest Promo",
    description: "0% interest if paid in full during promotional period",
    plans: [
      { id: "promo_6mo", term: 120, termLabel: "6-Month Promo / 10 Year", apr: 15.49, paymentFactor: 0.01644, dealerFee: 5.00, promoMonths: 6, promoType: "no_interest" },
      { id: "promo_12mo", term: 120, termLabel: "12-Month Promo / 10 Year", apr: 15.49, paymentFactor: 0.01609, dealerFee: 5.50, promoMonths: 12, promoType: "no_interest" },
    ]
  },
  deferred: {
    category: "No Payment / No Interest",
    description: "No payments and no interest during intro period",
    plans: [
      { id: "defer_3mo_999", term: 120, termLabel: "3-Month Intro / 10 Year", apr: 9.99, paymentFactor: 0.01354, dealerFee: 6.50, promoMonths: 3, promoType: "deferred" },
      { id: "defer_3mo_1149", term: 120, termLabel: "3-Month Intro / 10 Year", apr: 11.49, paymentFactor: 0.01446, dealerFee: 4.50, promoMonths: 3, promoType: "deferred" },
      { id: "defer_3mo_1549", term: 120, termLabel: "3-Month Intro / 10 Year", apr: 15.49, paymentFactor: 0.01707, dealerFee: 3.00, promoMonths: 3, promoType: "deferred" },
      { id: "defer_6mo_999", term: 120, termLabel: "6-Month Intro / 10 Year", apr: 9.99, paymentFactor: 0.01387, dealerFee: 9.25, promoMonths: 6, promoType: "deferred", popular: true },
      { id: "defer_6mo_1149", term: 120, termLabel: "6-Month Intro / 10 Year", apr: 11.49, paymentFactor: 0.01486, dealerFee: 8.25, promoMonths: 6, promoType: "deferred" },
      { id: "defer_6mo_1549", term: 120, termLabel: "6-Month Intro / 10 Year", apr: 15.49, paymentFactor: 0.01771, dealerFee: 6.50, promoMonths: 6, promoType: "deferred" },
      { id: "defer_12mo_999", term: 120, termLabel: "12-Month Intro / 10 Year", apr: 9.99, paymentFactor: 0.01453, dealerFee: 11.25, promoMonths: 12, promoType: "deferred" },
      { id: "defer_12mo_1149", term: 120, termLabel: "12-Month Intro / 10 Year", apr: 11.49, paymentFactor: 0.01567, dealerFee: 10.25, promoMonths: 12, promoType: "deferred" },
      { id: "defer_12mo_1549", term: 120, termLabel: "12-Month Intro / 10 Year", apr: 15.49, paymentFactor: 0.01898, dealerFee: 8.00, promoMonths: 12, promoType: "deferred" },
    ]
  },
  equalPay: {
    category: "Equal Pay (0% APR)",
    description: "True 0% interest - same as cash",
    plans: [
      { id: "equal_2yr", term: 24, termLabel: "2 Year", apr: 0.00, paymentFactor: 0.04348, dealerFee: 14.75 },
      { id: "equal_3yr", term: 36, termLabel: "3 Year", apr: 0.00, paymentFactor: 0.02857, dealerFee: 18.75 },
      { id: "equal_4yr", term: 48, termLabel: "4 Year", apr: 0.00, paymentFactor: 0.02128, dealerFee: 22.75 },
      { id: "equal_5yr", term: 60, termLabel: "5 Year", apr: 0.00, paymentFactor: 0.01695, dealerFee: 25.75, popular: true },
      { id: "equal_6yr", term: 72, termLabel: "6 Year", apr: 0.00, paymentFactor: 0.01408, dealerFee: 28.75 },
    ]
  }
};

// Get all plans as a flat array for easier selection
const getAllPlans = () => {
  const allPlans = [];
  Object.entries(FINANCING_PLANS).forEach(([categoryKey, category]) => {
    category.plans.forEach(plan => {
      allPlans.push({
        ...plan,
        categoryKey,
        categoryName: category.category,
        categoryDescription: category.description
      });
    });
  });
  return allPlans;
};

// Plan Card Component
const PlanCard = ({ plan, isSelected, onToggle, projectTotal, downPayment, disabled, showDealerFee = false }) => {
  const financeAmount = projectTotal - downPayment;
  const monthlyPayment = financeAmount * plan.paymentFactor;
  const totalPayment = monthlyPayment * plan.term;
  const totalInterest = totalPayment - financeAmount;
  const dealerFeeAmount = (plan.dealerFee / 100) * financeAmount;

  const getPromoLabel = () => {
    if (plan.promoType === "no_interest") {
      return `${plan.promoMonths}mo 0%`;
    }
    if (plan.promoType === "deferred") {
      return `${plan.promoMonths}mo Defer`;
    }
    if (plan.apr === 0) {
      return "0% APR";
    }
    return null;
  };

  const promoLabel = getPromoLabel();

  return (
    <motion.div
      whileHover={{ scale: disabled ? 1 : 1.02 }}
      whileTap={{ scale: disabled ? 1 : 0.98 }}
      onClick={() => !disabled && onToggle(plan)}
      className={`relative p-4 rounded-xl border-2 cursor-pointer transition-all overflow-visible ${
        isSelected
          ? "border-purple-500 bg-purple-500/10"
          : disabled
          ? "border-zinc-800 bg-zinc-900/50 opacity-50 cursor-not-allowed"
          : "border-zinc-700 bg-zinc-900/50 hover:border-zinc-600"
      }`}
      data-testid={`plan-card-${plan.id}`}
    >
      {/* Selection Indicator */}
      <div className={`absolute top-3 right-3 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
        isSelected ? "border-purple-500 bg-purple-500" : "border-zinc-600"
      }`}>
        {isSelected && <Check className="w-4 h-4 text-white" />}
      </div>

      {/* Badges Container - positioned inside card with proper spacing */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {/* Popular Badge */}
        {plan.popular && (
          <span className="px-2 py-0.5 bg-gradient-to-r from-purple-500 to-indigo-500 text-white text-xs font-bold rounded-full">
            POPULAR
          </span>
        )}
        
        {/* Promo Badge */}
        {promoLabel && (
          <span className="px-2 py-0.5 bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs font-bold rounded-full whitespace-nowrap">
            {promoLabel}
          </span>
        )}
      </div>

      {/* Plan Details */}
      <div className="pr-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-lg font-bold text-white">{plan.termLabel}</span>
          <span className="text-sm text-zinc-400">@ {plan.apr}% APR</span>
        </div>

        {/* Monthly Payment Highlight - Changed to purple */}
        <div className="flex items-baseline gap-1 mb-3">
          <span className="text-3xl font-bold text-purple-400">${monthlyPayment.toFixed(0)}</span>
          <span className="text-sm text-zinc-400">/month</span>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <span className="text-zinc-500">Finance Amount</span>
            <p className="text-white font-medium">${financeAmount.toLocaleString()}</p>
          </div>
          <div>
            <span className="text-zinc-500">Total Interest</span>
            <p className={plan.apr === 0 ? "text-green-400 font-medium" : "text-white font-medium"}>
              {plan.apr === 0 ? "$0" : `$${totalInterest.toFixed(0)}`}
            </p>
          </div>
          <div>
            <span className="text-zinc-500">Total Payments</span>
            <p className="text-white font-medium">${totalPayment.toFixed(0)}</p>
          </div>
          <div>
            <span className="text-zinc-500"># Payments</span>
            <p className="text-white font-medium">{plan.term}</p>
          </div>
        </div>

        {/* Dealer Fee - For Salesmen */}
        {showDealerFee && plan.dealerFee > 0 && (
          <div className="mt-3 pt-3 border-t border-zinc-700/50">
            <div className="flex items-center justify-between">
              <span className="text-xs text-amber-400 flex items-center gap-1">
                <Percent className="w-3 h-3" />
                Dealer Fee
              </span>
              <div className="text-right">
                <span className="text-amber-400 font-bold text-sm">{plan.dealerFee}%</span>
                <span className="text-amber-400/70 text-xs ml-1">(${dealerFeeAmount.toLocaleString(undefined, {maximumFractionDigits: 0})})</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// Plan Explanation Component for Homeowner View
const PlanExplanation = ({ plan, projectTotal, downPayment }) => {
  const financeAmount = projectTotal - downPayment;
  const monthlyPayment = financeAmount * plan.paymentFactor;
  const totalPayment = monthlyPayment * plan.term;
  const totalInterest = totalPayment - financeAmount;

  const getExplanation = () => {
    if (plan.apr === 0) {
      return (
        <>
          <p className="text-zinc-300 mb-3">
            This is a <span className="text-green-400 font-semibold">true 0% interest</span> option. 
            You'll pay exactly what you finance with no additional interest charges.
          </p>
          <p className="text-zinc-400 text-sm">
            Your ${financeAmount.toLocaleString()} will be divided into {plan.term} equal payments of ${monthlyPayment.toFixed(2)}.
          </p>
        </>
      );
    }

    if (plan.promoType === "no_interest") {
      return (
        <>
          <p className="text-zinc-300 mb-3">
            Pay <span className="text-green-400 font-semibold">0% interest</span> if you pay off the full balance within {plan.promoMonths} months.
          </p>
          <p className="text-zinc-400 text-sm">
            After the promotional period, a {plan.apr}% APR applies to any remaining balance.
            Monthly payment during promo: ${(financeAmount / plan.promoMonths).toFixed(2)}
          </p>
        </>
      );
    }

    if (plan.promoType === "deferred") {
      return (
        <>
          <p className="text-zinc-300 mb-3">
            <span className="text-green-400 font-semibold">No payments for {plan.promoMonths} months!</span> 
            {" "}Interest is also deferred during this period.
          </p>
          <p className="text-zinc-400 text-sm">
            After {plan.promoMonths} months, regular payments of ${monthlyPayment.toFixed(2)}/month begin at {plan.apr}% APR.
            If paid in full during intro period, no interest is charged.
          </p>
        </>
      );
    }

    return (
      <>
        <p className="text-zinc-300 mb-3">
          Fixed monthly payments of <span className="text-firestone-orange font-semibold">${monthlyPayment.toFixed(2)}</span> over {plan.term} months.
        </p>
        <p className="text-zinc-400 text-sm">
          At {plan.apr}% APR, you'll pay ${totalInterest.toFixed(2)} in interest over the life of the loan.
          Total amount paid: ${totalPayment.toFixed(2)}
        </p>
      </>
    );
  };

  return (
    <div className="bg-zinc-800/50 rounded-xl p-4 border border-zinc-700">
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
          plan.apr === 0 ? "bg-green-500/20" : plan.promoType ? "bg-blue-500/20" : "bg-firestone-orange/20"
        }`}>
          {plan.apr === 0 ? (
            <Sparkles className="w-5 h-5 text-green-400" />
          ) : plan.promoType ? (
            <Clock className="w-5 h-5 text-blue-400" />
          ) : (
            <CreditCard className="w-5 h-5 text-firestone-orange" />
          )}
        </div>
        <div>
          <h4 className="font-semibold text-white">{plan.termLabel}</h4>
          <p className="text-xs text-zinc-500">{plan.categoryName}</p>
        </div>
      </div>
      {getExplanation()}
    </div>
  );
};

// Main Financing Calculator Component
const FinancingCalculator = ({ 
  projectTotal = 15000, 
  selectedPlans = [], 
  onPlansChange,
  downPayment = 0,
  onDownPaymentChange,
  maxSelections = 3,
  showHomeownerView = false
}) => {
  const [activeCategory, setActiveCategory] = useState("standard");
  const [termFilter, setTermFilter] = useState("all");
  const [showExplanations, setShowExplanations] = useState(false);
  const [showDealerFees, setShowDealerFees] = useState(true); // Show dealer fees for salesmen by default

  const allPlans = useMemo(() => getAllPlans(), []);

  const filteredPlans = useMemo(() => {
    let plans = FINANCING_PLANS[activeCategory]?.plans || [];
    if (termFilter !== "all") {
      plans = plans.filter(p => p.term === parseInt(termFilter));
    }
    return plans;
  }, [activeCategory, termFilter]);

  const handleTogglePlan = (plan) => {
    const isSelected = selectedPlans.some(p => p.id === plan.id);
    if (isSelected) {
      onPlansChange(selectedPlans.filter(p => p.id !== plan.id));
    } else if (selectedPlans.length < maxSelections) {
      const fullPlan = {
        ...plan,
        categoryKey: activeCategory,
        categoryName: FINANCING_PLANS[activeCategory].category
      };
      onPlansChange([...selectedPlans, fullPlan]);
    }
  };

  const financeAmount = projectTotal - downPayment;

  // Get unique terms for filter
  const availableTerms = useMemo(() => {
    const terms = [...new Set(FINANCING_PLANS[activeCategory]?.plans.map(p => p.term) || [])];
    return terms.sort((a, b) => a - b);
  }, [activeCategory]);

  return (
    <div className="space-y-6" data-testid="financing-calculator">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
            <Calculator className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Financing Options</h3>
            <p className="text-sm text-zinc-500">Select up to {maxSelections} options to present</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {/* Dealer Fee Toggle */}
          <button
            onClick={() => setShowDealerFees(!showDealerFees)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
              showDealerFees 
                ? "bg-amber-500/20 text-amber-400 border border-amber-500/30" 
                : "bg-zinc-800 text-zinc-500 border border-zinc-700"
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            Dealer Fees
          </button>
          <div className="text-right">
            <p className="text-sm text-zinc-500">Selected</p>
            <p className="text-xl font-bold text-purple-400">{selectedPlans.length}/{maxSelections}</p>
          </div>
        </div>
      </div>

      {/* Down Payment Calculator */}
      <div className="bg-zinc-900/60 rounded-xl border border-zinc-800 p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-purple-400" />
            <span className="font-medium text-white">Payment Calculator</span>
          </div>
          <div className="text-right">
            <p className="text-xs text-zinc-500">Project Total</p>
            <p className="text-lg font-bold text-white">${projectTotal.toLocaleString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Down Payment</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500">$</span>
              <input
                type="number"
                value={downPayment}
                onChange={(e) => onDownPaymentChange(Math.max(0, Math.min(projectTotal, parseFloat(e.target.value) || 0)))}
                className="w-full pl-8 pr-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:border-purple-500 focus:outline-none"
                placeholder="0"
                data-testid="down-payment-input"
              />
            </div>
            <div className="flex gap-2 mt-2">
              {[0, 10, 20, 50].map(pct => (
                <button
                  key={pct}
                  onClick={() => onDownPaymentChange(projectTotal * (pct / 100))}
                  className="px-2 py-1 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded transition-colors"
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Amount to Finance</label>
            <div className="px-4 py-2.5 bg-zinc-800/50 border border-zinc-700 rounded-lg">
              <p className="text-2xl font-bold text-green-400">${financeAmount.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(FINANCING_PLANS).map(([key, cat]) => (
          <button
            key={key}
            onClick={() => { setActiveCategory(key); setTermFilter("all"); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeCategory === key
                ? "bg-purple-500 text-white"
                : "bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700"
            }`}
            data-testid={`category-tab-${key}`}
          >
            {cat.category}
          </button>
        ))}
      </div>

      {/* Category Description */}
      <div className="flex items-center gap-2 px-4 py-2 bg-zinc-800/50 rounded-lg">
        <Info className="w-4 h-4 text-zinc-500 flex-shrink-0" />
        <p className="text-sm text-zinc-400">{FINANCING_PLANS[activeCategory]?.description}</p>
      </div>

      {/* Term Filter */}
      {activeCategory === "standard" && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-zinc-500">Filter by term:</span>
          <button
            onClick={() => setTermFilter("all")}
            className={`px-3 py-1 rounded-full text-sm transition-all ${
              termFilter === "all" ? "bg-zinc-700 text-white" : "bg-zinc-800/50 text-zinc-500 hover:text-white"
            }`}
          >
            All
          </button>
          {availableTerms.map(term => (
            <button
              key={term}
              onClick={() => setTermFilter(term.toString())}
              className={`px-3 py-1 rounded-full text-sm transition-all ${
                termFilter === term.toString() ? "bg-zinc-700 text-white" : "bg-zinc-800/50 text-zinc-500 hover:text-white"
              }`}
            >
              {term / 12} Year
            </button>
          ))}
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[400px] overflow-y-auto pr-2">
        {filteredPlans.map(plan => (
          <PlanCard
            key={plan.id}
            plan={plan}
            isSelected={selectedPlans.some(p => p.id === plan.id)}
            onToggle={handleTogglePlan}
            projectTotal={projectTotal}
            downPayment={downPayment}
            disabled={!selectedPlans.some(p => p.id === plan.id) && selectedPlans.length >= maxSelections}
            showDealerFee={showDealerFees}
          />
        ))}
      </div>

      {/* Selected Plans Summary */}
      {selectedPlans.length > 0 && (
        <div className="bg-zinc-900/60 rounded-xl border border-purple-500/30 p-4">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-semibold text-white flex items-center gap-2">
              <Check className="w-5 h-5 text-purple-400" />
              Selected Options ({selectedPlans.length})
            </h4>
            <button
              onClick={() => setShowExplanations(!showExplanations)}
              className="text-sm text-purple-400 hover:text-purple-300 flex items-center gap-1"
            >
              {showExplanations ? "Hide" : "Show"} Explanations
              {showExplanations ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          <div className="space-y-3">
            {selectedPlans.map((plan, idx) => (
              <div key={plan.id}>
                <div className="flex items-center justify-between p-3 bg-zinc-800/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-purple-500/20 text-purple-400 text-sm font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-medium text-white">{plan.termLabel} @ {plan.apr}% APR</p>
                      <p className="text-xs text-zinc-500">{plan.categoryName}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-purple-400">
                      ${(financeAmount * plan.paymentFactor).toFixed(0)}/mo
                    </p>
                    <button
                      onClick={() => handleTogglePlan(plan)}
                      className="text-xs text-zinc-400 hover:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                
                <AnimatePresence>
                  {showExplanations && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2">
                        <PlanExplanation 
                          plan={plan} 
                          projectTotal={projectTotal} 
                          downPayment={downPayment} 
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
        <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-amber-200/80">
          Rates shown assume payment via Autopay. Without Autopay, rates increase by 0.50%. 
          Interest is only waived for promotional loans if paid in full during the promo period.
          Loan amounts: $1,000 min - $55,000 max. Some state restrictions apply.
          <span className="block mt-1 text-zinc-500">Powered by GoodLeap</span>
        </p>
      </div>
    </div>
  );
};

export default FinancingCalculator;
