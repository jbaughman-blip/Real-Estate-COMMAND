import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, Camera, Clock, Check, X, AlertTriangle,
  Navigation, Loader2, Award, TrendingUp, ChevronRight
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const JobCheckIn = ({ currentUser, onCheckInComplete }) => {
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState([]);
  const [todaysSummary, setTodaysSummary] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [gpsStatus, setGpsStatus] = useState("idle"); // idle, loading, success, error
  const [coordinates, setCoordinates] = useState(null);
  const [photoData, setPhotoData] = useState(null);
  const fileInputRef = useRef(null);

  // Check if before 9 AM
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinutes = now.getMinutes();
  
  // Check-in windows:
  // 6 AM - 9 AM = Early check-in window (+500 points)
  // 9 AM - 12 PM = Late check-in window (-1000 points)
  // 12 PM - 6 AM next day = Check-in closed, show tomorrow's window
  const isEarlyWindow = currentHour >= 6 && currentHour < 9;
  const isLateWindow = currentHour >= 9 && currentHour < 12;
  const isCheckInOpen = isEarlyWindow || isLateWindow;
  
  let statusText = "";
  let statusType = "closed"; // early, late, closed
  
  if (isEarlyWindow) {
    statusType = "early";
    const hoursLeft = 8 - currentHour;
    const minsLeft = 60 - currentMinutes;
    statusText = `${hoursLeft}h ${minsLeft}m until 9 AM deadline`;
  } else if (isLateWindow) {
    statusType = "late";
    statusText = "Check in now (late penalty applies)";
  } else if (currentHour < 6) {
    statusType = "early";
    const hoursUntil = 6 - currentHour;
    statusText = `Check-in opens at 6 AM (${hoursUntil}h)`;
  } else {
    statusType = "closed";
    statusText = "Check-in closed - Opens tomorrow at 6 AM";
  }

  useEffect(() => {
    if (currentUser?.id) {
      fetchJobs();
      fetchTodaysSummary();
    }
  }, [currentUser]);

  const fetchJobs = async () => {
    try {
      const res = await axios.get(`${API}/checkins/jobs-to-checkin/${currentUser.id}`);
      setJobs(res.data.jobs || []);
    } catch (err) {
      console.error("Failed to fetch jobs:", err);
    }
    setLoading(false);
  };

  const fetchTodaysSummary = async () => {
    try {
      const res = await axios.get(`${API}/checkins/today/${currentUser.id}`);
      setTodaysSummary(res.data.summary);
    } catch (err) {
      console.error("Failed to fetch summary:", err);
    }
  };

  const handleSelectJob = (job) => {
    setSelectedJob(job);
    setPhotoData(null);
    setCoordinates(null);
    setGpsStatus("idle");
  };

  const getGPSLocation = () => {
    setGpsStatus("loading");
    
    if (!navigator.geolocation) {
      setGpsStatus("error");
      toast.error("GPS not supported on this device");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
        setGpsStatus("success");
        toast.success("Location captured!");
      },
      (error) => {
        setGpsStatus("error");
        toast.error("Failed to get location. Please enable GPS.");
        console.error("GPS error:", error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  const handlePhotoCapture = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setPhotoData(event.target.result);
      toast.success("Yard sign photo captured!");
    };
    reader.readAsDataURL(file);
  };

  const handleCheckIn = async () => {
    if (!coordinates || !photoData || !selectedJob) {
      toast.error("GPS location and yard sign photo required");
      return;
    }

    setCheckingIn(true);
    try {
      const res = await axios.post(`${API}/checkins`, {
        rep_id: currentUser.id,
        contact_id: selectedJob.id,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        photo_data: photoData,
        notes: `Check-in at ${now.toLocaleTimeString()}`
      });

      const data = res.data;
      
      if (data.is_early) {
        toast.success(`Checked in! +500 points for being early!`, {
          icon: "🏆",
          duration: 5000
        });
      } else {
        toast.warning(`Checked in late. -1000 points penalty.`, {
          icon: "⚠️",
          duration: 5000
        });
      }

      // Reset and refresh
      setSelectedJob(null);
      setPhotoData(null);
      setCoordinates(null);
      fetchJobs();
      fetchTodaysSummary();
      
      if (onCheckInComplete) {
        onCheckInComplete(data);
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || "Check-in failed");
    }
    setCheckingIn(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 text-firestone-orange animate-spin" />
      </div>
    );
  }

  // Get colors based on status
  const statusColors = {
    early: { bg: 'bg-green-500/10 border-green-500/30', icon: 'bg-green-500/20', text: 'text-green-400' },
    late: { bg: 'bg-orange-500/10 border-orange-500/30', icon: 'bg-orange-500/20', text: 'text-orange-400' },
    closed: { bg: 'bg-zinc-800/50 border-zinc-700', icon: 'bg-zinc-700', text: 'text-zinc-400' }
  };
  const colors = statusColors[statusType];

  return (
    <div className="space-y-4">
      {/* Header with Time Status */}
      <div className={`p-4 rounded-xl border ${colors.bg}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${colors.icon}`}>
              <Clock className={`w-5 h-5 ${colors.text}`} />
            </div>
            <div>
              <p className={`font-bold ${colors.text}`}>
                {statusType === 'early' ? 'Early Check-In Window' : 
                 statusType === 'late' ? 'Late Check-In' : 
                 'Check-In Closed'}
              </p>
              <p className="text-sm text-zinc-400">{statusText}</p>
            </div>
          </div>
          {statusType !== 'closed' && (
            <div className="text-right">
              <p className={`text-2xl font-black ${statusType === 'early' ? 'text-green-400' : 'text-orange-400'}`}>
                {statusType === 'early' ? '+500' : '-2000'}
              </p>
              <p className="text-xs text-zinc-500">points</p>
            </div>
          )}
        </div>
      </div>

      {/* Today's Summary */}
      {todaysSummary && todaysSummary.total > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-zinc-800/50 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-white">{todaysSummary.total}</p>
            <p className="text-xs text-zinc-500">Check-ins Today</p>
          </div>
          <div className="bg-green-500/10 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-green-400">{todaysSummary.early}</p>
            <p className="text-xs text-zinc-500">Early</p>
          </div>
          <div className="bg-zinc-800/50 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-firestone-orange">{todaysSummary.points_today?.toLocaleString()}</p>
            <p className="text-xs text-zinc-500">Points</p>
          </div>
        </div>
      )}

      {/* Check-in closed message - when not in check-in window */}
      {!isCheckInOpen && !selectedJob && (
        <div className="text-center py-6 text-zinc-500">
          <Clock className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Check-in window: 6 AM - 12 PM</p>
          <p className="text-xs mt-1">Come back tomorrow morning!</p>
        </div>
      )}

      {/* Jobs List - Only show if check-in is open and no job selected */}
      {isCheckInOpen && !selectedJob && (
        <div className="space-y-2">
          <h3 className="font-semibold text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-firestone-orange" />
            Jobs to Check In
          </h3>
          
          {jobs.length === 0 ? (
            <div className="text-center py-8 text-zinc-500">
              <MapPin className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p>No active jobs to check in</p>
            </div>
          ) : (
            <div className="space-y-2">
              {jobs.map((job) => (
                <button
                  key={job.id}
                  onClick={() => !job.checked_in && handleSelectJob(job)}
                  disabled={job.checked_in}
                  className={`w-full p-4 rounded-xl text-left transition-all ${
                    job.checked_in 
                      ? 'bg-green-500/10 border border-green-500/30 opacity-75'
                      : 'bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-700'
                  }`}
                  data-testid={`job-checkin-${job.id}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-white">{job.name}</p>
                      <p className="text-sm text-zinc-400">{job.address}, {job.city}</p>
                      <span className="text-xs text-zinc-500 capitalize">{job.pipeline_stage}</span>
                    </div>
                    {job.checked_in ? (
                      <div className="flex items-center gap-2 text-green-400">
                        <Check className="w-5 h-5" />
                        <span className="text-sm font-medium">
                          {job.checkin_data?.is_early ? '+500' : '-1000'}
                        </span>
                      </div>
                    ) : (
                      <ChevronRight className="w-5 h-5 text-zinc-500" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Check-In Flow - when a job is selected */}
      {selectedJob && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          {/* Selected Job Header */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-bold text-white">{selectedJob.name}</p>
              <p className="text-sm text-zinc-400">{selectedJob.address}</p>
            </div>
            <button
              onClick={() => setSelectedJob(null)}
              className="p-2 hover:bg-zinc-800 rounded-lg"
            >
              <X className="w-5 h-5 text-zinc-400" />
            </button>
          </div>

          {/* Step 1: GPS */}
          <div className={`p-4 rounded-xl border ${
            gpsStatus === 'success' ? 'bg-green-500/10 border-green-500/30' : 'bg-zinc-800/50 border-zinc-700'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  gpsStatus === 'success' ? 'bg-green-500' : 'bg-zinc-700'
                }`}>
                  {gpsStatus === 'success' ? (
                    <Check className="w-4 h-4 text-white" />
                  ) : (
                    <span className="text-white font-bold">1</span>
                  )}
                </div>
                <span className="font-medium text-white">Verify Location</span>
              </div>
              {coordinates && (
                <span className="text-xs text-green-400">
                  ±{Math.round(coordinates.accuracy)}m accuracy
                </span>
              )}
            </div>
            
            {gpsStatus !== 'success' && (
              <button
                onClick={getGPSLocation}
                disabled={gpsStatus === 'loading'}
                className="w-full py-3 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 rounded-xl text-white font-medium flex items-center justify-center gap-2"
                data-testid="get-gps-btn"
              >
                {gpsStatus === 'loading' ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Navigation className="w-5 h-5" />
                )}
                {gpsStatus === 'loading' ? 'Getting Location...' : 'Get My Location'}
              </button>
            )}
            
            {gpsStatus === 'success' && (
              <p className="text-sm text-green-400 flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                Location verified at job site
              </p>
            )}
          </div>

          {/* Step 2: Yard Sign Photo */}
          <div className={`p-4 rounded-xl border ${
            photoData ? 'bg-green-500/10 border-green-500/30' : 'bg-zinc-800/50 border-zinc-700'
          }`}>
            <div className="flex items-center gap-2 mb-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                photoData ? 'bg-green-500' : 'bg-zinc-700'
              }`}>
                {photoData ? (
                  <Check className="w-4 h-4 text-white" />
                ) : (
                  <span className="text-white font-bold">2</span>
                )}
              </div>
              <span className="font-medium text-white">Yard Sign Photo</span>
            </div>
            
            {!photoData ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 bg-teal-500 hover:bg-teal-600 rounded-xl text-white font-medium flex items-center justify-center gap-2"
                data-testid="capture-yard-sign-btn"
              >
                <Camera className="w-5 h-5" />
                Take Yard Sign Photo
              </button>
            ) : (
              <div className="relative">
                <img
                  src={photoData}
                  alt="Yard Sign"
                  className="w-full h-32 object-cover rounded-lg"
                />
                <button
                  onClick={() => setPhotoData(null)}
                  className="absolute top-2 right-2 p-1 bg-black/50 rounded-full"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            )}
            
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoCapture}
              className="hidden"
            />
          </div>

          {/* Check In Button */}
          <button
            onClick={handleCheckIn}
            disabled={!coordinates || !photoData || checkingIn}
            className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all ${
              coordinates && photoData
                ? statusType === 'early'
                  ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white'
                  : 'bg-gradient-to-r from-orange-500 to-red-500 text-white'
                : 'bg-zinc-700 text-zinc-400 cursor-not-allowed'
            }`}
            data-testid="submit-checkin-btn"
          >
            {checkingIn ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <>
                <Check className="w-6 h-6" />
                Check In {statusType === 'early' ? '(+500 pts)' : '(-2000 pts)'}
              </>
            )}
          </button>
        </motion.div>
      )}
    </div>
  );
};

export default JobCheckIn;
