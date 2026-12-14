import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { GoogleOAuthProvider, GoogleLogin, googleLogout } from "@react-oauth/google";
import trcLogo from "./assets/trc-logo-dark.png";
import { API_BASE_URL, authFetch, setAuthToken, clearAuthToken } from "./config";

const TCPLAuditLanding = lazy(() => import("./components/TCPLAuditLanding"));
const AdminPortal = lazy(() => import("./components/AdminPortal"));
const IndusScrapLanding = lazy(() => import("./components/IndusScrapLanding"));
const IndusAdminPortal = lazy(() => import("./components/IndusAdminPortal"));
import {
  Shield,
  ShieldCheck,
  Lock,
  Mail,
  User,
  BadgeCheck,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Server,
  Building,
  MapPin,
  Fingerprint,
  Check,
  Users,
  Truck,
  Camera,
  FileSpreadsheet,
  LocateFixed,
  RefreshCw,
  Navigation,
  UserPlus,
  FileText
} from "lucide-react";
import "./App.css";
import "./styles/PodTheme.css";

const INDIAN_STATES = [
  "All States (National)",
  "Andaman & Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra & Nagar Haveli and Daman & Diu",
  "Delhi NCR",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal"
];

function App() {
  // Always start logged out so the site opens directly to the Login page
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    // Ensure every fresh open lands strictly on the Login page
    localStorage.removeItem("auditor_session");
    clearAuthToken();
  }, []);

  const [adminAuditorMode, setAdminAuditorMode] = useState(false);
  const [page, setPage] = useState("login"); // "login" | "register"
  const [backendStatus, setBackendStatus] = useState("checking"); // "online" | "offline" | "checking"

  // Simple form states (Field Auditor portal only)
  const [assignedPortal, setAssignedPortal] = useState("INDUS");
  const [fullName, setFullName] = useState("");
  const [assignedState, setAssignedState] = useState("Maharashtra");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Google OAuth, Profile Completion & Account Linking State
  const envGoogleClientId = (() => {
    const raw = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    return raw && !raw.includes("your-client-id") ? raw : "";
  })();
  const [googleClientId, setGoogleClientId] = useState(envGoogleClientId);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleBtnWidth, setGoogleBtnWidth] = useState(400);
  const googleContainerRef = useRef(null);
  const [profileCompletion, setProfileCompletion] = useState(null);
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [linkAccountModal, setLinkAccountModal] = useState(null);
  const [linkSubmitting, setLinkSubmitting] = useState(false);

  // Forgot / Reset Password Modal State
  const [forgotModal, setForgotModal] = useState(null);
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  useEffect(() => {
    const el = googleContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) {
        setGoogleBtnWidth(Math.min(400, Math.max(240, w)));
      }
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [currentUser, page]);

  // Status feedback
  const [loading, setLoading] = useState(false);
  const [alertInfo, setAlertInfo] = useState(null); // { type: "success" | "error" | "info", message: string }

  const isLogin = page === "login";

  // Check backend connection on mount with fast failure detection & public config fallback
  useEffect(() => {
    let isMounted = true;
    const checkApi = async (retriesLeft = 1) => {
      try {
        const res = await fetch(`${API_BASE_URL}/health`, {
          signal: AbortSignal.timeout(12000)
        });
        let data = null;
        try {
          data = await res.json();
        } catch {
          // Ignore non-JSON health response
        }
        if (isMounted && data?.googleClientId && !data.googleClientId.includes("your-client-id")) {
          setGoogleClientId((prev) => prev || data.googleClientId);
        }
        if (res.ok && isMounted) {
          setBackendStatus("online");
        } else if (retriesLeft > 0 && isMounted) {
          setTimeout(() => checkApi(retriesLeft - 1), 1500);
        } else if (isMounted) {
          setBackendStatus("offline");
        }
      } catch {
        if (retriesLeft > 0 && isMounted) {
          setTimeout(() => checkApi(retriesLeft - 1), 1500);
        } else if (isMounted) {
          setBackendStatus("offline");
        }
      }
    };
    checkApi();
    return () => {
      isMounted = false;
    };
  }, []);

  // Password strength calculation
  const getPasswordStrength = (pass) => {
    if (!pass) return { score: 0, label: "Empty", color: "#475569" };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score++;
    if (/[0-9]/.test(pass) || /[^A-Za-z0-9]/.test(pass)) score++;

    if (score === 1) return { score: 1, label: "Weak", color: "#ef4444" };
    if (score === 2) return { score: 2, label: "Medium", color: "#f59e0b" };
    if (score === 3) return { score: 3, label: "Strong", color: "#10b981" };
    return { score: 0, label: "Too short", color: "#ef4444" };
  };

  const strength = getPasswordStrength(password);

  // Logout handler
  const handleLogout = async () => {
    try {
      await authFetch(`${API_BASE_URL}/auth/logout`, { method: "POST" });
    } catch {
      // Ignore network errors on logout
    }
    try {
      googleLogout();
    } catch {
      // Ignore if not signed in via Google
    }
    clearAuthToken();
    localStorage.removeItem("auditor_session");
    setCurrentUser(null);
    setAdminAuditorMode(false);
    setProfileCompletion(null);
    setLinkAccountModal(null);
    setPage("login");
    setAlertInfo({
      type: "info",
      message: "You have securely signed out of the Portal."
    });
  };

  // Genuine Google OAuth ID token handler
  const handleGoogleCredentialSuccess = async (credentialResponse) => {
    const credential = credentialResponse?.credential;
    if (!credential) {
      setAlertInfo({
        type: "info",
        message: "Google sign-in was cancelled or no credential was returned."
      });
      return;
    }

    setGoogleLoading(true);
    setAlertInfo(null);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
        signal: AbortSignal.timeout(20000)
      });

      const data = await response.json();

      if (response.status === 409 && data.requiresAccountLink && data.linkToken) {
        setLinkAccountModal({
          email: data.email,
          linkToken: data.linkToken,
          password: "",
          error: null
        });
        setAlertInfo({
          type: "info",
          message: data.message || "Existing account found. Please verify your password to link Google."
        });
        return;
      }

      if (response.ok && data.user && data.token) {
        setAuthToken(data.token);

        if (data.needsProfileCompletion) {
          setProfileCompletion({
            user: data.user,
            employee_code: data.user.employee_code?.startsWith("AUD-") ? "" : (data.user.employee_code || ""),
            phone: data.user.phone || "",
            assigned_state: data.user.assigned_state || "Maharashtra",
            assigned_portal: data.user.assigned_portal || "INDUS",
            error: null
          });
          setAlertInfo({
            type: "info",
            message: data.message || "Please complete your auditor profile to continue."
          });
          return;
        }

        localStorage.setItem("auditor_session", JSON.stringify(data.user));
        setCurrentUser(data.user);
      } else {
        setAlertInfo({
          type: "error",
          message: data.message || "Google Authentication failed. Please try again."
        });
      }
    } catch {
      setAlertInfo({
        type: "error",
        message: "Unable to connect to backend authentication service. Please ensure the backend server is awake/running and try again."
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleError = () => {
    setGoogleLoading(false);
    setAlertInfo({
      type: "error",
      message: "Google sign-in was cancelled or blocked. Please try again."
    });
  };

  // Profile completion submit for new Google users
  const handleCompleteProfileSubmit = async (e) => {
    e.preventDefault();
    if (!profileCompletion) return;
    if (!profileCompletion.employee_code.trim() || !profileCompletion.phone.trim()) {
      setProfileCompletion((prev) => ({
        ...prev,
        error: "Employee code and phone number are required."
      }));
      return;
    }

    setProfileSubmitting(true);
    setProfileCompletion((prev) => ({ ...prev, error: null }));
    try {
      const res = await authFetch(`${API_BASE_URL}/auth/complete-profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_code: profileCompletion.employee_code.trim(),
          phone: profileCompletion.phone.trim(),
          assigned_state: profileCompletion.assigned_state,
          assigned_portal: profileCompletion.assigned_portal
        }),
        signal: AbortSignal.timeout(20000)
      });
      const data = await res.json();
      if (res.ok && data.user && data.token) {
        setAuthToken(data.token);
        localStorage.setItem("auditor_session", JSON.stringify(data.user));
        setProfileCompletion(null);
        setCurrentUser(data.user);
      } else {
        setProfileCompletion((prev) => ({
          ...prev,
          error: data.message || "Failed to save profile details."
        }));
      }
    } catch {
      setProfileCompletion((prev) => ({
        ...prev,
        error: "Unable to reach server while saving profile."
      }));
    } finally {
      setProfileSubmitting(false);
    }
  };

  // Password verification submit to link Google to an existing email account
  const handleLinkGoogleSubmit = async (e) => {
    e.preventDefault();
    if (!linkAccountModal || !linkAccountModal.password) {
      setLinkAccountModal((prev) => ({
        ...prev,
        error: "Please enter your existing account password."
      }));
      return;
    }

    setLinkSubmitting(true);
    setLinkAccountModal((prev) => ({ ...prev, error: null }));
    try {
      const res = await fetch(`${API_BASE_URL}/auth/link-google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          linkToken: linkAccountModal.linkToken,
          password: linkAccountModal.password
        }),
        signal: AbortSignal.timeout(20000)
      });
      const data = await res.json();
      if (res.ok && data.user && data.token) {
        setAuthToken(data.token);
        localStorage.setItem("auditor_session", JSON.stringify(data.user));
        setLinkAccountModal(null);
        setCurrentUser(data.user);
      } else {
        setLinkAccountModal((prev) => ({
          ...prev,
          error: data.message || "Password verification failed."
        }));
      }
    } catch {
      setLinkAccountModal((prev) => ({
        ...prev,
        error: "Unable to connect to server for account linking."
      }));
    } finally {
      setLinkSubmitting(false);
    }
  };

  // Forgot Password modal handlers (supports Email OTP + Admin-issued 6-digit reset code)
  const openForgotModal = () => {
    setForgotModal({
      step: "request",
      email: email.trim(),
      code: "",
      newPassword: "",
      confirmPassword: "",
      showNewPassword: false,
      error: null,
      info: null,
      smtpMissing: false
    });
  };

  const handleForgotSendCode = async (e) => {
    e.preventDefault();
    if (!forgotModal) return;
    const cleanEmail = forgotModal.email.trim().toLowerCase();
    if (!cleanEmail) {
      setForgotModal((prev) => ({ ...prev, error: "Please enter your registered email address." }));
      return;
    }

    setForgotSubmitting(true);
    setForgotModal((prev) => ({ ...prev, error: null, info: null, smtpMissing: false }));
    try {
      const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
        signal: AbortSignal.timeout(20000)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotModal((prev) => ({
          ...prev,
          step: "verify",
          email: cleanEmail,
          info: data.message || "6-digit reset code sent! Check your email (expires in 15 minutes)."
        }));
      } else {
        setForgotModal((prev) => ({
          ...prev,
          smtpMissing: data.smtpConfigured === false,
          error: data.message || "Could not send reset code. You can also use an Admin reset code."
        }));
      }
    } catch (err) {
      setForgotModal((prev) => ({
        ...prev,
        error:
          err?.name === "TimeoutError" || err?.name === "AbortError"
            ? "Request timed out. Check backend connection and try again."
            : "Unable to reach server. Please ensure backend is running."
      }));
    } finally {
      setForgotSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!forgotModal) return;
    const cleanEmail = forgotModal.email.trim().toLowerCase();
    const cleanCode = forgotModal.code.trim();

    if (!cleanEmail || !/^\d{6}$/.test(cleanCode)) {
      setForgotModal((prev) => ({ ...prev, error: "Enter your email and a valid 6-digit reset code." }));
      return;
    }
    if (!forgotModal.newPassword || forgotModal.newPassword.length < 8) {
      setForgotModal((prev) => ({ ...prev, error: "New password must be at least 8 characters." }));
      return;
    }
    if (forgotModal.newPassword !== forgotModal.confirmPassword) {
      setForgotModal((prev) => ({ ...prev, error: "Passwords do not match." }));
      return;
    }

    setForgotSubmitting(true);
    setForgotModal((prev) => ({ ...prev, error: null, info: null }));
    try {
      const res = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
          newPassword: forgotModal.newPassword
        }),
        signal: AbortSignal.timeout(20000)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEmail(cleanEmail);
        setPassword("");
        setPage("login");
        setForgotModal(null);
        setAlertInfo({
          type: "success",
          message: data.message || "Password updated! Please sign in with your new password."
        });
      } else {
        setForgotModal((prev) => ({
          ...prev,
          error: data.message || "Failed to reset password. Please verify your code."
        }));
      }
    } catch (err) {
      setForgotModal((prev) => ({
        ...prev,
        error:
          err?.name === "TimeoutError" || err?.name === "AbortError"
            ? "Request timed out. Please retry."
            : "Unable to reach server while resetting password."
      }));
    } finally {
      setForgotSubmitting(false);
    }
  };

  // Form submission (Email + Password)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setAlertInfo(null);

    // SIGN IN MODE
    if (isLogin) {
      try {
        const response = await fetch(`${API_BASE_URL}/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password: password
          }),
          signal: AbortSignal.timeout(20000)
        });

        const data = await response.json();

        if (response.ok && data.user) {
          if (data.token) {
            setAuthToken(data.token);
          }
          if (rememberMe) {
            localStorage.setItem("auditor_session", JSON.stringify(data.user));
          }
          setCurrentUser(data.user);
        } else {
          setAlertInfo({
            type: "error",
            message: data.message || "Invalid credentials. Please verify your email and password."
          });
        }
      } catch (err) {
        setAlertInfo({
          type: "error",
          message:
            err?.name === "TimeoutError" || err?.name === "AbortError"
              ? "Server took too long to respond. Please check backend/database status and retry."
              : "Unable to reach server. Please ensure backend is running."
        });
      } finally {
        setLoading(false);
      }
      return;
    }

    // SIGN UP / REGISTER MODE
    try {
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password: password,
          role: "Auditor",
          assigned_state: assignedState,
          assigned_portal: assignedPortal
        }),
        signal: AbortSignal.timeout(20000)
      });

      const data = await response.json();

      if (response.ok && data.user) {
        setBackendStatus("online");
        if (data.token) {
          setAuthToken(data.token);
          localStorage.setItem("auditor_session", JSON.stringify(data.user));
          setCurrentUser(data.user);
        } else {
          setPage("login");
          setPassword("");
          setAlertInfo({
            type: "success",
            message: `Account created for ${assignedPortal === "INDUS" ? "Indus Towers Scrap Lifting" : "TCPL Packaging"}! Please sign in.`
          });
        }
      } else {
        setAlertInfo({
          type: "error",
          message: data.message || "Registration failed. Please check your information."
        });
      }
    } catch (err) {
      setAlertInfo({
        type: "error",
        message:
          err?.name === "TimeoutError" || err?.name === "AbortError"
            ? "Registration timed out waiting for server/database. Please check PostgreSQL and try again."
            : "Unable to connect to database. Please check backend server status."
      });
    } finally {
      setLoading(false);
    }
  };

  // If user is authenticated, route to appropriate portal based on assigned_portal and role
  if (currentUser) {
    const isIndus = (currentUser.assigned_portal || "").toUpperCase() === "INDUS";
    const portalFallback = (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#080c09", color: "#34d399", fontWeight: 600, fontSize: "15px" }}>
        Loading workspace...
      </div>
    );

    if (isIndus) {
      if (currentUser.role === "Admin") {
        if (!adminAuditorMode) {
          return (
            <Suspense fallback={portalFallback}>
              <IndusAdminPortal
                currentUser={currentUser}
                onLogout={handleLogout}
                onSwitchToAuditor={() => setAdminAuditorMode(true)}
              />
            </Suspense>
          );
        } else {
          return (
            <Suspense fallback={portalFallback}>
              <IndusScrapLanding
                currentUser={currentUser}
                onLogout={handleLogout}
                isAdmin={true}
                onSwitchToAdmin={() => setAdminAuditorMode(false)}
                onProfileUpdated={(updatedUser) => {
                  setCurrentUser(updatedUser);
                  localStorage.setItem("auditor_session", JSON.stringify(updatedUser));
                }}
              />
            </Suspense>
          );
        }
      }

      return (
        <Suspense fallback={portalFallback}>
          <IndusScrapLanding
            currentUser={currentUser}
            onLogout={handleLogout}
            isAdmin={false}
            onSwitchToAdmin={null}
            onProfileUpdated={(updatedUser) => {
              setCurrentUser(updatedUser);
              localStorage.setItem("auditor_session", JSON.stringify(updatedUser));
            }}
          />
        </Suspense>
      );
    }

    // Default: TCPL Packaging Operations
    if (currentUser.role === "Admin") {
      if (!adminAuditorMode) {
        return (
          <Suspense fallback={portalFallback}>
            <AdminPortal
              currentUser={currentUser}
              onLogout={handleLogout}
              onSwitchToAuditor={() => setAdminAuditorMode(true)}
            />
          </Suspense>
        );
      } else {
        return (
          <Suspense fallback={portalFallback}>
            <TCPLAuditLanding
              currentUser={currentUser}
              onLogout={handleLogout}
              isAdmin={true}
              onSwitchToAdmin={() => setAdminAuditorMode(false)}
            />
          </Suspense>
        );
      }
    }

    return (
      <Suspense fallback={portalFallback}>
        <TCPLAuditLanding
          currentUser={currentUser}
          onLogout={handleLogout}
          isAdmin={false}
          onSwitchToAdmin={null}
        />
      </Suspense>
    );
  }

  // Otherwise, render the Simple Login / Sign Up Gateway
  return (
    <main className="portal">
      {/* Brand & Showcase Panel (Left) */}
      <section className="brand-panel" aria-label="Auditor Portal">
        {/* Glow & Backdrop Accents */}
        <div className="ambient-blur blur-1" />
        <div className="ambient-blur blur-2" />

        {/* Company Logo Header with Official TRC Logo */}
        <div className="brand" aria-label="TRC Consulting PVT. LTD.">
          <div className="brand-logo-card">
            <img src={trcLogo} alt="TRC - Let's Grow Together" className="brand-logo-img" />
          </div>
          <div className="brand-details">
            <span className="brand-consulting">CONSULTING PVT. LTD</span>
            <span className="brand-legal">VERIFIED SITE AUDIT & ATTENDANCE</span>
          </div>
        </div>

        {/* Main Pitch */}
        <div className="brand-copy">
          <div className="eyebrow">
            <span className="live-dot" /> TRC AUDIT SYSTEM
          </div>
          <h2>
            Operational Site<br />
            <span className="gradient-text">Auditor Portal</span>
          </h2>
        </div>

        {/* Animated Live Operations Visual */}
        <div className="brand-animation-stage" aria-hidden="true">
          <div className="radar-orbit-wrap">
            <div className="radar-ring ring-1" />
            <div className="radar-ring ring-2" />
            <div className="radar-ring ring-3" />
            <div className="radar-sweep" />
            <div className="radar-core">
              <ShieldCheck size={24} className="text-emerald-300" />
            </div>

            <div className="orbit-badge badge-gps">
              <span className="pulse-dot-sm" />
              <span>GPS Verified</span>
            </div>
            <div className="orbit-badge badge-sync">
              <span className="pulse-dot-sm" />
              <span>Live Sync</span>
            </div>
            <div className="orbit-badge badge-audit">
              <span className="pulse-dot-sm" />
              <span>24/7 Telemetry</span>
            </div>
          </div>

          <div className="telemetry-stream">
            <div className="telemetry-bars">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <span className="telemetry-label">ACTIVE FIELD NETWORK • INDUS &amp; TCPL</span>
          </div>
        </div>

        {/* Shield Footer */}
        <div className="brand-shield-footer">
          <span className="shield-divider-line" />
          <div className="shield-tag-pill">
            <ShieldCheck size={14} className="text-emerald-400" />
            <span>SAFER AUDIT • BETTER OPERATIONS • STRONGER TOGETHER</span>
          </div>
          <span className="shield-divider-line" />
        </div>
      </section>

      {/* Form Panel (Right) */}
      <section className="form-panel">
        <div className="auth-card-container">
          <div className="auth-card">
        {/* Top Status Header */}
        <div className="form-top-bar">
          <div className="mobile-brand brand">
            <div className="dash-logo-card">
              <img src={trcLogo} alt="TRC Logo" className="mobile-brand-logo" />
            </div>
            <span className="brand-details">
              <span className="brand-consulting">TRC AUDITOR PORTAL</span>
            </span>
          </div>

          <div className="backend-status-pill">
            <Server size={12} />
            <span>
              {backendStatus === "online" ? (
                <span className="status-online">
                  <span className="dot-pulse-mini" /> Production Database Active
                </span>
              ) : backendStatus === "offline" ? (
                <span style={{ color: "#f59e0b", fontWeight: 600 }}>
                  Backend / DB Offline
                </span>
              ) : (
                <span className="status-checking">Connecting to Secure Server...</span>
              )}
            </span>
          </div>
        </div>

        

          {/* Segmented Tab Switcher */}
            <div className="tab-switcher">
              <button
                type="button"
                className={`tab-btn ${isLogin ? "active" : ""}`}
                onClick={() => {
                  setPage("login");
                  setAlertInfo(null);
                }}
              >
                <User size={15} />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                className={`tab-btn ${!isLogin ? "active" : ""}`}
                onClick={() => {
                  setPage("register");
                  setAlertInfo(null);
                }}
              >
                <UserPlus size={15} />
                <span>Sign Up</span>
              </button>
            </div>

          {/* Heading */}
          <div className="auth-heading">
            <h1>{isLogin ? "Auditor Sign In" : "Auditor Registration"}</h1>
            <p className="subtitle">
              {isLogin
                ? "Enter your credentials to record site entry selfie, upload sheets, and punch logout selfie."
                : "Create your auditor account to record verified on-site attendance & upload audit sheets."}
            </p>
          </div>

          {/* Alert Message Box */}
          {alertInfo && (
            <div className={`form-alert ${alertInfo.type}`}>
              {alertInfo.type === "success" ? (
                <CheckCircle size={16} />
              ) : alertInfo.type === "error" ? (
                <AlertTriangle size={16} />
              ) : (
                <Sparkles size={16} />
              )}
              <span>{alertInfo.message}</span>
            </div>
          )}

          {/* GENUINE GOOGLE SIGN IN / SIGN UP */}
          <div
            ref={googleContainerRef}
            className="google-oauth-wrapper"
            style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}
          >
            {googleClientId ? (
              <GoogleOAuthProvider clientId={googleClientId}>
                <div style={{ width: "100%", display: "flex", justifyContent: "center", opacity: googleLoading ? 0.65 : 1, pointerEvents: googleLoading ? "none" : "auto" }}>
                  <GoogleLogin
                    onSuccess={handleGoogleCredentialSuccess}
                    onError={handleGoogleError}
                    theme="outline"
                    size="large"
                    shape="rectangular"
                    text={isLogin ? "continue_with" : "signup_with"}
                    width={String(googleBtnWidth)}
                  />
                </div>
              </GoogleOAuthProvider>
            ) : backendStatus === "checking" ? (
              <div className="form-alert info" style={{ width: "100%" }}>
                <Sparkles size={16} />
                <span>Checking Google Sign-In configuration...</span>
              </div>
            ) : (
              <div className="form-alert error" style={{ width: "100%" }}>
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>
                  Google Sign-In is unavailable: set a valid Google Client ID (<code>VITE_GOOGLE_CLIENT_ID</code> in Vercel/frontend <code>.env</code> or <code>GOOGLE_CLIENT_ID</code> in backend <code>.env</code>).
                </span>
              </div>
            )}
            {googleLoading && (
              <span style={{ fontSize: "12px", color: "#059669", fontWeight: 600 }}>
                Verifying Google account securely...
              </span>
            )}
          </div>

          {/* Simple Divider */}
          <div className="auth-divider">
            <span className="divider-line" />
            <span className="divider-text">or continue with email</span>
            <span className="divider-line" />
          </div>

          {/* Clean Form Element */}
          <form onSubmit={handleSubmit} className="auth-form">
            {!isLogin && (
              <>
                {/* Project Selector */}
                <div className="field">
                  <label htmlFor="assigned-portal">Assigned Operation Project</label>
                  <div className="input-with-icon">
                    <Building size={16} className="input-icon text-emerald-400" />
                    <select
                      id="assigned-portal"
                      value={assignedPortal}
                      onChange={(e) => setAssignedPortal(e.target.value)}
                      className="custom-select"
                      style={{ color: "#34d399", fontWeight: 600 }}
                    >
                      <option value="INDUS">🗼 Indus Towers Scrap Lifting</option>
                      <option value="TCPL">🏭 TCPL Packaging Inspection</option>
                    </select>
                  </div>
                </div>

                {/* State Selection */}
                <div className="field">
                  <label htmlFor="assigned-state">Your Audit State</label>
                  <div className="input-with-icon">
                    <MapPin size={16} className="input-icon" />
                    <select
                      id="assigned-state"
                      value={assignedState}
                      onChange={(e) => setAssignedState(e.target.value)}
                      className="custom-select"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Full Name */}
                <div className="field">
                  <label htmlFor="full-name">Full Name</label>
                  <div className="input-with-icon">
                    <User size={16} className="input-icon" />
                    <input
                      id="full-name"
                      name="fullName"
                      type="text"
                      placeholder="e.g. Rajesh Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </>
            )}

            {/* Email Address */}
            <div className="field">
              <label htmlFor="email">Email Address</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="name@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="field">
              <div className="field-header-row">
                <label htmlFor="password">Password</label>
                {isLogin && (
                  <button
                    type="button"
                    className="forgot-link"
                    onClick={openForgotModal}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={isLogin ? "Enter your password" : "At least 8 characters"}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn-toggle-eye"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {/* Password Strength Meter when registering */}
              {!isLogin && password && (
                <div className="strength-meter-wrap">
                  <div className="strength-bars">
                    <div
                      className={`strength-bar ${strength.score >= 1 ? "active" : ""}`}
                      style={{ background: strength.score >= 1 ? strength.color : "#e2e8f0" }}
                    />
                    <div
                      className={`strength-bar ${strength.score >= 2 ? "active" : ""}`}
                      style={{ background: strength.score >= 2 ? strength.color : "#e2e8f0" }}
                    />
                    <div
                      className={`strength-bar ${strength.score >= 3 ? "active" : ""}`}
                      style={{ background: strength.score >= 3 ? strength.color : "#e2e8f0" }}
                    />
                  </div>
                  <div className="strength-label">
                    <span>Security rating:</span>
                    <strong style={{ color: strength.color }}>{strength.label}</strong>
                  </div>
                </div>
              )}
            </div>

            {/* Remember Me Checkbox */}
            {isLogin && (
              <div className="checkbox-row">
                <label className="checkbox-container">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span className="checkmark" />
                  <span>Remember this device</span>
                </label>
              </div>
            )}

            {/* Submit Button */}
            <button className="submit-button" type="submit" disabled={loading}>
              {loading ? (
                <span className="btn-loading-state">
                  <span className="spinner" />
                  <span>Verifying...</span>
                </span>
              ) : (
                <>
                  <span>{isLogin ? "Sign In to Terminal" : "Create Account"}</span>
                  <ArrowRight size={16} className="btn-arrow" />
                </>
              )}
            </button>
          </form>

          {/* Switch Prompt */}
          <p className="switch">
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <button
              className="link"
              type="button"
              onClick={() => {
                const nextPage = isLogin ? "register" : "login";
                setPage(nextPage);
                setAlertInfo(null);
              }}
            >
              {isLogin ? "Sign up here" : "Sign in here"}
            </button>
          </p>
        </div>
      </div>

        <footer className="form-footer" style={{ width: "100%", maxWidth: "500px", justifyContent: "center", textAlign: "center", marginTop: "16px" }}>
          <span>Designed by <strong style={{ color: "#059669", fontWeight: 600 }}>Aditya Kumar</strong></span>
        </footer>
      </section>

      {/* PROFILE COMPLETION MODAL FOR NEW GOOGLE AUDITORS */}
      {profileCompletion && (
        <div className="modal-backdrop">
          <div className="google-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="google-modal-header">
              <div className="flex items-center gap-2">
                <ShieldCheck size={20} className="text-emerald-400" />
                <h3 className="font-bold text-white">Complete Auditor Profile</h3>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={handleLogout}
                title="Cancel and sign out"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCompleteProfileSubmit} className="google-modal-body">
              <p className="text-sm text-slate-300">
                Verified Google Account: <strong className="text-emerald-300">{profileCompletion.user.email}</strong>
              </p>

              {profileCompletion.error && (
                <div className="alert-banner alert-error">
                  <AlertTriangle size={16} />
                  <span>{profileCompletion.error}</span>
                </div>
              )}

              <div className="field">
                <label className="text-xs text-slate-300 mb-1 block">Employee Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AUD-INDUS-301"
                  value={profileCompletion.employee_code}
                  onChange={(e) => setProfileCompletion((prev) => ({ ...prev, employee_code: e.target.value }))}
                  className="tcpl-input"
                />
              </div>

              <div className="field">
                <label className="text-xs text-slate-300 mb-1 block">Phone Number</label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={profileCompletion.phone}
                  onChange={(e) => setProfileCompletion((prev) => ({ ...prev, phone: e.target.value }))}
                  className="tcpl-input"
                />
              </div>

              <div className="field">
                <label className="text-xs text-slate-300 mb-1 block">Assigned Operation Project</label>
                <select
                  value={profileCompletion.assigned_portal}
                  onChange={(e) => setProfileCompletion((prev) => ({ ...prev, assigned_portal: e.target.value }))}
                  className="tcpl-input"
                >
                  <option value="INDUS">Indus Towers Scrap Lifting</option>
                  <option value="TCPL">TCPL Packaging Inspection</option>
                </select>
              </div>

              <div className="field">
                <label className="text-xs text-slate-300 mb-1 block">Assigned Audit State</label>
                <select
                  value={profileCompletion.assigned_state}
                  onChange={(e) => setProfileCompletion((prev) => ({ ...prev, assigned_state: e.target.value }))}
                  className="tcpl-input"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn-action-glow" disabled={profileSubmitting}>
                {profileSubmitting ? "Saving Profile..." : "Save & Launch Portal"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SECURE ACCOUNT LINKING MODAL (EXISTING EMAIL + PASSWORD VERIFICATION) */}
      {linkAccountModal && (
        <div className="modal-backdrop" onClick={() => setLinkAccountModal(null)}>
          <div className="google-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="google-modal-header">
              <div className="flex items-center gap-2">
                <Lock size={20} className="text-emerald-400" />
                <h3 className="font-bold text-white">Verify Existing Account</h3>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setLinkAccountModal(null)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleLinkGoogleSubmit} className="google-modal-body">
              <p className="text-sm text-slate-300">
                An account already exists for <strong className="text-emerald-300">{linkAccountModal.email}</strong>.
                Enter your existing password to securely link Google Sign-In.
              </p>

              {linkAccountModal.error && (
                <div className="alert-banner alert-error">
                  <AlertTriangle size={16} />
                  <span>{linkAccountModal.error}</span>
                </div>
              )}

              <div className="field">
                <label className="text-xs text-slate-300 mb-1 block">Existing Account Password</label>
                <input
                  type="password"
                  required
                  placeholder="Enter your existing password"
                  value={linkAccountModal.password}
                  onChange={(e) => setLinkAccountModal((prev) => ({ ...prev, password: e.target.value }))}
                  className="tcpl-input"
                />
              </div>

              <button type="submit" className="btn-action-glow" disabled={linkSubmitting}>
                {linkSubmitting ? "Verifying & Linking..." : "Verify Password & Link Google"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FORGOT / RESET PASSWORD MODAL (EMAIL OTP + ADMIN RESET CODE FALLBACK) */}
      {forgotModal && (
        <div className="modal-backdrop" onClick={() => setForgotModal(null)}>
          <div className="google-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="google-modal-header">
              <div className="flex items-center gap-2">
                <Lock size={20} className="text-emerald-400" />
                <h3 className="font-bold text-white">
                  {forgotModal.step === "request" ? "Reset Account Password" : "Enter Reset Code & New Password"}
                </h3>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setForgotModal(null)}
                title="Close"
              >
                ✕
              </button>
            </div>

            {forgotModal.step === "request" ? (
              <form onSubmit={handleForgotSendCode} className="google-modal-body">
                <p className="text-sm text-slate-300">
                  Enter your registered email address to receive a 6-digit reset code, or use a one-time code issued by your HQ Admin.
                </p>

                {forgotModal.error && (
                  <div className="alert-banner alert-error">
                    <AlertTriangle size={16} />
                    <span>{forgotModal.error}</span>
                  </div>
                )}

                <div className="field">
                  <label className="text-xs text-slate-300 mb-1 block">Registered Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={forgotModal.email}
                    onChange={(e) => setForgotModal((prev) => ({ ...prev, email: e.target.value }))}
                    className="tcpl-input"
                  />
                </div>

                <button type="submit" className="btn-action-glow" disabled={forgotSubmitting}>
                  {forgotSubmitting ? "Sending Code..." : "Send 6-Digit Email Code"}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setForgotModal((prev) => ({
                      ...prev,
                      step: "verify",
                      error: null,
                      info: prev.smtpMissing
                        ? "Enter the 6-digit reset code provided by your HQ Admin."
                        : null
                    }))
                  }
                  style={{
                    background: "transparent",
                    border: "1px solid rgba(52, 211, 153, 0.35)",
                    color: "#34d399",
                    padding: "9px 12px",
                    borderRadius: "8px",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    marginTop: "6px"
                  }}
                >
                  {forgotModal.smtpMissing ? "Enter Admin Reset Code →" : "Already have a 6-digit reset code?"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="google-modal-body">
                {forgotModal.info && (
                  <div className="alert-banner alert-success" style={{ background: "rgba(16, 185, 129, 0.14)", borderColor: "#10b981", color: "#6ee7b7" }}>
                    <CheckCircle size={16} />
                    <span>{forgotModal.info}</span>
                  </div>
                )}

                {forgotModal.error && (
                  <div className="alert-banner alert-error">
                    <AlertTriangle size={16} />
                    <span>{forgotModal.error}</span>
                  </div>
                )}

                <div className="field">
                  <label className="text-xs text-slate-300 mb-1 block">Registered Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={forgotModal.email}
                    onChange={(e) => setForgotModal((prev) => ({ ...prev, email: e.target.value }))}
                    className="tcpl-input"
                  />
                </div>

                <div className="field">
                  <label className="text-xs text-slate-300 mb-1 block">6-Digit Reset Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="e.g. 482910"
                    value={forgotModal.code}
                    onChange={(e) =>
                      setForgotModal((prev) => ({ ...prev, code: e.target.value.replace(/\D/g, "").slice(0, 6) }))
                    }
                    className="tcpl-input"
                    style={{ letterSpacing: "4px", fontWeight: 700 }}
                  />
                </div>

                <div className="field">
                  <label className="text-xs text-slate-300 mb-1 block">New Password (min 8 characters)</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={forgotModal.showNewPassword ? "text" : "password"}
                      required
                      minLength={8}
                      placeholder="Enter new password"
                      value={forgotModal.newPassword}
                      onChange={(e) => setForgotModal((prev) => ({ ...prev, newPassword: e.target.value }))}
                      className="tcpl-input"
                      style={{ paddingRight: "38px" }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForgotModal((prev) => ({ ...prev, showNewPassword: !prev.showNewPassword }))
                      }
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "none",
                        border: "none",
                        color: "#94a3b8",
                        cursor: "pointer"
                      }}
                      aria-label={forgotModal.showNewPassword ? "Hide password" : "Show password"}
                    >
                      {forgotModal.showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div className="field">
                  <label className="text-xs text-slate-300 mb-1 block">Confirm New Password</label>
                  <input
                    type={forgotModal.showNewPassword ? "text" : "password"}
                    required
                    minLength={8}
                    placeholder="Re-enter new password"
                    value={forgotModal.confirmPassword}
                    onChange={(e) => setForgotModal((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                    className="tcpl-input"
                  />
                </div>

                <button type="submit" className="btn-action-glow" disabled={forgotSubmitting}>
                  {forgotSubmitting ? "Updating Password..." : "Update Password"}
                </button>

                <button
                  type="button"
                  onClick={() => setForgotModal((prev) => ({ ...prev, step: "request", error: null, info: null }))}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#94a3b8",
                    fontSize: "12px",
                    cursor: "pointer",
                    marginTop: "6px",
                    textDecoration: "underline"
                  }}
                >
                  ← Request a new email code
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
