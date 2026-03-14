import { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Square, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Voice-to-Text component using Web Speech API
 * Works in Chrome, Edge, Safari (partial support in Firefox)
 * No API key required - uses browser built-in speech recognition
 */
const VoiceToText = ({ onTranscript, placeholder = "Click mic to record voice note...", className = "" }) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(true);
  const [error, setError] = useState(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    // Check for browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    // Initialize speech recognition
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let finalTranscript = "";
      let interimText = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript + " ";
        } else {
          interimText += result[0].transcript;
        }
      }

      if (finalTranscript) {
        setTranscript((prev) => {
          const newTranscript = prev + finalTranscript;
          onTranscript?.(newTranscript.trim());
          return newTranscript;
        });
      }
      setInterimTranscript(interimText);
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      if (event.error === "not-allowed") {
        setError("Microphone access denied. Please allow microphone access.");
      } else if (event.error === "no-speech") {
        // No speech detected - this is normal, just continue
      } else {
        setError(`Error: ${event.error}`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      // Auto-restart if still supposed to be listening
      if (isListening && recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {
          // Already started
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Update listening state effect
  useEffect(() => {
    if (!recognitionRef.current) return;

    if (isListening) {
      try {
        recognitionRef.current.start();
        setError(null);
      } catch (e) {
        // Already started
      }
    } else {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // Already stopped
      }
    }
  }, [isListening]);

  const toggleListening = () => {
    if (!isSupported) {
      setError("Voice recognition not supported in this browser. Try Chrome or Edge.");
      return;
    }
    setIsListening(!isListening);
    setInterimTranscript("");
  };

  const clearTranscript = () => {
    setTranscript("");
    setInterimTranscript("");
    onTranscript?.("");
  };

  const displayText = transcript + interimTranscript;

  if (!isSupported) {
    return (
      <div className={`flex items-center gap-2 text-yellow-500 text-sm ${className}`}>
        <AlertCircle className="w-4 h-4" />
        <span>Voice input not supported in this browser</span>
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleListening}
          className={`relative p-3 rounded-full transition-all ${
            isListening
              ? "bg-red-500 text-white animate-pulse"
              : "bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700"
          }`}
          title={isListening ? "Stop recording" : "Start voice recording"}
          data-testid="voice-record-btn"
        >
          {isListening ? (
            <Square className="w-5 h-5" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
          
          {/* Recording indicator */}
          <AnimatePresence>
            {isListening && (
              <motion.span
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1.5, opacity: 0 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 1, repeat: Infinity }}
                className="absolute inset-0 bg-red-500 rounded-full -z-10"
              />
            )}
          </AnimatePresence>
        </button>

        {isListening && (
          <motion.span
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-sm text-red-400 flex items-center gap-2"
          >
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            Listening...
          </motion.span>
        )}

        {transcript && !isListening && (
          <button
            type="button"
            onClick={clearTranscript}
            className="text-xs text-zinc-500 hover:text-white"
          >
            Clear
          </button>
        )}
      </div>

      {/* Transcript display */}
      {(displayText || placeholder) && (
        <div
          className={`p-3 rounded-lg text-sm min-h-[60px] ${
            displayText
              ? "bg-zinc-800/50 text-white"
              : "bg-zinc-900/30 text-zinc-500"
          }`}
        >
          {displayText || placeholder}
          {interimTranscript && (
            <span className="text-zinc-400 italic"> {interimTranscript}</span>
          )}
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="flex items-center gap-2 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default VoiceToText;
