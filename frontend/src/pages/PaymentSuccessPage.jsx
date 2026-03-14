import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { CheckCircle, Home, FileText, CreditCard } from "lucide-react";

const PaymentSuccessPage = ({ API }) => {
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPaymentInfo = async () => {
      try {
        // Get session_id from URL params
        const params = new URLSearchParams(window.location.search);
        const sessionId = params.get("session_id");
        
        if (sessionId) {
          const res = await axios.get(`${API}/payments/session/${sessionId}`);
          setPaymentInfo(res.data);
        }
      } catch (e) {
        console.error("Error fetching payment info:", e);
      }
      setIsLoading(false);
    };
    fetchPaymentInfo();
  }, [API]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-16 h-16 border-4 border-orange-500/30 border-t-orange-500 rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 to-black text-white flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full text-center"
      >
        {/* Success Icon */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
          className="w-24 h-24 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6"
        >
          <CheckCircle className="w-14 h-14 text-green-500" />
        </motion.div>

        {/* Message */}
        <h1 className="text-3xl font-bold mb-2">Payment Successful!</h1>
        <p className="text-zinc-400 mb-8">
          Thank you for your payment. Your transaction has been completed successfully.
        </p>

        {/* Payment Details */}
        {paymentInfo && (
          <div className="bg-zinc-800/50 rounded-xl p-6 mb-8 text-left">
            <h2 className="font-semibold text-lg mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-orange-500" />
              Payment Details
            </h2>
            <div className="space-y-3 text-sm">
              {paymentInfo.amount && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">Amount Paid</span>
                  <span className="font-bold text-green-400">
                    ${(paymentInfo.amount / 100).toLocaleString()}
                  </span>
                </div>
              )}
              {paymentInfo.description && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">Description</span>
                  <span>{paymentInfo.description}</span>
                </div>
              )}
              {paymentInfo.proposal_number && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">Proposal</span>
                  <span>{paymentInfo.proposal_number}</span>
                </div>
              )}
              {paymentInfo.receipt_url && (
                <a
                  href={paymentInfo.receipt_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full mt-4 py-2 bg-zinc-700 hover:bg-zinc-600 rounded-lg transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  View Receipt
                </a>
              )}
            </div>
          </div>
        )}

        {/* Confirmation */}
        <div className="bg-zinc-800/30 rounded-xl p-4 mb-8">
          <p className="text-sm text-zinc-400">
            A confirmation email will be sent to you shortly with the payment details and receipt.
          </p>
        </div>

        {/* Actions */}
        <button
          onClick={() => window.location.href = "/"}
          className="flex items-center justify-center gap-2 w-full py-4 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 rounded-xl font-medium transition-all"
        >
          <Home className="w-5 h-5" />
          Return to Home
        </button>

        {/* Branding */}
        <div className="mt-12 flex items-center justify-center gap-2 text-zinc-500">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
            <span className="text-white font-bold text-xs">FR</span>
          </div>
          <span className="text-sm">Firestone Roofing</span>
        </div>
      </motion.div>
    </div>
  );
};

export default PaymentSuccessPage;
