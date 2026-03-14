import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  X, Send, FileText, User, MapPin, Phone, Mail, Building,
  Calendar, Hash, DollarSign, Clock, CheckCircle, AlertTriangle,
  Copy, ExternalLink, RefreshCw, Trash2, Eye, Loader2, Link, MessageSquare
} from "lucide-react";

const ContingencyAgreementModal = ({ isOpen, onClose, contact, currentUser, API, onRefresh }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [existingAgreements, setExistingAgreements] = useState([]);
  const [showNewForm, setShowNewForm] = useState(false);
  const [generatedLink, setGeneratedLink] = useState(null);
  
  // Form state
  const [formData, setFormData] = useState({
    insurance_company: "",
    policy_number: "",
    claim_number: "TBD",
    date_of_loss: "",
    cancellation_fee: 500
  });

  useEffect(() => {
    if (isOpen && contact) {
      fetchExistingAgreements();
      setGeneratedLink(null);
    }
  }, [isOpen, contact]);

  const fetchExistingAgreements = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API}/contingency-agreements/contact/${contact.id}`);
      const data = await res.json();
      setExistingAgreements(data.agreements || []);
      // Always show form - users can send new agreements
      setShowNewForm(true);
    } catch (e) {
      console.error("Failed to fetch agreements:", e);
      // Show form even on error
      setShowNewForm(true);
    }
    setIsLoading(false);
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSendAgreement = async () => {
    // Validate required fields
    if (!formData.insurance_company || !formData.policy_number || !formData.date_of_loss) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsSending(true);
    try {
      const res = await fetch(`${API}/contingency-agreements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contact_id: contact.id,
          rep_id: currentUser.id,
          rep_name: currentUser.name,
          homeowner_name: contact.name,
          property_address: contact.address,
          homeowner_phone: contact.phone,
          homeowner_email: contact.email,
          insurance_company: formData.insurance_company,
          policy_number: formData.policy_number,
          claim_number: formData.claim_number || "TBD",
          date_of_loss: formData.date_of_loss,
          cancellation_fee: parseFloat(formData.cancellation_fee) || 500
        })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.detail || "Failed to create agreement");
      }

      const data = await res.json();
      
      // Generate the full signing URL
      const signingUrl = data.full_signing_url || `${window.location.origin}${data.signing_url}`;
      
      // Show the generated link
      setGeneratedLink(signingUrl);
      
      toast.success("Agreement created! Copy the link below to send.");
      
      // Refresh the list
      fetchExistingAgreements();
      onRefresh?.();
      
      // Reset form
      setFormData({
        insurance_company: "",
        policy_number: "",
        claim_number: "TBD",
        date_of_loss: "",
        cancellation_fee: 500
      });
    } catch (e) {
      toast.error(e.message || "Failed to send agreement");
    }
    setIsSending(false);
  };

  const handleVoidAgreement = async (agreementId) => {
    try {
      const res = await fetch(`${API}/contingency-agreements/${agreementId}/void`, {
        method: "PUT"
      });
      if (!res.ok) throw new Error("Failed to void agreement");
      toast.success("Agreement voided");
      fetchExistingAgreements();
    } catch (e) {
      toast.error("Failed to void agreement");
    }
  };

  const handleResendAgreement = async (agreementId) => {
    try {
      const res = await fetch(`${API}/contingency-agreements/${agreementId}/resend`, {
        method: "POST"
      });
      if (!res.ok) throw new Error("Failed to resend agreement");
      const data = await res.json();
      
      const signingUrl = `${window.location.origin}/sign-agreement/${data.token}`;
      navigator.clipboard.writeText(signingUrl);
      toast.success("New signing link copied to clipboard!");
      fetchExistingAgreements();
    } catch (e) {
      toast.error("Failed to resend agreement");
    }
  };

  const copySigningLink = (token) => {
    const url = `${window.location.origin}/sign-agreement/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied!");
  };

  const getStatusBadge = (status) => {
    const styles = {
      sent: "bg-blue-500/20 text-blue-400",
      viewed: "bg-yellow-500/20 text-yellow-400",
      signed: "bg-green-500/20 text-green-400",
      expired: "bg-zinc-500/20 text-zinc-400",
      voided: "bg-red-500/20 text-red-400"
    };
    const icons = {
      sent: Send,
      viewed: Eye,
      signed: CheckCircle,
      expired: Clock,
      voided: Trash2
    };
    const Icon = icons[status] || FileText;
    
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${styles[status] || styles.sent}`}>
        <Icon className="w-3 h-3" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className="bg-zinc-900 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-zinc-800">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <FileText className="w-6 h-6 text-firestone-orange" />
                Contingency Agreement
              </h2>
              <p className="text-sm text-zinc-500 mt-1">Insurance claim authorization for e-signature</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-zinc-400" />
            </button>
          </div>

          <div className="overflow-y-auto max-h-[calc(90vh-80px)] p-6">
            {/* Homeowner Info (Pre-filled) */}
            <div className="bg-zinc-800/50 rounded-xl p-4 mb-6">
              <h3 className="text-sm font-medium text-zinc-400 mb-3">Homeowner Information</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-zinc-500" />
                  <span className="text-white">{contact?.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-zinc-500" />
                  <span className="text-white">{contact?.phone || "No phone"}</span>
                </div>
                <div className="flex items-center gap-2 col-span-2">
                  <MapPin className="w-4 h-4 text-zinc-500" />
                  <span className="text-white">{contact?.address}</span>
                </div>
                <div className="flex items-center gap-2 col-span-2">
                  <Mail className="w-4 h-4 text-zinc-500" />
                  <span className="text-white">{contact?.email || "No email"}</span>
                </div>
              </div>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-firestone-orange animate-spin" />
              </div>
            ) : (
              <>
                {/* Existing Agreements */}
                {existingAgreements.length > 0 && (
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-medium text-zinc-400">Previous Agreements</h3>
                      <button
                        onClick={() => setShowNewForm(!showNewForm)}
                        className="text-sm text-firestone-orange hover:underline"
                      >
                        {showNewForm ? "Hide Form" : "+ New Agreement"}
                      </button>
                    </div>
                    <div className="space-y-3">
                      {existingAgreements.map(agreement => (
                        <div
                          key={agreement.id}
                          className="bg-zinc-800/50 border border-zinc-700 rounded-xl p-4"
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <p className="text-white font-medium">{agreement.insurance_company}</p>
                              <p className="text-sm text-zinc-500">
                                Claim: {agreement.claim_number} • Policy: {agreement.policy_number}
                              </p>
                            </div>
                            {getStatusBadge(agreement.status)}
                          </div>
                          
                          <div className="text-xs text-zinc-500 mb-3">
                            Sent: {new Date(agreement.sent_at).toLocaleString()}
                            {agreement.signed_at && (
                              <span className="text-green-400 ml-2">
                                • Signed: {new Date(agreement.signed_at).toLocaleString()}
                              </span>
                            )}
                          </div>

                          {agreement.status !== "signed" && agreement.status !== "voided" && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => window.open(`${window.location.origin}/sign-agreement/${agreement.token}`, '_blank')}
                                className="flex items-center gap-1 px-3 py-1.5 bg-firestone-orange/20 hover:bg-firestone-orange/30 text-firestone-orange rounded-lg text-xs transition-colors"
                                data-testid="preview-existing-agreement-btn"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Preview
                              </button>
                              <button
                                onClick={() => copySigningLink(agreement.token)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-xs text-white transition-colors"
                              >
                                <Copy className="w-3 h-3" />
                                Copy Link
                              </button>
                              <button
                                onClick={() => handleResendAgreement(agreement.id)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-xs transition-colors"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Resend
                              </button>
                              <button
                                onClick={() => handleVoidAgreement(agreement.id)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg text-xs transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                                Void
                              </button>
                            </div>
                          )}

                          {agreement.status === "signed" && (
                            <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                              <p className="text-sm text-green-400 flex items-center gap-2">
                                <CheckCircle className="w-4 h-4" />
                                Signed by {agreement.signer_name} on {new Date(agreement.signed_at).toLocaleDateString()}
                              </p>
                              {agreement.cancellation_deadline && (
                                <p className="text-xs text-zinc-400 mt-1">
                                  Cancellation deadline: {new Date(agreement.cancellation_deadline).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* New Agreement Form */}
                {showNewForm && (
                  <div className="border-t border-zinc-800 pt-6">
                    <h3 className="text-sm font-medium text-zinc-400 mb-4">Insurance Information</h3>
                    
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm text-zinc-400 mb-1">
                          Insurance Company <span className="text-red-400">*</span>
                        </label>
                        <div className="relative">
                          <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                          <input
                            type="text"
                            value={formData.insurance_company}
                            onChange={(e) => handleInputChange("insurance_company", e.target.value)}
                            placeholder="State Farm, Allstate, etc."
                            className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
                            data-testid="insurance-company-input"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm text-zinc-400 mb-1">
                            Policy Number <span className="text-red-400">*</span>
                          </label>
                          <div className="relative">
                            <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                            <input
                              type="text"
                              value={formData.policy_number}
                              onChange={(e) => handleInputChange("policy_number", e.target.value)}
                              placeholder="POL-123456"
                              className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
                              data-testid="policy-number-input"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm text-zinc-400 mb-1">
                            Claim Number
                          </label>
                          <div className="relative">
                            <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                            <input
                              type="text"
                              value={formData.claim_number}
                              onChange={(e) => handleInputChange("claim_number", e.target.value)}
                              placeholder="TBD"
                              className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
                              data-testid="claim-number-input"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm text-zinc-400 mb-1">
                            Date of Loss <span className="text-red-400">*</span>
                          </label>
                          <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                            <input
                              type="date"
                              value={formData.date_of_loss}
                              onChange={(e) => handleInputChange("date_of_loss", e.target.value)}
                              className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white focus:border-firestone-orange focus:outline-none"
                              data-testid="date-of-loss-input"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm text-zinc-400 mb-1">
                            Cancellation Fee
                          </label>
                          <div className="relative">
                            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                            <input
                              type="number"
                              value={formData.cancellation_fee}
                              onChange={(e) => handleInputChange("cancellation_fee", e.target.value)}
                              placeholder="500"
                              min="0"
                              step="50"
                              className="w-full pl-10 pr-4 py-3 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-500 focus:border-firestone-orange focus:outline-none"
                              data-testid="cancellation-fee-input"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Info box */}
                      <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                        <p className="text-sm text-blue-400">
                          A unique signing link will be generated that you can copy and send via your preferred method (text, email, etc.)
                        </p>
                      </div>

                      {/* Generate Link Button */}
                      <button
                        onClick={handleSendAgreement}
                        disabled={isSending || !formData.insurance_company || !formData.policy_number || !formData.date_of_loss}
                        className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
                          isSending || !formData.insurance_company || !formData.policy_number || !formData.date_of_loss
                            ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                            : "bg-gradient-to-r from-firestone-orange to-firestone-amber text-white hover:opacity-90"
                        }`}
                        data-testid="send-agreement-btn"
                      >
                        {isSending ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <Link className="w-5 h-5" />
                            Generate Signing Link
                          </>
                        )}
                      </button>

                      {/* Generated Link Display */}
                      {generatedLink && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-4 p-4 bg-green-500/10 border border-green-500/30 rounded-xl"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <CheckCircle className="w-5 h-5 text-green-500" />
                            <span className="font-semibold text-green-400">Link Generated!</span>
                          </div>
                          
                          <div className="bg-zinc-800 rounded-lg p-3 mb-3">
                            <p className="text-sm text-zinc-300 break-all font-mono">{generatedLink}</p>
                          </div>
                          
                          <div className="flex gap-2 mb-2">
                            <button
                              onClick={() => window.open(generatedLink, '_blank')}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-firestone-orange hover:bg-firestone-amber rounded-lg text-white font-medium transition-colors"
                              data-testid="preview-agreement-btn"
                            >
                              <ExternalLink className="w-4 h-4" />
                              Preview Agreement
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(generatedLink);
                                toast.success("Link copied!");
                              }}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-white font-medium transition-colors"
                            >
                              <Copy className="w-4 h-4" />
                              Copy Link
                            </button>
                            <button
                              onClick={() => {
                                const message = `Hi ${contact?.name}, please sign your contingency agreement here: ${generatedLink}`;
                                navigator.clipboard.writeText(message);
                                toast.success("Message with link copied!");
                              }}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-blue-500 hover:bg-blue-400 rounded-lg text-white font-medium transition-colors"
                            >
                              <MessageSquare className="w-4 h-4" />
                              Copy for Text
                            </button>
                          </div>
                          
                          <p className="text-xs text-zinc-500 mt-3 text-center">
                            Link expires in 14 days. Send via text or email.
                          </p>
                        </motion.div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default ContingencyAgreementModal;
