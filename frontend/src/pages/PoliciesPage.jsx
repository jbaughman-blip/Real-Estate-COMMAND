import { useState } from "react";
import { motion } from "framer-motion";
import { 
  FileText, DollarSign, Users, Shirt, Car, HardHat, 
  Smartphone, ChevronDown, Check, AlertTriangle
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const policies = [
  {
    id: "door-knocking",
    title: "Door Knocking Protocol",
    icon: Users,
    content: {
      intro: "Knocking doors is where legends are made and egos are humbled. Here's how to do it without getting a restraining order.",
      sections: [
        {
          title: "Before You Knock",
          items: [
            "Wear your Firestone gear. If you show up looking like you sell vacuums, you'll be treated like you sell vacuums.",
            "Check the weather app. Knocking in a thunderstorm is dedication. Knocking in a thunderstorm without an umbrella is stupidity.",
            "Have your materials ready. Fumbling through your bag like you lost your keys doesn't scream 'professional roofer.'",
            "Know the local ordinances. Getting arrested for soliciting is a bad look on the leaderboard.",
          ]
        },
        {
          title: "At the Door",
          items: [
            "Stand 3-4 feet back. You're selling roofs, not trying to smell their dinner.",
            "Smile. Not the creepy 'I've been watching your house' smile. The 'I'm about to save you $10K' smile.",
            "Introduce yourself clearly. Mumbling 'I'm Jake from... uh... roofs' won't cut it.",
            "Respect 'No Soliciting' signs. Unless you enjoy awkward confrontations with angry homeowners.",
            "NEVER enter a property without permission. This isn't HGTV. You can't just walk into someone's backyard.",
          ]
        },
        {
          title: "The Golden Rules",
          items: [
            "Work in pairs when possible. It's safer and you have a witness when Mrs. Henderson's chihuahua attacks.",
            "Document EVERYTHING in the CRM. If it's not in the system, it didn't happen.",
            "Follow up within 24 hours. Their memory of you fades faster than their roof warranty.",
            "Leave a door hanger if no answer. It's free advertising that doesn't require social skills.",
          ]
        }
      ]
    }
  },
  {
    id: "customer-standards",
    title: "Customer Standards",
    icon: Users,
    content: {
      intro: "Treat every customer like they're about to refer you to their rich neighbor. Because they might be.",
      sections: [
        {
          title: "Communication (Or How Not to Ghost)",
          items: [
            "Respond to inquiries within 2 hours. Their roof is leaking, not aging like fine wine.",
            "Return calls within 24 hours MAX. If you can text your fantasy football group, you can text a customer.",
            "Keep them updated on timelines. Silence isn't golden—it's a 1-star review waiting to happen.",
            "Be honest about pricing. Surprising them with a bigger bill is a great way to meet their lawyer.",
          ]
        },
        {
          title: "On-Site Behavior",
          items: [
            "Arrive on time. 'Roofer time' is not a thing. That's just called being late.",
            "Don't block their driveway. They need to leave for work; they can't live in their house watching you work.",
            "Clean up daily. Their yard isn't your personal landfill.",
            "Don't use their bathroom unless invited. Find a gas station like a civilized human being.",
          ]
        },
        {
          title: "After the Sale",
          items: [
            "Follow up within 48 hours. Make sure they're happy before they write the review, not after.",
            "Address concerns immediately. A small problem ignored becomes a big problem on Google.",
            "Ask for reviews from happy customers. Unhappy ones will find Google on their own.",
            "Stay in touch for referrals. You're not needy, you're 'relationship-focused.'",
          ]
        }
      ]
    }
  },
  {
    id: "dress-code",
    title: "Dress Code",
    icon: Shirt,
    content: {
      intro: "If you show up without your Firestone polo, you're basically selling doors for the competition. Dress like you close.",
      sections: [
        {
          title: "Required Attire (Non-Negotiable)",
          items: [
            "Firestone Roofing polo or button-down. Your vintage band tee doesn't close deals.",
            "Clean khakis or dark jeans. 'Distressed' jeans don't mean 'has actual holes from 2015.'",
            "Closed-toe shoes. Flip-flops are for beaches, not sales calls.",
            "Company ID badge visible. Looking official is 80% of the battle.",
          ]
        },
        {
          title: "Absolutely Not Allowed",
          items: [
            "Shorts on sales calls. Your knees aren't closing any deals.",
            "Sandals or flip-flops. We roof houses, not surf shops.",
            "Graphic tees with questionable content. 'I'm With Stupid' doesn't instill confidence.",
            "Anything that looks like you just rolled out of bed. You probably did, but they don't need to know.",
          ]
        },
        {
          title: "Job Site Specific",
          items: [
            "Hard hat when on active roofs. Your skull is not as hard as you think.",
            "Safety glasses when cutting. Looking cool won't help if you can't see.",
            "High-vis vest in traffic areas. Getting hit by a car really hurts your commission.",
            "Steel-toe boots recommended. Your toes will thank you when that shingle bundle falls.",
          ]
        }
      ]
    }
  },
  {
    id: "vehicle",
    title: "Vehicle Policy",
    icon: Car,
    content: {
      intro: "Your vehicle is a rolling billboard for Firestone. Make sure it doesn't scream 'I live in my car.'",
      sections: [
        {
          title: "General Rules",
          items: [
            "Company vehicles are for business only. Tinder dates don't count as 'networking.'",
            "Keep it clean inside and out. Your fast food wrapper collection isn't impressing anyone.",
            "Report damage immediately. That 'small scratch' becomes a 'mysterious damage' real fast.",
            "Follow traffic laws. Getting pulled over with a customer in the car is peak awkward.",
          ]
        },
        {
          title: "Maintenance",
          items: [
            "Check oil and tire pressure weekly. Breaking down on the highway isn't 'an adventure.'",
            "Report maintenance needs promptly. Weird noises don't fix themselves.",
            "Keep gas above 1/4 tank. Running out of gas on the way to a close is a special kind of failure.",
            "Document mileage daily. Yes, we actually check. Yes, we've caught people.",
          ]
        },
        {
          title: "Personal Vehicle Use",
          items: [
            "Mileage reimbursement: $0.67/mile. Gas receipts without mileage logs get you nothing.",
            "Must have valid insurance. 'I thought it auto-renewed' isn't a defense.",
            "Keep it presentable. Customers judge. Hard.",
            "Submit mileage reports weekly. Monthly 'catch-up' submissions are sus.",
          ]
        }
      ]
    }
  },
  {
    id: "safety",
    title: "Job Site Safety",
    icon: HardHat,
    content: {
      intro: "No job is worth a trip to the ER. Your mom would agree. So would OSHA.",
      sections: [
        {
          title: "Required PPE (Wear It or Go Home)",
          items: [
            "Hard hat on all active roof sites. Your head contains your brain. Protect it.",
            "Safety harness for anything over 6 feet. You're not Spider-Man. You can't stick to walls.",
            "Safety glasses when cutting. Debris in your eye = game over for the day.",
            "Gloves when handling materials. Splinters are annoying. Tetanus is worse.",
          ]
        },
        {
          title: "Ladder Safety (Seriously)",
          items: [
            "Inspect the ladder before EVERY use. A broken rung discovered mid-climb is a bad time.",
            "Three points of contact. Always. Your one-handed ladder climb isn't impressive, it's stupid.",
            "Secure at top and bottom. Ladders slide. Physics doesn't care about your confidence.",
            "Never exceed weight capacity. The ladder's limit isn't a suggestion.",
          ]
        },
        {
          title: "Emergency Procedures",
          items: [
            "Know where the first aid kit is. Not 'somewhere in the truck.' EXACTLY where.",
            "Report ALL injuries immediately. 'Walking it off' only works in movies.",
            "Keep emergency contacts accessible. Your phone should be charged. Always.",
            "Stop work in severe weather. Lightning doesn't care how close you are to finishing.",
          ]
        }
      ]
    }
  },
  {
    id: "social-media",
    title: "Social Media Policy",
    icon: Smartphone,
    content: {
      intro: "Social media can make us famous or infamous. Let's aim for the first one.",
      sections: [
        {
          title: "Encouraged (Please Do This)",
          items: [
            "Share completed project photos (WITH permission). Free marketing that actually works.",
            "Engage positively with company posts. Liking takes 0.5 seconds. Do it.",
            "Tag @FirestoneRestorations. We promise to like your post back.",
            "Share customer testimonials. Happy customers = happy algorithm.",
          ]
        },
        {
          title: "Absolutely Forbidden (Seriously, Don't)",
          items: [
            "Sharing confidential business info. Our pricing isn't your Twitter content.",
            "Negative comments about competitors. It's not a good look. We're better; let our work show it.",
            "Photos of customers without consent. GDPR exists. Lawsuits exist. Don't.",
            "Political rants from your work account. Your hot takes belong on your personal, private account.",
          ]
        },
        {
          title: "Guidelines (Use Common Sense)",
          items: [
            "When in doubt, don't post. Ask Joey first. He's seen things.",
            "Report negative company mentions. We can fix problems we know about.",
            "Direct complaints to management. Don't engage trolls. That's what Joey is for.",
            "Remember: screenshots are forever. The internet never forgets your 2AM tweets.",
          ]
        }
      ]
    }
  },
  {
    id: "tools-equipment",
    title: "Tools & Equipment",
    icon: HardHat,
    content: {
      intro: "Take care of your tools and they'll take care of you. Lose them and you're buying replacements.",
      sections: [
        {
          title: "Company Tools",
          items: [
            "Sign out everything you take. The tool fairy doesn't exist.",
            "Return tools in the same condition. 'Normal wear' doesn't mean 'obviously abused.'",
            "Report broken equipment immediately. Using broken tools is how you break yourself.",
            "Don't 'borrow' tools for personal projects. We notice. We always notice.",
          ]
        },
        {
          title: "Your Responsibility",
          items: [
            "You break it, you explain it. Accidents happen; lying about them doesn't.",
            "Lost tools come out of your check. Motivation to keep track of things.",
            "Keep your kit organized. Fishing through a disaster bag wastes everyone's time.",
            "Label your personal tools. The 'that's mine' argument gets old fast.",
          ]
        },
        {
          title: "Job Site Rules",
          items: [
            "Clean tools daily. Dirty tools are dull tools.",
            "Store properly at end of day. Rain + tools = rust + sadness.",
            "Count everything before leaving. That one nail gun isn't going to walk home.",
            "Never leave tools on the roof. They become projectiles in the next storm.",
          ]
        }
      ]
    }
  },
];

const PoliciesPage = () => {
  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="policies-page">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
          <FileText className="w-8 h-8 text-firestone-orange" />
          Company Policies
        </h1>
        <p className="text-zinc-500 text-sm mt-2">
          The stuff you need to know. Actually read it this time.
        </p>
      </div>

      {/* Warning Banner */}
      <div className="flex items-center gap-3 p-4 bg-firestone-orange/10 border border-firestone-orange/30 rounded-xl">
        <AlertTriangle className="w-5 h-5 text-firestone-orange flex-shrink-0" />
        <p className="text-sm text-zinc-300">
          <span className="font-semibold text-firestone-orange">Pro tip:</span> "I didn't know" isn't an excuse when you've had access to these policies since day one. Read them. Know them. Live them.
        </p>
      </div>

      {/* Policies Accordion */}
      <Accordion type="single" collapsible className="space-y-3">
        {policies.map((policy, index) => (
          <motion.div
            key={policy.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <AccordionItem 
              value={policy.id}
              className="glass-card rounded-xl border-0 overflow-hidden"
              data-testid={`policy-${policy.id}`}
            >
              <AccordionTrigger className="px-5 py-4 hover:no-underline hover:bg-zinc-800/30 transition-colors [&[data-state=open]]:bg-zinc-800/30">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-firestone-orange/10 flex items-center justify-center">
                    <policy.icon className="w-5 h-5 text-firestone-orange" />
                  </div>
                  <span className="font-heading font-semibold text-lg text-left">
                    {policy.title}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-5 pb-5">
                <div className="pt-4 border-t border-zinc-800/50">
                  <p className="text-zinc-400 mb-6 italic">{policy.content.intro}</p>
                  
                  <div className="space-y-6">
                    {policy.content.sections.map((section, sIndex) => (
                      <div key={sIndex}>
                        <h4 className="font-heading font-semibold text-firestone-amber mb-3">
                          {section.title}
                        </h4>
                        <ul className="space-y-2">
                          {section.items.map((item, iIndex) => (
                            <li 
                              key={iIndex}
                              className="flex items-start gap-3 text-sm text-zinc-300"
                            >
                              <Check className="w-4 h-4 text-firestone-orange mt-0.5 flex-shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </motion.div>
        ))}
      </Accordion>

      {/* Footer Note */}
      <div className="text-center py-6 border-t border-zinc-800/50">
        <p className="text-zinc-500 text-sm">
          Questions? Ask Joey. Complaints? Also Joey. He loves both equally. 🙄
        </p>
      </div>
    </div>
  );
};

export default PoliciesPage;
