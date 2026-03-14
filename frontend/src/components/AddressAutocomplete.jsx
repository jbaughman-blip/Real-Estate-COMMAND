import { useState, useEffect, useRef, useCallback } from "react";
import { MapPin, Navigation, Loader2, X, AlertCircle, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";

/**
 * AddressAutocomplete component using Google Places API
 * Features:
 * - Real-time address suggestions as user types
 * - GPS auto-detect for current location
 * - Auto-fills street, city, state, zip
 * - Falls back to manual input if API key not configured
 */
const AddressAutocomplete = ({
  value = "",
  onChange,
  onAddressSelect,
  placeholder = "Start typing an address...",
  className = "",
  API,
  disabled = false,
}) => {
  const [inputValue, setInputValue] = useState(value);
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeolocating, setIsGeolocating] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [error, setError] = useState(null);
  const [isConfigured, setIsConfigured] = useState(null);
  const inputRef = useRef(null);
  const wrapperRef = useRef(null);
  const debounceRef = useRef(null);

  // Check if Google Places is configured
  useEffect(() => {
    const checkConfig = async () => {
      try {
        const res = await axios.get(`${API}/integrations/status`);
        setIsConfigured(res.data?.google_places?.is_configured || false);
      } catch {
        setIsConfigured(false);
      }
    };
    if (API) checkConfig();
  }, [API]);

  // Sync external value
  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced search for suggestions
  const searchAddress = useCallback(
    async (query) => {
      if (!query || query.length < 3 || !isConfigured) {
        setSuggestions([]);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const res = await axios.get(`${API}/places/autocomplete`, {
          params: { input: query },
        });
        setSuggestions(res.data.predictions || []);
      } catch (e) {
        console.error("Address search error:", e);
        if (e.response?.status === 400 || e.response?.status === 503) {
          setError("Address lookup unavailable");
        }
        setSuggestions([]);
      }
      setIsLoading(false);
    },
    [API, isConfigured]
  );

  // Handle input change with debounce
  const handleInputChange = (e) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange?.(newValue);
    setShowSuggestions(true);

    // Clear previous debounce
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Debounce the search
    debounceRef.current = setTimeout(() => {
      searchAddress(newValue);
    }, 300);
  };

  // Handle suggestion selection
  const handleSelectSuggestion = async (suggestion) => {
    setInputValue(suggestion.description);
    onChange?.(suggestion.description);
    setShowSuggestions(false);
    setSuggestions([]);

    // Fetch place details for complete address breakdown
    if (suggestion.place_id) {
      try {
        const res = await axios.get(`${API}/places/details`, {
          params: { place_id: suggestion.place_id },
        });

        const details = res.data;
        if (details) {
          onAddressSelect?.({
            address: details.street || suggestion.description.split(",")[0],
            city: details.city || "",
            state: details.state || "",
            zip_code: details.zip_code || "",
            formatted: suggestion.description,
            lat: details.lat,
            lng: details.lng,
          });
        }
      } catch (e) {
        console.error("Failed to fetch place details:", e);
        // Still call onAddressSelect with basic info
        onAddressSelect?.({
          address: suggestion.description.split(",")[0],
          formatted: suggestion.description,
        });
      }
    }
  };

  // GPS auto-detect
  const handleGeolocate = async () => {
    if (!navigator.geolocation) {
      setError("Geolocation not supported by your browser");
      return;
    }

    setIsGeolocating(true);
    setError(null);

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      });

      const { latitude, longitude } = position.coords;

      // Reverse geocode to get address
      if (isConfigured && API) {
        try {
          const res = await axios.get(`${API}/places/reverse-geocode`, {
            params: { lat: latitude, lng: longitude },
          });

          const details = res.data;
          if (details) {
            setInputValue(details.formatted || details.address);
            onChange?.(details.formatted || details.address);
            onAddressSelect?.({
              address: details.street || details.address,
              city: details.city || "",
              state: details.state || "",
              zip_code: details.zip_code || "",
              formatted: details.formatted,
              lat: latitude,
              lng: longitude,
            });
          }
        } catch (e) {
          console.error("Reverse geocode error:", e);
          setError("Could not determine address from location");
        }
      } else {
        setError("Address lookup not configured");
      }
    } catch (e) {
      console.error("Geolocation error:", e);
      if (e.code === 1) {
        setError("Location access denied. Please enable location services.");
      } else if (e.code === 2) {
        setError("Location unavailable. Try again.");
      } else if (e.code === 3) {
        setError("Location request timed out. Try again.");
      } else {
        setError("Failed to get location");
      }
    }

    setIsGeolocating(false);
  };

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full pl-10 pr-20 py-3 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm focus:border-firestone-orange disabled:opacity-50"
          data-testid="address-autocomplete-input"
        />

        {/* Right side actions */}
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {isLoading && (
            <Loader2 className="w-4 h-4 text-zinc-500 animate-spin" />
          )}

          {inputValue && !disabled && (
            <button
              type="button"
              onClick={() => {
                setInputValue("");
                onChange?.("");
                setSuggestions([]);
              }}
              className="p-1 hover:bg-zinc-800 rounded"
              title="Clear"
            >
              <X className="w-4 h-4 text-zinc-500" />
            </button>
          )}

          <button
            type="button"
            onClick={handleGeolocate}
            disabled={isGeolocating || disabled}
            className={`p-1.5 rounded transition-colors ${
              isGeolocating
                ? "bg-blue-500/20 text-blue-400"
                : "hover:bg-zinc-800 text-zinc-400 hover:text-white"
            }`}
            title="Use current location"
            data-testid="gps-locate-btn"
          >
            {isGeolocating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Suggestions dropdown */}
      <AnimatePresence>
        {showSuggestions && suggestions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute z-50 w-full mt-1 bg-zinc-900 border border-zinc-700 rounded-lg shadow-xl overflow-hidden"
          >
            {suggestions.map((suggestion, index) => (
              <button
                key={suggestion.place_id || index}
                type="button"
                onClick={() => handleSelectSuggestion(suggestion)}
                className="w-full px-4 py-3 text-left hover:bg-zinc-800 transition-colors flex items-start gap-3 border-b border-zinc-800 last:border-0"
              >
                <MapPin className="w-4 h-4 text-zinc-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm text-white">
                    {suggestion.structured_formatting?.main_text ||
                      suggestion.description.split(",")[0]}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {suggestion.structured_formatting?.secondary_text ||
                      suggestion.description.split(",").slice(1).join(",")}
                  </p>
                </div>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Not configured notice */}
      {isConfigured === false && (
        <p className="text-xs text-yellow-500 mt-1 flex items-center gap-1">
          <AlertCircle className="w-3 h-3" />
          Address suggestions require Google Places API key (Admin &gt; Integrations)
        </p>
      )}

      {/* Error display */}
      {error && (
        <p className="text-xs text-red-400 mt-1 flex items-center gap-1">
          <AlertCircle className="w-3 h-3" />
          {error}
        </p>
      )}
    </div>
  );
};

export default AddressAutocomplete;
