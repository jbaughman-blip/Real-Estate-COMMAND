import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  ExternalLink, Copy, Send, FileText, Image as ImageIcon, CheckCircle,
  Clock, Home, User, Mail, Phone, MapPin, Loader2, RefreshCw
} from "lucide-react";

const CustomerPortalPage = ({ currentUser, API }) => {
  const [contacts, setContacts] = useState([]);
  const [portalLinks, setPortalLinks] = useState({});
  const [documents, setDocuments] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [generatingFor, setGeneratingFor] = useState(null);
  
  // Document creation state
  const [showDocCreate, setShowDocCreate] = useState(null);
  const [docType, setDocType] = useState("contract");
  const [docName, setDocName] = useState("");

  const fetchContacts = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/contacts?rep_id=${currentUser.id}`);
      setContacts(res.data);
      
      // Fetch documents for each contact
      const docsMap = {};
      for (const contact of res.data) {
        try {
          const docsRes = await axios.get(`${API}/documents?contact_id=${contact.id}`);
          docsMap[contact.id] = docsRes.data;
        } catch (e) {
          docsMap[contact.id] = [];
        }
      }
      setDocuments(docsMap);
    } catch (e) {
      console.error("Error fetching contacts:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const generatePortalLink = async (contactId) => {
    setGeneratingFor(contactId);
    try {
      const res = await axios.post(`${API}/portal/generate-link?contact_id=${contactId}`);
      setPortalLinks(prev => ({ ...prev, [contactId]: res.data.portal_url }));
      toast.success("Portal link generated!");
    } catch (e) {
      toast.error("Failed to generate link");
    }
    setGeneratingFor(null);
  };

  const copyLink = (link) => {
    navigator.clipboard.writeText(link);
    toast.success("Link copied to clipboard!");
  };

  const createDocument = async (contactId) => {
    if (!docName.trim()) {
      toast.error("Please enter a document name");
      return;
    }
    
    try {
      await axios.post(`${API}/documents`, {
        contact_id: contactId,
        document_type: docType,
        document_name: docName
      });
      toast.success("Document created!");
      setShowDocCreate(null);
      setDocType("contract");
      setDocName("");
      fetchContacts();
    } catch (e) {
      toast.error("Failed to create document");
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "lead": return "bg-blue-500/20 text-blue-400";
      case "inspection_scheduled": return "bg-yellow-500/20 text-yellow-400";
      case "approved": return "bg-purple-500/20 text-purple-400";
      case "in_progress": return "bg-orange-500/20 text-orange-400";
      case "completed": return "bg-green-500/20 text-green-400";
      default: return "bg-zinc-500/20 text-zinc-400";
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
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="customer-portal-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <ExternalLink className="w-8 h-8 text-firestone-orange" />
            Customer Portal
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Generate portal links for customers to view their project status</p>
        </div>
        <button
          onClick={fetchContacts}
          className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {/* Info Card */}
      <div className="glass-card rounded-xl p-4 border-firestone-orange/30">
        <h3 className="font-semibold mb-2 text-firestone-orange">How Customer Portals Work</h3>
        <ul className="text-sm text-zinc-400 space-y-1">
          <li>• Generate a unique link for each customer</li>
          <li>• Customers can view job status, photos, and sign documents</li>
          <li>• No login required - secure token-based access</li>
          <li>• Links expire after 30 days</li>
        </ul>
      </div>

      {/* Contact List */}
      <div className="space-y-4">
        {contacts.length === 0 ? (
          <div className="glass-card rounded-xl p-12 text-center">
            <User className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
            <h3 className="font-heading text-lg font-semibold mb-2">No Contacts Yet</h3>
            <p className="text-zinc-500 text-sm">Add contacts in the CRM to generate portal links</p>
          </div>
        ) : (
          contacts.map(contact => (
            <motion.div
              key={contact.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-xl overflow-hidden"
            >
              {/* Contact Header */}
              <div className="p-4 border-b border-zinc-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold">
                      {contact.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-heading font-semibold">{contact.name}</h3>
                      <div className="flex items-center gap-3 text-sm text-zinc-400">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {contact.address}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(contact.status)}`}>
                    {contact.status?.replace("_", " ")}
                  </span>
                </div>
              </div>

              {/* Portal Link Section */}
              <div className="p-4 bg-zinc-900/30">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium mb-1">Customer Portal Link</p>
                    {portalLinks[contact.id] ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={portalLinks[contact.id]}
                          readOnly
                          className="w-80 px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-xs text-zinc-400"
                        />
                        <button
                          onClick={() => copyLink(portalLinks[contact.id])}
                          className="p-2 hover:bg-zinc-800 rounded-lg"
                          title="Copy Link"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <a
                          href={portalLinks[contact.id]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 hover:bg-zinc-800 rounded-lg text-blue-400"
                          title="Open Portal"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    ) : (
                      <p className="text-xs text-zinc-500">No link generated yet</p>
                    )}
                  </div>
                  <button
                    onClick={() => generatePortalLink(contact.id)}
                    disabled={generatingFor === contact.id}
                    className="px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg text-sm font-medium flex items-center gap-2 disabled:opacity-50"
                  >
                    {generatingFor === contact.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ExternalLink className="w-4 h-4" />
                    )}
                    {portalLinks[contact.id] ? "Regenerate" : "Generate Link"}
                  </button>
                </div>
              </div>

              {/* Documents Section */}
              <div className="p-4 border-t border-zinc-800">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium">Documents for Signing</p>
                  <button
                    onClick={() => setShowDocCreate(contact.id)}
                    className="text-xs text-firestone-orange hover:underline"
                  >
                    + Add Document
                  </button>
                </div>
                
                {documents[contact.id]?.length > 0 ? (
                  <div className="space-y-2">
                    {documents[contact.id].map(doc => (
                      <div key={doc.id} className="flex items-center justify-between p-2 bg-zinc-900/50 rounded-lg">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-zinc-400" />
                          <span className="text-sm">{doc.document_name}</span>
                          <span className="text-xs text-zinc-500">({doc.document_type})</span>
                        </div>
                        <span className={`text-xs ${doc.signed ? "text-green-400" : "text-yellow-400"}`}>
                          {doc.signed ? (
                            <span className="flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Signed</span>
                          ) : (
                            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Pending</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">No documents yet</p>
                )}
              </div>

              {/* Document Creation Modal */}
              {showDocCreate === contact.id && (
                <div className="p-4 border-t border-zinc-800 bg-zinc-900/50">
                  <div className="flex gap-3">
                    <select
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                      className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm"
                    >
                      <option value="contract">Contract</option>
                      <option value="warranty">Warranty</option>
                      <option value="completion">Completion</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Document name..."
                      value={docName}
                      onChange={(e) => setDocName(e.target.value)}
                      className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm"
                    />
                    <button
                      onClick={() => createDocument(contact.id)}
                      className="px-4 py-2 bg-firestone-orange text-white rounded-lg text-sm"
                    >
                      Create
                    </button>
                    <button
                      onClick={() => {
                        setShowDocCreate(null);
                        setDocName("");
                      }}
                      className="px-4 py-2 bg-zinc-800 rounded-lg text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

export default CustomerPortalPage;
