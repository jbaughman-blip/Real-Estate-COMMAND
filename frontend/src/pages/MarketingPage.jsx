import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Share2, Copy, Check, ChevronDown, Link2, Unlink,
  Lightbulb, Clock, Camera, Hash, MessageCircle, Calendar, Image,
  CloudRain, Star, Users, BookOpen, Briefcase, Sun, Snowflake, Leaf,
  Wand2, Sparkles, Upload, Folder, Trash2, Download, Archive, ImageIcon
} from "lucide-react";
import { toast } from "sonner";
import MarketingImageGenerator from "../components/MarketingImageGenerator";
import BrandAssetsManager from "../components/BrandAssetsManager";

// ==================== PLATFORM ICONS (SVG) ====================
const FacebookIcon = ({ className = "w-5 h-5" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
  </svg>
);

const InstagramIcon = ({ className = "w-5 h-5" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
  </svg>
);

const LinkedInIcon = ({ className = "w-5 h-5" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
);

// ==================== MARKETING VISUALS DATA ====================
const marketingVisuals = [
  {
    category: "Before/After Projects",
    icon: Camera,
    items: [
      {
        id: "transformation",
        title: "Roof Transformation",
        image: null,
        platforms: ["facebook", "instagram"],
        caption: `🏠 TRANSFORMATION TUESDAY 🏠

Swipe to see this incredible roof transformation! ➡️

This [CITY] homeowner went from a worn, damaged roof to a stunning new [SHINGLE_TYPE] roof in [SHINGLE_COLOR].

✅ Problem: [OLD_ROOF_ISSUE]
✅ Solution: Complete tear-off & new [WARRANTY_TYPE] system
✅ Time: Completed in just [DAYS] days!

Ready to transform YOUR home? 
📞 Call us: [PHONE]

#RoofingTransformation #BeforeAndAfter #NewRoof #[CITY]Roofing #FirestoneRoofing`
      }
    ]
  },
  {
    category: "Storm Damage Awareness",
    icon: CloudRain,
    items: [
      {
        id: "storm-alert",
        title: "Storm Damage Alert",
        image: null,
        platforms: ["facebook", "instagram", "linkedin"],
        caption: `⚠️ STORM DAMAGE ALERT - [CITY] AREA ⚠️

After last night's storm, we're offering FREE damage inspections for affected homeowners.

Signs to look for:
🔍 Missing or lifted shingles
🔍 Granules in gutters
🔍 Dents on vents or flashing
🔍 Water stains on ceilings

Don't wait! Hidden damage leads to costly repairs.

📱 We work directly with your insurance company!
📞 Call now: [PHONE]

#StormDamage #[CITY]Storm #RoofInspection #InsuranceClaims #FirestoneRoofing`
      }
    ]
  },
  {
    category: "Seasonal Promotions",
    icon: Sun,
    items: [
      {
        id: "spring-inspection",
        title: "Spring Inspection Special",
        image: null,
        platforms: ["facebook", "instagram"],
        caption: `🌷 SPRING ROOF INSPECTION SPECIAL 🌷

Winter was tough on roofs! Schedule your FREE spring inspection today.

✅ Check for winter damage
✅ Clear debris from gutters  
✅ Inspect for moss/algae growth
✅ Detailed photo report included

Limited appointments available - book now!

📞 [PHONE]

#SpringCleaning #RoofMaintenance #[CITY]Homes #FirestoneRoofing`
      },
      {
        id: "winter-prep",
        title: "Winter Prep Campaign",
        image: null,
        platforms: ["facebook", "linkedin"],
        caption: `❄️ IS YOUR ROOF WINTER READY? ❄️

Before the cold hits, make sure your roof is prepared:

🏠 Schedule a professional inspection
🏠 Clear all debris and leaves
🏠 Check and clean gutters
🏠 Ensure proper attic ventilation
🏠 Look for damaged shingles

A small issue now = BIG problem in winter.

📞 Free inspections: [PHONE]

#WinterPrep #RoofMaintenance #[CITY]Winter #FirestoneRoofing`
      }
    ]
  },
  {
    category: "Customer Testimonials",
    icon: Star,
    items: [
      {
        id: "testimonial",
        title: "5-Star Review Card",
        image: null,
        platforms: ["facebook", "instagram"],
        caption: `⭐⭐⭐⭐⭐

"[CUSTOMER_QUOTE]"
- [CUSTOMER_NAME], [CITY]

We're so grateful for customers like [FIRST_NAME]! 🧡

Their [PROJECT_TYPE] project turned out beautifully, and we loved being part of protecting their home.

Thank you for trusting Firestone Roofing!

Ready to be our next success story?
📞 [PHONE]

#CustomerLove #FiveStarReview #[CITY]Roofing #FirestoneRoofing`
      }
    ]
  },
  {
    category: "Educational Content",
    icon: BookOpen,
    items: [
      {
        id: "roof-anatomy",
        title: "Roof Anatomy Infographic",
        image: null,
        platforms: ["facebook", "instagram", "linkedin"],
        caption: `🎓 KNOW YOUR ROOF 🎓

Ever wonder what's under your shingles? Here's a breakdown of a properly installed roofing system:

1️⃣ Shingles - Your first line of defense
2️⃣ Underlayment - Water barrier protection
3️⃣ Decking - The structural foundation
4️⃣ Rafters - Support structure

Each layer plays a crucial role in protecting your home.

Questions about YOUR roof? We're happy to help!

📞 [PHONE]

#RoofingEducation #HomeOwnerTips #[CITY]Roofing #FirestoneRoofing`
      },
      {
        id: "insurance-process",
        title: "Insurance Claim Process",
        image: null,
        platforms: ["facebook", "linkedin"],
        caption: `📋 INSURANCE CLAIM PROCESS - SIMPLIFIED 📋

Filing a roof claim? Here's what to expect:

STEP 1: Document the damage (photos/videos)
STEP 2: Contact your insurance company
STEP 3: Schedule professional inspection
STEP 4: File your claim with documentation
STEP 5: Repair and restoration

We handle insurance claims DAILY and guide you through every step.

📞 Free consultation: [PHONE]

#InsuranceClaims #RoofDamage #[CITY]Homeowners #FirestoneRoofing`
      }
    ]
  },
  {
    category: "Hiring & Recruitment",
    icon: Briefcase,
    items: [
      {
        id: "now-hiring",
        title: "Now Hiring Graphic",
        image: null,
        platforms: ["facebook", "linkedin"],
        caption: `🔨 WE'RE HIRING! 🔨

Firestone Roofing is growing and we need great people!

Open Positions:
• [POSITION_1]
• [POSITION_2]

What we offer:
✅ Competitive pay
✅ Benefits package
✅ Year-round work
✅ Growth opportunities
✅ Great team culture

Know someone who'd be a great fit? Tag them below!

📧 Apply: [EMAIL]
📞 Call: [PHONE]

#NowHiring #[CITY]Jobs #RoofingCareers #FirestoneRoofing`
      }
    ]
  }
];

// ==================== ACCOUNT LINKING DATA ====================
const socialAccounts = [
  {
    id: "facebook",
    name: "Facebook",
    icon: FacebookIcon,
    color: "bg-blue-600",
    description: "Share project updates, before/after photos, and engage with your community"
  },
  {
    id: "instagram",
    name: "Instagram",
    icon: InstagramIcon,
    color: "bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400",
    description: "Showcase stunning roof transformations with visual storytelling"
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    icon: LinkedInIcon,
    color: "bg-blue-700",
    description: "Build professional credibility and connect with commercial clients"
  }
];

// ==================== TIPS DATA ====================
const marketingTips = [
  {
    id: "best-times",
    icon: Clock,
    title: "Best Times to Post",
    tips: [
      "Facebook: Tuesday-Thursday, 9am-1pm (homeowners on lunch break)",
      "Instagram: Monday & Thursday, 11am-1pm and 7-9pm",
      "LinkedIn: Tuesday-Thursday, 7-8am (professionals checking before work)",
      "Post storm content immediately after weather events",
      "Avoid weekends for B2B content, weekends work for B2C"
    ]
  },
  {
    id: "photos",
    icon: Camera,
    title: "Before/After Photo Tips",
    tips: [
      "Take photos from the SAME angle before and after",
      "Capture shots from the street showing full curb appeal",
      "Include close-ups of damaged vs new materials",
      "Get drone shots if possible - they're gold for engagement",
      "Always get customer permission before posting"
    ]
  },
  {
    id: "hashtags",
    icon: Hash,
    title: "Hashtag Strategy",
    tips: [
      "Use 5-10 hashtags on Instagram, 2-3 on Facebook/LinkedIn",
      "Always include your city: #[City]Roofing #[City]Contractor",
      "Mix popular + niche: #RoofingLife #NewRoof + #GAFMasterElite",
      "Create a branded hashtag: #FirestoneRoofing",
      "Seasonal tags: #StormDamage #WinterRoofing #SpringInspection"
    ]
  },
  {
    id: "reviews",
    icon: MessageCircle,
    title: "Responding to Reviews",
    tips: [
      "Respond to ALL reviews within 24 hours",
      "Thank positive reviewers by name",
      "For negative reviews: apologize, take conversation offline",
      "Never argue publicly - always stay professional",
      "Screenshot great reviews for social media posts"
    ]
  },
  {
    id: "calendar",
    icon: Calendar,
    title: "Content Calendar Ideas",
    tips: [
      "Monday: Motivation/team spotlight",
      "Tuesday: Transformation Tuesday (before/after)",
      "Wednesday: Educational tip or how-to",
      "Thursday: Testimonial/review highlight",
      "Friday: Fun/behind-the-scenes content"
    ]
  }
];

// ==================== COMPONENTS ====================

// Account Card
const AccountCard = ({ account }) => {
  const [isConnected, setIsConnected] = useState(false);
  const Icon = account.icon;

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 ${account.color} rounded-xl flex items-center justify-center text-white`}>
            <Icon />
          </div>
          <div>
            <h3 className="font-medium">{account.name}</h3>
            <p className="text-xs text-zinc-500 max-w-[180px]">{account.description}</p>
          </div>
        </div>
        <button
          onClick={() => {
            setIsConnected(!isConnected);
            toast.success(isConnected ? `${account.name} disconnected` : `${account.name} connected!`);
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
            isConnected
              ? "bg-zinc-800 text-zinc-400 hover:bg-red-500/20 hover:text-red-400"
              : "bg-firestone-orange hover:bg-firestone-amber text-white"
          }`}
          data-testid={`connect-${account.id}`}
        >
          {isConnected ? <><Unlink className="w-4 h-4" />Disconnect</> : <><Link2 className="w-4 h-4" />Connect</>}
        </button>
      </div>
      {isConnected && (
        <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center gap-2 text-xs text-green-400">
          <Check className="w-4 h-4" />
          Connected as @firestone_roofing
        </div>
      )}
    </div>
  );
};

// Tip Card
const TipCard = ({ tip }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const Icon = tip.icon;

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between hover:bg-zinc-800/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-yellow-500/20 flex items-center justify-center">
            <Icon className="w-5 h-5 text-yellow-500" />
          </div>
          <h3 className="font-medium text-sm">{tip.title}</h3>
        </div>
        <ChevronDown className={`w-5 h-5 text-zinc-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <ul className="px-4 pb-4 space-y-2">
              {tip.tips.map((t, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-zinc-400">
                  <span className="text-yellow-500 mt-0.5">•</span>
                  {t}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Visual Item Card - Styled like a social media post
const VisualCard = ({ item }) => {
  const [copiedCaption, setCopiedCaption] = useState(false);

  const handleCopyCaption = () => {
    navigator.clipboard.writeText(item.caption);
    setCopiedCaption(true);
    toast.success("Caption copied to clipboard!");
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  return (
    <div className="bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800 hover:border-zinc-700 transition-colors">
      {/* Post Header - Like social media */}
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
            <span className="text-white font-bold text-sm">FR</span>
          </div>
          <div>
            <p className="font-medium text-sm">Firestone Roofing</p>
            <p className="text-xs text-zinc-500">@firestoneroofing</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {item.platforms.includes("facebook") && (
            <div className="w-7 h-7 rounded-lg bg-blue-600/20 flex items-center justify-center text-blue-400" title="Facebook">
              <FacebookIcon className="w-4 h-4" />
            </div>
          )}
          {item.platforms.includes("instagram") && (
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center text-pink-400" title="Instagram">
              <InstagramIcon className="w-4 h-4" />
            </div>
          )}
          {item.platforms.includes("linkedin") && (
            <div className="w-7 h-7 rounded-lg bg-blue-700/20 flex items-center justify-center text-blue-300" title="LinkedIn">
              <LinkedInIcon className="w-4 h-4" />
            </div>
          )}
        </div>
      </div>

      {/* Post Title Badge */}
      <div className="px-4 pt-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-firestone-orange/20 text-firestone-orange rounded-full text-xs font-medium">
          <Hash className="w-3 h-3" />
          {item.title}
        </span>
      </div>

      {/* Post Content - The Caption */}
      <div className="p-4">
        <div className="bg-zinc-800/50 rounded-xl p-4 mb-4">
          <pre className="text-sm text-zinc-300 whitespace-pre-wrap font-sans leading-relaxed">
            {item.caption}
          </pre>
        </div>
      </div>

      {/* Post Actions */}
      <div className="px-4 pb-4">
        <button
          onClick={handleCopyCaption}
          className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
            copiedCaption
              ? "bg-green-600 text-white"
              : "bg-firestone-orange hover:bg-firestone-amber text-white"
          }`}
          data-testid={`copy-caption-${item.id}`}
        >
          {copiedCaption ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copiedCaption ? "Copied!" : "Copy Caption"}
        </button>
      </div>
    </div>
  );
};

// Category Section
const CategorySection = ({ category, icon: Icon, items }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between hover:bg-zinc-800/50 transition-colors"
        data-testid={`category-${category.toLowerCase().replace(/[\s\/]+/g, '-')}`}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-firestone-orange/20 flex items-center justify-center">
            <Icon className="w-5 h-5 text-firestone-orange" />
          </div>
          <div className="text-left">
            <h3 className="font-medium">{category}</h3>
            <p className="text-xs text-zinc-500">{items.length} visual{items.length > 1 ? 's' : ''} + caption{items.length > 1 ? 's' : ''}</p>
          </div>
        </div>
        <ChevronDown className={`w-5 h-5 text-zinc-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-4 pt-0 space-y-4">
              {items.map(item => (
                <VisualCard key={item.id} item={item} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ==================== MAIN PAGE ====================
const MarketingPage = ({ API }) => {
  const [activeTab, setActiveTab] = useState("ai-images");

  const tabs = [
    { id: "ai-images", name: "AI Images", icon: Wand2, description: "Generate marketing images with AI" },
    { id: "brand-assets", name: "Brand Assets", icon: Folder, description: "Logos, images, and archived posts" },
    { id: "social", name: "Social Content", icon: Share2, description: "Captions and visuals for social media" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 p-4 lg:p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold">Marketing Hub</h1>
            <p className="text-sm text-zinc-500">AI-powered marketing tools and social content</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-zinc-800 pb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
              activeTab === tab.id
                ? "bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-white border border-purple-500/50"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
            data-testid={`marketing-tab-${tab.id}`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.name}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === "ai-images" && (
          <motion.div
            key="ai-images"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <MarketingImageGenerator API={API} />
          </motion.div>
        )}

        {activeTab === "brand-assets" && (
          <motion.div
            key="brand-assets"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <BrandAssetsManager API={API} />
          </motion.div>
        )}

        {activeTab === "social" && (
          <motion.div
            key="social"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            {/* Account Linking Section */}
            <section className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <Link2 className="w-5 h-5 text-firestone-orange" />
                <h2 className="font-heading text-xl font-bold">Account Linking</h2>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                {socialAccounts.map(account => (
                  <AccountCard key={account.id} account={account} />
                ))}
              </div>
            </section>

            {/* Marketing Visuals Section */}
            <section className="mb-8">
              <div className="flex items-center gap-2 mb-2">
                <Image className="w-5 h-5 text-firestone-orange" />
                <h2 className="font-heading text-xl font-bold">Marketing Visuals & Captions</h2>
              </div>
              <p className="text-sm text-zinc-500 mb-4">
                Download branded graphics and copy paired captions. Replace [PLACEHOLDERS] with your info.
              </p>
              <div className="grid gap-4">
                {marketingVisuals.map(cat => (
                  <CategorySection 
                    key={cat.category} 
                    category={cat.category} 
                    icon={cat.icon} 
                    items={cat.items} 
                  />
                ))}
              </div>
            </section>

            {/* Tips Section */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb className="w-5 h-5 text-yellow-500" />
                <h2 className="font-heading text-xl font-bold">Tips & Best Practices</h2>
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {marketingTips.map(tip => (
                  <TipCard key={tip.id} tip={tip} />
                ))}
              </div>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MarketingPage;
