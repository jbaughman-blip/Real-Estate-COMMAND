import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  User, Mail, Phone, Briefcase, FileText, Camera, Save,
  Loader2, CheckCircle, Calendar, Link2, Edit2
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const MyProfilePage = ({ currentUser, onUserUpdate }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({
    title: "",
    email: "",
    phone: "",
    about: "",
    photo_url: "",
    calendar_link: ""
  });
  const fileInputRef = useRef(null);

  // Load current profile
  useEffect(() => {
    const fetchProfile = async () => {
      if (!currentUser?.id) return;
      try {
        const res = await axios.get(`${API}/reps/${currentUser.id}`);
        setProfile({
          title: res.data.title || "",
          email: res.data.email || "",
          phone: res.data.phone || "",
          about: res.data.about || "",
          photo_url: res.data.photo_url || "",
          calendar_link: res.data.calendar_link || ""
        });
      } catch (err) {
        console.error("Failed to load profile:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [currentUser?.id]);

  // Save profile
  const handleSave = async () => {
    if (!currentUser?.id) return;
    setSaving(true);
    try {
      const res = await axios.put(`${API}/reps/${currentUser.id}/profile`, profile);
      toast.success("Profile saved!");
      if (onUserUpdate && res.data.rep) {
        onUserUpdate(res.data.rep);
      }
    } catch (err) {
      toast.error("Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  // Handle photo upload
  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type and size
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target.result;
      setProfile(prev => ({ ...prev, photo_url: base64 }));
      
      // Save immediately
      try {
        await axios.post(`${API}/reps/${currentUser.id}/upload-photo`, {
          photo_url: base64
        });
        toast.success("Photo updated!");
      } catch (err) {
        toast.error("Failed to upload photo");
      }
    };
    reader.readAsDataURL(file);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-firestone-orange" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6" data-testid="my-profile-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-firestone-orange to-firestone-amber rounded-xl flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            My Profile
          </h1>
          <p className="text-zinc-400 mt-1">Customize your profile for customers</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          Save Profile
        </button>
      </div>

      {/* Profile Photo */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Camera className="w-5 h-5 text-firestone-orange" />
          Profile Photo
        </h3>
        
        <div className="flex items-center gap-6">
          {/* Photo Preview */}
          <div className="relative">
            <div className="w-32 h-32 rounded-2xl bg-zinc-800 flex items-center justify-center overflow-hidden border-2 border-zinc-700">
              {profile.photo_url ? (
                <img
                  src={profile.photo_url}
                  alt={currentUser?.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center">
                  <User className="w-12 h-12 text-zinc-600 mx-auto" />
                  <span className="text-xs text-zinc-500">No photo</span>
                </div>
              )}
            </div>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-2 -right-2 p-2 bg-firestone-orange rounded-full text-white hover:bg-firestone-amber transition-colors"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </div>
          
          <div className="flex-1">
            <p className="text-sm text-zinc-400 mb-2">
              Upload a professional photo. This will appear on proposals and customer communications.
            </p>
            <p className="text-xs text-zinc-500">
              Max file size: 5MB. Recommended: Square image, 400x400px or larger.
            </p>
          </div>
        </div>
      </div>

      {/* Basic Info */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-firestone-orange" />
          Basic Information
        </h3>
        
        <div className="grid md:grid-cols-2 gap-4">
          {/* Name (read-only) */}
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Name</label>
            <div className="px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl text-zinc-400">
              {currentUser?.name}
            </div>
          </div>
          
          {/* Title */}
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Title / Role</label>
            <div className="relative">
              <Briefcase className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={profile.title}
                onChange={(e) => setProfile({ ...profile, title: e.target.value })}
                placeholder="e.g., Senior Roofing Consultant"
                className="w-full pl-11 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Contact Info */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Phone className="w-5 h-5 text-firestone-orange" />
          Contact Information
        </h3>
        
        <div className="space-y-4">
          {/* Email */}
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Email</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                placeholder="you@firestoneroofing.com"
                className="w-full pl-11 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
              />
            </div>
          </div>
          
          {/* Phone */}
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Phone</label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="(330) 555-1234"
                className="w-full pl-11 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
              />
            </div>
          </div>
          
          {/* Calendar Link */}
          <div>
            <label className="block text-sm text-zinc-400 mb-2">Scheduling Link</label>
            <div className="relative">
              <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="url"
                value={profile.calendar_link}
                onChange={(e) => setProfile({ ...profile, calendar_link: e.target.value })}
                placeholder="https://calendly.com/your-name"
                className="w-full pl-11 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
              />
            </div>
            <p className="text-xs text-zinc-500 mt-1">Calendly, Acuity, or other scheduling link</p>
          </div>
        </div>
      </div>

      {/* About Me */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-firestone-orange" />
          About Me
        </h3>
        
        <textarea
          value={profile.about}
          onChange={(e) => setProfile({ ...profile, about: e.target.value })}
          placeholder="Tell customers about yourself, your experience, and why you love helping homeowners with their roofing needs..."
          rows={5}
          className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none resize-none"
        />
        <p className="text-xs text-zinc-500 mt-2">
          {profile.about.length}/500 characters
        </p>
      </div>

      {/* Preview */}
      <div className="glass-card rounded-2xl p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-400" />
          Preview (How customers see you)
        </h3>
        
        <div className="bg-zinc-800/50 rounded-xl p-6">
          <div className="flex items-start gap-4">
            {profile.photo_url ? (
              <img
                src={profile.photo_url}
                alt={currentUser?.name}
                className="w-20 h-20 rounded-xl object-cover"
              />
            ) : (
              <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
                <span className="text-2xl font-bold text-white">
                  {currentUser?.name?.charAt(0)}
                </span>
              </div>
            )}
            <div className="flex-1">
              <h4 className="font-bold text-lg">{currentUser?.name}</h4>
              {profile.title && (
                <p className="text-firestone-orange text-sm">{profile.title}</p>
              )}
              <div className="flex flex-wrap gap-3 mt-2 text-sm text-zinc-400">
                {profile.email && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3" /> {profile.email}
                  </span>
                )}
                {profile.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {profile.phone}
                  </span>
                )}
              </div>
              {profile.about && (
                <p className="text-sm text-zinc-400 mt-3 line-clamp-3">{profile.about}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Save Button (Bottom) */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Save className="w-5 h-5" />
          )}
          Save Profile
        </button>
      </div>
    </div>
  );
};

export default MyProfilePage;
