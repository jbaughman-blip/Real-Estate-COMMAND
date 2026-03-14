import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar as CalendarIcon, Plus, Clock, MapPin, X,
  ChevronLeft, ChevronRight, Loader2, Link2, ExternalLink,
  CheckCircle, AlertCircle, RefreshCw
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const MyCalendarPage = ({ currentUser }) => {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState({ connected: false, can_connect: false });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [currentWeek, setCurrentWeek] = useState(getWeekStart(new Date()));
  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    start: "",
    end: "",
    location: "",
    event_type: "appointment"
  });

  function getWeekStart(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  useEffect(() => {
    checkConnectionStatus();
  }, [currentUser?.id]);

  useEffect(() => {
    if (connectionStatus.connected) {
      fetchEvents();
    }
  }, [connectionStatus.connected]);

  // Check for calendar callback URL params
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('calendar_connected') === 'true') {
      toast.success("Google Calendar connected successfully!");
      checkConnectionStatus();
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (urlParams.get('calendar_error')) {
      toast.error(`Calendar connection failed: ${urlParams.get('calendar_error')}`);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const checkConnectionStatus = async () => {
    try {
      const res = await fetch(`${API}/google-calendar/status/${currentUser?.id}`);
      if (res.ok) {
        const data = await res.json();
        setConnectionStatus(data);
      }
    } catch (error) {
      console.error("Error checking calendar status:", error);
    }
    setLoading(false);
  };

  const fetchEvents = async () => {
    try {
      const res = await fetch(`${API}/google-calendar/events/${currentUser?.id}?days=30`);
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events || []);
      }
    } catch (error) {
      console.error("Error fetching events:", error);
    }
  };

  const connectCalendar = async () => {
    try {
      const res = await fetch(`${API}/google-calendar/auth/login/${currentUser?.id}`);
      if (res.ok) {
        const data = await res.json();
        window.location.href = data.authorization_url;
      } else {
        const error = await res.json();
        toast.error(error.detail || "Failed to start calendar connection");
      }
    } catch (error) {
      toast.error("Failed to connect calendar");
    }
  };

  const disconnectCalendar = async () => {
    if (!confirm("Disconnect Google Calendar?")) return;
    try {
      const res = await fetch(`${API}/google-calendar/disconnect/${currentUser?.id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        toast.success("Calendar disconnected");
        setConnectionStatus({ connected: false, can_connect: true });
        setEvents([]);
      }
    } catch (error) {
      toast.error("Failed to disconnect calendar");
    }
  };

  const createEvent = async (e) => {
    e.preventDefault();
    if (!newEvent.title || !newEvent.start || !newEvent.end) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      const res = await fetch(`${API}/google-calendar/events/${currentUser?.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newEvent)
      });

      if (res.ok) {
        toast.success("Event created!");
        setShowCreateModal(false);
        setNewEvent({
          title: "",
          description: "",
          start: "",
          end: "",
          location: "",
          event_type: "appointment"
        });
        fetchEvents();
      } else {
        const error = await res.json();
        toast.error(error.detail || "Failed to create event");
      }
    } catch (error) {
      toast.error("Failed to create event");
    }
  };

  const deleteEvent = async (eventId) => {
    if (!confirm("Delete this event?")) return;
    try {
      const res = await fetch(`${API}/google-calendar/events/${currentUser?.id}/${eventId}`, {
        method: "DELETE"
      });
      if (res.ok) {
        toast.success("Event deleted");
        fetchEvents();
      }
    } catch (error) {
      toast.error("Failed to delete event");
    }
  };

  // Generate week days
  const weekDays = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(currentWeek);
    day.setDate(day.getDate() + i);
    weekDays.push(day);
  }

  const getEventsForDay = (date) => {
    const dateStr = date.toISOString().split('T')[0];
    return events.filter(event => {
      const eventDate = event.start?.split('T')[0];
      return eventDate === dateStr;
    });
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-firestone-orange animate-spin" />
      </div>
    );
  }

  // Not connected state
  if (!connectionStatus.connected) {
    return (
      <div className="p-4 md:p-6 space-y-6" data-testid="calendar-page">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
              <CalendarIcon className="w-8 h-8 text-blue-500" />
              My Calendar
            </h1>
            <p className="text-zinc-500 text-sm mt-1">Sync with Google Calendar</p>
          </div>
        </div>

        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center max-w-md">
            <div className="w-20 h-20 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-6">
              <CalendarIcon className="w-10 h-10 text-blue-500" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Connect Your Calendar</h2>
            <p className="text-zinc-400 mb-6">
              Sync your Google Calendar to see appointments, inspections, and installs all in one place.
            </p>
            
            {connectionStatus.can_connect ? (
              <button
                onClick={connectCalendar}
                className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-semibold flex items-center gap-2 mx-auto transition-colors"
                data-testid="connect-calendar-btn"
              >
                <Link2 className="w-5 h-5" />
                Connect Google Calendar
              </button>
            ) : (
              <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                <AlertCircle className="w-6 h-6 text-yellow-500 mx-auto mb-2" />
                <p className="text-yellow-400 text-sm">
                  Google Calendar integration is not configured. Ask your admin to set up GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6" data-testid="calendar-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <CalendarIcon className="w-8 h-8 text-blue-500" />
            My Calendar
          </h1>
          <p className="text-zinc-500 text-sm mt-1 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-green-500" />
            Connected: {connectionStatus.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchEvents}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5 text-zinc-400" />
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-firestone-orange hover:bg-firestone-amber text-white rounded-lg font-medium flex items-center gap-2 transition-colors"
            data-testid="create-event-btn"
          >
            <Plus className="w-4 h-4" />
            New Event
          </button>
          <button
            onClick={disconnectCalendar}
            className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-colors"
          >
            Disconnect
          </button>
        </div>
      </div>

      {/* Week Navigation */}
      <div className="flex items-center justify-between bg-zinc-900/50 border border-zinc-800 rounded-xl p-4">
        <button
          onClick={() => {
            const prev = new Date(currentWeek);
            prev.setDate(prev.getDate() - 7);
            setCurrentWeek(prev);
          }}
          className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
        >
          <ChevronLeft className="w-5 h-5 text-zinc-400" />
        </button>
        <div className="text-center">
          <p className="font-semibold text-white">
            {weekDays[0].toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} - {weekDays[6].toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        <button
          onClick={() => {
            const next = new Date(currentWeek);
            next.setDate(next.getDate() + 7);
            setCurrentWeek(next);
          }}
          className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
        >
          <ChevronRight className="w-5 h-5 text-zinc-400" />
        </button>
      </div>

      {/* Week Grid */}
      <div className="grid grid-cols-7 gap-2">
        {weekDays.map((day, index) => {
          const dayEvents = getEventsForDay(day);
          const isToday = day.toDateString() === new Date().toDateString();
          
          return (
            <div
              key={index}
              className={`min-h-[200px] bg-zinc-900/50 border rounded-xl p-3 ${
                isToday ? "border-firestone-orange" : "border-zinc-800"
              }`}
            >
              <div className={`text-center mb-3 pb-2 border-b border-zinc-800 ${isToday ? "text-firestone-orange" : "text-zinc-400"}`}>
                <p className="text-xs font-medium">
                  {day.toLocaleDateString('en-US', { weekday: 'short' })}
                </p>
                <p className={`text-lg font-bold ${isToday ? "text-firestone-orange" : "text-white"}`}>
                  {day.getDate()}
                </p>
              </div>
              
              <div className="space-y-2">
                {dayEvents.map((event, eIndex) => (
                  <motion.div
                    key={event.id || eIndex}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-2 bg-blue-500/20 border border-blue-500/30 rounded-lg text-xs cursor-pointer hover:bg-blue-500/30 transition-colors group"
                    onClick={() => event.link && window.open(event.link, '_blank')}
                  >
                    <p className="font-medium text-white truncate flex items-center justify-between">
                      {event.title}
                      {event.link && (
                        <ExternalLink className="w-3 h-3 text-blue-400 opacity-0 group-hover:opacity-100" />
                      )}
                    </p>
                    <p className="text-blue-300 flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" />
                      {formatTime(event.start)}
                    </p>
                    {event.location && (
                      <p className="text-zinc-400 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3" />
                        {event.location}
                      </p>
                    )}
                  </motion.div>
                ))}
                {dayEvents.length === 0 && (
                  <p className="text-xs text-zinc-600 text-center">No events</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Event Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setShowCreateModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-white">New Event</h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5 text-zinc-400" />
                </button>
              </div>

              <form onSubmit={createEvent} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Title *</label>
                  <input
                    type="text"
                    value={newEvent.title}
                    onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-firestone-orange"
                    placeholder="Event title"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Type</label>
                  <select
                    value={newEvent.event_type}
                    onChange={(e) => setNewEvent({ ...newEvent, event_type: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-firestone-orange"
                  >
                    <option value="appointment">Appointment</option>
                    <option value="inspection">Inspection</option>
                    <option value="install">Install</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zinc-400 mb-1">Start *</label>
                    <input
                      type="datetime-local"
                      value={newEvent.start}
                      onChange={(e) => setNewEvent({ ...newEvent, start: e.target.value })}
                      className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-firestone-orange"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zinc-400 mb-1">End *</label>
                    <input
                      type="datetime-local"
                      value={newEvent.end}
                      onChange={(e) => setNewEvent({ ...newEvent, end: e.target.value })}
                      className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-firestone-orange"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Location</label>
                  <input
                    type="text"
                    value={newEvent.location}
                    onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-firestone-orange"
                    placeholder="Address or location"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Description</label>
                  <textarea
                    value={newEvent.description}
                    onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-firestone-orange"
                    rows={3}
                    placeholder="Add notes..."
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-firestone-orange hover:bg-firestone-amber text-white rounded-xl font-semibold transition-colors"
                >
                  Create Event
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MyCalendarPage;
