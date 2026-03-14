import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { DragDropContext, Droppable, Draggable } from "react-beautiful-dnd";
import { toast } from "sonner";
import {
  Calendar, Plus, Trash2, ChevronLeft, ChevronRight, Users, Mail, Phone,
  Home, Wrench, Shield, X, AlertTriangle, Clock, Send, CheckCircle, Search, MapPin,
  MessageSquare, CalendarPlus, Loader2
} from "lucide-react";
import { format, startOfWeek, addDays, addWeeks, subWeeks } from "date-fns";

const crews = [1, 2, 3, 4, 5];
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const jobTypes = [
  { id: "new", label: "New Install", icon: Home, color: "bg-firestone-orange", textColor: "text-firestone-orange" },
  { id: "repair", label: "Repair", icon: Wrench, color: "bg-firestone-amber", textColor: "text-firestone-amber" },
  { id: "insurance", label: "Insurance", icon: Shield, color: "bg-blue-500", textColor: "text-blue-400" },
];

const timeSlots = [
  "8:00 AM", "8:30 AM", "9:00 AM", "9:30 AM", "10:00 AM", "10:30 AM",
  "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM", "1:00 PM", "1:30 PM",
  "2:00 PM", "2:30 PM", "3:00 PM", "3:30 PM", "4:00 PM", "4:30 PM", "5:00 PM"
];

const SchedulePage = ({ currentUser, API }) => {
  const [schedule, setSchedule] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [currentWeek, setCurrentWeek] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedCell, setSelectedCell] = useState(null);
  const [weather, setWeather] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sendingReminder, setSendingReminder] = useState(null);

  const [newJob, setNewJob] = useState({
    job_name: "",
    job_type: "new",
    address: "",
    notes: "",
    contact_id: null,
    contact_name: "",
    contact_email: "",
    contact_phone: "",
    scheduled_time: ""
  });

  // Calendar sync state
  const [syncingCalendar, setSyncingCalendar] = useState(null);
  const [syncingAllCalendar, setSyncingAllCalendar] = useState(false);
  const [sendingSMS, setSendingSMS] = useState(null);
  const [smsStatus, setSmsStatus] = useState(null);

  const weekStart = format(currentWeek, "yyyy-MM-dd");

  const fetchSchedule = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/schedule?week_start=${weekStart}`);
      setSchedule(res.data || []);
    } catch (e) {
      console.error("Error fetching schedule:", e);
    }
    setIsLoading(false);
  }, [API, weekStart]);

  const fetchContacts = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      const res = await axios.get(`${API}/contacts?rep_id=${currentUser.id}`);
      setContacts(res.data || []);
    } catch (e) {
      console.error("Error fetching contacts:", e);
    }
  }, [API, currentUser?.id]);

  const fetchWeather = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/weather?location=44256`);
      setWeather(res.data);
    } catch (e) {
      console.error("Error fetching weather:", e);
    }
  }, [API]);

  const fetchSMSStatus = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/sms/status`);
      setSmsStatus(res.data);
    } catch (e) {
      console.error("Error fetching SMS status:", e);
    }
  }, [API]);

  useEffect(() => {
    fetchSchedule();
    fetchContacts();
    fetchWeather();
    fetchSMSStatus();
  }, [fetchSchedule, fetchContacts, fetchWeather, fetchSMSStatus]);

  // Google Calendar sync
  const syncToCalendar = async (item) => {
    setSyncingCalendar(item.id);
    try {
      await axios.post(`${API}/calendar/sync/${item.id}`);
      toast.success("Synced to Google Calendar!");
      fetchSchedule();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to sync to calendar");
    }
    setSyncingCalendar(null);
  };

  const syncAllToCalendar = async () => {
    setSyncingAllCalendar(true);
    try {
      const res = await axios.post(`${API}/calendar/sync-all?week_start=${weekStart}`);
      toast.success(`Synced ${res.data.synced} jobs to Google Calendar`);
      fetchSchedule();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to sync to calendar");
    }
    setSyncingAllCalendar(false);
  };

  // SMS reminders
  const sendSMSReminder = async (item) => {
    if (!item.contact_phone) {
      toast.error("No phone number for this contact");
      return;
    }
    setSendingSMS(item.id);
    try {
      const res = await axios.post(`${API}/sms/send-reminder/${item.id}`);
      if (res.data.mocked) {
        toast.info("SMS logged (Twilio not configured)");
      } else {
        toast.success("SMS reminder sent!");
      }
      fetchSchedule();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to send SMS");
    }
    setSendingSMS(null);
  };

  // Handle drag-and-drop
  const handleDragEnd = async (result) => {
    if (!result.destination) return;

    const { draggableId, destination } = result;
    const [targetCrew, targetDay] = destination.droppableId.split("-");
    
    const item = schedule.find(s => s.id === draggableId);
    if (!item) return;

    // Optimistically update local state
    const updatedSchedule = schedule.map(s => 
      s.id === draggableId 
        ? { ...s, crew: parseInt(targetCrew), day: targetDay }
        : s
    );
    setSchedule(updatedSchedule);

    try {
      await axios.put(`${API}/schedule/${draggableId}`, {
        crew: parseInt(targetCrew),
        day: targetDay
      });
      toast.success("Job rescheduled");
    } catch (e) {
      // Revert on error
      fetchSchedule();
      toast.error("Failed to reschedule job");
    }
  };

  const addScheduleItem = async () => {
    if (!newJob.job_name || !selectedCell) return;
    try {
      await axios.post(`${API}/schedule`, {
        crew: selectedCell.crew,
        day: selectedCell.day,
        week_start: weekStart,
        ...newJob,
      });
      toast.success("Job scheduled!");
      setShowAddModal(false);
      setNewJob({ job_name: "", job_type: "new", address: "", notes: "", contact_id: null, contact_name: "", contact_email: "", contact_phone: "", scheduled_time: "" });
      setSelectedCell(null);
      fetchSchedule();
    } catch (e) {
      toast.error("Error adding schedule item");
    }
  };

  const deleteScheduleItem = async (itemId) => {
    try {
      await axios.delete(`${API}/schedule/${itemId}`);
      setSchedule(schedule.filter(s => s.id !== itemId));
      toast.success("Job removed from schedule");
    } catch (e) {
      toast.error("Error removing job");
    }
  };

  const sendReminder = async (item) => {
    if (!item.contact_email) {
      toast.error("No email address for this contact");
      return;
    }
    
    setSendingReminder(item.id);
    try {
      await axios.post(`${API}/schedule/${item.id}/send-reminder`);
      toast.success(`Reminder sent to ${item.contact_email}`);
      fetchSchedule();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to send reminder");
    }
    setSendingReminder(null);
  };

  const openAddModal = (crew, day) => {
    setSelectedCell({ crew, day });
    setShowAddModal(true);
    setSearchQuery("");
  };

  const selectContact = (contact) => {
    setNewJob({
      ...newJob,
      contact_id: contact.id,
      contact_name: contact.name,
      contact_email: contact.email || "",
      contact_phone: contact.phone || "",
      address: contact.address || newJob.address,
      job_name: contact.name
    });
  };

  const getJobsForCell = (crew, day) => {
    return schedule.filter((item) => item.crew === crew && item.day === day);
  };

  const getJobTypeInfo = (type) => {
    return jobTypes.find((jt) => jt.id === type) || jobTypes[0];
  };

  const filteredContacts = contacts.filter(c => 
    c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.address?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.email?.toLowerCase().includes(searchQuery.toLowerCase())
  ).slice(0, 5);

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="schedule-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Calendar className="w-8 h-8 text-firestone-orange" />
            Build Schedule
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Drag jobs to reschedule • Click cell to add</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={syncAllToCalendar}
            disabled={syncingAllCalendar || schedule.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
            data-testid="sync-all-calendar-btn"
          >
            {syncingAllCalendar ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CalendarPlus className="w-4 h-4" />
            )}
            Sync to Google Calendar
          </button>
          <div className="text-sm text-zinc-500">
            {schedule.length} jobs this week
          </div>
        </div>
      </div>

      {/* Weather Banner */}
      {weather && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-xl p-4 border ${
            weather.current?.can_work 
              ? "bg-green-500/10 border-green-500/30" 
              : "bg-red-500/10 border-red-500/30"
          }`}
        >
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="text-4xl">{weather.current?.icon}</div>
              <div>
                <p className="font-heading font-semibold text-lg">
                  {weather.location} - {weather.current?.temperature}°F
                </p>
                <p className="text-sm text-zinc-400">{weather.current?.description}</p>
              </div>
            </div>
            <div className={`px-3 py-1 rounded-full text-sm font-medium ${
              weather.current?.can_work 
                ? "bg-green-500/20 text-green-400" 
                : "bg-red-500/20 text-red-400"
            }`}>
              {weather.roofing_advisory}
            </div>
          </div>
          
          {/* 7-Day Forecast Mini */}
          <div className="grid grid-cols-7 gap-2 mt-4">
            {weather.daily?.slice(0, 7).map((day, i) => (
              <div 
                key={i} 
                className={`text-center p-2 rounded-lg ${
                  !day.can_work ? "bg-red-500/10" : "bg-zinc-800/30"
                }`}
              >
                <p className="text-xs text-zinc-500">{format(new Date(day.date), "EEE")}</p>
                <p className="text-xl my-1">{day.icon}</p>
                <p className="text-xs font-medium">{Math.round(day.high)}°</p>
                {!day.can_work && (
                  <AlertTriangle className="w-3 h-3 text-red-400 mx-auto mt-1" />
                )}
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Week Navigation */}
      <div className="flex items-center justify-between glass-card rounded-xl p-4">
        <button
          onClick={() => setCurrentWeek(subWeeks(currentWeek, 1))}
          className="p-2 hover:bg-zinc-800/50 rounded-lg transition-colors"
          data-testid="prev-week-btn"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <p className="font-heading font-semibold text-lg">
            Week of {format(currentWeek, "MMM d, yyyy")}
          </p>
          <p className="text-sm text-zinc-500">
            {format(currentWeek, "MMMM yyyy")}
          </p>
        </div>
        <button
          onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))}
          className="p-2 hover:bg-zinc-800/50 rounded-lg transition-colors"
          data-testid="next-week-btn"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Job Type Legend */}
      <div className="flex gap-4 flex-wrap">
        {jobTypes.map((type) => (
          <div key={type.id} className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${type.color}`} />
            <span className="text-sm text-zinc-400">{type.label}</span>
          </div>
        ))}
      </div>

      {/* Schedule Grid with Drag-and-Drop */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="glass-card rounded-xl overflow-hidden">
          {/* Desktop Grid */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-zinc-900/50">
                  <th className="p-4 text-left font-heading font-semibold text-sm border-b border-zinc-800/50 w-24">
                    Crew
                  </th>
                  {days.map((day, index) => (
                    <th
                      key={day}
                      className="p-4 text-left font-heading font-semibold text-sm border-b border-zinc-800/50"
                    >
                      <div>
                        <span>{day}</span>
                        <span className="text-zinc-500 text-xs block">
                          {format(addDays(currentWeek, index), "MMM d")}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {crews.map((crew) => (
                  <tr key={crew} className="border-b border-zinc-800/30">
                    <td className="p-4 font-heading font-semibold bg-zinc-900/30">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-zinc-500" />
                        <span className="text-firestone-orange">Crew {crew}</span>
                      </div>
                    </td>
                    {days.map((day) => {
                      const jobs = getJobsForCell(crew, day);
                      const droppableId = `${crew}-${day}`;
                      return (
                        <td
                          key={day}
                          className="p-2 min-w-[180px] align-top"
                        >
                          <Droppable droppableId={droppableId} isDropDisabled={false} isCombineEnabled={false}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.droppableProps}
                                className={`min-h-[120px] rounded-lg p-1 transition-colors ${
                                  snapshot.isDraggingOver ? "bg-firestone-orange/10 ring-2 ring-firestone-orange/30" : ""
                                }`}
                                onClick={() => openAddModal(crew, day)}
                                data-testid={`cell-crew${crew}-${day.toLowerCase()}`}
                              >
                                {jobs.map((job, index) => {
                                  const typeInfo = getJobTypeInfo(job.job_type);
                                  const TypeIcon = typeInfo.icon;
                                  return (
                                    <Draggable key={job.id} draggableId={job.id} index={index}>
                                      {(provided, snapshot) => (
                                        <motion.div
                                          ref={provided.innerRef}
                                          {...provided.draggableProps}
                                          {...provided.dragHandleProps}
                                          initial={{ opacity: 0, scale: 0.95 }}
                                          animate={{ opacity: 1, scale: 1 }}
                                          className={`p-2.5 rounded-lg mb-2 relative group cursor-grab ${
                                            snapshot.isDragging ? "shadow-xl ring-2 ring-firestone-orange" : ""
                                          } ${
                                            job.job_type === "new"
                                              ? "bg-firestone-orange/20 border border-firestone-orange/30"
                                              : job.job_type === "repair"
                                              ? "bg-firestone-amber/20 border border-firestone-amber/30"
                                              : "bg-blue-500/20 border border-blue-500/30"
                                          }`}
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <div className="flex items-start gap-2">
                                            <TypeIcon className={`w-4 h-4 mt-0.5 ${typeInfo.textColor}`} />
                                            <div className="flex-1 min-w-0">
                                              <p className="font-medium text-sm truncate">
                                                {job.job_name}
                                              </p>
                                              {job.scheduled_time && (
                                                <p className="text-xs text-zinc-400 flex items-center gap-1">
                                                  <Clock className="w-3 h-3" />
                                                  {job.scheduled_time}
                                                </p>
                                              )}
                                              {job.address && (
                                                <p className="text-xs text-zinc-500 truncate flex items-center gap-1">
                                                  <MapPin className="w-3 h-3" />
                                                  {job.address}
                                                </p>
                                              )}
                                            </div>
                                          </div>
                                          
                                          {/* Action buttons */}
                                          <div className="absolute -top-1 -right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {/* Google Calendar Sync */}
                                            <button
                                              onClick={(e) => { e.stopPropagation(); syncToCalendar(job); }}
                                              disabled={syncingCalendar === job.id}
                                              className={`p-1.5 rounded-full shadow ${
                                                job.google_calendar_event_id 
                                                  ? "bg-green-600 text-white" 
                                                  : "bg-blue-600 hover:bg-blue-700 text-white"
                                              }`}
                                              title={job.google_calendar_event_id ? "Synced to Calendar" : "Add to Google Calendar"}
                                            >
                                              {syncingCalendar === job.id ? (
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                              ) : job.google_calendar_event_id ? (
                                                <CheckCircle className="w-3 h-3" />
                                              ) : (
                                                <CalendarPlus className="w-3 h-3" />
                                              )}
                                            </button>
                                            {/* Email Reminder */}
                                            {job.contact_email && (
                                              <button
                                                onClick={(e) => { e.stopPropagation(); sendReminder(job); }}
                                                disabled={sendingReminder === job.id}
                                                className={`p-1.5 rounded-full shadow ${
                                                  job.reminder_sent 
                                                    ? "bg-green-600 text-white" 
                                                    : "bg-purple-600 hover:bg-purple-700 text-white"
                                                }`}
                                                title={job.reminder_sent ? "Email sent" : "Send email reminder"}
                                              >
                                                {sendingReminder === job.id ? (
                                                  <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : job.reminder_sent ? (
                                                  <CheckCircle className="w-3 h-3" />
                                                ) : (
                                                  <Mail className="w-3 h-3" />
                                                )}
                                              </button>
                                            )}
                                            {/* SMS Reminder */}
                                            {job.contact_phone && (
                                              <button
                                                onClick={(e) => { e.stopPropagation(); sendSMSReminder(job); }}
                                                disabled={sendingSMS === job.id}
                                                className={`p-1.5 rounded-full shadow ${
                                                  job.sms_reminder_sent 
                                                    ? "bg-green-600 text-white" 
                                                    : "bg-teal-600 hover:bg-teal-700 text-white"
                                                }`}
                                                title={job.sms_reminder_sent ? "SMS sent" : "Send SMS reminder"}
                                              >
                                                {sendingSMS === job.id ? (
                                                  <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : job.sms_reminder_sent ? (
                                                  <CheckCircle className="w-3 h-3" />
                                                ) : (
                                                  <MessageSquare className="w-3 h-3" />
                                                )}
                                              </button>
                                            )}
                                            {/* Delete */}
                                            <button
                                              onClick={(e) => { e.stopPropagation(); deleteScheduleItem(job.id); }}
                                              className="p-1.5 bg-red-600 hover:bg-red-700 rounded-full text-white shadow"
                                              title="Remove from schedule"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          </div>
                                        </motion.div>
                                      )}
                                    </Draggable>
                                  );
                                })}
                                {provided.placeholder}
                                {jobs.length === 0 && (
                                  <div className="flex items-center justify-center h-full min-h-[100px] text-zinc-600 hover:text-zinc-400 transition-colors cursor-pointer">
                                    <Plus className="w-5 h-5" />
                                  </div>
                                )}
                              </div>
                            )}
                          </Droppable>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile View */}
          <div className="md:hidden p-4 space-y-4">
            {crews.map((crew) => (
              <div key={crew} className="bg-zinc-900/30 rounded-xl p-4">
                <h3 className="font-heading font-semibold text-firestone-orange mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Crew {crew}
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {days.map((day, index) => {
                    const jobs = getJobsForCell(crew, day);
                    return (
                      <div
                        key={day}
                        onClick={() => openAddModal(crew, day)}
                        className="p-3 bg-zinc-800/50 rounded-lg cursor-pointer hover:bg-zinc-800 transition-colors"
                      >
                        <p className="text-xs text-zinc-500 mb-1">
                          {day} {format(addDays(currentWeek, index), "M/d")}
                        </p>
                        {jobs.length > 0 ? (
                          jobs.map((job) => (
                            <div key={job.id} className="text-sm">
                              <p className="font-medium truncate">{job.job_name}</p>
                              {job.scheduled_time && (
                                <p className="text-xs text-zinc-400">{job.scheduled_time}</p>
                              )}
                            </div>
                          ))
                        ) : (
                          <p className="text-zinc-600 text-sm">+ Add</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </DragDropContext>

      {/* Add Job Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="font-heading text-xl font-semibold">
                  Schedule Job - Crew {selectedCell?.crew}, {selectedCell?.day}
                </h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Contact Search */}
                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Link to Contact (Optional)</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                      placeholder="Search contacts..."
                      data-testid="schedule-contact-search"
                    />
                  </div>
                  {searchQuery && filteredContacts.length > 0 && (
                    <div className="mt-2 bg-zinc-900 border border-zinc-800 rounded-lg max-h-40 overflow-y-auto">
                      {filteredContacts.map((contact) => (
                        <button
                          key={contact.id}
                          onClick={() => { selectContact(contact); setSearchQuery(""); }}
                          className="w-full p-3 text-left hover:bg-zinc-800 flex items-center gap-3 border-b border-zinc-800 last:border-0"
                        >
                          <div className="w-8 h-8 rounded-full bg-firestone-orange/20 text-firestone-orange flex items-center justify-center font-medium text-sm">
                            {contact.name?.charAt(0)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{contact.name}</p>
                            <p className="text-xs text-zinc-500 truncate">{contact.address}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {newJob.contact_id && (
                    <div className="mt-2 p-3 bg-green-500/10 border border-green-500/30 rounded-lg flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-400" />
                        <span className="text-sm">Linked to: {newJob.contact_name}</span>
                      </div>
                      <button
                        onClick={() => setNewJob({ ...newJob, contact_id: null, contact_name: "", contact_email: "", contact_phone: "" })}
                        className="text-xs text-zinc-400 hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Job Name / Customer *</label>
                  <input
                    type="text"
                    value={newJob.job_name}
                    onChange={(e) => setNewJob({ ...newJob, job_name: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    placeholder="Smith Residence"
                    data-testid="schedule-job-name"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Job Type</label>
                  <div className="grid grid-cols-3 gap-2">
                    {jobTypes.map((type) => (
                      <button
                        key={type.id}
                        onClick={() => setNewJob({ ...newJob, job_type: type.id })}
                        className={`p-3 rounded-lg border transition-all ${
                          newJob.job_type === type.id
                            ? "border-firestone-orange bg-firestone-orange/10"
                            : "border-zinc-800 hover:border-zinc-700"
                        }`}
                        data-testid={`job-type-${type.id}`}
                      >
                        <type.icon className={`w-5 h-5 mx-auto mb-1 ${
                          newJob.job_type === type.id ? "text-firestone-orange" : "text-zinc-500"
                        }`} />
                        <p className="text-xs">{type.label}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Scheduled Time</label>
                  <select
                    value={newJob.scheduled_time}
                    onChange={(e) => setNewJob({ ...newJob, scheduled_time: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    data-testid="schedule-time"
                  >
                    <option value="">Select time...</option>
                    {timeSlots.map((time) => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Address</label>
                  <input
                    type="text"
                    value={newJob.address}
                    onChange={(e) => setNewJob({ ...newJob, address: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    placeholder="123 Main St, Medina"
                    data-testid="schedule-address"
                  />
                </div>

                {newJob.contact_email && (
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <label className="text-xs text-zinc-500 block mb-2">Contact Email</label>
                      <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg">
                        <Mail className="w-4 h-4 text-zinc-500" />
                        <span className="text-sm truncate">{newJob.contact_email}</span>
                      </div>
                    </div>
                    {newJob.contact_phone && (
                      <div className="flex-1">
                        <label className="text-xs text-zinc-500 block mb-2">Phone</label>
                        <div className="flex items-center gap-2 px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg">
                          <Phone className="w-4 h-4 text-zinc-500" />
                          <span className="text-sm truncate">{newJob.contact_phone}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Notes (Optional)</label>
                  <textarea
                    value={newJob.notes}
                    onChange={(e) => setNewJob({ ...newJob, notes: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none resize-none"
                    rows={2}
                    placeholder="Special instructions..."
                    data-testid="schedule-notes"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-3 bg-zinc-800 text-white rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={addScheduleItem}
                  disabled={!newJob.job_name}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium disabled:opacity-50"
                  data-testid="save-schedule-btn"
                >
                  Schedule Job
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SchedulePage;
