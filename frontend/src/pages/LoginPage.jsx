import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { Shield, User, Lock, ChevronRight, AlertCircle, Fingerprint, Mail, Eye, EyeOff, KeyRound, Users, ArrowLeft, Smartphone } from "lucide-react";
import { toast } from "sonner";
import EmberBackground from "../components/EmberBackground";

const LoginPage = ({ onLogin, API }) => {
  // Login mode: 'select' | 'email' | 'pin' | '2fa'
  const [loginMode, setLoginMode] = useState('select');
  
  // Email/Password state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  
  // PIN login state (legacy)
  const [selectedRep, setSelectedRep] = useState(null);
  const [selectedRepData, setSelectedRepData] = useState(null);
  const [pin, setPin] = useState("");
  
  // 2FA state
  const [totpCode, setTotpCode] = useState("");
  const [pendingUserId, setPendingUserId] = useState(null);
  
  // General state
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [reps, setReps] = useState([]);
  const [loadingReps, setLoadingReps] = useState(true);
  const [webAuthnSupported, setWebAuthnSupported] = useState(false);
  const [rememberedUser, setRememberedUser] = useState(null);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  useEffect(() => {
    // Check if WebAuthn is supported
    if (window.PublicKeyCredential) {
      PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then((available) => setWebAuthnSupported(available))
        .catch(() => setWebAuthnSupported(false));
    }
    
    // Check for remembered user
    const savedUser = localStorage.getItem('firestone_remembered_user');
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        setRememberedUser(user);
        if (user.email) {
          setEmail(user.email);
        }
      } catch (e) {
        localStorage.removeItem('firestone_remembered_user');
      }
    }
  }, []);

  useEffect(() => {
    const fetchReps = async () => {
      try {
        const response = await axios.get(`${API}/auth/reps`);
        setReps(response.data);
        
        if (rememberedUser) {
          const foundRep = response.data.find(r => r.id === rememberedUser.id);
          if (!foundRep) {
            localStorage.removeItem('firestone_remembered_user');
            setRememberedUser(null);
          }
        }
      } catch (error) {
        console.error("Error fetching reps:", error);
        toast.error("Failed to load users");
      } finally {
        setLoadingReps(false);
      }
    };

    fetchReps();
  }, [API, rememberedUser]);

  // Handle email/password login
  const handleEmailLogin = async (e) => {
    e?.preventDefault();
    setError("");
    
    if (!email || !password) {
      setError("Please enter email and password");
      return;
    }
    
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/security/login`, {
        email: email.toLowerCase(),
        password
      });
      
      if (response.data.requires_2fa) {
        // Need 2FA verification
        setPendingUserId(response.data.user_id);
        setLoginMode('2fa');
        toast.info("Please enter your authentication code");
      } else if (response.data.success) {
        // Store token
        localStorage.setItem('firestone_token', response.data.token);
        
        // Remember user if checked
        if (rememberMe) {
          localStorage.setItem('firestone_remembered_user', JSON.stringify({
            id: response.data.user.id,
            name: response.data.user.name,
            email: response.data.user.email
          }));
        }
        
        onLogin(response.data.user);
        toast.success(`Welcome back, ${response.data.user.name}!`);
      }
    } catch (err) {
      const message = err.response?.data?.detail || "Login failed";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle 2FA verification
  const handle2FAVerify = async (e) => {
    e?.preventDefault();
    setError("");
    
    if (!totpCode || totpCode.length !== 6) {
      setError("Please enter a 6-digit code");
      return;
    }
    
    setIsLoading(true);
    try {
      const response = await axios.post(`${API}/security/2fa/verify`, {
        user_id: pendingUserId,
        code: totpCode
      });
      
      if (response.data.success) {
        localStorage.setItem('firestone_token', response.data.token);
        
        if (rememberMe) {
          localStorage.setItem('firestone_remembered_user', JSON.stringify({
            id: response.data.user.id,
            name: response.data.user.name,
            email: response.data.user.email
          }));
        }
        
        onLogin(response.data.user);
        toast.success(`Welcome back, ${response.data.user.name}!`);
      }
    } catch (err) {
      const message = err.response?.data?.detail || "Invalid code";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Handle legacy PIN login
  const handlePinLogin = async () => {
    setError("");
    
    if (!selectedRep || pin.length !== 4) {
      setError("Please select a user and enter your 4-digit PIN");
      return;
    }
    
    setIsLoading(true);
    try {
      // Try new PIN endpoint first
      const response = await axios.post(`${API}/security/login/pin`, {
        user_id: selectedRep,
        pin: pin
      });
      
      if (response.data.success) {
        localStorage.setItem('firestone_token', response.data.token);
        
        localStorage.setItem('firestone_remembered_user', JSON.stringify({
          id: response.data.user.id,
          name: response.data.user.name
        }));
        
        onLogin(response.data.user);
        toast.success(`Welcome back, ${response.data.user.name}!`);
      }
    } catch (err) {
      // Fall back to legacy login
      try {
        const legacyResponse = await axios.post(`${API}/auth/login`, {
          name: selectedRepData.name,
          pin: pin
        });
        
        if (legacyResponse.data) {
          localStorage.setItem('firestone_remembered_user', JSON.stringify({
            id: legacyResponse.data.id,
            name: legacyResponse.data.name
          }));
          
          onLogin(legacyResponse.data);
          toast.success(`Welcome back, ${legacyResponse.data.name}!`);
        }
      } catch (legacyErr) {
        setError("Invalid PIN. Please try again.");
        setPin("");
        toast.error("Invalid PIN");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Handle WebAuthn (Face ID) login
  const handleWebAuthnLogin = async () => {
    if (!selectedRepData?.webauthn_credential) {
      toast.error("Face ID not set up for this user");
      return;
    }
    
    setIsLoading(true);
    try {
      const optionsRes = await axios.post(`${API}/auth/webauthn/login-options`, {
        user_id: selectedRep
      });
      const options = optionsRes.data;
      
      const credential = await navigator.credentials.get({
        publicKey: {
          ...options,
          challenge: Uint8Array.from(atob(options.challenge), c => c.charCodeAt(0)),
          allowCredentials: options.allowCredentials.map(cred => ({
            ...cred,
            id: Uint8Array.from(atob(cred.id), c => c.charCodeAt(0))
          }))
        }
      });
      
      const loginRes = await axios.post(`${API}/auth/webauthn/login`, {
        user_id: selectedRep,
        credential: {
          id: credential.id,
          rawId: btoa(String.fromCharCode(...new Uint8Array(credential.rawId))),
          response: {
            authenticatorData: btoa(String.fromCharCode(...new Uint8Array(credential.response.authenticatorData))),
            clientDataJSON: btoa(String.fromCharCode(...new Uint8Array(credential.response.clientDataJSON))),
            signature: btoa(String.fromCharCode(...new Uint8Array(credential.response.signature)))
          }
        }
      });
      
      if (loginRes.data.success) {
        onLogin(loginRes.data.rep);
        toast.success("Face ID login successful!");
      }
    } catch (e) {
      console.error("Face ID login error:", e);
      toast.error("Face ID login failed. Please use PIN.");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePinInput = (digit) => {
    if (pin.length < 4 && !isLoading) {
      const newPin = pin + digit;
      setPin(newPin);
    }
  };

  // Auto-login when PIN is complete
  useEffect(() => {
    if (pin.length === 4 && selectedRep && !isLoading) {
      handlePinLogin();
    }
  }, [pin]);

  const handleBackspace = () => {
    setPin(pin.slice(0, -1));
    setError("");
  };

  const handleSelectUser = (rep) => {
    setSelectedRep(rep.id);
    setSelectedRepData(rep);
    setPin("");
    setError("");
  };

  const resetToSelect = () => {
    setLoginMode('select');
    setSelectedRep(null);
    setSelectedRepData(null);
    setPin("");
    setTotpCode("");
    setPendingUserId(null);
    setError("");
  };

  // Main render
  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 relative overflow-hidden">
      <EmberBackground />
      
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md relative z-10"
      >
        {/* Logo and Title */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-firestone-orange via-firestone-amber to-orange-600 mb-4 shadow-2xl shadow-firestone-orange/30 overflow-hidden"
          >
            <img 
              src="/fr-logo.png" 
              alt="Firestone Roofing" 
              className="w-full h-full object-contain p-1"
              onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
            />
            <span className="text-4xl font-heading font-black text-white hidden items-center justify-center w-full h-full">FR</span>
          </motion.div>
          <h1 className="text-3xl font-heading font-bold text-white mb-2">
            Firestone Roofing
          </h1>
          <p className="text-zinc-500">Sales Management System</p>
        </div>

        {/* Login Card */}
        <motion.div
          className="bg-zinc-900/90 backdrop-blur-xl rounded-2xl border border-zinc-800 overflow-hidden shadow-2xl"
        >
          <AnimatePresence mode="wait">
            {/* Mode Selection */}
            {loginMode === 'select' && (
              <motion.div
                key="select"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="p-6 space-y-4"
              >
                <div className="text-center mb-4">
                  <h2 className="text-xl font-semibold text-white">Sign In</h2>
                  <p className="text-sm text-zinc-500">Choose your login method</p>
                </div>
                
                {/* Email Login Button */}
                <button
                  onClick={() => setLoginMode('email')}
                  className="w-full flex items-center gap-4 p-4 bg-gradient-to-r from-firestone-orange/20 to-firestone-amber/20 border border-firestone-orange/30 hover:border-firestone-orange/50 rounded-xl transition-all group"
                  data-testid="email-login-btn"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
                    <Mail className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-semibold text-firestone-orange">Email & Password</p>
                    <p className="text-sm text-zinc-400">Secure login with 2FA</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-firestone-orange group-hover:translate-x-1 transition-transform" />
                </button>
                
                {/* PIN Login Button */}
                <button
                  onClick={() => setLoginMode('pin')}
                  className="w-full flex items-center gap-4 p-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors group"
                  data-testid="pin-login-btn"
                >
                  <div className="w-12 h-12 rounded-xl bg-zinc-700/50 flex items-center justify-center">
                    <KeyRound className="w-6 h-6 text-zinc-400" />
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-semibold text-white">Quick PIN</p>
                    <p className="text-sm text-zinc-500">Fast access with 4-digit PIN</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:translate-x-1 transition-transform" />
                </button>
              </motion.div>
            )}

            {/* Email/Password Login */}
            {loginMode === 'email' && (
              <motion.div
                key="email"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <button
                  onClick={resetToSelect}
                  className="flex items-center gap-2 text-zinc-400 hover:text-white mb-4 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="text-sm">Back</span>
                </button>
                
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center">
                    <Mail className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-white">Email Login</h2>
                    <p className="text-xs text-zinc-500">Enter your credentials</p>
                  </div>
                </div>
                
                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-zinc-400 mb-2">Email</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full bg-zinc-800/50 border border-zinc-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-firestone-orange/50 focus:border-firestone-orange transition-all"
                        data-testid="email-input"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zinc-400 mb-2">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full bg-zinc-800/50 border border-zinc-700 rounded-xl pl-11 pr-12 py-3 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-firestone-orange/50 focus:border-firestone-orange transition-all"
                        data-testid="password-input"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                  
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-zinc-600 bg-zinc-800 text-firestone-orange focus:ring-firestone-orange/50"
                    />
                    <span className="text-sm text-zinc-400">Remember me</span>
                  </label>
                  
                  {error && (
                    <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                      <AlertCircle className="w-4 h-4 text-red-400" />
                      <span className="text-sm text-red-400">{error}</span>
                    </div>
                  )}
                  
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-firestone-orange/30 hover:shadow-xl hover:shadow-firestone-orange/40 transition-all"
                    data-testid="email-submit-btn"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <Shield className="w-5 h-5" />
                        Sign In
                      </>
                    )}
                  </button>
                </form>
              </motion.div>
            )}

            {/* 2FA Verification */}
            {loginMode === '2fa' && (
              <motion.div
                key="2fa"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <button
                  onClick={resetToSelect}
                  className="flex items-center gap-2 text-zinc-400 hover:text-white mb-4 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="text-sm">Back</span>
                </button>
                
                <div className="text-center mb-6">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center mb-4">
                    <Smartphone className="w-8 h-8 text-white" />
                  </div>
                  <h2 className="font-semibold text-white text-lg">Two-Factor Authentication</h2>
                  <p className="text-sm text-zinc-500 mt-1">Enter the 6-digit code from your authenticator app</p>
                </div>
                
                <form onSubmit={handle2FAVerify} className="space-y-4">
                  <div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full text-center text-3xl tracking-[0.5em] bg-zinc-800/50 border border-zinc-700 rounded-xl px-4 py-4 text-white placeholder:text-zinc-700 focus:outline-none focus:ring-2 focus:ring-firestone-orange/50 focus:border-firestone-orange transition-all font-mono"
                      data-testid="totp-input"
                      autoFocus
                    />
                  </div>
                  
                  {error && (
                    <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                      <AlertCircle className="w-4 h-4 text-red-400" />
                      <span className="text-sm text-red-400">{error}</span>
                    </div>
                  )}
                  
                  <button
                    type="submit"
                    disabled={isLoading || totpCode.length !== 6}
                    className="w-full py-3 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white font-bold rounded-xl disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-firestone-orange/30 hover:shadow-xl hover:shadow-firestone-orange/40 transition-all"
                    data-testid="totp-submit-btn"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <Shield className="w-5 h-5" />
                        Verify
                      </>
                    )}
                  </button>
                </form>
              </motion.div>
            )}

            {/* PIN Login */}
            {loginMode === 'pin' && (
              <motion.div
                key="pin"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="p-6"
              >
                <button
                  onClick={resetToSelect}
                  className="flex items-center gap-2 text-zinc-400 hover:text-white mb-4 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="text-sm">Back</span>
                </button>
                
                {!selectedRep ? (
                  // User Selection
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-zinc-700/50 flex items-center justify-center">
                          <Users className="w-5 h-5 text-zinc-400" />
                        </div>
                        <div>
                          <h2 className="font-semibold text-white">Select User</h2>
                          <p className="text-xs text-zinc-500">Who are you?</p>
                        </div>
                      </div>
                    </div>
                    
                    {loadingReps ? (
                      <div className="flex justify-center py-8">
                        <div className="w-8 h-8 border-2 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto pr-2">
                        {reps.map((rep) => (
                          <button
                            key={rep.id}
                            onClick={() => handleSelectUser(rep)}
                            className="w-full flex items-center gap-3 p-3 bg-zinc-800/50 hover:bg-zinc-800 rounded-xl transition-colors group"
                            data-testid={`user-${rep.id}`}
                          >
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white font-bold">
                              {rep.name.charAt(0)}
                            </div>
                            <div className="flex-1 text-left">
                              <p className="font-medium text-white">{rep.name}</p>
                              <p className="text-xs text-zinc-500 capitalize">{rep.role || 'Rep'}</p>
                            </div>
                            {rep.webauthn_credential && (
                              <Fingerprint className="w-4 h-4 text-green-400" />
                            )}
                            <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-1 transition-all" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  // PIN Entry
                  <div>
                    <div className="text-center mb-6">
                      <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-firestone-orange to-firestone-amber flex items-center justify-center text-white text-2xl font-bold mb-3">
                        {selectedRepData?.name.charAt(0)}
                      </div>
                      <h2 className="font-semibold text-white">{selectedRepData?.name}</h2>
                      <p className="text-sm text-zinc-500">Enter your 4-digit PIN</p>
                      <button
                        onClick={() => {
                          setSelectedRep(null);
                          setSelectedRepData(null);
                          setPin("");
                        }}
                        className="mt-2 text-xs text-firestone-orange hover:underline"
                      >
                        Not you? Switch user
                      </button>
                    </div>
                    
                    {/* WebAuthn option */}
                    {webAuthnSupported && selectedRepData?.webauthn_credential && (
                      <button
                        onClick={handleWebAuthnLogin}
                        disabled={isLoading}
                        className="w-full flex items-center justify-center gap-2 p-3 bg-green-500/10 border border-green-500/30 rounded-xl text-green-400 hover:bg-green-500/20 transition-colors mb-4"
                        data-testid="face-id-login-btn"
                      >
                        <Fingerprint className="w-5 h-5" />
                        Sign in with Face ID
                      </button>
                    )}
                    
                    {/* PIN Display */}
                    <div className="flex justify-center gap-3 mb-6">
                      {[0, 1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className={`w-4 h-4 rounded-full transition-all ${
                            pin.length > i 
                              ? 'bg-firestone-orange scale-110' 
                              : 'bg-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                    
                    {error && (
                      <div className="flex items-center justify-center gap-2 p-2 mb-4 text-red-400 text-sm">
                        <AlertCircle className="w-4 h-4" />
                        {error}
                      </div>
                    )}
                    
                    {/* PIN Pad */}
                    <div className="grid grid-cols-3 gap-2">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, 'back'].map((digit, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            if (digit === 'back') handleBackspace();
                            else if (digit !== null) handlePinInput(digit.toString());
                          }}
                          disabled={digit === null || isLoading}
                          className={`h-14 rounded-xl font-bold text-xl transition-all ${
                            digit === null
                              ? 'invisible'
                              : digit === 'back'
                              ? 'bg-zinc-800/50 text-zinc-400 hover:bg-zinc-700'
                              : 'bg-zinc-800/50 text-white hover:bg-zinc-700 active:scale-95'
                          }`}
                          data-testid={digit !== null ? `pin-${digit}` : undefined}
                        >
                          {digit === 'back' ? '←' : digit}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Footer */}
        <p className="text-center text-zinc-600 text-xs mt-6">
          Firestone Roofing CRM • Enterprise Security
        </p>
      </motion.div>
    </div>
  );
};

export default LoginPage;
