import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import {
  MapPin, Clock, LogIn, LogOut, Navigation, History,
  CheckCircle2, AlertCircle
} from "lucide-react";
import { toast } from "sonner";

const CheckInPage = ({ currentUser, API }) => {
  const [checkins, setCheckins] = useState([]);
  const [activeCheckin, setActiveCheckin] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [location, setLocation] = useState(null);
  const [locationName, setLocationName] = useState("");
  const [contacts, setContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState("");

  const fetchData = useCallback(async () => {
    try {
      const [checkinsRes, contactsRes] = await Promise.all([
        axios.get(`${API}/checkins?rep_id=${currentUser.id}`),
        axios.get(`${API}/contacts?rep_id=${currentUser.id}`)
      ]);
      setCheckins(checkinsRes.data);
      setContacts(contactsRes.data);
      
      // Find active check-in (no checkout time)
      const active = checkinsRes.data.find(c => !c.check_out_time);
      setActiveCheckin(active || null);
    } catch (e) {
      console.error("Error fetching data:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation not supported"));
        return;
      }
      
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        (error) => reject(error),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  const handleCheckIn = async () => {
    if (!locationName.trim()) {
      toast.error("Please enter a location name");
      return;
    }

    setIsCheckingIn(true);
    try {
      const coords = await getCurrentLocation();
      setLocation(coords);
      
      const selectedContactData = contacts.find(c => c.id === selectedContact);
      
      await axios.post(`${API}/checkins`, {
        rep_id: currentUser.id,
        rep_name: currentUser.name,
        contact_id: selectedContact || null,
        location_name: locationName || (selectedContactData?.address) || "Job Site",
        latitude: coords.latitude,
        longitude: coords.longitude
      });
      
      toast.success("Checked in successfully!");
      setLocationName("");
      setSelectedContact("");
      fetchData();
    } catch (e) {
      console.error("Check-in error:", e);
      toast.error(e.message || "Failed to check in");
    }
    setIsCheckingIn(false);
  };

  const handleCheckOut = async () => {
    if (!activeCheckin) return;
    
    try {
      await axios.put(`${API}/checkins/${activeCheckin.id}/checkout`);
      toast.success("Checked out successfully!");
      fetchData();
    } catch (e) {
      console.error("Check-out error:", e);
      toast.error("Failed to check out");
    }
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
  };

  const calculateDuration = (checkin, checkout) => {
    if (!checkin) return "";
    const start = new Date(checkin);
    const end = checkout ? new Date(checkout) : new Date();
    const diff = Math.floor((end - start) / (1000 * 60));
    const hours = Math.floor(diff / 60);
    const mins = diff % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const openInMaps = (lat, lon) => {
    window.open(`https://maps.apple.com/?ll=${lat},${lon}&q=Job%20Site`, '_blank');
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="checkin-page">
      {/* Header */}
      <div>
        <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
          <MapPin className="w-8 h-8 text-firestone-orange" />
          GPS Check-In
        </h1>
        <p className="text-zinc-500 text-sm mt-1">Log your arrival at job sites</p>
      </div>

      {/* Active Check-in Banner */}
      {activeCheckin && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-green-500/10 border border-green-500/30 rounded-xl p-5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-green-500/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-green-500" />
              </div>
              <div>
                <p className="font-heading font-semibold">Currently Checked In</p>
                <p className="text-sm text-zinc-400">{activeCheckin.location_name}</p>
                <p className="text-xs text-zinc-500">
                  Since {formatTime(activeCheckin.check_in_time)} • {calculateDuration(activeCheckin.check_in_time, null)}
                </p>
              </div>
            </div>
            <button
              onClick={handleCheckOut}
              className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg font-medium text-sm transition-colors"
              data-testid="checkout-btn"
            >
              <LogOut className="w-4 h-4" />
              Check Out
            </button>
          </div>
        </motion.div>
      )}

      {/* Check-in Form */}
      {!activeCheckin && (
        <div className="glass-card rounded-xl p-6">
          <h2 className="font-heading text-xl font-semibold mb-4 flex items-center gap-2">
            <LogIn className="w-5 h-5 text-firestone-orange" />
            New Check-In
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="text-xs text-zinc-500 block mb-2">Location Name</label>
              <input
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g., 123 Main St, Medina"
                className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                data-testid="location-name-input"
              />
            </div>
            
            <div>
              <label className="text-xs text-zinc-500 block mb-2">Link to Contact (Optional)</label>
              <select
                value={selectedContact}
                onChange={(e) => {
                  setSelectedContact(e.target.value);
                  const contact = contacts.find(c => c.id === e.target.value);
                  if (contact) setLocationName(contact.address);
                }}
                className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange"
                data-testid="contact-select"
              >
                <option value="">Select a contact...</option>
                {contacts.map(contact => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name} - {contact.address}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleCheckIn}
              disabled={isCheckingIn}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium transition-opacity disabled:opacity-50"
              data-testid="checkin-btn"
            >
              {isCheckingIn ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Getting Location...
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4" />
                  Check In at This Location
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-zinc-500 mt-4 flex items-center gap-2">
            <AlertCircle className="w-3 h-3" />
            Location access is required for GPS check-in
          </p>
        </div>
      )}

      {/* Recent Check-ins */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="font-heading font-semibold mb-4 flex items-center gap-2">
          <History className="w-5 h-5 text-firestone-orange" />
          Recent Check-ins
        </h3>
        
        {checkins.length === 0 ? (
          <div className="text-center py-10">
            <MapPin className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500">No check-ins yet</p>
            <p className="text-zinc-600 text-sm">Check in when you arrive at a job site</p>
          </div>
        ) : (
          <div className="space-y-3">
            {checkins.slice(0, 20).map((checkin, index) => (
              <motion.div
                key={checkin.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`flex items-center justify-between p-4 rounded-xl ${
                  !checkin.check_out_time 
                    ? "bg-green-500/10 border border-green-500/20" 
                    : "bg-zinc-900/50"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    !checkin.check_out_time ? "bg-green-500/20" : "bg-zinc-800"
                  }`}>
                    <MapPin className={`w-5 h-5 ${!checkin.check_out_time ? "text-green-500" : "text-zinc-500"}`} />
                  </div>
                  <div>
                    <p className="font-medium">{checkin.location_name}</p>
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <span>{formatDate(checkin.check_in_time)}</span>
                      <span>•</span>
                      <span>{formatTime(checkin.check_in_time)}</span>
                      {checkin.check_out_time && (
                        <>
                          <span>→</span>
                          <span>{formatTime(checkin.check_out_time)}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {calculateDuration(checkin.check_in_time, checkin.check_out_time)}
                    </p>
                    <p className={`text-xs ${!checkin.check_out_time ? "text-green-400" : "text-zinc-500"}`}>
                      {!checkin.check_out_time ? "Active" : "Completed"}
                    </p>
                  </div>
                  <button
                    onClick={() => openInMaps(checkin.latitude, checkin.longitude)}
                    className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition-colors"
                  >
                    <Navigation className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CheckInPage;
