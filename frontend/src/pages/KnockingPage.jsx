import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, Home, CheckCircle, Clock, XCircle, Hammer, Plus,
  Navigation, ChevronRight, Search, Filter, Calendar, User,
  X, Save, Trash2, Edit3, Phone, Mail, Camera, MessageSquare
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

// Status configurations
const KNOCK_STATUSES = [
  { id: "inspected", label: "Inspected", icon: CheckCircle, color: "bg-green-500", textColor: "text-green-500" },
  { id: "scheduled", label: "Scheduled Appointment", icon: Clock, color: "bg-blue-500", textColor: "text-blue-500" },
  { id: "come_back", label: "Come Back Later", icon: Hammer, color: "bg-yellow-500", textColor: "text-yellow-500" },
  { id: "idiot", label: "Idiot", icon: XCircle, color: "bg-red-500", textColor: "text-red-500" },
];

const KnockingPage = ({ currentUser }) => {
  const [houses, setHouses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedHouse, setSelectedHouse] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [newAddress, setNewAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [todayStats, setTodayStats] = useState({
    knocked: 0,
    inspected: 0,
    comeBack: 0,
    newRoof: 0,
    notInterested: 0
  });

  // Fetch houses
  const fetchHouses = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/knocking/houses?rep_id=${currentUser?.id}`);
      if (res.ok) {
        const data = await res.json();
        setHouses(data.houses || []);
        calculateTodayStats(data.houses || []);
      }
    } catch (error) {
      console.error("Error fetching houses:", error);
    }
    setIsLoading(false);
  }, [currentUser?.id]);

  useEffect(() => {
    fetchHouses();
  }, [fetchHouses]);

  // Calculate today's stats
  const calculateTodayStats = (houseList) => {
    const today = new Date().toISOString().split("T")[0];
    const todayHouses = houseList.filter(h => h.knocked_at?.startsWith(today));
    
    setTodayStats({
      knocked: todayHouses.length,
      inspected: todayHouses.filter(h => h.status === "inspected").length,
      scheduled: todayHouses.filter(h => h.status === "scheduled").length,
      come_back: todayHouses.filter(h => h.status === "come_back").length,
      idiot: todayHouses.filter(h => h.status === "idiot").length
    });
  };

  // Get current location
  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation not supported");
      return;
    }
    
    setIsGettingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        setCurrentLocation({ lat: latitude, lng: longitude });
        
        // Reverse geocode to get address
        try {
          const res = await fetch(`${API}/api/places/reverse-geocode?lat=${latitude}&lng=${longitude}`);
          if (res.ok) {
            const data = await res.json();
            if (data.address) {
              setNewAddress(data.address);
            }
          }
        } catch (e) {
          console.error("Reverse geocode error:", e);
        }
        
        setIsGettingLocation(false);
        toast.success("Location captured!");
      },
      (error) => {
        setIsGettingLocation(false);
        toast.error("Could not get location");
        console.error(error);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Add new house
  const addHouse = async (status) => {
    if (!newAddress.trim()) {
      toast.error("Please enter an address");
      return;
    }

    try {
      const res = await fetch(`${API}/api/knocking/houses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: newAddress,
          status,
          notes,
          rep_id: currentUser?.id,
          rep_name: currentUser?.name,
          location: currentLocation
        })
      });

      if (res.ok) {
        const data = await res.json();
        setHouses(prev => [data.house, ...prev]);
        calculateTodayStats([data.house, ...houses]);
        setShowAddModal(false);
        setNewAddress("");
        setNotes("");
        setCurrentLocation(null);
        toast.success(`House marked as "${KNOCK_STATUSES.find(s => s.id === status)?.label}"`);
      }
    } catch (error) {
      console.error("Error adding house:", error);
      toast.error("Failed to add house");
    }
  };

  // Update house status
  const updateHouseStatus = async (houseId, newStatus) => {
    try {
      const res = await fetch(`${API}/api/knocking/houses/${houseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });

      if (res.ok) {
        setHouses(prev => prev.map(h => 
          h.id === houseId ? { ...h, status: newStatus } : h
        ));
        calculateTodayStats(houses.map(h => 
          h.id === houseId ? { ...h, status: newStatus } : h
        ));
        setSelectedHouse(null);
        toast.success("Status updated");
      }
    } catch (error) {
      console.error("Error updating house:", error);
      toast.error("Failed to update");
    }
  };

  // Delete house
  const deleteHouse = async (houseId) => {
    if (!window.confirm("Remove this house from your list?")) return;
    
    try {
      await fetch(`${API}/api/knocking/houses/${houseId}`, { method: "DELETE" });
      setHouses(prev => prev.filter(h => h.id !== houseId));
      calculateTodayStats(houses.filter(h => h.id !== houseId));
      setSelectedHouse(null);
      toast.success("House removed");
    } catch (error) {
      toast.error("Failed to delete");
    }
  };

  // Filter houses
  const filteredHouses = houses.filter(house => {
    const matchesSearch = house.address?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterStatus === "all" || house.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  const getStatusConfig = (status) => KNOCK_STATUSES.find(s => s.id === status) || KNOCK_STATUSES[0];

  return (
    <div className="space-y-6 pb-24 px-4 md:px-6 lg:px-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold flex items-center gap-2">
            <Home className="w-7 h-7 text-firestone-orange" />
            Door Knocking
          </h1>
          <p className="text-sm text-zinc-500">Track your canvassing progress</p>
        </div>
        <button
          onClick={() => {
            setShowAddModal(true);
            getCurrentLocation();
          }}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-xl font-medium hover:opacity-90 transition-opacity"
          data-testid="add-house-btn"
        >
          <Plus className="w-5 h-5" />
          Add House
        </button>
      </div>

      {/* Today's Stats */}
      <div className="grid grid-cols-5 gap-3">
        <div className="glass-card rounded-xl p-4 text-center">
          <p className="text-2xl font-bold text-firestone-orange">{todayStats.knocked}</p>
          <p className="text-xs text-zinc-500">Knocked</p>
        </div>
        {KNOCK_STATUSES.map(status => (
          <div key={status.id} className="glass-card rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold ${status.textColor}`}>
              {todayStats[status.id]}
            </p>
            <p className="text-xs text-zinc-500 truncate">{status.label}</p>
          </div>
        ))}
      </div>

      {/* Search & Filter */}
      <div className="flex gap-3">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <input
            type="text"
            placeholder="Search addresses..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
            data-testid="search-houses"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-xl focus:border-firestone-orange focus:outline-none"
          data-testid="filter-status"
        >
          <option value="all">All Status</option>
          {KNOCK_STATUSES.map(s => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </div>

      {/* Houses List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="text-center py-12 text-zinc-500">Loading...</div>
        ) : filteredHouses.length === 0 ? (
          <div className="glass-card rounded-xl p-12 text-center">
            <Home className="w-12 h-12 mx-auto text-zinc-600 mb-4" />
            <p className="text-zinc-400 mb-2">No houses yet</p>
            <p className="text-sm text-zinc-500">Start knocking and add houses to your list</p>
          </div>
        ) : (
          filteredHouses.map((house, index) => {
            const statusConfig = getStatusConfig(house.status);
            return (
              <motion.div
                key={house.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => setSelectedHouse(house)}
                className="glass-card rounded-xl p-4 hover:border-firestone-orange/30 cursor-pointer transition-colors"
                data-testid={`house-${house.id}`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl ${statusConfig.color} flex items-center justify-center shrink-0`}>
                    <statusConfig.icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{house.address}</p>
                    <div className="flex items-center gap-3 text-sm text-zinc-500">
                      <span className={statusConfig.textColor}>{statusConfig.label}</span>
                      <span>•</span>
                      <span>{new Date(house.knocked_at).toLocaleDateString()}</span>
                    </div>
                    {house.notes && (
                      <p className="text-xs text-zinc-500 mt-1 truncate">{house.notes}</p>
                    )}
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-600" />
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Add House Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end md:items-center justify-center"
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="bg-zinc-900 rounded-t-3xl md:rounded-2xl w-full md:max-w-lg max-h-[90vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-heading font-bold">Add House</h2>
                  <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-zinc-800 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Location Button */}
                <button
                  onClick={getCurrentLocation}
                  disabled={isGettingLocation}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl mb-4 transition-colors"
                  data-testid="get-location-btn"
                >
                  {isGettingLocation ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Getting location...
                    </>
                  ) : (
                    <>
                      <Navigation className="w-5 h-5" />
                      Use My Location
                    </>
                  )}
                </button>

                {currentLocation && (
                  <p className="text-xs text-green-500 text-center mb-4">
                    GPS: {currentLocation.lat.toFixed(6)}, {currentLocation.lng.toFixed(6)}
                  </p>
                )}

                {/* Address Input */}
                <div className="mb-4">
                  <label className="text-sm text-zinc-400 mb-1 block">Address *</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                    <input
                      type="text"
                      value={newAddress}
                      onChange={(e) => setNewAddress(e.target.value)}
                      placeholder="123 Main St, City, State"
                      className="w-full pl-10 pr-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
                      data-testid="address-input"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div className="mb-6">
                  <label className="text-sm text-zinc-400 mb-1 block">Notes (optional)</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any observations..."
                    rows={2}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none resize-none"
                    data-testid="notes-input"
                  />
                </div>

                {/* Status Buttons */}
                <p className="text-sm text-zinc-400 mb-3">Mark this house as:</p>
                <div className="grid grid-cols-2 gap-3">
                  {KNOCK_STATUSES.map(status => (
                    <button
                      key={status.id}
                      onClick={() => addHouse(status.id)}
                      className={`flex items-center justify-center gap-2 py-4 ${status.color} hover:opacity-90 text-white rounded-xl font-medium transition-opacity`}
                      data-testid={`status-${status.id}`}
                    >
                      <status.icon className="w-5 h-5" />
                      {status.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* House Detail Modal */}
      <AnimatePresence>
        {selectedHouse && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-end md:items-center justify-center"
            onClick={() => setSelectedHouse(null)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="bg-zinc-900 rounded-t-3xl md:rounded-2xl w-full md:max-w-lg"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-heading font-bold">House Details</h2>
                  <button onClick={() => setSelectedHouse(null)} className="p-2 hover:bg-zinc-800 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-firestone-orange mt-0.5" />
                    <div>
                      <p className="font-medium">{selectedHouse.address}</p>
                      {selectedHouse.location && (
                        <p className="text-xs text-zinc-500">
                          GPS: {selectedHouse.location.lat?.toFixed(6)}, {selectedHouse.location.lng?.toFixed(6)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-zinc-500" />
                    <p className="text-sm text-zinc-400">
                      Knocked on {new Date(selectedHouse.knocked_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <User className="w-5 h-5 text-zinc-500" />
                    <p className="text-sm text-zinc-400">By {selectedHouse.rep_name}</p>
                  </div>

                  {selectedHouse.notes && (
                    <div className="p-3 bg-zinc-800/50 rounded-lg">
                      <p className="text-sm text-zinc-300">{selectedHouse.notes}</p>
                    </div>
                  )}

                  {/* Change Status */}
                  <div>
                    <p className="text-sm text-zinc-400 mb-3">Change status:</p>
                    <div className="grid grid-cols-2 gap-2">
                      {KNOCK_STATUSES.map(status => {
                        const isActive = selectedHouse.status === status.id;
                        return (
                          <button
                            key={status.id}
                            onClick={() => updateHouseStatus(selectedHouse.id, status.id)}
                            className={`flex items-center justify-center gap-2 py-3 rounded-xl font-medium transition-all ${
                              isActive 
                                ? `${status.color} text-white` 
                                : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                            }`}
                          >
                            <status.icon className="w-4 h-4" />
                            <span className="text-sm">{status.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Delete Button */}
                  <button
                    onClick={() => deleteHouse(selectedHouse.id)}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove from list
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default KnockingPage;
