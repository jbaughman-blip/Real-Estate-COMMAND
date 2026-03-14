import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  Calendar, Clock, Plus, Trash2, Edit2, X, Check,
  Plane, Sun, AlertCircle, Palmtree
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const TimeOffPage = ({ currentUser }) => {
  const [loading, setLoading] = useState(true);
  const [timeOffs, setTimeOffs] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTimeOff, setEditingTimeOff] = useState(null);

  const fetchTimeOff = useCallback(async () => {
    if (!currentUser?.id) return;
    
    try {
      const res = await axios.get(`${API}/time-off/rep/${currentUser.id}?include_past=true`);
      setTimeOffs(res.data.time_off || []);
    } catch (e) {
      console.error("Error fetching time off:", e);
    }
    setLoading(false);
  }, [currentUser?.id]);

  useEffect(() => {
    fetchTimeOff();
  }, [fetchTimeOff]);

  const handleDelete = async (timeOffId) => {
    if (!confirm("Cancel this time off request?")) return;
    
    try {
      await axios.delete(`${API}/time-off/${timeOffId}`);
      toast.success("Time off cancelled");
      fetchTimeOff();
    } catch (e) {
      toast.error("Failed to cancel time off");
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  const today = new Date().toISOString().split('T')[0];
  const currentTimeOff = timeOffs.find(t => t.start_date <= today && t.end_date >= today && t.status !== 'cancelled');
  const upcomingTimeOffs = timeOffs.filter(t => t.start_date > today && t.status !== 'cancelled');
  const pastTimeOffs = timeOffs.filter(t => t.end_date < today || t.status === 'cancelled');

  return (
    <div className="p-4 md:p-6 space-y-6" data-testid="time-off-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <Calendar className="w-8 h-8 text-firestone-orange" />
            Time Off
          </h1>
          <p className="text-zinc-500 text-sm mt-1">
            Schedule time away. You'll be excluded from lead carousel and daily goals won't apply.
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium hover:opacity-90 transition-opacity"
          data-testid="add-time-off-btn"
        >
          <Plus className="w-4 h-4" />
          Request Time Off
        </button>
      </div>

      {/* Currently On Leave */}
      {currentTimeOff && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 rounded-xl"
        >
          <div className="flex items-center gap-3 mb-2">
            <Palmtree className="w-6 h-6 text-amber-500" />
            <div>
              <h3 className="font-semibold text-white">You're Currently on Leave</h3>
              <p className="text-sm text-zinc-400">
                {new Date(currentTimeOff.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - {new Date(currentTimeOff.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-amber-400 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" />
              Excluded from lead carousel
            </span>
            <span className="text-amber-400 flex items-center gap-1">
              <Check className="w-4 h-4" />
              Daily goals scratched
            </span>
          </div>
        </motion.div>
      )}

      {/* Upcoming Time Off */}
      <div>
        <h2 className="font-semibold text-white mb-3 flex items-center gap-2">
          <Plane className="w-5 h-5 text-blue-500" />
          Upcoming Time Off
        </h2>
        
        {upcomingTimeOffs.length === 0 ? (
          <div className="text-center py-8 bg-zinc-900/50 rounded-xl border border-zinc-800">
            <Sun className="w-10 h-10 text-zinc-700 mx-auto mb-2" />
            <p className="text-zinc-500">No upcoming time off scheduled</p>
          </div>
        ) : (
          <div className="space-y-3">
            {upcomingTimeOffs.map((timeOff) => (
              <TimeOffCard 
                key={timeOff.id} 
                timeOff={timeOff} 
                onEdit={() => setEditingTimeOff(timeOff)}
                onDelete={() => handleDelete(timeOff.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Past Time Off */}
      {pastTimeOffs.length > 0 && (
        <div>
          <h2 className="font-semibold text-white mb-3 flex items-center gap-2 opacity-70">
            <Clock className="w-5 h-5 text-zinc-500" />
            Past Time Off
          </h2>
          <div className="space-y-2 opacity-60">
            {pastTimeOffs.slice(0, 5).map((timeOff) => (
              <div 
                key={timeOff.id}
                className={`p-3 bg-zinc-900/30 rounded-lg border border-zinc-800/50 ${
                  timeOff.status === 'cancelled' ? 'line-through' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm text-zinc-400">
                    {new Date(timeOff.start_date).toLocaleDateString()} - {new Date(timeOff.end_date).toLocaleDateString()}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    timeOff.status === 'cancelled' ? 'bg-red-500/20 text-red-400' : 'bg-zinc-700 text-zinc-400'
                  }`}>
                    {timeOff.status === 'cancelled' ? 'Cancelled' : 'Completed'}
                  </span>
                </div>
                {timeOff.reason && (
                  <p className="text-xs text-zinc-500 mt-1">{timeOff.reason}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {(showAddModal || editingTimeOff) && (
          <TimeOffModal
            timeOff={editingTimeOff}
            currentUser={currentUser}
            onClose={() => {
              setShowAddModal(false);
              setEditingTimeOff(null);
            }}
            onSave={() => {
              setShowAddModal(false);
              setEditingTimeOff(null);
              fetchTimeOff();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const TimeOffCard = ({ timeOff, onEdit, onDelete }) => {
  const startDate = new Date(timeOff.start_date);
  const endDate = new Date(timeOff.end_date);
  const daysDiff = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center">
            <Calendar className="w-6 h-6 text-blue-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">
                {startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </span>
              <span className="text-zinc-500">→</span>
              <span className="font-semibold text-white">
                {endDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-sm text-zinc-400">{daysDiff} day{daysDiff > 1 ? 's' : ''}</span>
              {timeOff.reason && (
                <span className="text-sm text-zinc-500">• {timeOff.reason}</span>
              )}
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <Edit2 className="w-4 h-4 text-zinc-400" />
          </button>
          <button
            onClick={onDelete}
            className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4 text-red-400" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const TimeOffModal = ({ timeOff, currentUser, onClose, onSave }) => {
  const [startDate, setStartDate] = useState(timeOff?.start_date || '');
  const [endDate, setEndDate] = useState(timeOff?.end_date || '');
  const [reason, setReason] = useState(timeOff?.reason || '');
  const [notes, setNotes] = useState(timeOff?.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!startDate || !endDate) {
      toast.error("Please select start and end dates");
      return;
    }
    
    if (new Date(endDate) < new Date(startDate)) {
      toast.error("End date must be after start date");
      return;
    }

    setSaving(true);
    try {
      if (timeOff?.id) {
        // Update existing
        await axios.put(`${API}/time-off/${timeOff.id}`, {
          start_date: startDate,
          end_date: endDate,
          reason,
          notes
        });
        toast.success("Time off updated");
      } else {
        // Create new
        await axios.post(`${API}/time-off`, {
          rep_id: currentUser.id,
          start_date: startDate,
          end_date: endDate,
          reason,
          notes
        });
        toast.success("Time off scheduled");
      }
      onSave();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to save time off");
    }
    setSaving(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-zinc-900 rounded-2xl w-full max-w-md overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <h2 className="font-heading text-xl font-bold text-white">
            {timeOff ? 'Edit Time Off' : 'Request Time Off'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-sm text-zinc-400 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate || new Date().toISOString().split('T')[0]}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1">Reason (Optional)</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white"
            >
              <option value="">Select reason...</option>
              <option value="Vacation">Vacation</option>
              <option value="Personal">Personal</option>
              <option value="Sick">Sick</option>
              <option value="Family">Family</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-zinc-400 mb-1">Notes (Optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional details..."
              rows={2}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-white resize-none"
            />
          </div>

          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
            <p className="text-sm text-amber-400">
              <strong>Note:</strong> While on leave:
            </p>
            <ul className="text-xs text-zinc-400 mt-1 space-y-1">
              <li>• You'll be removed from the lead carousel</li>
              <li>• Daily goals will be scratched (no penalties)</li>
              <li>• Turf War points are paused</li>
            </ul>
          </div>

          <button
            onClick={handleSubmit}
            disabled={saving || !startDate || !endDate}
            className="w-full py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Check className="w-5 h-5" />
                {timeOff ? 'Update Time Off' : 'Schedule Time Off'}
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default TimeOffPage;
