import { useState, useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  Calendar, Settings, Activity, BarChart3, Wrench, Clock,
  CheckCircle, XCircle, RefreshCw, Save, Loader2, Play, Pause,
  Trash2, Users, MapPin, Bell, Zap, CalendarCheck, CalendarX
} from "lucide-react";

const API = process.env.REACT_APP_BACKEND_URL || "";

const AISchedulingAgentPage = () => {
  const [activeTab, setActiveTab] = useState("setup");
  const [config, setConfig] = useState({
    enabled: false,
    google_calendar_connected: false,
    google_calendar_id: "",
    default_appointment_duration: 60,
    buffer_time_minutes: 15,
    working_hours_start: "08:00",
    working_hours_end: "18:00",
    working_days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
    auto_schedule_inspections: true,
    auto_schedule_followups: true,
    send_reminders: true,
    reminder_hours_before: 24,
    sms_reminders: true,
    email_reminders: true,
    optimize_routes: true,
    max_appointments_per_day: 8,
    allow_customer_self_schedule: true,
    booking_page_url: ""
  });
  const [upcomingAppointments, setUpcomingAppointments] = useState([
    { id: 1, title: "Roof Inspection - Smith", date: "2024-02-26", time: "09:00", duration: 60, type: "inspection", address: "123 Main St" },
    { id: 2, title: "Follow-up - Johnson", date: "2024-02-26", time: "11:00", duration: 30, type: "followup", address: "456 Oak Ave" },
    { id: 3, title: "Material Delivery - Williams", date: "2024-02-26", time: "14:00", duration: 120, type: "delivery", address: "789 Pine Rd" }
  ]);
  const [activityLog, setActivityLog] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, activityRes, analyticsRes] = await Promise.all([
        axios.get(`${API}/api/ai-agents/scheduling-agent/config`),
        axios.get(`${API}/api/ai-agents/scheduling-agent/activity?limit=50`),
        axios.get(`${API}/api/ai-agents/scheduling-agent/analytics`)
      ]);
      if (configRes.data.config) setConfig(prev => ({ ...prev, ...configRes.data.config }));
      else if (configRes.data.enabled !== undefined) setConfig(prev => ({ ...prev, ...configRes.data }));
      setActivityLog(activityRes.data.logs || []);
      setAnalytics(analyticsRes.data || {});
    } catch (e) {
      console.error("Failed to fetch data:", e);
    }
    setLoading(false);
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      await axios.post(`${API}/api/ai-agents/scheduling-agent/config`, config);
      toast.success("Configuration saved!");
    } catch (e) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const connectGoogleCalendar = () => {
    toast.info("Google Calendar OAuth would open here");
    // In production, this would redirect to Google OAuth
  };

  const tabs = [
    { id: "setup", label: "Setup", icon: Settings },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "config", label: "Configuration", icon: Wrench },
    { id: "booking", label: "Booking Page", icon: CalendarCheck },
    { id: "activity", label: "Activity Log", icon: Activity },
    { id: "analytics", label: "Analytics", icon: BarChart3 }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white" data-testid="ai-scheduling-agent-page">
      {/* Header */}
      <div className="border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
              <Calendar className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold">AI Scheduling Agent</h1>
              <p className="text-sm text-zinc-400">Automated appointment scheduling & calendar management</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
              config.enabled ? "bg-green-500/20 text-green-400" : "bg-zinc-700 text-zinc-400"
            }`}>
              {config.enabled ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {config.enabled ? "Active" : "Inactive"}
            </div>
            
            <button
              onClick={() => {
                setConfig(prev => ({ ...prev, enabled: !prev.enabled }));
                saveConfig();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
                config.enabled ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"
              }`}
            >
              {config.enabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {config.enabled ? "Disable" : "Enable"}
            </button>
            
            <button onClick={fetchData} className="p-2 hover:bg-zinc-800 rounded-lg">
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 py-3 border-b border-zinc-800">
        <div className="flex gap-1 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id ? "bg-emerald-500/20 text-emerald-400" : "text-zinc-400 hover:text-white hover:bg-zinc-800"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        {/* Setup Tab */}
        {activeTab === "setup" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Calendar Setup</h2>
                <p className="text-sm text-zinc-400">Connect your calendar to enable AI scheduling</p>
              </div>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-sm font-medium text-white">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save
              </button>
            </div>

            {/* Google Calendar Connection */}
            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Calendar className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h3 className="font-medium">Google Calendar</h3>
                    <p className="text-sm text-zinc-400">Sync appointments with Google Calendar</p>
                  </div>
                </div>
                <button
                  onClick={connectGoogleCalendar}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    config.google_calendar_connected 
                      ? "bg-green-500/20 text-green-400" 
                      : "bg-blue-500 text-white hover:bg-blue-600"
                  }`}
                >
                  {config.google_calendar_connected ? "Connected" : "Connect"}
                </button>
              </div>
              
              {!config.google_calendar_connected && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-sm text-amber-400">
                  Connect Google Calendar to enable automatic scheduling and sync
                </div>
              )}
            </div>

            {/* Working Hours */}
            <div className="space-y-4">
              <h3 className="font-medium">Working Hours</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Start Time</label>
                  <input type="time" value={config.working_hours_start} onChange={(e) => setConfig(prev => ({ ...prev, working_hours_start: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">End Time</label>
                  <input type="time" value={config.working_hours_end} onChange={(e) => setConfig(prev => ({ ...prev, working_hours_end: e.target.value }))} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>
              
              <div>
                <label className="block text-sm text-zinc-400 mb-2">Working Days</label>
                <div className="flex flex-wrap gap-2">
                  {["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"].map(day => (
                    <button
                      key={day}
                      onClick={() => {
                        setConfig(prev => ({
                          ...prev,
                          working_days: prev.working_days.includes(day)
                            ? prev.working_days.filter(d => d !== day)
                            : [...prev.working_days, day]
                        }));
                      }}
                      className={`px-3 py-1.5 rounded-lg text-sm capitalize ${
                        config.working_days.includes(day)
                          ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                          : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Calendar Tab */}
        {activeTab === "calendar" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Upcoming Appointments</h2>
              <button className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-sm font-medium text-white">
                <CalendarCheck className="w-4 h-4" /> New Appointment
              </button>
            </div>

            <div className="space-y-3">
              {upcomingAppointments.map(apt => (
                <div key={apt.id} className="flex items-center gap-4 p-4 bg-zinc-900/50 rounded-xl border border-zinc-800 hover:border-zinc-700 transition-colors">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    apt.type === "inspection" ? "bg-blue-500/20" :
                    apt.type === "followup" ? "bg-amber-500/20" :
                    "bg-green-500/20"
                  }`}>
                    {apt.type === "inspection" ? <Clock className="w-6 h-6 text-blue-400" /> :
                     apt.type === "followup" ? <Users className="w-6 h-6 text-amber-400" /> :
                     <MapPin className="w-6 h-6 text-green-400" />}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium">{apt.title}</h3>
                    <p className="text-sm text-zinc-400">{apt.address}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{apt.time}</p>
                    <p className="text-sm text-zinc-400">{apt.date} · {apt.duration} min</p>
                  </div>
                  <button className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white">
                    <CalendarX className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
              <h3 className="font-medium mb-3">Today's Summary</h3>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-emerald-400">3</p>
                  <p className="text-xs text-zinc-400">Appointments</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-blue-400">3.5h</p>
                  <p className="text-xs text-zinc-400">Scheduled</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-amber-400">4.5h</p>
                  <p className="text-xs text-zinc-400">Available</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Configuration Tab */}
        {activeTab === "config" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Scheduling Rules</h2>
              <button onClick={saveConfig} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-sm font-medium text-white">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Default Duration (min)</label>
                  <input type="number" value={config.default_appointment_duration} onChange={(e) => setConfig(prev => ({ ...prev, default_appointment_duration: parseInt(e.target.value) }))} min={15} max={240} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Buffer Time (min)</label>
                  <input type="number" value={config.buffer_time_minutes} onChange={(e) => setConfig(prev => ({ ...prev, buffer_time_minutes: parseInt(e.target.value) }))} min={0} max={60} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Max Appointments/Day</label>
                  <input type="number" value={config.max_appointments_per_day} onChange={(e) => setConfig(prev => ({ ...prev, max_appointments_per_day: parseInt(e.target.value) }))} min={1} max={20} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Reminder (hours before)</label>
                  <input type="number" value={config.reminder_hours_before} onChange={(e) => setConfig(prev => ({ ...prev, reminder_hours_before: parseInt(e.target.value) }))} min={1} max={72} className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg" />
                </div>
              </div>

              <div className="space-y-3 pt-4">
                <ToggleField label="Auto-Schedule Inspections" description="AI will find optimal times for roof inspections" checked={config.auto_schedule_inspections} onChange={(v) => setConfig(prev => ({ ...prev, auto_schedule_inspections: v }))} />
                <ToggleField label="Auto-Schedule Follow-ups" description="Automatically schedule follow-up appointments" checked={config.auto_schedule_followups} onChange={(v) => setConfig(prev => ({ ...prev, auto_schedule_followups: v }))} />
                <ToggleField label="Route Optimization" description="Group appointments by location to minimize travel" checked={config.optimize_routes} onChange={(v) => setConfig(prev => ({ ...prev, optimize_routes: v }))} />
                <ToggleField label="SMS Reminders" description="Send text reminders before appointments" checked={config.sms_reminders} onChange={(v) => setConfig(prev => ({ ...prev, sms_reminders: v }))} />
                <ToggleField label="Email Reminders" description="Send email reminders before appointments" checked={config.email_reminders} onChange={(v) => setConfig(prev => ({ ...prev, email_reminders: v }))} />
              </div>
            </div>
          </div>
        )}

        {/* Booking Page Tab */}
        {activeTab === "booking" && (
          <div className="max-w-2xl space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Customer Booking Page</h2>
                <p className="text-sm text-zinc-400">Allow customers to self-schedule appointments</p>
              </div>
            </div>

            <div className="space-y-4">
              <ToggleField label="Enable Self-Scheduling" description="Customers can book appointments directly" checked={config.allow_customer_self_schedule} onChange={(v) => setConfig(prev => ({ ...prev, allow_customer_self_schedule: v }))} />

              {config.allow_customer_self_schedule && (
                <>
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
                    <h3 className="font-medium text-emerald-400 mb-2">Your Booking Page</h3>
                    <div className="flex items-center gap-2">
                      <input 
                        type="text" 
                        readOnly 
                        value="https://firestone.bookings.com/schedule" 
                        className="flex-1 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm"
                      />
                      <button className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-sm font-medium">
                        Copy
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-zinc-900/50 rounded-xl border border-zinc-800">
                    <h3 className="font-medium mb-3">Booking Page Preview</h3>
                    <div className="aspect-video bg-zinc-800 rounded-lg flex items-center justify-center">
                      <div className="text-center">
                        <Calendar className="w-12 h-12 text-zinc-600 mx-auto mb-2" />
                        <p className="text-zinc-500">Booking page preview</p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Activity Log Tab */}
        {activeTab === "activity" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Scheduling Activity</h2>
              <button onClick={fetchData} className="flex items-center gap-2 px-3 py-1.5 bg-zinc-800 rounded-lg text-sm">
                <RefreshCw className="w-4 h-4" /> Refresh
              </button>
            </div>

            {activityLog.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No scheduling activity yet</p>
                <p className="text-sm mt-1">Appointments will appear here once scheduled</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {activityLog.map((log, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-emerald-500/20">
                      <Calendar className="w-5 h-5 text-emerald-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{log.action || "Appointment scheduled"}</p>
                      <p className="text-sm text-zinc-400">{log.details || ""}</p>
                    </div>
                    <span className="text-xs text-zinc-500 shrink-0">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString() : "Now"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Scheduling Analytics</h2>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MetricCard label="Appointments This Week" value="24" trend="up" />
              <MetricCard label="No-Show Rate" value="4.2%" trend="down" />
              <MetricCard label="Avg. Lead Time" value="2.3 days" trend="stable" />
              <MetricCard label="Self-Booked" value="38%" trend="up" />
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Appointment Types</h3>
                <div className="space-y-3">
                  <OutcomeBar label="Inspections" value={50} color="blue" />
                  <OutcomeBar label="Follow-ups" value={25} color="amber" />
                  <OutcomeBar label="Installations" value={15} color="green" />
                  <OutcomeBar label="Deliveries" value={10} color="purple" />
                </div>
              </div>

              <div className="p-6 bg-zinc-900/50 rounded-xl border border-zinc-800">
                <h3 className="font-semibold mb-4">Weekly Summary</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span>Total appointments</span><span className="text-green-400">24</span></div>
                  <div className="flex justify-between"><span>Completed</span><span className="text-green-400">18</span></div>
                  <div className="flex justify-between"><span>Cancelled</span><span className="text-red-400">2</span></div>
                  <div className="flex justify-between"><span>Rescheduled</span><span className="text-amber-400">4</span></div>
                  <div className="flex justify-between"><span>Time utilized</span><span className="text-green-400">87%</span></div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ToggleField = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between p-4 bg-zinc-900/50 rounded-lg border border-zinc-800">
    <div>
      <p className="font-medium">{label}</p>
      <p className="text-sm text-zinc-400">{description}</p>
    </div>
    <button onClick={() => onChange(!checked)} className={`w-12 h-6 rounded-full transition-colors ${checked ? "bg-emerald-500" : "bg-zinc-700"}`}>
      <div className={`w-5 h-5 rounded-full bg-white transition-transform ${checked ? "translate-x-6" : "translate-x-0.5"}`} />
    </button>
  </div>
);

const MetricCard = ({ label, value, trend }) => (
  <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-800">
    <p className="text-2xl font-bold">{value}</p>
    <p className="text-xs text-zinc-400">{label}</p>
    <span className={`text-xs ${trend === "up" ? "text-green-400" : trend === "down" ? "text-green-400" : "text-zinc-500"}`}>
      {trend === "up" ? "↑ Increasing" : trend === "down" ? "↓ Improving" : "→ Stable"}
    </span>
  </div>
);

const OutcomeBar = ({ label, value, color }) => {
  const colors = { blue: "bg-blue-500", amber: "bg-amber-500", green: "bg-green-500", purple: "bg-purple-500" };
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-zinc-400">{value}%</span>
      </div>
      <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
        <div className={`h-full ${colors[color]} rounded-full`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
};

export default AISchedulingAgentPage;
