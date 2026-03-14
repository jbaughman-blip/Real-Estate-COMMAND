import { useState } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { X, Mail, Send, Users, CheckCircle, AlertCircle, Loader2 } from "lucide-react";

const BatchEmailModal = ({ isOpen, onClose, contacts, currentUser, API }) => {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selectedContacts, setSelectedContacts] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [results, setResults] = useState(null);

  const contactsWithEmail = contacts.filter(c => c.email);

  const toggleContact = (contactId) => {
    setSelectedContacts(prev => 
      prev.includes(contactId) 
        ? prev.filter(id => id !== contactId)
        : [...prev, contactId]
    );
  };

  const selectAll = () => {
    setSelectedContacts(contactsWithEmail.map(c => c.id));
  };

  const deselectAll = () => {
    setSelectedContacts([]);
  };

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) {
      toast.error("Please enter subject and message");
      return;
    }
    if (selectedContacts.length === 0) {
      toast.error("Please select at least one contact");
      return;
    }

    setIsSending(true);
    try {
      const res = await axios.post(`${API}/emails/batch`, {
        rep_id: currentUser.id,
        contact_ids: selectedContacts,
        subject: subject,
        body: body
      });
      setResults(res.data);
      toast.success(`Sent ${res.data.sent} emails successfully!`);
    } catch (e) {
      toast.error("Failed to send emails");
      console.error(e);
    }
    setIsSending(false);
  };

  const resetForm = () => {
    setSubject("");
    setBody("");
    setSelectedContacts([]);
    setResults(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-card rounded-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-firestone-orange" />
            <h2 className="font-heading font-semibold">Batch Email</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {results ? (
          /* Results View */
          <div className="p-6">
            <div className="text-center mb-6">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-3" />
              <h3 className="font-heading text-xl font-bold">Emails Sent!</h3>
            </div>
            
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-green-500">{results.sent}</p>
                <p className="text-xs text-zinc-500">Sent</p>
              </div>
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-yellow-500">{results.skipped}</p>
                <p className="text-xs text-zinc-500">Skipped</p>
              </div>
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-red-500">{results.failed}</p>
                <p className="text-xs text-zinc-500">Failed</p>
              </div>
            </div>

            <div className="space-y-2 max-h-40 overflow-y-auto mb-6">
              {results.details.map((detail, i) => (
                <div key={i} className={`flex items-center justify-between p-2 rounded ${
                  detail.status === "sent" ? "bg-green-500/10" : 
                  detail.status === "skipped" ? "bg-yellow-500/10" : "bg-red-500/10"
                }`}>
                  <span className="text-sm">{detail.contact}</span>
                  <span className={`text-xs ${
                    detail.status === "sent" ? "text-green-400" : 
                    detail.status === "skipped" ? "text-yellow-400" : "text-red-400"
                  }`}>
                    {detail.status} {detail.reason && `- ${detail.reason}`}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={resetForm}
                className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
              >
                Send Another
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-3 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* Compose View */
          <div className="p-6 space-y-4">
            {/* Contact Selection */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm text-zinc-400">
                  <Users className="w-4 h-4 inline mr-1" />
                  Select Recipients ({selectedContacts.length} selected)
                </label>
                <div className="flex gap-2">
                  <button onClick={selectAll} className="text-xs text-firestone-orange hover:underline">
                    Select All
                  </button>
                  <button onClick={deselectAll} className="text-xs text-zinc-500 hover:underline">
                    Clear
                  </button>
                </div>
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 p-2 bg-zinc-900/50 rounded-lg">
                {contactsWithEmail.length === 0 ? (
                  <p className="text-sm text-zinc-500 text-center py-2">No contacts with email addresses</p>
                ) : (
                  contactsWithEmail.map(contact => (
                    <label key={contact.id} className="flex items-center gap-2 p-2 hover:bg-zinc-800/50 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedContacts.includes(contact.id)}
                        onChange={() => toggleContact(contact.id)}
                        className="rounded border-zinc-600"
                      />
                      <span className="text-sm flex-1">{contact.name}</span>
                      <span className="text-xs text-zinc-500">{contact.email}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* Subject */}
            <div>
              <label className="block text-sm text-zinc-400 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter email subject..."
                className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
              />
            </div>

            {/* Body */}
            <div>
              <label className="block text-sm text-zinc-400 mb-1">
                Message <span className="text-zinc-600">(Use [NAME] and [ADDRESS] for personalization)</span>
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Hi [NAME],\n\nI wanted to follow up about your property at [ADDRESS]..."
                rows={6}
                className="w-full px-4 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none resize-none"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={onClose}
                className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleSend}
                disabled={isSending || selectedContacts.length === 0}
                className="flex-1 py-3 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Send to {selectedContacts.length} Contacts
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default BatchEmailModal;
