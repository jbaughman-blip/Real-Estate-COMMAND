import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  Share2, Copy, Check, Filter, Instagram, Facebook,
  Twitter, Hash, ChevronDown
} from "lucide-react";
import { toast } from "sonner";

const SocialPostsPage = ({ API }) => {
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState("all");
  const [copiedId, setCopiedId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [postsRes, categoriesRes] = await Promise.all([
          axios.get(`${API}/social-posts`),
          axios.get(`${API}/social-posts/categories`),
        ]);
        setPosts(postsRes.data);
        setCategories(categoriesRes.data);
      } catch (e) {
        console.error("Error fetching posts:", e);
      }
      setIsLoading(false);
    };
    fetchData();
  }, [API]);

  const copyToClipboard = async (post) => {
    try {
      await navigator.clipboard.writeText(post.content);
      setCopiedId(post.id);
      toast.success("Post copied to clipboard!");
      setTimeout(() => setCopiedId(null), 2000);
    } catch (e) {
      toast.error("Failed to copy");
    }
  };

  const filteredPosts = activeCategory === "all"
    ? posts
    : posts.filter((p) => p.category === activeCategory);

  const getCategoryIcon = (category) => {
    switch (category) {
      case "Storm Response": return "⛈️";
      case "Before & After": return "✨";
      case "Product Highlight": return "🏆";
      case "Team": return "💪";
      case "Education": return "📋";
      case "Seasonal": return "🌸";
      case "Referral": return "🎁";
      case "Completed Work": return "🔨";
      default: return "📱";
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="social-posts-page">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
          <Share2 className="w-8 h-8 text-firestone-orange" />
          Social Media Posts
        </h1>
        <p className="text-zinc-500 text-sm mt-1">Pre-written posts ready to copy and share</p>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
        <button
          onClick={() => setActiveCategory("all")}
          className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
            activeCategory === "all"
              ? "bg-firestone-orange/20 text-firestone-orange"
              : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
          }`}
        >
          All Posts
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeCategory === cat
                ? "bg-firestone-orange/20 text-firestone-orange"
                : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800"
            }`}
          >
            {getCategoryIcon(cat)} {cat}
          </button>
        ))}
      </div>

      {/* Social Platform Buttons */}
      <div className="flex gap-3">
        <a
          href="https://www.instagram.com"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg text-sm font-medium hover:opacity-90"
        >
          <Instagram className="w-4 h-4" />
          Instagram
        </a>
        <a
          href="https://www.facebook.com"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:opacity-90"
        >
          <Facebook className="w-4 h-4" />
          Facebook
        </a>
        <a
          href="https://www.twitter.com"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2 bg-zinc-800 text-white rounded-lg text-sm font-medium hover:bg-zinc-700"
        >
          <Twitter className="w-4 h-4" />
          X/Twitter
        </a>
      </div>

      {/* Posts Grid */}
      <div className="grid md:grid-cols-2 gap-4">
        {filteredPosts.map((post, index) => (
          <motion.div
            key={post.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className="glass-card rounded-xl p-5"
            data-testid={`post-${post.id}`}
          >
            {/* Post Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{getCategoryIcon(post.category)}</span>
                <div>
                  <h3 className="font-heading font-semibold">{post.title}</h3>
                  <span className="text-xs text-firestone-amber">{post.category}</span>
                </div>
              </div>
              <button
                onClick={() => copyToClipboard(post)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  copiedId === post.id
                    ? "bg-green-500/20 text-green-400"
                    : "bg-firestone-orange/10 text-firestone-orange hover:bg-firestone-orange/20"
                }`}
                data-testid={`copy-post-${post.id}`}
              >
                {copiedId === post.id ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy
                  </>
                )}
              </button>
            </div>

            {/* Post Content */}
            <div className="p-4 bg-zinc-900/50 rounded-lg">
              <p className="text-sm text-zinc-300 whitespace-pre-wrap leading-relaxed">
                {post.content}
              </p>
            </div>

            {/* Post Tips */}
            <div className="mt-4 flex items-start gap-2">
              <Hash className="w-4 h-4 text-zinc-500 mt-0.5" />
              <p className="text-xs text-zinc-500">
                Replace [CITY], [COLOR], and other bracketed text with your specific details
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Tips Section */}
      <div className="glass-card rounded-xl p-6">
        <h3 className="font-heading font-semibold mb-4">Social Media Tips</h3>
        <div className="grid md:grid-cols-3 gap-4">
          <div className="p-4 bg-zinc-900/50 rounded-lg">
            <p className="font-medium text-firestone-orange mb-2">Best Times to Post</p>
            <p className="text-sm text-zinc-400">
              Facebook: 9am-12pm weekdays<br />
              Instagram: 11am-1pm, 7-9pm<br />
              Twitter: 8-10am, 12pm
            </p>
          </div>
          <div className="p-4 bg-zinc-900/50 rounded-lg">
            <p className="font-medium text-firestone-orange mb-2">Hashtag Strategy</p>
            <p className="text-sm text-zinc-400">
              Use 5-10 relevant hashtags<br />
              Mix local and industry tags<br />
              #NEOhio #RoofingContractor #StormDamage
            </p>
          </div>
          <div className="p-4 bg-zinc-900/50 rounded-lg">
            <p className="font-medium text-firestone-orange mb-2">Engagement</p>
            <p className="text-sm text-zinc-400">
              Always respond to comments<br />
              Ask questions to encourage replies<br />
              Share customer testimonials
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SocialPostsPage;
