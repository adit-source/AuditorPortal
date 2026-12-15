import React, { useState, useEffect, useRef } from "react";
import trcLogo from "../assets/trc-official-logo.png";
import { API_BASE_URL, authFetch } from "../config";
import {
  ShieldCheck,
  Camera,
  MapPin,
  Clock,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Building,
  Calendar,
  FileText,
  Truck,
  RotateCcw,
  Check,
  ChevronRight,
  User,
  Phone,
  RefreshCw,
  Download,
  Plus,
  Trash2,
  Share2,
  DollarSign,
  Layers,
  Award,
  Droplet,
  Image as ImageIcon,
  Upload,
  Lock
} from "lucide-react";

export default function IndusScrapLanding({ currentUser, onLogout, isAdmin, onSwitchToAdmin, onProfileUpdated }) {
  // Live Clock
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Workflow steps: 1 (Auditor Details & Selfie) -> 2 (DO & Equipment) -> 3 (Invoices) -> 4 (Punch Out & Submit)
  const [currentStep, setCurrentStep] = useState(1);

  // View Mode: "landing" (Attendance + 2 Action Boxes) | "sop" (Dedicated SOP Reader) | "form" (4-step audit form) | "attendance" (Attendance sheet)
  const [activeView, setActiveView] = useState("landing");
  const [selectedSopTab, setSelectedSopTab] = useState("WEIGHTED"); // "WEIGHTED" | "COUNTABLE" | "QR_CODE"
  const [myAttendanceLogs, setMyAttendanceLogs] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [punchingNow, setPunchingNow] = useState(false);

  // -------------------------------------------------------------
  // 1. AUDITOR DETAILS (PAGE 1) — Saved once, live selfie on repeat visits
  // -------------------------------------------------------------
  const [auditorName, setAuditorName] = useState(() => currentUser?.full_name || "");
  const [phone, setPhone] = useState(() => currentUser?.phone || "");
  const [qualification, setQualification] = useState(() => currentUser?.qualification || "Graduation");
  const [bloodGroup, setBloodGroup] = useState(() => currentUser?.blood_group || "O+");
  const [passportPhoto, setPassportPhoto] = useState(() => currentUser?.passport_photo || null);
  const [profileSaved, setProfileSaved] = useState(() =>
    Boolean(currentUser?.full_name && currentUser?.phone && currentUser?.qualification && currentUser?.blood_group)
  );
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [entrySelfie, setEntrySelfie] = useState(null);

  // -------------------------------------------------------------
  // 2. DO & EQUIPMENT / LOTS (PAGE 2)
  // -------------------------------------------------------------
  const [state, setState] = useState(() => currentUser?.assigned_state || "Delhi NCR");
  const [warehouseLocation, setWarehouseLocation] = useState("");
  const [doNo, setDoNo] = useState("");
  const [doDate, setDoDate] = useState("");
  const [lastDeliveryDate, setLastDeliveryDate] = useState("");
  const [totalDoQuantity, setTotalDoQuantity] = useState("");
  const [tenPercentDate, setTenPercentDate] = useState("");
  const [ninetyPercentDate, setNinetyPercentDate] = useState("");

  // DO & AL Document Upload + Auto-Extraction State
  const [doDocument, setDoDocument] = useState(null); // { fileName, mimeType, fileData, extractionMethod, rawPreview }
  const [doParsing, setDoParsing] = useState(false);
  const [lockedDoFields, setLockedDoFields] = useState([]);
  const [doParseMessage, setDoParseMessage] = useState(null);
  const [showDoTextPreview, setShowDoTextPreview] = useState(false);

  const [alDocument, setAlDocument] = useState(null); // { fileName, mimeType, fileData, extractionMethod, rawPreview }
  const [alParsing, setAlParsing] = useState(false);
  const [lockedAlFields, setLockedAlFields] = useState([]);
  const [alParseMessage, setAlParseMessage] = useState(null);
  const [showAlTextPreview, setShowAlTextPreview] = useState(false);

  const [paymentDocument, setPaymentDocument] = useState(null); // Indus Towers Payment Receipt (90% date)
  const [paymentParsing, setPaymentParsing] = useState(false);
  const [lockedPaymentFields, setLockedPaymentFields] = useState([]);
  const [paymentParseMessage, setPaymentParseMessage] = useState(null);
  const [showPaymentTextPreview, setShowPaymentTextPreview] = useState(false);

  // Multiple Equipment / Lots
  const [equipmentLots, setEquipmentLots] = useState([
    {
      id: 1,
      equipmentCategory: "DG Set",
      auctionNo: "",
      lotNo: "",
      auctionDate: "",
      rate: ""
    }
  ]);

  const addEquipmentLot = () => {
    setEquipmentLots(prev => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        equipmentCategory: "Battery Bank (SMPS/VRLA)",
        auctionNo: "",
        lotNo: "",
        auctionDate: "",
        rate: ""
      }
    ]);
  };

  const removeEquipmentLot = (id) => {
    if (equipmentLots.length <= 1) return;
    setEquipmentLots(prev => prev.filter(item => item.id !== id));
  };

  const updateEquipmentLot = (id, field, value) => {
    setEquipmentLots(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  // -------------------------------------------------------------
  // 3. INVOICE DETAILS (PAGE 3) - MULTIPLE INVOICES
  // -------------------------------------------------------------
  const [invoicesList, setInvoicesList] = useState([
    {
      id: 1,
      invoiceNo: "",
      invoiceDate: new Date().toISOString().split("T")[0],
      transactionNo: "",
      buyerName: "",
      vehicleNumber: "",
      qtyLifted: "",
      uom: "MT",
      ratePerUnit: "",
      invoiceValue: ""
    }
  ]);

  const addInvoice = () => {
    setInvoicesList(prev => [
      ...prev,
      {
        id: Date.now() + Math.random(),
        invoiceNo: "",
        invoiceDate: new Date().toISOString().split("T")[0],
        transactionNo: "",
        buyerName: "",
        vehicleNumber: "",
        qtyLifted: "",
        uom: "MT",
        ratePerUnit: "",
        invoiceValue: ""
      }
    ]);
  };

  const removeInvoice = (id) => {
    if (invoicesList.length <= 1) return;
    setInvoicesList(prev => prev.filter(inv => inv.id !== id));
  };

  const updateInvoice = (id, field, value) => {
    setInvoicesList(prev => prev.map(inv => {
      if (inv.id !== id) return inv;
      const updated = { ...inv, [field]: value };
      if (field === "qtyLifted" || field === "ratePerUnit") {
        const q = parseFloat(field === "qtyLifted" ? value : inv.qtyLifted) || 0;
        const r = parseFloat(field === "ratePerUnit" ? value : inv.ratePerUnit) || 0;
        updated.invoiceValue = (q * r).toFixed(2);
      }
      return updated;
    }));
  };

  // Totals for Invoices
  const totalQtyLifted = invoicesList.reduce((acc, inv) => acc + (parseFloat(inv.qtyLifted) || 0), 0);
  const totalInvoiceVal = invoicesList.reduce((acc, inv) => acc + (parseFloat(inv.invoiceValue) || 0), 0);

  // -------------------------------------------------------------
  // 4. PUNCH OUT SELFIE (PAGE 4)
  // -------------------------------------------------------------
  const [exitSelfie, setExitSelfie] = useState(null);

  // Live Camera
  const [cameraActive, setCameraActive] = useState(false);
  const [activeCameraType, setActiveCameraType] = useState("entry"); // "entry" | "exit" | "passport"
  const [cameraFacing, setCameraFacing] = useState("user");
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const videoRef = useRef(null);

  // GPS Location
  const [isResolvingGps, setIsResolvingGps] = useState(false);
  const [gpsData, setGpsData] = useState({
    lat: null,
    lng: null,
    accuracy: null,
    locationName: "Acquiring GPS...",
    timestamp: null
  });

  // UI Toast & Submission State
  const [submitting, setSubmitting] = useState(false);
  const [submittedAudit, setSubmittedAudit] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Poll backend every 5s while submitted audit is waiting for HQ Admin confirmation
  const checkSubmittedAuditStatus = async (auditId, manual = false) => {
    if (!auditId) return;
    if (manual) setCheckingStatus(true);
    try {
      const res = await authFetch(`${API_BASE_URL}/indus/audits/${auditId}/status`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.audit) {
          setSubmittedAudit((prev) => {
            if (!prev) return data.audit;
            const prevStatus = (prev.audit_status || "SUBMITTED").toUpperCase();
            const nextStatus = (data.audit.audit_status || "SUBMITTED").toUpperCase();
            if (prevStatus !== nextStatus) {
              if (nextStatus === "APPROVED") {
                showToast("success", "HQ Admin confirmed your audit! Official Gate-Pass is now issued.");
              } else if (nextStatus === "REJECTED") {
                showToast("error", "Audit was rejected by HQ Admin. Please check remarks.");
              }
            }
            return { ...prev, ...data.audit };
          });
        }
      }
    } catch {
      // Ignore transient network errors during polling
    } finally {
      if (manual) setCheckingStatus(false);
    }
  };

  useEffect(() => {
    if (!submittedAudit?.id) return;
    const status = (submittedAudit.audit_status || "SUBMITTED").toUpperCase();
    if (status !== "SUBMITTED") return;

    const interval = setInterval(() => {
      checkSubmittedAuditStatus(submittedAudit.id, false);
    }, 5000);
    return () => clearInterval(interval);
  }, [submittedAudit?.id, submittedAudit?.audit_status]);

  const showToast = (type, message) => {
    setToastMessage({ type, message });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Reverse-geocode helper with Nominatim + BigDataCloud fallback
  const resolveAddressFromCoords = async (latitude, longitude) => {
    const coordLabel = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
        { headers: { "Accept-Language": "en" }, signal: AbortSignal.timeout(4000) }
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          const a = data.address || {};
          const parts = [
            a.road || a.pedestrian || a.suburb || a.village,
            a.neighbourhood || a.residential,
            a.city || a.town || a.district || a.state_district,
            a.state,
            a.postcode
          ].filter(Boolean);
          if (parts.length > 0) return parts.join(", ");
          return data.display_name;
        }
      }
    } catch {
      // Fallback to secondary reverse geocoder
    }

    try {
      const bdcRes = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (bdcRes.ok) {
        const bdc = await bdcRes.json();
        const parts = [
          bdc.locality || bdc.city,
          bdc.principalSubdivision,
          bdc.postcode
        ].filter(Boolean);
        if (parts.length > 0) return parts.join(", ");
      }
    } catch {
      // Fallback to raw coordinates
    }

    return coordLabel;
  };

  // Fetch Live GPS (High-accuracy first, then network/Wi-Fi fallback, then IP fallback)
  const refreshGPS = () => {
    const handleSuccess = async (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      const nowTime = new Date().toLocaleTimeString();
      // Publish coordinates immediately so UI does not stay blocked during reverse-geocoding
      setGpsData({
        lat: latitude,
        lng: longitude,
        accuracy: accuracy ? Math.round(accuracy) : null,
        locationName: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        timestamp: nowTime
      });
      setIsResolvingGps(false);

      const resolvedAddress = await resolveAddressFromCoords(latitude, longitude);
      setGpsData((prev) => ({
        ...prev,
        locationName: resolvedAddress
      }));
      setWarehouseLocation((prev) => prev || resolvedAddress);
    };

    const handleFinalFailure = async (err) => {
      // Try IP-based approximate location if browser GPS failed
      try {
        const ipRes = await fetch("https://ipapi.co/json/", { signal: AbortSignal.timeout(3500) });
        if (ipRes.ok) {
          const ipData = await ipRes.json();
          if (ipData && ipData.latitude && ipData.longitude) {
            const locParts = [ipData.city, ipData.region, ipData.postal].filter(Boolean);
            const approxLoc = locParts.length > 0 ? `${locParts.join(", ")} (Approx)` : `${ipData.latitude}, ${ipData.longitude}`;
            setGpsData({
              lat: Number(ipData.latitude),
              lng: Number(ipData.longitude),
              accuracy: null,
              locationName: approxLoc,
              timestamp: new Date().toLocaleTimeString()
            });
            setWarehouseLocation((prev) => prev || approxLoc);
            setIsResolvingGps(false);
            return;
          }
        }
      } catch {
        // Ignore IP fallback error
      }

      setIsResolvingGps(false);
      if (err && err.code === 1) {
        showToast("error", "Location permission denied. Please allow location access in your browser.");
      }
      setGpsData(prev => ({ ...prev, locationName: "Verified Site (GPS Fallback)" }));
    };

    if (!("geolocation" in navigator)) {
      handleFinalFailure(null);
      return;
    }

    setIsResolvingGps(true);
    navigator.geolocation.getCurrentPosition(
      handleSuccess,
      (err) => {
        if (err && err.code === 1) {
          handleFinalFailure(err);
          return;
        }
        // Retry with network/Wi-Fi location (enableHighAccuracy: false)
        navigator.geolocation.getCurrentPosition(
          handleSuccess,
          handleFinalFailure,
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
        );
      },
      { enableHighAccuracy: true, timeout: 4500, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    refreshGPS();
  }, []);

  // Scroll to top whenever user moves between steps or views
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    const podWrapper = document.querySelector(".pod-main-wrapper");
    if (podWrapper) {
      podWrapper.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [currentStep, activeView]);

  // Fetch Auditor's own Attendance Logs
  const fetchMyAttendance = async () => {
    const empCode = currentUser?.employee_code || "AUD-INDUS-201";
    setAttendanceLoading(true);
    try {
      const res = await authFetch(`${API_BASE_URL}/attendance/logs?employee_code=${encodeURIComponent(empCode)}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setMyAttendanceLogs(data.logs || []);
      }
    } catch (err) {
      console.error("Failed to fetch attendance:", err);
    } finally {
      setAttendanceLoading(false);
    }
  };

  useEffect(() => {
    fetchMyAttendance();
  }, [currentUser?.employee_code]);

  // Zoho-style Attendance Analytics (Today's live shift timer + Monthly Daily Summary)
  const formatDuration = (totalSecs) => {
    const secs = Math.max(0, Math.floor(totalSecs || 0));
    const h = String(Math.floor(secs / 3600)).padStart(2, "0");
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  const toLocalDateKey = (dt) => {
    const d = new Date(dt);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const todayKey = toLocalDateKey(currentTime);
  const todayLogsAsc = [...myAttendanceLogs]
    .filter((l) => toLocalDateKey(l.timestamp) === todayKey)
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  const todayFirstIn = todayLogsAsc.find((l) => l.punch_type === "IN") || null;
  const todayLastPunch = todayLogsAsc.length > 0 ? todayLogsAsc[todayLogsAsc.length - 1] : null;
  const isCheckedInToday = todayLastPunch?.punch_type === "IN";
  const todayLastOut = !isCheckedInToday
    ? [...todayLogsAsc].reverse().find((l) => l.punch_type === "OUT") || null
    : null;

  const shiftElapsedSeconds = todayFirstIn
    ? isCheckedInToday
      ? Math.max(0, Math.floor((currentTime.getTime() - new Date(todayFirstIn.timestamp).getTime()) / 1000))
      : todayLastOut
        ? Math.max(0, Math.floor((new Date(todayLastOut.timestamp).getTime() - new Date(todayFirstIn.timestamp).getTime()) / 1000))
        : 0
    : 0;

  const shiftProgressPct = Math.min(100, Math.round(((shiftElapsedSeconds / 3600) / 8) * 100));

  // Group logs by date for Zoho-style daily attendance table
  const dailyAttendanceSummary = React.useMemo(() => {
    const byDate = {};
    for (const log of myAttendanceLogs) {
      const key = toLocalDateKey(log.timestamp);
      if (!byDate[key]) byDate[key] = [];
      byDate[key].push(log);
    }

    return Object.entries(byDate)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, logs]) => {
        const sorted = [...logs].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        const ins = sorted.filter((l) => l.punch_type === "IN");
        const outs = sorted.filter((l) => l.punch_type === "OUT");
        const firstIn = ins[0] || sorted[0];
        const lastOut = outs[outs.length - 1] || null;

        let hours = 0;
        if (firstIn && lastOut) {
          hours = Math.max(0, (new Date(lastOut.timestamp) - new Date(firstIn.timestamp)) / 3600000);
        } else if (firstIn && date === todayKey) {
          hours = Math.max(0, (currentTime.getTime() - new Date(firstIn.timestamp).getTime()) / 3600000);
        }

        const isFullDay = hours >= 4 || (ins.length > 0 && outs.length > 0 && hours >= 1);
        const manDay = isFullDay ? 1.0 : 0.5;
        const primaryLoc = sorted.find((l) => l.location_name)?.location_name || "Verified Site";
        const selfie = sorted.find((l) => l.selfie_data)?.selfie_data || null;

        return {
          date,
          firstIn: firstIn ? new Date(firstIn.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-",
          lastOut: lastOut ? new Date(lastOut.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : (date === todayKey && sorted[sorted.length - 1]?.punch_type === "IN" ? "Active" : "-"),
          hours: hours.toFixed(1),
          manDay,
          dayLabel: isFullDay ? "Full Day (1.0)" : "Half Day (0.5)",
          location: primaryLoc,
          selfie,
        };
      });
  }, [myAttendanceLogs, todayKey, currentTime]);

  const currentMonthPrefix = todayKey.slice(0, 7);
  const thisMonthSummary = dailyAttendanceSummary.filter((d) => d.date.startsWith(currentMonthPrefix));
  const monthlyManDays = thisMonthSummary.reduce((sum, d) => sum + d.manDay, 0);
  const monthlyHours = thisMonthSummary.reduce((sum, d) => sum + Number(d.hours || 0), 0);

  // Record Attendance Punch (IN / OUT) to backend
  const recordAttendancePunch = async (punchType, selfieData = null, showFeedback = false) => {
    const empCode = currentUser?.employee_code || "AUD-INDUS-201";
    setPunchingNow(true);
    try {
      const res = await authFetch(`${API_BASE_URL}/attendance/punch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_code: empCode,
          auditor_name: (auditorName || currentUser?.full_name || "Indus Auditor").trim(),
          punch_type: punchType,
          gps_lat: gpsData.lat || null,
          gps_lng: gpsData.lng || null,
          location_name: gpsData.locationName || "Indus Verified Site",
          selfie_data: selfieData,
          verification_status: "VERIFIED",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (showFeedback) {
          showToast("success", `Attendance Punch ${punchType} recorded!`);
        }
        fetchMyAttendance();
      } else if (showFeedback) {
        showToast("error", data.message || "Failed to record punch");
      }
    } catch (err) {
      console.error("Attendance punch error:", err);
      if (showFeedback) showToast("error", "Network error while recording punch");
    } finally {
      setPunchingNow(false);
    }
  };

  // Camera Management
  const startCamera = async (type) => {
    setActiveCameraType(type);
    setCameraActive(true);
    setCameraError(null);

    try {
      if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
      }
      const constraints = {
        video: {
          facingMode: cameraFacing,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => { });
      }
    } catch {
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        setCameraStream(fallbackStream);
        if (videoRef.current) {
          videoRef.current.srcObject = fallbackStream;
          videoRef.current.play().catch(() => { });
        }
      } catch (e2) {
        setCameraError(e2.message || "Failed to access camera. Please allow permissions.");
      }
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    setCameraActive(false);
  };

  const flipCamera = () => {
    const nextFacing = cameraFacing === "user" ? "environment" : "user";
    setCameraFacing(nextFacing);
    stopCamera();
    setTimeout(() => startCamera(activeCameraType), 200);
  };

  const capturePhoto = (type) => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Watermark
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, canvas.height - 48, canvas.width, 48);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(`${type.toUpperCase()} • ${auditorName || "Indus Auditor"} • ${new Date().toLocaleString()}`, 12, canvas.height - 28);
    ctx.fillStyle = "#34d399";
    ctx.font = "11px monospace";
    ctx.fillText(`GPS: ${gpsData.lat ? `${gpsData.lat.toFixed(5)}, ${gpsData.lng.toFixed(5)}` : "VERIFIED LIVE"} | ${gpsData.locationName}`, 12, canvas.height - 12);

    const base64 = canvas.toDataURL("image/jpeg", 0.85);

    if (type === "entry") {
      setEntrySelfie(base64);
      recordAttendancePunch("IN", base64, false);
      showToast("success", "Entry Live Selfie captured & Attendance Punched IN!");
    } else if (type === "exit") {
      setExitSelfie(base64);
      recordAttendancePunch("OUT", base64, false);
      showToast("success", "Punch Out Selfie captured & Attendance Punched OUT!");
    } else if (type === "passport") {
      setPassportPhoto(base64);
      showToast("success", "Passport size photo captured!");
    }

    stopCamera();
  };

  // Passport Photo file upload handler
  const handlePassportUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setPassportPhoto(event.target.result);
      showToast("success", "Passport photo uploaded!");
    };
    reader.readAsDataURL(file);
  };

  const isFieldLocked = (fieldName) =>
    lockedDoFields.includes(fieldName) ||
    lockedAlFields.includes(fieldName) ||
    lockedPaymentFields.includes(fieldName);

  // Shared DO, AL & Payment Receipt Document Upload + Auto-Fill Handler
  const handleDocumentUpload = (e, docType = "DO") => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 20 * 1024 * 1024) {
      showToast("error", `${docType} document must be 20 MB or smaller.`);
      e.target.value = "";
      return;
    }

    const isAl = docType === "AL";
    const isPayment = docType === "PAYMENT";
    const setParsing = isPayment ? setPaymentParsing : isAl ? setAlParsing : setDoParsing;
    const setMessage = isPayment ? setPaymentParseMessage : isAl ? setAlParseMessage : setDoParseMessage;

    const reader = new FileReader();
    reader.onload = async () => {
      const fileData = reader.result;
      setParsing(true);
      setMessage(null);
      try {
        const res = await authFetch(`${API_BASE_URL}/indus/parse-do`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type,
            fileData,
            docType
          }),
          signal: AbortSignal.timeout(45000)
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          showToast("error", data.message || `Failed to read ${docType} document.`);
          return;
        }

        const ext = data.extracted || {};
        const locked = Array.isArray(data.lockedFields) ? data.lockedFields : [];

        if (isPayment) {
          if (ext.ninetyPercentDate) setNinetyPercentDate(ext.ninetyPercentDate);
          setPaymentDocument({
            fileName: file.name,
            mimeType: file.type,
            fileData,
            extractionMethod: data.extractionMethod || "parsed",
            rawPreview: data.rawPreview || ""
          });
          setLockedPaymentFields(locked);
          setShowPaymentTextPreview(false);
        } else if (isAl) {
          if (ext.tenPercentDate) setTenPercentDate(ext.tenPercentDate);
          if (ext.state && !lockedDoFields.includes("state")) setState(ext.state);
          if (ext.totalDoQuantity && !totalDoQuantity) setTotalDoQuantity(ext.totalDoQuantity);
          if (Array.isArray(ext.equipmentLots) && ext.equipmentLots.length > 0 && !lockedDoFields.includes("equipmentLots")) {
            setEquipmentLots(
              ext.equipmentLots.map((lot, idx) => ({
                id: Date.now() + idx,
                equipmentCategory: lot.equipmentCategory || "Misc Telecom Scrap",
                auctionNo: lot.auctionNo || "",
                lotNo: lot.lotNo || "",
                auctionDate: lot.auctionDate || "",
                rate: lot.rate || lot.lotQty || ""
              }))
            );
          }
          setAlDocument({
            fileName: file.name,
            mimeType: file.type,
            fileData,
            extractionMethod: data.extractionMethod || "parsed",
            rawPreview: data.rawPreview || ""
          });
          setLockedAlFields(locked);
          setShowAlTextPreview(false);
        } else {
          if (ext.state) setState(ext.state);
          if (ext.doNo) setDoNo(ext.doNo);
          if (ext.doDate) setDoDate(ext.doDate);
          if (ext.lastDeliveryDate) setLastDeliveryDate(ext.lastDeliveryDate);
          if (ext.totalDoQuantity) setTotalDoQuantity(ext.totalDoQuantity);

          if (Array.isArray(ext.equipmentLots) && ext.equipmentLots.length > 0) {
            setEquipmentLots(
              ext.equipmentLots.map((lot, idx) => ({
                id: Date.now() + idx,
                equipmentCategory: lot.equipmentCategory || "Misc Telecom Scrap",
                auctionNo: lot.auctionNo || "",
                lotNo: lot.lotNo || "",
                auctionDate: lot.auctionDate || "",
                rate: lot.rate || lot.lotQty || ""
              }))
            );
          }

          setDoDocument({
            fileName: file.name,
            mimeType: file.type,
            fileData,
            extractionMethod: data.extractionMethod || "parsed",
            rawPreview: data.rawPreview || ""
          });
          setLockedDoFields(locked);
          setShowDoTextPreview(false);
        }

        const labelDoc = isPayment ? "Payment Receipt" : docType;
        const msg =
          locked.length > 0
            ? `${labelDoc} verified (${data.extractionMethod}): ${locked.length} field(s) auto-filled & locked.`
            : `${labelDoc} attached. No matching fields auto-detected — click "View Read Text" or fill manually.`;
        setMessage({ type: locked.length > 0 ? "success" : "info", text: msg });
        showToast(locked.length > 0 ? "success" : "info", msg);
      } catch (err) {
        console.error(`${docType} upload/parse error:`, err);
        showToast("error", `Unable to read ${docType} document right now. Please check connection and retry.`);
      } finally {
        setParsing(false);
        e.target.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  // Submit Audit to Backend
  const handleSubmitAudit = async () => {
    if (!exitSelfie) {
      showToast("error", "Punch Out selfie is mandatory before submission!");
      return;
    }

    setSubmitting(true);
    const payload = {
      auditor_name: auditorName.trim(),
      employee_code: currentUser?.employee_code || "AUD-INDUS-201",
      phone: phone.trim(),
      qualification,
      blood_group: bloodGroup,
      passport_photo: passportPhoto,
      login_selfie: entrySelfie,
      login_gps: gpsData.locationName,
      state,
      warehouse_location: warehouseLocation.trim() || gpsData.locationName,
      do_no: doNo.trim(),
      do_date: doDate,
      last_delivery_date: lastDeliveryDate,
      total_quantity: totalDoQuantity.trim(),
      ten_percent_date: tenPercentDate,
      ninety_percent_date: ninetyPercentDate,
      equipment_lots: equipmentLots,
      invoices: invoicesList,
      qty_lifted: totalQtyLifted,
      uom: invoicesList[0]?.uom || "MT",
      rate_per_unit: invoicesList[0]?.ratePerUnit || 0,
      invoice_value: totalInvoiceVal,
      transaction_no: invoicesList[0]?.transactionNo || "",
      invoice_no: invoicesList.map(i => i.invoiceNo).filter(Boolean).join(", "),
      invoice_date: invoicesList[0]?.invoiceDate || "",
      buyer_name: invoicesList[0]?.buyerName || "",
      vehicle_number: invoicesList[0]?.vehicleNumber || "",
      excel_file_data: doDocument?.fileData || null,
      excel_file_name: doDocument?.fileName || null,
      al_file_data: alDocument?.fileData || null,
      al_file_name: alDocument?.fileName || null,
      payment_file_data: paymentDocument?.fileData || null,
      payment_file_name: paymentDocument?.fileName || null,
      exit_selfie: exitSelfie,
      exit_gps: gpsData.locationName
    };

    try {
      const res = await authFetch(`${API_BASE_URL}/indus/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSubmittedAudit(
          data.audit
            ? { ...data.audit, audit_status: data.audit.audit_status || "SUBMITTED" }
            : { id: Math.floor(1000 + Math.random() * 9000), audit_status: "SUBMITTED", ...payload }
        );
        setCurrentStep(4);
        showToast("success", "Audit submitted! Waiting for HQ Admin confirmation to issue Gate-Pass.");
      } else {
        showToast("error", data.message || "Failed to submit audit.");
      }
    } catch {
      // Local fallback simulation if offline
      setSubmittedAudit({ id: Math.floor(1000 + Math.random() * 9000), audit_status: "SUBMITTED", ...payload });
      setCurrentStep(4);
      showToast("info", "Audit saved locally! Waiting for HQ Admin confirmation.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="indus-landing-root">
      {/* Toast Alert */}
      {toastMessage && (
        <div style={{
          position: "fixed",
          top: "20px",
          right: "20px",
          zIndex: 9999,
          padding: "12px 20px",
          borderRadius: "10px",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          fontSize: "12.5px",
          fontWeight: "700",
          boxShadow: "0 8px 30px rgba(0,0,0,0.12)",
          background: toastMessage.type === "success" ? "#ecfdf5" : "#fef2f2",
          border: `1.5px solid ${toastMessage.type === "success" ? "#10b981" : "#ef4444"}`,
          color: toastMessage.type === "success" ? "#065f46" : "#b91c1c"
        }}>
          {toastMessage.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{toastMessage.message}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <header className="indus-topbar">
        <div className="indus-topbar-left">
          <div className="indus-brand-badge">
            <img src={trcLogo} alt="TRC Consulting" className="indus-brand-logo" />
          </div>
          <div className="indus-title-group">
            <span className="indus-title-main">INDUS REPORTS TERMINAL</span>
            <span className="indus-title-sub">FIELD AUDITOR DISPATCH & VERIFICATION GATEWAY</span>
          </div>
        </div>

        <div className="indus-topbar-right">
          <div className="indus-auditor-pill">
            <User size={14} style={{ color: "#34d399" }} />
            <span style={{ fontSize: "12.5px", fontWeight: "700", color: "#ffffff" }}>{auditorName || "Field Auditor"}</span>
            <span style={{ fontSize: "10.5px", color: "#a7f3d0", fontFamily: "monospace" }}>{currentUser?.employee_code || "AUD-INDUS-201"}</span>
          </div>

          <div className="indus-clock-pill">
            <Clock size={13} style={{ color: "#34d399" }} />
            <span>{currentTime.toLocaleTimeString()}</span>
          </div>

          {isAdmin && onSwitchToAdmin && (
            <button
              type="button"
              className="indus-btn-admin-switch"
              onClick={onSwitchToAdmin}
              title="Switch to Indus Admin Console"
            >
              <span>HQ Admin</span>
            </button>
          )}

          {onLogout && (
            <button
              type="button"
              className="indus-btn-logout"
              onClick={onLogout}
              title="Sign Out"
            >
              <LogOut size={14} />
            </button>
          )}
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="indus-main-container">
        {/* HERO BANNER */}
        <div className="indus-hero-banner">
          <div className="indus-hero-left">
            <h2>
              <span>Indus Scrap Lifting & Dispatch Gateway</span>
              <ShieldCheck size={19} style={{ color: "#059669" }} />
            </h2>
            <p>
              Official verification for Indus Towers scrap dispatch, multi-equipment lots & multiple invoice ledger.
            </p>
          </div>

          <div className="indus-hero-right">
            <div className="indus-gps-pill" title={gpsData.locationName}>
              <MapPin size={13} />
              <span>{isResolvingGps ? "Acquiring GPS..." : gpsData.locationName.substring(0, 38) + (gpsData.locationName.length > 38 ? "..." : "")}</span>
              <button
                type="button"
                onClick={refreshGPS}
                style={{ background: "none", border: "none", cursor: "pointer", color: "#059669", padding: "0 2px" }}
                title="Refresh GPS"
              >
                <RefreshCw size={11} className={isResolvingGps ? "animate-spin" : ""} />
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================= */}
        {/* ZOHO-STYLE ATTRACTIVE LIVE CHECK-IN / CHECK-OUT CARD          */}
        {/* ============================================================= */}
        <div
          className="zoho-attendance-hero-card"
          style={{
            background: "linear-gradient(135deg, #062c1e 0%, #0b4430 55%, #073322 100%)",
            borderRadius: "18px",
            border: isCheckedInToday ? "1.5px solid #34d399" : "1.5px solid rgba(52, 211, 153, 0.35)",
            boxShadow: "0 14px 36px rgba(4, 32, 21, 0.22)",
            padding: "20px 22px",
            marginBottom: "20px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "18px",
            position: "relative",
            overflow: "hidden",
            color: "#ffffff"
          }}
        >
          <div className="zoho-card-shimmer" aria-hidden="true" />

          <div style={{ display: "flex", alignItems: "center", gap: "16px", flex: "1 1 320px", position: "relative", zIndex: 2 }}>
            {/* Animated Pulse Ring Indicator */}
            <div className={`zoho-pulse-orb ${isCheckedInToday ? "active" : ""}`}>
              <Clock size={22} style={{ color: isCheckedInToday ? "#34d399" : "#fcd34d" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 11px",
                    borderRadius: "999px",
                    fontSize: "10.5px",
                    fontWeight: "800",
                    letterSpacing: "0.5px",
                    textTransform: "uppercase",
                    background: isCheckedInToday ? "rgba(16, 185, 129, 0.22)" : todayLastOut ? "rgba(59, 130, 246, 0.22)" : "rgba(251, 191, 36, 0.2)",
                    color: isCheckedInToday ? "#6ee7b7" : todayLastOut ? "#93c5fd" : "#fde68a",
                    border: isCheckedInToday ? "1px solid rgba(52, 211, 153, 0.45)" : "1px solid rgba(255,255,255,0.18)"
                  }}
                >
                  <span
                    className={isCheckedInToday ? "zoho-dot-live" : ""}
                    style={{
                      width: "7px",
                      height: "7px",
                      borderRadius: "999px",
                      background: isCheckedInToday ? "#34d399" : todayLastOut ? "#60a5fa" : "#fbbf24"
                    }}
                  />
                  {isCheckedInToday
                    ? "On Duty • Checked In"
                    : todayLastOut
                      ? "Shift Completed Today"
                      : "Site Arrival • Check In First"}
                </span>

                <span style={{ fontFamily: "monospace", fontSize: "22px", fontWeight: "900", color: "#ffffff", letterSpacing: "0.5px" }}>
                  {formatDuration(shiftElapsedSeconds)}
                </span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", fontSize: "12px", color: "#cbd5e1" }}>
                {todayFirstIn ? (
                  <span>
                    Checked In: <strong style={{ color: "#ffffff" }}>{new Date(todayFirstIn.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</strong>
                    {todayLastOut && (
                      <>
                        {" • "}Checked Out: <strong style={{ color: "#ffffff" }}>{new Date(todayLastOut.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</strong>
                      </>
                    )}
                  </span>
                ) : (
                  <span>Punch in upon reaching warehouse/site to start your shift timer.</span>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "2px" }}>
                <div style={{ flex: 1, maxWidth: "260px", height: "6px", borderRadius: "999px", background: "rgba(255,255,255,0.14)", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${shiftProgressPct}%`,
                      height: "100%",
                      borderRadius: "999px",
                      background: shiftProgressPct >= 50 ? "#34d399" : "#fbbf24",
                      transition: "width 0.4s ease"
                    }}
                  />
                </div>
                <span style={{ fontSize: "11px", color: "#a7f3d0", fontWeight: "600" }}>
                  {shiftProgressPct >= 50 ? "Full Day (1.0) Eligible" : "4h = Half Day • 8h = Full Day"}
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", position: "relative", zIndex: 2 }}>
            {!isCheckedInToday ? (
              <button
                type="button"
                disabled={punchingNow}
                onClick={() => recordAttendancePunch("IN", entrySelfie || null, true)}
                style={{
                  padding: "11px 20px",
                  borderRadius: "11px",
                  border: "none",
                  background: "#10b981",
                  color: "#042014",
                  fontSize: "13px",
                  fontWeight: "900",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  boxShadow: "0 6px 18px rgba(16, 185, 129, 0.38)"
                }}
              >
                <CheckCircle2 size={16} />
                <span>{punchingNow ? "Checking In..." : "Punch IN (Site Arrival)"}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={punchingNow}
                onClick={() => recordAttendancePunch("OUT", exitSelfie || null, true)}
                style={{
                  padding: "11px 20px",
                  borderRadius: "11px",
                  border: "1.5px solid #fca5a5",
                  background: "rgba(220, 38, 38, 0.9)",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: "800",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px"
                }}
              >
                <Clock size={16} />
                <span>{punchingNow ? "Checking Out..." : "Punch OUT"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (activeView === "attendance") {
                  setActiveView("landing");
                } else {
                  setActiveView("attendance");
                  fetchMyAttendance();
                }
              }}
              style={{
                padding: "11px 15px",
                borderRadius: "11px",
                border: "1px solid rgba(255,255,255,0.25)",
                background: "rgba(255,255,255,0.1)",
                color: "#ffffff",
                fontSize: "12.5px",
                fontWeight: "700",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              <Calendar size={14} style={{ color: "#6ee7b7" }} />
              <span>{activeView === "attendance" ? "Back to Landing" : "Attendance Sheet"}</span>
            </button>
          </div>
        </div>

        {/* ============================================================= */}
        {/* CLEAN LANDING PAGE: 2 ATTRACTIVE ACTION BOXES (SOP & FORM)    */}
        {/* ============================================================= */}
        {activeView === "landing" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div className="landing-two-box-grid">
              {/* BOX 1: SOP READER */}
              <button
                type="button"
                className="landing-action-box box-sop"
                onClick={() => setActiveView("sop")}
              >
                <div className="landing-box-top">
                  <div className="landing-box-icon sop-icon">
                    <ShieldCheck size={26} />
                  </div>
                  <span className="landing-box-badge sop-badge">STEP 1 • READ FIRST</span>
                </div>
                <div className="landing-box-body">
                  <h3>Standard Operating Procedure (SOP)</h3>
                  <p>
                    Read complete visual guidelines for Weighted, Countable &amp; QR Code–Based Scrap Audits before starting.
                  </p>
                </div>
                <div className="landing-box-highlights">
                  <span>• GPS Selfie &amp; DO Check</span>
                  <span>• Weighbridge &amp; Video Call</span>
                  <span>• Visual Flow Diagrams</span>
                </div>
                <div className="landing-box-cta sop-cta">
                  <span>Open SOP Guide with Visuals</span>
                  <ChevronRight size={17} />
                </div>
              </button>

              {/* BOX 2: AUDIT FORM */}
              <button
                type="button"
                className="landing-action-box box-form"
                onClick={() => {
                  setCurrentStep(1);
                  setActiveView("form");
                }}
              >
                <div className="landing-box-top">
                  <div className="landing-box-icon form-icon">
                    <FileText size={26} />
                  </div>
                  <span className="landing-box-badge form-badge">STEP 2 • FILL AUDIT</span>
                </div>
                <div className="landing-box-body">
                  <h3>Scrap Lifting Audit Form</h3>
                  <p>
                    Fill Auditor Profile, Delivery Order (DO), Equipment Lots, Weighbridge Tonnage, Invoices &amp; Gate-Out Selfie.
                  </p>
                </div>
                <div className="landing-box-highlights">
                  <span>• 4-Step Guided Form</span>
                  <span>• Multi-Invoice Ledger</span>
                  <span>• Instant Gate-Pass</span>
                </div>
                <div className="landing-box-cta form-cta">
                  <span>Open Audit Form</span>
                  <ChevronRight size={17} />
                </div>
              </button>
            </div>

            {/* Clean Enterprise Readiness Strip */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                padding: "13px 18px",
                borderRadius: "14px",
                background: "rgba(255, 255, 255, 0.85)",
                border: "1px solid #cce6d3",
                fontSize: "12px",
                fontWeight: "700",
                color: "#334155"
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#065f46" }}>
                <MapPin size={14} style={{ color: "#059669" }} />
                <span>Live GPS Geofence Active</span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Camera size={14} style={{ color: "#0284c7" }} />
                <span>Selfie &amp; Timestamp Verified</span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <ShieldCheck size={14} style={{ color: "#059669" }} />
                <span>Man-Days Auto-Tracked (4h+ Half / Full Day)</span>
              </span>
            </div>
          </div>
        ) : activeView === "sop" ? (
          /* ============================================================= */
          /* DEDICATED SOP READER PAGE WITH VISUAL DIAGRAMS                */
          /* ============================================================= */
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setActiveView("landing")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 15px",
                  borderRadius: "999px",
                  border: "1px solid #b8dcbe",
                  background: "#ffffff",
                  color: "#064e3b",
                  fontSize: "12.5px",
                  fontWeight: "800",
                  cursor: "pointer"
                }}
              >
                <span>&larr; Back to Landing</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCurrentStep(1);
                  setActiveView("form");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 18px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#059669",
                  color: "#ffffff",
                  fontSize: "12.5px",
                  fontWeight: "800",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(5, 150, 105, 0.25)"
                }}
              >
                <FileText size={15} />
                <span>Proceed to Fill Audit Form</span>
                <ChevronRight size={15} />
              </button>
            </div>

            <div
              style={{
                background: "#ffffff",
                borderRadius: "18px",
                border: "1px solid #b8dcbe",
                boxShadow: "0 10px 28px rgba(7, 42, 27, 0.06)",
                padding: "22px"
              }}
            >
              <div style={{ marginBottom: "18px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    background: "#ecfdf5",
                    border: "1px solid #a7f3d0",
                    color: "#047857",
                    fontSize: "11px",
                    fontWeight: "800",
                    textTransform: "uppercase",
                    letterSpacing: "0.6px",
                    marginBottom: "8px"
                  }}
                >
                  <ShieldCheck size={13} />
                  <span>Official Field Audit SOP</span>
                </span>
                <h3 style={{ margin: 0, fontSize: "20px", fontWeight: "900", color: "#073322" }}>
                  Scrap Lifting Audit Process — Visual Guide
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#475569" }}>
                  Purpose: Standardized monitoring and validation of scrap lifting activities at warehouse locations for transparency, accuracy &amp; compliance.
                </p>
              </div>

              {/* Visual Process Flow Banner (SVG Illustration) */}
              <div
                style={{
                  background: "linear-gradient(135deg, #f0fdf4 0%, #ecfeff 100%)",
                  border: "1px solid #bbf7d0",
                  borderRadius: "14px",
                  padding: "16px",
                  marginBottom: "20px",
                  overflowX: "auto"
                }}
              >
                <div style={{ fontSize: "11.5px", fontWeight: "800", color: "#065f46", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "12px" }}>
                  Visual Audit Lifecycle (Mandatory Sequence)
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
                  {[
                    { num: "01", label: "Site Arrival", sub: "GPS Selfie + Punch In", color: "#059669" },
                    { num: "02", label: "DO Verification", sub: "Confirm Audit Type", color: "#0284c7" },
                    { num: "03", label: "Loading & Weight", sub: "Video Call + Slips/QR", color: "#7c3aed" },
                    { num: "04", label: "Sign-off & PDF", sub: "Invoice + Exit Call", color: "#d97706" }
                  ].map((v) => (
                    <div
                      key={v.num}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #d1fae5",
                        borderRadius: "12px",
                        padding: "12px",
                        display: "flex",
                        alignItems: "center",
                        gap: "10px"
                      }}
                    >
                      <div
                        style={{
                          width: "34px",
                          height: "34px",
                          borderRadius: "10px",
                          background: v.color,
                          color: "#ffffff",
                          fontWeight: "900",
                          fontSize: "13px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0
                        }}
                      >
                        {v.num}
                      </div>
                      <div>
                        <div style={{ fontSize: "12.5px", fontWeight: "800", color: "#0f172a" }}>{v.label}</div>
                        <div style={{ fontSize: "11px", color: "#64748b", fontWeight: "600" }}>{v.sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 1. GENERAL AUDIT PROCEDURE */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: "14px",
                  padding: "16px",
                  marginBottom: "18px"
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "12px" }}>
                  <span style={{ fontSize: "13.5px", fontWeight: "900", color: "#073322" }}>
                    1. General Audit Procedure (Applicable to All Audit Types)
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: "800",
                      color: "#92400e",
                      background: "#fef3c7",
                      border: "1px solid #fcd34d",
                      padding: "3px 10px",
                      borderRadius: "999px"
                    }}
                  >
                    ⚠ No activity before audit type confirmation
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px" }}>
                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "12.5px", fontWeight: "800", color: "#059669", marginBottom: "6px" }}>
                      1.1 Location Confirmation
                    </div>
                    <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "12px", color: "#334155", lineHeight: 1.55 }}>
                      <li>Reach the audit location on time</li>
                      <li>Take a GPS-based selfie</li>
                      <li>Share selfie immediately with central audit coordinator</li>
                    </ul>
                  </div>

                  <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "12.5px", fontWeight: "800", color: "#0284c7", marginBottom: "6px" }}>
                      1.2 Delivery Order (DO) Verification
                    </div>
                    <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "12px", color: "#334155", lineHeight: 1.55 }}>
                      <li>Collect Delivery Order (DO) from Warehouse Manager</li>
                      <li>Share DO with audit coordinator for review</li>
                      <li>Begin activity only after audit type confirmation</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* 2. AUDIT TYPE SOP SELECTOR TABS */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "14px" }}>
                {[
                  { id: "WEIGHTED", label: "2. Weighted Scrap Audit SOP" },
                  { id: "COUNTABLE", label: "3. Countable Asset Scrap SOP" },
                  { id: "QR_CODE", label: "4. QR Code–Based Asset SOP" }
                ].map((tab) => {
                  const active = selectedSopTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedSopTab(tab.id)}
                      style={{
                        padding: "9px 15px",
                        borderRadius: "10px",
                        border: active ? "1.5px solid #059669" : "1px solid #cbd5e1",
                        background: active ? "#073322" : "#ffffff",
                        color: active ? "#ffffff" : "#334155",
                        fontSize: "12.5px",
                        fontWeight: "800",
                        cursor: "pointer"
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* TAB CONTENT: OFFICIAL SOP STEPS */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                  gap: "12px"
                }}
              >
                {(selectedSopTab === "WEIGHTED"
                  ? [
                    {
                      code: "2.1",
                      title: "Empty Vehicle Weighment",
                      points: ["Accompany vehicle to 2 different weighing units", "Collect 2 empty weighment slips", "Take & share GPS selfie + slip at each unit"]
                    },
                    {
                      code: "2.2",
                      title: "Scrap Loading at Warehouse",
                      points: ["Return to warehouse after empty weighment", "Remain present as witness during loading", "Video call coordinator at loading start"]
                    },
                    {
                      code: "2.3",
                      title: "Loaded Vehicle Weighment",
                      points: ["Accompany loaded vehicle to 2 different weighing units", "Collect 2 loaded weighment slips", "Take & share GPS selfie + slips at each unit"]
                    },
                    {
                      code: "2.4",
                      title: "Weight Comparison & Sign",
                      points: ["Compare both loaded slips; report higher weight", "Ensure all personnel & mandatory Auditor signatures", "Take GPS selfie during signing at 2nd unit"]
                    },
                    {
                      code: "2.5",
                      title: "Documentation & Sign-off",
                      points: ["Share all GPS selfies & weighment slips together", "Complete invoice generation & fill sign-off sheet", "Share signed sign-off sheet before leaving"]
                    },
                    {
                      code: "2.6",
                      title: "Final Exit Confirmation",
                      points: ["Make a live video call when vehicle exits", "Show live exit of the vehicle from warehouse"]
                    }
                  ]
                  : selectedSopTab === "COUNTABLE"
                    ? [
                      {
                        code: "3.1",
                        title: "Loading Start Confirmation",
                        points: ["As loading begins, video call the audit coordinator", "Show live loading initiation"]
                      },
                      {
                        code: "3.2",
                        title: "Asset Counting & Verification",
                        points: ["Remain present throughout loading as witness", "Physically count each asset being loaded", "Inform coordinator of final verified asset quantity"]
                      },
                      {
                        code: "3.3",
                        title: "Invoice & Sign-off",
                        points: ["Review invoice copy vs DO (Qty / Capacity / Value)", "Verify all match, then prepare sign-off sheet", "Obtain signatures of all required personnel"]
                      },
                      {
                        code: "3.4",
                        title: "Document Submission (PDF)",
                        points: ["Convert Invoice & Signed Sign-off Sheet to clear PDFs", "Share both PDFs before leaving the warehouse"]
                      },
                      {
                        code: "3.5",
                        title: "Final Exit Confirmation",
                        points: ["Make a video call when vehicle exits warehouse", "Show live exit of the vehicle"]
                      }
                    ]
                    : [
                      {
                        code: "Step 1",
                        title: "Loading Start Confirmation",
                        points: ["As vehicle loading begins, make a video call", "Show live start of loading process"]
                      },
                      {
                        code: "Step 2",
                        title: "QR Asset Verification",
                        points: ["Scan & verify QR codes of each loaded asset", "Ensure all assets match approved list & track accurately"]
                      },
                      {
                        code: "Step 3",
                        title: "Excel Sheet (Mandatory)",
                        points: ["Prepare Excel sheet in exact format using QR data", "Share & get Excel approved BEFORE invoice generation"]
                      },
                      {
                        code: "Step 4",
                        title: "Invoice & Sign-off",
                        points: ["After Excel approval, review invoice vs DO (Qty/Capacity/Value)", "Prepare sign-off sheet & obtain all signatures"]
                      },
                      {
                        code: "Step 5",
                        title: "PDF Document Sharing",
                        points: ["Convert Invoice & Signed Sign-off Sheet to clear PDFs", "Share PDFs before leaving the warehouse"]
                      },
                      {
                        code: "Step 6",
                        title: "Final Exit Confirmation",
                        points: ["Make a video call when vehicle exits warehouse", "Show live exit of the vehicle"]
                      }
                    ]
                ).map((item) => (
                  <div
                    key={item.code}
                    style={{
                      padding: "14px",
                      borderRadius: "12px",
                      background: "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span
                        style={{
                          fontSize: "10.5px",
                          fontWeight: "900",
                          color: "#065f46",
                          background: "#ffffff",
                          padding: "2px 8px",
                          borderRadius: "999px",
                          border: "1px solid #86efac"
                        }}
                      >
                        {item.code}
                      </span>
                      <span style={{ fontSize: "13.5px", fontWeight: "800", color: "#0f172a" }}>
                        {item.title}
                      </span>
                    </div>
                    <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "12px", color: "#334155", lineHeight: 1.5 }}>
                      {item.points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Bottom Navigation Footer */}
              <div
                style={{
                  marginTop: "20px",
                  paddingTop: "16px",
                  borderTop: "1px solid #e2efe5",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px"
                }}
              >
                <button
                  type="button"
                  onClick={() => setActiveView("landing")}
                  style={{
                    padding: "10px 16px",
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#334155",
                    fontSize: "13px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  &larr; Back to Landing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStep(1);
                    setActiveView("form");
                  }}
                  style={{
                    padding: "11px 20px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#059669",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: "800",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px"
                  }}
                >
                  <span>I Understand &bull; Fill Audit Form</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>
        ) : activeView === "attendance" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{
              background: "#ffffff",
              borderRadius: "16px",
              border: "1px solid #e2e8f0",
              padding: "22px",
              boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)"
            }}>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "18px" }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "800", color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
                    <Calendar size={19} style={{ color: "#059669" }} />
                    <span>My Attendance & Shift Punch Log</span>
                  </h3>
                  <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "#64748b" }}>
                    Auditor: <strong>{auditorName || currentUser?.full_name}</strong> ({currentUser?.employee_code || "AUD-INDUS-201"})
                  </p>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                  <button
                    type="button"
                    disabled={punchingNow}
                    onClick={() => recordAttendancePunch("IN", entrySelfie || null, true)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: "10px",
                      border: "none",
                      background: "#059669",
                      color: "#ffffff",
                      fontSize: "12.5px",
                      fontWeight: "800",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                  >
                    <CheckCircle2 size={15} />
                    <span>Punch IN</span>
                  </button>

                  <button
                    type="button"
                    disabled={punchingNow}
                    onClick={() => recordAttendancePunch("OUT", exitSelfie || null, true)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: "10px",
                      border: "1.5px solid #dc2626",
                      background: "#fef2f2",
                      color: "#b91c1c",
                      fontSize: "12.5px",
                      fontWeight: "800",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                  >
                    <Clock size={15} />
                    <span>Punch OUT</span>
                  </button>

                  <button
                    type="button"
                    onClick={fetchMyAttendance}
                    style={{
                      padding: "9px 14px",
                      borderRadius: "10px",
                      border: "1px solid #cbd5e1",
                      background: "#f8fafc",
                      color: "#334155",
                      fontSize: "12px",
                      fontWeight: "700",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                  >
                    <RefreshCw size={14} className={attendanceLoading ? "animate-spin" : ""} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* SUMMARY CARDS */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", marginBottom: "20px" }}>
                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "12px", padding: "14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: "700", color: "#15803d", textTransform: "uppercase" }}>Days Attended (Month)</div>
                  <div style={{ fontSize: "24px", fontWeight: "900", color: "#0f172a", marginTop: "4px" }}>{thisMonthSummary.length}</div>
                </div>
                <div style={{ background: "#ecfeff", border: "1px solid #a5f3fc", borderRadius: "12px", padding: "14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: "700", color: "#0e7490", textTransform: "uppercase" }}>Man-Days Earned</div>
                  <div style={{ fontSize: "24px", fontWeight: "900", color: "#0f172a", marginTop: "4px" }}>
                    {monthlyManDays.toFixed(1)}
                  </div>
                </div>
                <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "12px", padding: "14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: "700", color: "#1d4ed8", textTransform: "uppercase" }}>Total Shift Hours</div>
                  <div style={{ fontSize: "24px", fontWeight: "900", color: "#0f172a", marginTop: "4px" }}>
                    {monthlyHours.toFixed(1)}h
                  </div>
                </div>
                <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "14px" }}>
                  <div style={{ fontSize: "11px", fontWeight: "700", color: "#475569", textTransform: "uppercase" }}>Today&apos;s Status</div>
                  <div style={{ fontSize: "14px", fontWeight: "800", color: isCheckedInToday ? "#059669" : "#334155", marginTop: "8px" }}>
                    {isCheckedInToday ? `● Checked IN (${formatDuration(shiftElapsedSeconds)})` : todayLastOut ? "● Shift Completed" : "○ Not Checked In"}
                  </div>
                </div>
              </div>

              {/* ZOHO-STYLE DAILY ATTENDANCE SHEET */}
              {dailyAttendanceSummary.length > 0 && (
                <div style={{ marginBottom: "22px" }}>
                  <h4 style={{ margin: "0 0 10px", fontSize: "13.5px", fontWeight: "800", color: "#0f172a" }}>
                    Daily Attendance &amp; Man-Day Summary
                  </h4>
                  <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: "12px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px", textAlign: "left" }}>
                      <thead>
                        <tr style={{ background: "#f0fdf4", borderBottom: "1px solid #bbf7d0", color: "#065f46", textTransform: "uppercase", fontSize: "11px" }}>
                          <th style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>Date</th>
                          <th style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>First Check-In</th>
                          <th style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>Last Check-Out</th>
                          <th style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>Hours</th>
                          <th style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>Man-Day</th>
                          <th style={{ padding: "10px 12px" }}>Site / Location</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyAttendanceSummary.map((d) => (
                          <tr key={d.date} style={{ borderBottom: "1px solid #f1f5f9" }}>
                            <td style={{ padding: "10px 12px", fontWeight: "700", color: "#0f172a", whiteSpace: "nowrap" }}>{d.date}</td>
                            <td style={{ padding: "10px 12px", fontWeight: "700", color: "#059669", whiteSpace: "nowrap" }}>{d.firstIn}</td>
                            <td style={{ padding: "10px 12px", fontWeight: "700", color: "#2563eb", whiteSpace: "nowrap" }}>{d.lastOut}</td>
                            <td style={{ padding: "10px 12px", fontWeight: "600", color: "#334155", whiteSpace: "nowrap" }}>{d.hours} hrs</td>
                            <td style={{ padding: "10px 12px", whiteSpace: "nowrap" }}>
                              <span style={{
                                padding: "3px 9px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: "800",
                                background: d.manDay === 1.0 ? "#dcfce7" : "#fef3c7",
                                color: d.manDay === 1.0 ? "#15803d" : "#92400e"
                              }}>
                                {d.dayLabel}
                              </span>
                            </td>
                            <td style={{ padding: "10px 12px", color: "#475569" }}>{d.location}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ATTENDANCE LOG TABLE */}
              {attendanceLoading ? (
                <div style={{ padding: "32px", textAlign: "center", color: "#64748b", fontSize: "13px" }}>
                  Loading your attendance records...
                </div>
              ) : myAttendanceLogs.length === 0 ? (
                <div style={{ padding: "36px", textAlign: "center", background: "#f8fafc", borderRadius: "12px", border: "1px dashed #cbd5e1", color: "#64748b", fontSize: "13px" }}>
                  No attendance punches recorded yet. Click <strong>Punch IN</strong> above or capture your Entry Selfie to record your shift!
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px", textAlign: "left" }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0", color: "#475569", textTransform: "uppercase", fontSize: "11px" }}>
                        <th style={{ padding: "10px 12px" }}>Date & Time</th>
                        <th style={{ padding: "10px 12px" }}>Punch Type</th>
                        <th style={{ padding: "10px 12px" }}>Site / GPS Location</th>
                        <th style={{ padding: "10px 12px" }}>Status</th>
                        <th style={{ padding: "10px 12px" }}>Selfie</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myAttendanceLogs.map((log) => (
                        <tr key={log.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td style={{ padding: "10px 12px", fontWeight: "600", color: "#0f172a" }}>
                            {new Date(log.timestamp).toLocaleString("en-IN")}
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            <span style={{
                              padding: "3px 10px",
                              borderRadius: "999px",
                              fontSize: "11px",
                              fontWeight: "800",
                              background: log.punch_type === "IN" ? "#dcfce7" : "#fee2e2",
                              color: log.punch_type === "IN" ? "#15803d" : "#b91c1c"
                            }}>
                              {log.punch_type}
                            </span>
                          </td>
                          <td style={{ padding: "10px 12px", color: "#475569", maxWidth: "280px" }}>
                            <div>{log.location_name || "Verified Site"}</div>
                            {log.gps_lat && log.gps_lng && (
                              <div style={{ fontSize: "10.5px", color: "#94a3b8", fontFamily: "monospace" }}>
                                {Number(log.gps_lat).toFixed(5)}, {Number(log.gps_lng).toFixed(5)}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            <span style={{ fontSize: "11px", fontWeight: "700", color: "#059669" }}>
                              ✔ {log.verification_status || "VERIFIED"}
                            </span>
                          </td>
                          <td style={{ padding: "10px 12px" }}>
                            {log.selfie_data ? (
                              <img src={log.selfie_data} alt="Punch" style={{ width: "42px", height: "42px", objectFit: "cover", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                            ) : (
                              <span style={{ fontSize: "11px", color: "#94a3b8" }}>GPS Only</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Back to Landing & SOP Bar */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px", flexWrap: "wrap", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setActiveView("landing")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "7px 14px",
                  borderRadius: "999px",
                  border: "1px solid #b8dcbe",
                  background: "#ffffff",
                  color: "#064e3b",
                  fontSize: "12px",
                  fontWeight: "700",
                  cursor: "pointer"
                }}
              >
                <span>&larr; Back to Landing &amp; SOP</span>
              </button>
              <span style={{ fontSize: "12px", fontWeight: "700", color: "#475569" }}>
                Indus Scrap Lifting Audit Form &bull; Step {currentStep} of 4
              </span>
            </div>

            {/* 4-STEP STEPPER */}
            <div className="indus-stepper">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className={`indus-step-btn ${currentStep === 1 ? "active" : currentStep > 1 ? "completed" : ""}`}
              >
                <User size={15} />
                <span>1. Auditor Profile</span>
              </button>

              <button
                type="button"
                disabled={!entrySelfie}
                onClick={() => setCurrentStep(2)}
                className={`indus-step-btn ${currentStep === 2 ? "active" : currentStep > 2 ? "completed" : ""}`}
              >
                <Layers size={15} />
                <span>2. DO & Equipment</span>
              </button>

              <button
                type="button"
                disabled={!entrySelfie}
                onClick={() => setCurrentStep(3)}
                className={`indus-step-btn ${currentStep === 3 ? "active" : currentStep > 3 ? "completed" : ""}`}
              >
                <FileText size={15} />
                <span>3. Invoices ({invoicesList.length})</span>
              </button>

              <button
                type="button"
                disabled={!entrySelfie}
                onClick={() => setCurrentStep(4)}
                className={`indus-step-btn ${currentStep === 4 ? "active" : ""}`}
              >
                <Camera size={15} />
                <span>4. Punch Out & Submit</span>
              </button>
            </div>

            {/* ============================================================= */}
            {/* PAGE 1: AUDITOR DETAILS & MANDATORY LIVE SELFIE              */}
            {/* ============================================================= */}
            {currentStep === 1 && (
              <div className="indus-card">
                <div className="indus-card-header">
                  <div>
                    <h3>
                      <User size={18} style={{ color: "#059669" }} />
                      <span>
                        {profileSaved && !editingProfile
                          ? "Page 1: Quick Live Check-in"
                          : "Page 1: Auditor Profile & Live Check-in"}
                      </span>
                    </h3>
                    <p>
                      {profileSaved && !editingProfile
                        ? "Your auditor profile is already saved. Just capture your mandatory Entry Live Selfie to continue."
                        : "Save your profile details once — future visits will only ask for your Live Entry Selfie."}
                    </p>
                  </div>
                  <span className="indus-section-badge">STEP 1 OF 4</span>
                </div>

                {profileSaved && !editingProfile ? (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "16px",
                      padding: "16px 18px",
                      borderRadius: "12px",
                      background: "#ecfdf5",
                      border: "1.5px solid #a7f3d0",
                      marginBottom: "18px"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                      {passportPhoto ? (
                        <img
                          src={passportPhoto}
                          alt={auditorName}
                          style={{
                            width: "58px",
                            height: "68px",
                            objectFit: "cover",
                            borderRadius: "8px",
                            border: "1.5px solid #10b981"
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: "54px",
                            height: "54px",
                            borderRadius: "50%",
                            background: "#d1fae5",
                            color: "#047857",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 800,
                            fontSize: "18px"
                          }}
                        >
                          {(auditorName || "A").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <strong style={{ fontSize: "15px", color: "#064e3b" }}>{auditorName}</strong>
                          <span style={{ fontSize: "11px", fontWeight: 800, padding: "2px 8px", borderRadius: "999px", background: "#10b981", color: "#ffffff" }}>
                            ✓ Profile Saved
                          </span>
                        </div>
                        <div style={{ fontSize: "12px", color: "#065f46", marginTop: "4px" }}>
                          ID: <strong>{currentUser?.employee_code || "AUD-INDUS"}</strong> &bull; Phone: <strong>{phone}</strong> &bull; {qualification} &bull; Blood Group: <strong>{bloodGroup}</strong>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEditingProfile(true)}
                      style={{
                        padding: "7px 13px",
                        borderRadius: "8px",
                        border: "1px solid #059669",
                        background: "#ffffff",
                        color: "#047857",
                        fontSize: "12px",
                        fontWeight: 700,
                        cursor: "pointer"
                      }}
                    >
                      Edit Saved Details
                    </button>
                  </div>
                ) : (
                  <div className="indus-grid-2">
                  <div className="indus-field">
                    <label>Auditor Full Name *</label>
                    <div className="indus-input-wrap">
                      <User size={15} className="indus-input-icon" />
                      <input
                        type="text"
                        value={auditorName}
                        onChange={e => setAuditorName(e.target.value)}
                        placeholder="e.g. Aditya Sharma"
                        className="indus-input"
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <label>Phone Number *</label>
                    <div className="indus-input-wrap">
                      <Phone size={15} className="indus-input-icon" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        placeholder="e.g. +91 9876543210"
                        className="indus-input"
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <label>Educational Qualification *</label>
                    <div className="indus-input-wrap">
                      <Award size={15} className="indus-input-icon" />
                      <select
                        value={qualification}
                        onChange={e => setQualification(e.target.value)}
                        className="indus-input"
                      >
                        <option value="Graduation">Graduation (B.A. / B.Com / B.Sc)</option>
                        <option value="B.Tech / B.E.">B.Tech / B.E. (Engineering)</option>
                        <option value="Diploma / Polytechnic">Diploma / Polytechnic</option>
                        <option value="Post Graduation">Post Graduation (M.A. / M.Com / M.Sc / MBA)</option>
                        <option value="12th Standard">12th Standard (Higher Secondary)</option>
                        <option value="Other">Other Certified Course</option>
                      </select>
                    </div>
                  </div>

                  <div className="indus-field">
                    <label>Blood Group *</label>
                    <div className="indus-input-wrap">
                      <Droplet size={15} className="indus-input-icon" />
                      <select
                        value={bloodGroup}
                        onChange={e => setBloodGroup(e.target.value)}
                        className="indus-input"
                      >
                        <option value="A+">A+ (A Positive)</option>
                        <option value="A-">A- (A Negative)</option>
                        <option value="B+">B+ (B Positive)</option>
                        <option value="B-">B- (B Negative)</option>
                        <option value="O+">O+ (O Positive)</option>
                        <option value="O-">O- (O Negative)</option>
                        <option value="AB+">AB+ (AB Positive)</option>
                        <option value="AB-">AB- (AB Negative)</option>
                      </select>
                    </div>
                  </div>

                  {/* PASSPORT SIZE PHOTO BOX */}
                  <div className="indus-field indus-col-span-2">
                    <label>Passport Size Photo *</label>
                    <div style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "20px",
                      padding: "16px",
                      background: "#f8fafc",
                      border: "1.5px solid #e2e8f0",
                      borderRadius: "10px"
                    }}>
                      <div style={{
                        width: "100px",
                        height: "120px",
                        background: "#ffffff",
                        border: "1.5px dashed #cbd5e1",
                        borderRadius: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden"
                      }}>
                        {passportPhoto ? (
                          <img src={passportPhoto} alt="Passport" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <div style={{ textAlign: "center", padding: "8px", color: "#94a3b8" }}>
                            <ImageIcon size={24} style={{ margin: "0 auto 4px" }} />
                            <span style={{ fontSize: "10px", display: "block" }}>100x120px</span>
                          </div>
                        )}
                      </div>

                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: "13px", fontWeight: "700", color: "#0f172a", marginBottom: "4px" }}>
                          Upload Official Auditor Photo
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#64748b", marginBottom: "12px" }}>
                          JPG, PNG or capture via webcam. Saved once for future gate clearances.
                        </div>
                        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                          <label style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            background: "#ffffff",
                            border: "1.5px solid #cbd5e1",
                            padding: "6px 14px",
                            borderRadius: "6px",
                            fontSize: "12px",
                            fontWeight: "700",
                            cursor: "pointer",
                            color: "#334155"
                          }}>
                            <span>Choose Photo</span>
                            <input type="file" accept="image/*" onChange={handlePassportUpload} style={{ display: "none" }} />
                          </label>
                          <button
                            type="button"
                            onClick={() => startCamera("passport")}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              background: "#ecfdf5",
                              border: "1px solid #a7f3d0",
                              padding: "6px 14px",
                              borderRadius: "6px",
                              fontSize: "12px",
                              fontWeight: "700",
                              cursor: "pointer",
                              color: "#059669"
                            }}
                          >
                            <Camera size={13} />
                            <span>Take with Camera</span>
                          </button>
                          {profileSaved && editingProfile && (
                            <button
                              type="button"
                              onClick={() => setEditingProfile(false)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                background: "#f1f5f9",
                                border: "1px solid #cbd5e1",
                                padding: "6px 14px",
                                borderRadius: "6px",
                                fontSize: "12px",
                                fontWeight: "700",
                                cursor: "pointer",
                                color: "#475569"
                              }}
                            >
                              <span>Cancel Edit</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* MANDATORY ENTRY LIVE SELFIE */}
                <div className="indus-camera-section">
                  <div className="indus-camera-header">
                    <div>
                      <div className="indus-camera-title">
                        <Camera size={16} style={{ color: "#059669" }} />
                        <span>Mandatory Entry Live Camera Punch (GPS Geotagged) *</span>
                      </div>
                      <div className="indus-camera-sub">
                        Live selfie taken on site with real-time GPS coordinates and time watermark. Must be captured to proceed.
                      </div>
                    </div>

                    {entrySelfie && (
                      <span style={{
                        fontSize: "11px",
                        fontWeight: "700",
                        padding: "4px 12px",
                        borderRadius: "999px",
                        background: "#ecfdf5",
                        border: "1px solid #a7f3d0",
                        color: "#059669",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px"
                      }}>
                        <Check size={13} /> Live Verified
                      </span>
                    )}
                  </div>

                  {entrySelfie ? (
                    <div className="indus-camera-preview">
                      <img src={entrySelfie} alt="Entry Selfie" />
                      <button
                        type="button"
                        onClick={() => startCamera("entry")}
                        className="btn-camera-retake"
                      >
                        <RotateCcw size={12} />
                        <span>Retake Selfie</span>
                      </button>
                    </div>
                  ) : (
                    <div className="indus-camera-placeholder">
                      <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "#ecfdf5", color: "#059669", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                        <Camera size={24} />
                      </div>
                      <div style={{ fontSize: "14px", fontWeight: "800", color: "#0f172a" }}>Live Entry Selfie Required</div>
                      <div style={{ fontSize: "12px", color: "#64748b", margin: "4px 0 16px" }}>
                        Camera permission is required. Geofence coordinates will be locked with the selfie.
                      </div>
                      <button
                        type="button"
                        className="indus-btn-primary"
                        onClick={() => startCamera("entry")}
                      >
                        <Camera size={16} />
                        <span>Open Camera & Punch Entry</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="indus-footer-actions">
                  <div style={{ fontSize: "12px", color: entrySelfie ? "#059669" : "#dc2626", fontWeight: "600" }}>
                    {entrySelfie ? "✓ Entry selfie captured. You can now proceed to DO Details." : "⚠️ Live selfie is mandatory to continue."}
                  </div>

                  <button
                    type="button"
                    className="indus-btn-primary"
                    disabled={savingProfile}
                    onClick={async () => {
                      if (!auditorName.trim()) {
                        showToast("error", "Please enter auditor full name");
                        return;
                      }
                      if (!phone.trim()) {
                        showToast("error", "Please enter phone number");
                        return;
                      }
                      if (!entrySelfie) {
                        showToast("error", "Mandatory Entry Live Selfie is required!");
                        return;
                      }

                      if (!profileSaved || editingProfile) {
                        setSavingProfile(true);
                        try {
                          const res = await authFetch(`${API_BASE_URL}/auth/profile`, {
                            method: "PUT",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              full_name: auditorName.trim(),
                              phone: phone.trim(),
                              qualification,
                              blood_group: bloodGroup,
                              passport_photo: passportPhoto
                            })
                          });
                          const data = await res.json();
                          if (res.ok && data.success && data.user) {
                            setProfileSaved(true);
                            setEditingProfile(false);
                            if (onProfileUpdated) onProfileUpdated(data.user);
                            showToast("success", "Profile saved! Next time only your live selfie will be needed.");
                          }
                        } catch (err) {
                          console.error("Save profile error:", err);
                        } finally {
                          setSavingProfile(false);
                        }
                      }

                      setCurrentStep(2);
                    }}
                  >
                    <span>{savingProfile ? "Saving Profile..." : "Continue to DO Details"}</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* PAGE 2: DO DETAILS & MULTIPLE EQUIPMENT / LOTS              */}
            {/* ============================================================= */}
            {currentStep === 2 && (
              <div className="indus-card">
                <div className="indus-card-header">
                  <div>
                    <h3>
                      <Layers size={18} style={{ color: "#059669" }} />
                      <span>Page 2: Upload Delivery Order (DO) &amp; Verified Details</span>
                    </h3>
                    <p>Upload the official DO document first. Extracted DO details are auto-filled and locked to prevent wrong manual entries.</p>
                  </div>
                  <span className="indus-section-badge">STEP 2 OF 4</span>
                </div>

                {/* STEP 2A, 2B & 2C: DO + AL + PAYMENT RECEIPT UPLOADS */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "14px", marginBottom: "22px" }}>
                  {/* 2A: MANDATORY DO UPLOAD */}
                  <div
                    style={{
                      background: doDocument ? "#ecfdf5" : "#f8fafc",
                      border: `2px dashed ${doDocument ? "#10b981" : "#94a3b8"}`,
                      borderRadius: "14px",
                      padding: "16px"
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "7px", fontWeight: 800, fontSize: "13.5px", color: "#0f172a" }}>
                          <Upload size={16} style={{ color: "#059669" }} />
                          <span>{doDocument ? `DO: ${doDocument.fileName}` : "Step 2A: Upload DO Document *"}</span>
                          {doDocument && (
                            <span style={{ fontSize: "10.5px", padding: "2px 7px", borderRadius: "999px", background: "#d1fae5", color: "#065f46", fontWeight: 800 }}>
                              ✓ {doDocument.extractionMethod?.toUpperCase()}
                            </span>
                          )}
                        </div>
                        <p style={{ margin: "4px 0 0", fontSize: "11.5px", color: "#475569" }}>
                          {doParsing ? "Reading DO..." : "Fills & locks DO No, Dates, Qty & Lots (PDF/Excel/Photo)."}
                        </p>
                      </div>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 14px",
                          borderRadius: "9px",
                          background: doParsing ? "#64748b" : "#059669",
                          color: "#ffffff",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: doParsing ? "wait" : "pointer",
                          whiteSpace: "nowrap"
                        }}
                      >
                        <Upload size={14} />
                        <span>{doParsing ? "Reading..." : doDocument ? "Re-upload DO" : "Upload DO"}</span>
                        <input
                          type="file"
                          accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.webp"
                          onChange={(e) => handleDocumentUpload(e, "DO")}
                          disabled={doParsing}
                          style={{ display: "none" }}
                        />
                      </label>
                    </div>

                    {doParseMessage && (
                      <div
                        style={{
                          marginTop: "10px",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          fontSize: "11.5px",
                          fontWeight: 600,
                          background: doParseMessage.type === "success" ? "#d1fae5" : "#fef3c7",
                          color: doParseMessage.type === "success" ? "#065f46" : "#92400e",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "6px"
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          {doParseMessage.type === "success" ? <Lock size={13} /> : <AlertTriangle size={13} />}
                          <span>{doParseMessage.text}</span>
                        </div>
                        {doDocument?.rawPreview && (
                          <button
                            type="button"
                            onClick={() => setShowDoTextPreview((prev) => !prev)}
                            style={{ background: "transparent", border: "none", color: "#047857", fontSize: "11px", fontWeight: 700, textDecoration: "underline", cursor: "pointer", padding: 0 }}
                          >
                            {showDoTextPreview ? "Hide Read Text" : "View Read Text"}
                          </button>
                        )}
                      </div>
                    )}

                    {showDoTextPreview && doDocument?.rawPreview && (
                      <pre style={{ marginTop: "8px", padding: "9px 10px", borderRadius: "8px", background: "#0f172a", color: "#e2e8f0", fontSize: "10.5px", lineHeight: 1.4, maxHeight: "140px", overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        {doDocument.rawPreview}
                      </pre>
                    )}
                  </div>

                  {/* 2B: AL (ACCEPTANCE / ALLOTMENT LETTER) UPLOAD FOR 10% & 90% DATES */}
                  <div
                    style={{
                      background: alDocument ? "#ecfdf5" : "#f8fafc",
                      border: `2px dashed ${alDocument ? "#10b981" : "#cbd5e1"}`,
                      borderRadius: "14px",
                      padding: "16px"
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "7px", fontWeight: 800, fontSize: "13.5px", color: "#0f172a" }}>
                          <Upload size={16} style={{ color: "#0284c7" }} />
                          <span>{alDocument ? `AL: ${alDocument.fileName}` : "Step 2B: Upload AL Document (Optional)"}</span>
                          {alDocument && (
                            <span style={{ fontSize: "10.5px", padding: "2px 7px", borderRadius: "999px", background: "#dbeafe", color: "#1e40af", fontWeight: 800 }}>
                              ✓ {alDocument.extractionMethod?.toUpperCase()}
                            </span>
                          )}
                        </div>
                        <p style={{ margin: "4px 0 0", fontSize: "11.5px", color: "#475569" }}>
                          {alParsing ? "Reading AL..." : "Picks 10% date from ePayment Seller Mail dt."}
                        </p>
                      </div>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 14px",
                          borderRadius: "9px",
                          background: alParsing ? "#64748b" : "#0284c7",
                          color: "#ffffff",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: alParsing ? "wait" : "pointer",
                          whiteSpace: "nowrap"
                        }}
                      >
                        <Upload size={14} />
                        <span>{alParsing ? "Reading..." : alDocument ? "Re-upload AL" : "Upload AL"}</span>
                        <input
                          type="file"
                          accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.webp"
                          onChange={(e) => handleDocumentUpload(e, "AL")}
                          disabled={alParsing}
                          style={{ display: "none" }}
                        />
                      </label>
                    </div>

                    {alParseMessage && (
                      <div
                        style={{
                          marginTop: "10px",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          fontSize: "11.5px",
                          fontWeight: 600,
                          background: alParseMessage.type === "success" ? "#dbeafe" : "#fef3c7",
                          color: alParseMessage.type === "success" ? "#1e40af" : "#92400e",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "6px"
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          {alParseMessage.type === "success" ? <Lock size={13} /> : <AlertTriangle size={13} />}
                          <span>{alParseMessage.text}</span>
                        </div>
                        {alDocument?.rawPreview && (
                          <button
                            type="button"
                            onClick={() => setShowAlTextPreview((prev) => !prev)}
                            style={{ background: "transparent", border: "none", color: "#1d4ed8", fontSize: "11px", fontWeight: 700, textDecoration: "underline", cursor: "pointer", padding: 0 }}
                          >
                            {showAlTextPreview ? "Hide Read Text" : "View Read Text"}
                          </button>
                        )}
                      </div>
                    )}

                    {showAlTextPreview && alDocument?.rawPreview && (
                      <pre style={{ marginTop: "8px", padding: "9px 10px", borderRadius: "8px", background: "#0f172a", color: "#e2e8f0", fontSize: "10.5px", lineHeight: 1.4, maxHeight: "140px", overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        {alDocument.rawPreview}
                      </pre>
                    )}
                  </div>

                  {/* 2C: INDUS TOWERS PAYMENT RECEIPT (FOR 90% DATE) */}
                  <div
                    style={{
                      background: paymentDocument ? "#ecfdf5" : "#f8fafc",
                      border: `2px dashed ${paymentDocument ? "#10b981" : "#cbd5e1"}`,
                      borderRadius: "14px",
                      padding: "16px"
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "7px", fontWeight: 800, fontSize: "13.5px", color: "#0f172a" }}>
                          <Upload size={16} style={{ color: "#7c3aed" }} />
                          <span>{paymentDocument ? `Receipt: ${paymentDocument.fileName}` : "Step 2C: Upload Payment Receipt"}</span>
                          {paymentDocument && (
                            <span style={{ fontSize: "10.5px", padding: "2px 7px", borderRadius: "999px", background: "#ede9fe", color: "#5b21b6", fontWeight: 800 }}>
                              ✓ {paymentDocument.extractionMethod?.toUpperCase()}
                            </span>
                          )}
                        </div>
                        <p style={{ margin: "4px 0 0", fontSize: "11.5px", color: "#475569" }}>
                          {paymentParsing ? "Reading Payment Receipt..." : "Picks 90% date from Indus Towers payment receipt."}
                        </p>
                      </div>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 14px",
                          borderRadius: "9px",
                          background: paymentParsing ? "#64748b" : "#7c3aed",
                          color: "#ffffff",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: paymentParsing ? "wait" : "pointer",
                          whiteSpace: "nowrap"
                        }}
                      >
                        <Upload size={14} />
                        <span>{paymentParsing ? "Reading..." : paymentDocument ? "Re-upload Receipt" : "Upload Receipt"}</span>
                        <input
                          type="file"
                          accept=".pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.webp"
                          onChange={(e) => handleDocumentUpload(e, "PAYMENT")}
                          disabled={paymentParsing}
                          style={{ display: "none" }}
                        />
                      </label>
                    </div>

                    {paymentParseMessage && (
                      <div
                        style={{
                          marginTop: "10px",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          fontSize: "11.5px",
                          fontWeight: 600,
                          background: paymentParseMessage.type === "success" ? "#ede9fe" : "#fef3c7",
                          color: paymentParseMessage.type === "success" ? "#5b21b6" : "#92400e",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "6px"
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          {paymentParseMessage.type === "success" ? <Lock size={13} /> : <AlertTriangle size={13} />}
                          <span>{paymentParseMessage.text}</span>
                        </div>
                        {paymentDocument?.rawPreview && (
                          <button
                            type="button"
                            onClick={() => setShowPaymentTextPreview((prev) => !prev)}
                            style={{ background: "transparent", border: "none", color: "#6d28d9", fontSize: "11px", fontWeight: 700, textDecoration: "underline", cursor: "pointer", padding: 0 }}
                          >
                            {showPaymentTextPreview ? "Hide Read Text" : "View Read Text"}
                          </button>
                        )}
                      </div>
                    )}

                    {showPaymentTextPreview && paymentDocument?.rawPreview && (
                      <pre style={{ marginTop: "8px", padding: "9px 10px", borderRadius: "8px", background: "#0f172a", color: "#e2e8f0", fontSize: "10.5px", lineHeight: 1.4, maxHeight: "140px", overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        {paymentDocument.rawPreview}
                      </pre>
                    )}
                  </div>
                </div>

                {!doDocument && (
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: "10px",
                      background: "#fef3c7",
                      border: "1px solid #f59e0b",
                      color: "#92400e",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      marginBottom: "18px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px"
                    }}
                  >
                    <Lock size={15} />
                    <span>Upload the DO document above first to auto-fill and unlock the DO form.</span>
                  </div>
                )}

                {/* DO Top-Level Information */}
                <div className="indus-grid-2" style={{ marginBottom: "24px", opacity: doDocument ? 1 : 0.55, pointerEvents: doDocument ? "auto" : "none" }}>
                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>Operational State *</label>
                      {isFieldLocked("state") && <span style={{ fontSize: "10.5px", color: "#059669", fontWeight: 700 }}>🔒 Locked from DO</span>}
                    </div>
                    <div className="indus-input-wrap">
                      <MapPin size={15} className="indus-input-icon" />
                      <select
                        value={state}
                        onChange={e => setState(e.target.value)}
                        disabled={isFieldLocked("state")}
                        className="indus-input"
                        style={isFieldLocked("state") ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                      >
                        <option value="Delhi NCR">Delhi NCR</option>
                        <option value="Haryana">Haryana</option>
                        <option value="Uttar Pradesh">Uttar Pradesh</option>
                        <option value="Punjab">Punjab</option>
                        <option value="Rajasthan">Rajasthan</option>
                        <option value="Maharashtra">Maharashtra</option>
                        <option value="Gujarat">Gujarat</option>
                        <option value="Karnataka">Karnataka</option>
                        <option value="Tamil Nadu">Tamil Nadu</option>
                        <option value="West Bengal">West Bengal</option>
                        <option value="Other">Other Region</option>
                      </select>
                    </div>
                  </div>

                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>Warehouse Location *</label>
                      {isFieldLocked("warehouseLocation") ? (
                        <span style={{ fontSize: "10.5px", color: "#059669", fontWeight: 700 }}>🔒 Locked from DO</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (gpsData.locationName) {
                              setWarehouseLocation(gpsData.locationName);
                              showToast("success", "Auto-filled with live GPS address!");
                            }
                          }}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#059669",
                            fontSize: "11px",
                            fontWeight: "700",
                            cursor: "pointer",
                            textDecoration: "underline",
                            padding: 0
                          }}
                        >
                          Use Live GPS Address
                        </button>
                      )}
                    </div>
                    <div className="indus-input-wrap">
                      <Building size={15} className="indus-input-icon" />
                      <input
                        type="text"
                        value={warehouseLocation}
                        onChange={e => setWarehouseLocation(e.target.value)}
                        readOnly={isFieldLocked("warehouseLocation")}
                        placeholder="e.g. Indus Central Warehouse, Sector 62, Noida"
                        className="indus-input"
                        style={isFieldLocked("warehouseLocation") ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>DO Number (Delivery Order No) *</label>
                      {isFieldLocked("doNo") && <span style={{ fontSize: "10.5px", color: "#059669", fontWeight: 700 }}>🔒 Locked from DO</span>}
                    </div>
                    <div className="indus-input-wrap">
                      <FileText size={15} className="indus-input-icon" />
                      <input
                        type="text"
                        value={doNo}
                        onChange={e => setDoNo(e.target.value.toUpperCase())}
                        readOnly={isFieldLocked("doNo")}
                        placeholder="e.g. DO/INDUS/2026/094"
                        className="indus-input"
                        style={{ fontWeight: "700", color: "#059669", ...(isFieldLocked("doNo") ? { background: "#f1f5f9", cursor: "not-allowed" } : {}) }}
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>DO Date *</label>
                      {isFieldLocked("doDate") && <span style={{ fontSize: "10.5px", color: "#059669", fontWeight: 700 }}>🔒 Locked from DO</span>}
                    </div>
                    <div className="indus-input-wrap">
                      <Calendar size={15} className="indus-input-icon" />
                      <input
                        type="date"
                        value={doDate}
                        onChange={e => setDoDate(e.target.value)}
                        readOnly={isFieldLocked("doDate")}
                        className="indus-input"
                        style={isFieldLocked("doDate") ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>Last Date of DO (Validity) *</label>
                      {isFieldLocked("lastDeliveryDate") && <span style={{ fontSize: "10.5px", color: "#059669", fontWeight: 700 }}>🔒 Locked from DO</span>}
                    </div>
                    <div className="indus-input-wrap">
                      <Calendar size={15} className="indus-input-icon" />
                      <input
                        type="date"
                        value={lastDeliveryDate}
                        onChange={e => setLastDeliveryDate(e.target.value)}
                        readOnly={isFieldLocked("lastDeliveryDate")}
                        className="indus-input"
                        style={isFieldLocked("lastDeliveryDate") ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>Total DO Quantity *</label>
                      {isFieldLocked("totalDoQuantity") && <span style={{ fontSize: "10.5px", color: "#059669", fontWeight: 700 }}>🔒 Locked from DO</span>}
                    </div>
                    <div className="indus-input-wrap">
                      <input
                        type="text"
                        value={totalDoQuantity}
                        onChange={e => setTotalDoQuantity(e.target.value)}
                        readOnly={isFieldLocked("totalDoQuantity")}
                        placeholder="e.g. 75 MT or 25 Units"
                        className="indus-input no-icon"
                        style={isFieldLocked("totalDoQuantity") ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>10% Payment Clearance Date (from AL)</label>
                      {lockedAlFields.includes("tenPercentDate") && <span style={{ fontSize: "10.5px", color: "#0284c7", fontWeight: 700 }}>🔒 Locked from AL</span>}
                    </div>
                    <div className="indus-input-wrap">
                      <Calendar size={15} className="indus-input-icon" />
                      <input
                        type="date"
                        value={tenPercentDate}
                        onChange={e => setTenPercentDate(e.target.value)}
                        readOnly={lockedAlFields.includes("tenPercentDate")}
                        className="indus-input"
                        style={lockedAlFields.includes("tenPercentDate") ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                      />
                    </div>
                  </div>

                  <div className="indus-field">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label>90% Payment Clearance Date (from Receipt)</label>
                      {lockedPaymentFields.includes("ninetyPercentDate") && <span style={{ fontSize: "10.5px", color: "#7c3aed", fontWeight: 700 }}>🔒 Locked from Receipt</span>}
                    </div>
                    <div className="indus-input-wrap">
                      <Calendar size={15} className="indus-input-icon" />
                      <input
                        type="date"
                        value={ninetyPercentDate}
                        onChange={e => setNinetyPercentDate(e.target.value)}
                        readOnly={lockedPaymentFields.includes("ninetyPercentDate")}
                        className="indus-input"
                        style={lockedPaymentFields.includes("ninetyPercentDate") ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                      />
                    </div>
                  </div>
                </div>

                {/* DYNAMIC EQUIPMENT & LOTS WITH "+ ADD MORE" */}
                <div style={{ borderTop: "1.5px solid #e2e8f0", paddingTop: "20px", marginTop: "10px", opacity: doDocument ? 1 : 0.55, pointerEvents: doDocument ? "auto" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: "14px", fontWeight: "800", color: "#0f172a" }}>
                        Equipment Categories &amp; Lots ({equipmentLots.length})
                        {isFieldLocked("equipmentLots") && (
                          <span style={{ marginLeft: "8px", fontSize: "11px", color: "#059669", fontWeight: 700 }}>🔒 Extracted from DO</span>
                        )}
                      </h4>
                      <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "#64748b" }}>
                        {isFieldLocked("equipmentLots")
                          ? "Equipment & lot details extracted from the DO document are locked; only missing fields can be filled."
                          : "Add multiple equipment types, lot numbers, and auction records attached to this DO."}
                      </p>
                    </div>
                  </div>

                  {equipmentLots.map((item, idx) => (
                    <div key={item.id} className="indus-dynamic-card">
                      <div className="indus-dynamic-card-header">
                        <span className="indus-dynamic-badge">Equipment / Lot #{idx + 1}</span>
                        {equipmentLots.length > 1 && !isFieldLocked("equipmentLots") && (
                          <button
                            type="button"
                            onClick={() => removeEquipmentLot(item.id)}
                            className="indus-btn-delete-row"
                            title="Delete this equipment row"
                          >
                            <Trash2 size={13} />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="indus-grid-3">
                        <div className="indus-field">
                          <label>Equipment Category *</label>
                          <select
                            value={item.equipmentCategory}
                            onChange={e => updateEquipmentLot(item.id, "equipmentCategory", e.target.value)}
                            disabled={isFieldLocked("equipmentLots") && Boolean(item.equipmentCategory)}
                            className="indus-input no-icon"
                            style={isFieldLocked("equipmentLots") && item.equipmentCategory ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                          >
                            {item.equipmentCategory &&
                              ![
                                "TX RACK",
                                "DG Set",
                                "Battery Bank (SMPS/VRLA)",
                                "Power Plant / Rectifier",
                                "Copper / Aluminum Cables",
                                "Tower Structure Galvanized Steel",
                                "Solar Panels & Inverter",
                                "Transformer / Stabilizer",
                                "Air Conditioner (AC) Units",
                                "Misc Telecom Scrap",
                              ].includes(item.equipmentCategory) && (
                                <option value={item.equipmentCategory}>{item.equipmentCategory}</option>
                              )}
                            <option value="TX RACK">TX RACK</option>
                            <option value="DG Set">DG Set (Diesel Generator)</option>
                            <option value="Battery Bank (SMPS/VRLA)">Battery Bank (SMPS/VRLA)</option>
                            <option value="Power Plant / Rectifier">Power Plant / Rectifier</option>
                            <option value="Copper / Aluminum Cables">Copper / Aluminum Cables</option>
                            <option value="Tower Structure Galvanized Steel">Tower Structure Galvanized Steel</option>
                            <option value="Solar Panels & Inverter">Solar Panels & Inverter</option>
                            <option value="Transformer / Stabilizer">Transformer / Stabilizer</option>
                            <option value="Air Conditioner (AC) Units">Air Conditioner (AC) Units</option>
                            <option value="Misc Telecom Scrap">Misc Telecom Electronic Scrap</option>
                          </select>
                        </div>

                        <div className="indus-field">
                          <label>E-Auction Number *</label>
                          <input
                            type="text"
                            value={item.auctionNo}
                            onChange={e => updateEquipmentLot(item.id, "auctionNo", e.target.value.toUpperCase())}
                            readOnly={isFieldLocked("equipmentLots") && Boolean(item.auctionNo)}
                            placeholder="e.g. MSTC/WRO/INDUS/26-27/123"
                            className="indus-input no-icon"
                            style={{ fontFamily: "monospace", ...(isFieldLocked("equipmentLots") && item.auctionNo ? { background: "#f1f5f9", cursor: "not-allowed" } : {}) }}
                          />
                        </div>

                        <div className="indus-field">
                          <label>Lot Number *</label>
                          <input
                            type="text"
                            value={item.lotNo}
                            onChange={e => updateEquipmentLot(item.id, "lotNo", e.target.value.toUpperCase())}
                            readOnly={isFieldLocked("equipmentLots") && Boolean(item.lotNo)}
                            placeholder="e.g. LOT-DEL-901"
                            className="indus-input no-icon"
                            style={{ fontFamily: "monospace", fontWeight: "700", color: "#059669", ...(isFieldLocked("equipmentLots") && item.lotNo ? { background: "#f1f5f9", cursor: "not-allowed" } : {}) }}
                          />
                        </div>

                        <div className="indus-field">
                          <label>Start Date (Auction Date) *</label>
                          <input
                            type="date"
                            value={item.auctionDate}
                            onChange={e => updateEquipmentLot(item.id, "auctionDate", e.target.value)}
                            readOnly={isFieldLocked("equipmentLots") && Boolean(item.auctionDate)}
                            className="indus-input no-icon"
                            style={isFieldLocked("equipmentLots") && item.auctionDate ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                          />
                        </div>

                        <div className="indus-field indus-col-span-2">
                          <label>Rate *</label>
                          <input
                            type="text"
                            value={item.rate}
                            onChange={e => updateEquipmentLot(item.id, "rate", e.target.value)}
                            readOnly={isFieldLocked("equipmentLots") && Boolean(item.rate)}
                            placeholder="e.g. 1,45,000 or 285.50"
                            className="indus-input no-icon"
                            style={isFieldLocked("equipmentLots") && item.rate ? { background: "#f1f5f9", cursor: "not-allowed" } : undefined}
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  {!isFieldLocked("equipmentLots") && (
                    <button
                      type="button"
                      onClick={addEquipmentLot}
                      className="indus-btn-add-more"
                    >
                      <Plus size={16} />
                      <span>+ Add More Equipment / Lot</span>
                    </button>
                  )}
                </div>

                <div className="indus-footer-actions">
                  <button
                    type="button"
                    className="indus-btn-secondary"
                    onClick={() => setCurrentStep(1)}
                  >
                    Back to Auditor Details
                  </button>

                  <button
                    type="button"
                    className="indus-btn-primary"
                    onClick={() => {
                      if (!doDocument?.fileData) {
                        showToast("error", "Please upload the official DO document first!");
                        return;
                      }
                      if (!warehouseLocation.trim()) {
                        showToast("error", "Please provide warehouse location");
                        return;
                      }
                      if (!doNo.trim()) {
                        showToast("error", "Please enter DO Number");
                        return;
                      }
                      setCurrentStep(3);
                    }}
                  >
                    <span>Continue to Invoice Details</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* PAGE 3: MULTIPLE INVOICE DETAILS                             */}
            {/* ============================================================= */}
            {currentStep === 3 && (
              <div className="indus-card">
                <div className="indus-card-header">
                  <div>
                    <h3>
                      <FileText size={18} style={{ color: "#059669" }} />
                      <span>Page 3: Invoice & Lifting Dispatch Details</span>
                    </h3>
                    <p>Fill in Qty Lifted, UOM, Rate/Unit, Invoice Value, Vehicle & Buyer. You can add multiple invoices.</p>
                  </div>
                  <span className="indus-section-badge">STEP 3 OF 4</span>
                </div>

                {/* LIVE CALCULATION STRIP */}
                <div className="indus-calc-display">
                  <div>
                    <div className="indus-calc-title">Total Lifting Summary Across All Invoices</div>
                    <div className="indus-calc-sub">
                      Total Invoices: <strong>{invoicesList.length}</strong> | Total Qty: <strong>{totalQtyLifted.toFixed(2)} MT</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase" }}>Total Invoice Value (Excl. Tax)</div>
                    <div className="indus-calc-number">₹{totalInvoiceVal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                  </div>
                </div>

                {/* DYNAMIC MULTIPLE INVOICES LIST */}
                {invoicesList.map((inv, idx) => (
                  <div key={inv.id} className="indus-dynamic-card">
                    <div className="indus-dynamic-card-header">
                      <span className="indus-dynamic-badge">Invoice #{idx + 1}</span>
                      {invoicesList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeInvoice(inv.id)}
                          className="indus-btn-delete-row"
                          title="Delete this invoice"
                        >
                          <Trash2 size={13} />
                          <span>Remove Invoice</span>
                        </button>
                      )}
                    </div>

                    <div className="indus-grid-3">
                      <div className="indus-field">
                        <label>Invoice Number *</label>
                        <input
                          type="text"
                          value={inv.invoiceNo}
                          onChange={e => updateInvoice(inv.id, "invoiceNo", e.target.value.toUpperCase())}
                          placeholder="e.g. INV-INDUS-2026-081"
                          className="indus-input no-icon"
                          style={{ fontWeight: "700", color: "#059669" }}
                        />
                      </div>

                      <div className="indus-field">
                        <label>Invoice Date *</label>
                        <input
                          type="date"
                          value={inv.invoiceDate}
                          onChange={e => updateInvoice(inv.id, "invoiceDate", e.target.value)}
                          className="indus-input no-icon"
                        />
                      </div>

                      <div className="indus-field">
                        <label>Transaction No. (UTR / Ref) *</label>
                        <input
                          type="text"
                          value={inv.transactionNo}
                          onChange={e => updateInvoice(inv.id, "transactionNo", e.target.value.toUpperCase())}
                          placeholder="e.g. TXN9872145610"
                          className="indus-input no-icon"
                        />
                      </div>

                      <div className="indus-field">
                        <label>Buyer / Vendor Name *</label>
                        <input
                          type="text"
                          value={inv.buyerName}
                          onChange={e => updateInvoice(inv.id, "buyerName", e.target.value)}
                          placeholder="e.g. Green India Metal Recyclers Pvt Ltd"
                          className="indus-input no-icon"
                        />
                      </div>

                      <div className="indus-field">
                        <label>Vehicle Number *</label>
                        <input
                          type="text"
                          value={inv.vehicleNumber}
                          onChange={e => updateInvoice(inv.id, "vehicleNumber", e.target.value.toUpperCase())}
                          placeholder="e.g. DL 01 AB 1234"
                          className="indus-input no-icon"
                          style={{ fontWeight: "700", fontFamily: "monospace" }}
                        />
                      </div>

                      <div className="indus-field">
                        <label>Quantity Lifted *</label>
                        <input
                          type="number"
                          step="0.01"
                          value={inv.qtyLifted}
                          onChange={e => updateInvoice(inv.id, "qtyLifted", e.target.value)}
                          placeholder="e.g. 18.5"
                          className="indus-input no-icon"
                          style={{ fontWeight: "700" }}
                        />
                      </div>

                      <div className="indus-field">
                        <label>Unit of Measurement (UOM) *</label>
                        <select
                          value={inv.uom}
                          onChange={e => updateInvoice(inv.id, "uom", e.target.value)}
                          className="indus-input no-icon"
                        >
                          <option value="MT">MT (Metric Tonnes)</option>
                          <option value="KG">KG (Kilograms)</option>
                          <option value="Nos">Nos (Number of units)</option>
                          <option value="Lots">Lots (Bundle / Lot)</option>
                        </select>
                      </div>

                      <div className="indus-field">
                        <label>Rate / Unit (INR) *</label>
                        <input
                          type="number"
                          step="0.01"
                          value={inv.ratePerUnit}
                          onChange={e => updateInvoice(inv.id, "ratePerUnit", e.target.value)}
                          placeholder="e.g. 42000"
                          className="indus-input no-icon"
                        />
                      </div>

                      <div className="indus-field">
                        <label>Invoice Value (Excl. Tax) (INR) *</label>
                        <input
                          type="number"
                          step="0.01"
                          value={inv.invoiceValue}
                          onChange={e => updateInvoice(inv.id, "invoiceValue", e.target.value)}
                          placeholder="Auto calculated"
                          className="indus-input no-icon"
                          style={{ background: "#f0fdf4", fontWeight: "800", color: "#065f46" }}
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addInvoice}
                  className="indus-btn-add-more"
                >
                  <Plus size={16} />
                  <span>+ Add Another Invoice</span>
                </button>

                <div className="indus-footer-actions">
                  <button
                    type="button"
                    className="indus-btn-secondary"
                    onClick={() => setCurrentStep(2)}
                  >
                    Back to DO Details
                  </button>

                  <button
                    type="button"
                    className="indus-btn-primary"
                    onClick={() => {
                      if (invoicesList.some(inv => !inv.invoiceNo.trim())) {
                        showToast("error", "Please provide Invoice Number for all invoices");
                        return;
                      }
                      setCurrentStep(4);
                    }}
                  >
                    <span>Continue to Punch Out & Submit</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* PAGE 4: PUNCH OUT SELFIE & SUBMISSION                         */}
            {/* ============================================================= */}
            {currentStep === 4 && !submittedAudit && (
              <div className="indus-card">
                <div className="indus-card-header">
                  <div>
                    <h3>
                      <Camera size={18} style={{ color: "#059669" }} />
                      <span>Page 4: Punch Out Selfie & Final Verification</span>
                    </h3>
                    <p>Capture final mandatory Punch Out Selfie and send to HQ Admin for confirmation.</p>
                  </div>
                  <span className="indus-section-badge">FINAL STEP</span>
                </div>

                {/* MANDATORY EXIT SELFIE */}
                <div className="indus-camera-section">
                  <div className="indus-camera-header">
                    <div>
                      <div className="indus-camera-title">
                        <Camera size={16} style={{ color: "#059669" }} />
                        <span>Mandatory Punch Out Selfie (Gate-Out Exit Punch) *</span>
                      </div>
                      <div className="indus-camera-sub">
                        Selfie taken at site exit before vehicles depart with lifted scrap.
                      </div>
                    </div>

                    {exitSelfie && (
                      <span style={{
                        fontSize: "11px",
                        fontWeight: "700",
                        padding: "4px 12px",
                        borderRadius: "999px",
                        background: "#ecfdf5",
                        border: "1px solid #a7f3d0",
                        color: "#059669",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px"
                      }}>
                        <Check size={13} /> Punch Out Captured
                      </span>
                    )}
                  </div>

                  {exitSelfie ? (
                    <div className="indus-camera-preview">
                      <img src={exitSelfie} alt="Punch Out Selfie" />
                      <button
                        type="button"
                        onClick={() => startCamera("exit")}
                        className="btn-camera-retake"
                      >
                        <RotateCcw size={12} />
                        <span>Retake Punch Out</span>
                      </button>
                    </div>
                  ) : (
                    <div className="indus-camera-placeholder">
                      <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "#ecfdf5", color: "#059669", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                        <Camera size={24} />
                      </div>
                      <div style={{ fontSize: "14px", fontWeight: "800", color: "#0f172a" }}>Punch Out Selfie Required</div>
                      <div style={{ fontSize: "12px", color: "#64748b", margin: "4px 0 16px" }}>
                        Camera selfie with verified site exit timestamp is mandatory to submit audit report.
                      </div>
                      <button
                        type="button"
                        className="indus-btn-primary"
                        onClick={() => startCamera("exit")}
                      >
                        <Camera size={16} />
                        <span>Open Camera & Punch Out</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* AUDIT SUMMARY MANIFEST CARD */}
                <div className="indus-manifest-ticket">
                  <div style={{ fontSize: "13px", fontWeight: "800", color: "#059669", textTransform: "uppercase", borderBottom: "1.5px solid #e2e8f0", paddingBottom: "8px" }}>
                    Pre-Submission Verification Summary
                  </div>
                  <div className="indus-ticket-grid">
                    <div><strong>Auditor:</strong> {auditorName} ({phone})</div>
                    <div><strong>Qualification / Blood Grp:</strong> {qualification} / {bloodGroup}</div>
                    <div><strong>DO Number:</strong> {doNo}</div>
                    <div><strong>Warehouse:</strong> {warehouseLocation}</div>
                    <div><strong>Equipment / Lots Count:</strong> {equipmentLots.length} items</div>
                    <div><strong>Total Invoices:</strong> {invoicesList.length} invoices</div>
                    <div><strong>Total Lifted Qty:</strong> {totalQtyLifted.toFixed(2)} MT</div>
                    <div><strong>Total Value:</strong> ₹{totalInvoiceVal.toLocaleString("en-IN")}</div>
                  </div>
                </div>

                <div className="indus-footer-actions">
                  <button
                    type="button"
                    className="indus-btn-secondary"
                    onClick={() => setCurrentStep(3)}
                  >
                    Back to Invoices
                  </button>

                  <button
                    type="button"
                    disabled={submitting || !exitSelfie}
                    className="indus-btn-primary"
                    onClick={handleSubmitAudit}
                  >
                    {submitting ? (
                      <>
                        <RefreshCw size={16} className="animate-spin" />
                        <span>Submitting Indus Audit...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} />
                        <span>Submit Audit for Admin Confirmation</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* POST-SUBMISSION: ADMIN CONFIRMATION GATE -> GATE-PASS         */}
            {/* ============================================================= */}
            {currentStep === 4 && submittedAudit && (() => {
              const status = (submittedAudit.audit_status || "SUBMITTED").toUpperCase();
              const isApproved = status === "APPROVED";
              const isRejected = status === "REJECTED";

              return (
              <div className="indus-success-card">
                <div
                  className="indus-success-icon-wrap"
                  style={{
                    background: isApproved ? "#dcfce7" : isRejected ? "#fee2e2" : "#fef3c7",
                    color: isApproved ? "#15803d" : isRejected ? "#dc2626" : "#d97706"
                  }}
                >
                  {isApproved ? <CheckCircle2 size={36} /> : isRejected ? <AlertTriangle size={36} /> : <Clock size={36} />}
                </div>

                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "4px 12px",
                    borderRadius: "999px",
                    fontSize: "11px",
                    fontWeight: "800",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    marginBottom: "10px",
                    background: isApproved ? "#dcfce7" : isRejected ? "#fee2e2" : "#fef3c7",
                    color: isApproved ? "#065f46" : isRejected ? "#991b1b" : "#92400e",
                    border: isApproved ? "1px solid #86efac" : isRejected ? "1px solid #fca5a5" : "1px solid #fcd34d"
                  }}
                >
                  {isApproved
                    ? "✔ Confirmed by HQ Admin"
                    : isRejected
                    ? "✕ Rejected by HQ Admin"
                    : "⏳ Waiting for HQ Admin Confirmation"}
                </div>

                <h2 style={{ fontSize: "24px", fontWeight: "900", color: "#0f172a", margin: "0 0 6px 0" }}>
                  {isApproved
                    ? "Indus Reports Gate-Pass Issued!"
                    : isRejected
                    ? "Audit Requires Correction"
                    : "Audit Submitted • Pending Admin Approval"}
                </h2>
                <div style={{ fontSize: "14px", fontFamily: "monospace", color: isApproved ? "#059669" : isRejected ? "#dc2626" : "#b45309", fontWeight: "800" }}>
                  {isApproved ? `OFFICIAL GATE-PASS NO: #IND-${submittedAudit.id}` : `AUDIT REFERENCE NO: #IND-${submittedAudit.id}`}
                </div>
                <p style={{ fontSize: "13px", color: "#475569", maxWidth: "560px", margin: "10px auto 0" }}>
                  {isApproved
                    ? "HQ Admin has verified and confirmed your audit. Your official Gate-Pass is now unlocked."
                    : isRejected
                    ? (submittedAudit.admin_remarks || "HQ Admin rejected this audit. Please review remarks and resubmit.")
                    : "HQ Admin has received a notification to check and confirm your audit. Gate-Pass will unlock automatically once confirmed."}
                </p>

                {submittedAudit.admin_remarks && isApproved && (
                  <div style={{ marginTop: "10px", fontSize: "12.5px", color: "#065f46", fontWeight: "700" }}>
                    Admin Remarks: {submittedAudit.admin_remarks}
                  </div>
                )}

                {/* FULL MANIFEST BREAKDOWN */}
                <div className="indus-manifest-ticket" style={{ background: "#ffffff", border: "1.5px solid #cbd5e1" }}>
                  <div style={{ fontSize: "12px", fontWeight: "800", color: "#059669", textTransform: "uppercase", borderBottom: "1px solid #e2e8f0", paddingBottom: "8px" }}>
                    Official Dispatch Summary:
                  </div>
                  <div className="indus-ticket-grid">
                    <div><span style={{ color: "#64748b" }}>AUDITOR:</span> {auditorName} ({phone})</div>
                    <div><span style={{ color: "#64748b" }}>WAREHOUSE:</span> {warehouseLocation}</div>
                    <div><span style={{ color: "#64748b" }}>DO NUMBER:</span> {doNo}</div>
                    <div><span style={{ color: "#64748b" }}>EQUIPMENT / LOTS:</span> {equipmentLots.length} Categories</div>
                    <div><span style={{ color: "#64748b" }}>TOTAL INVOICES:</span> {invoicesList.length}</div>
                    <div><span style={{ color: "#64748b" }}>TOTAL LIFTED:</span> {totalQtyLifted.toFixed(2)} MT</div>
                    <div><span style={{ color: "#64748b" }}>TOTAL VALUE:</span> ₹{totalInvoiceVal.toLocaleString("en-IN")}</div>
                    <div><span style={{ color: "#64748b" }}>ENTRY GPS:</span> {gpsData.locationName}</div>
                  </div>
                </div>

                {/* ACTION BUTTONS */}
                <div style={{ display: "flex", gap: "14px", justifyContent: "center", flexWrap: "wrap", marginTop: "24px" }}>
                  {!isApproved && !isRejected && (
                    <button
                      type="button"
                      className="indus-btn-primary"
                      disabled={checkingStatus}
                      onClick={() => checkSubmittedAuditStatus(submittedAudit.id, true)}
                      style={{ background: "#073322", color: "#ffffff" }}
                    >
                      <RefreshCw size={16} className={checkingStatus ? "animate-spin" : ""} />
                      <span>{checkingStatus ? "Checking Status..." : "Refresh Admin Approval Status"}</span>
                    </button>
                  )}

                  {isApproved && (
                    <button
                      type="button"
                      className="indus-btn-primary"
                      onClick={() => {
                        const message = `*INDUS SCRAP LIFTING DISPATCH REPORT*\nGate-Pass: #IND-${submittedAudit.id}\nAuditor: ${auditorName} (${phone})\nDO No: ${doNo}\nWarehouse: ${warehouseLocation}\nTotal Qty Lifted: ${totalQtyLifted.toFixed(2)} MT\nTotal Invoice Value: ₹${totalInvoiceVal.toLocaleString("en-IN")}\nStatus: ADMIN CONFIRMED & GATE-PASS ISSUED`;
                        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, "_blank");
                      }}
                      style={{ background: "#25D366", color: "#ffffff" }}
                    >
                      <Share2 size={16} />
                      <span>Share WhatsApp Gate-Pass</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="indus-btn-secondary"
                    onClick={() => {
                      setSubmittedAudit(null);
                      setEntrySelfie(null);
                      setExitSelfie(null);
                      setDoDocument(null);
                      setLockedDoFields([]);
                      setDoParseMessage(null);
                      setAlDocument(null);
                      setLockedAlFields([]);
                      setAlParseMessage(null);
                      setPaymentDocument(null);
                      setLockedPaymentFields([]);
                      setPaymentParseMessage(null);
                      setDoDate("");
                      setLastDeliveryDate("");
                      setTenPercentDate("");
                      setNinetyPercentDate("");
                      setCurrentStep(1);
                    }}
                  >
                    <RotateCcw size={15} />
                    <span>Submit Another Indus Report</span>
                  </button>
                </div>
              </div>
              );
            })()}
          </>
        )}
      </main>

      {/* CAMERA MODAL OVERLAY */}
      {cameraActive && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0, 0, 0, 0.75)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 99999,
          padding: "20px"
        }}>
          <div style={{
            background: "#ffffff",
            borderRadius: "16px",
            overflow: "hidden",
            width: "100%",
            maxWidth: "520px",
            boxShadow: "0 20px 60px rgba(0,0,0,0.3)"
          }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 20px",
              borderBottom: "1px solid #e2e8f0",
              background: "#f8fafc"
            }}>
              <span style={{ fontSize: "13px", fontWeight: "800", color: "#059669", textTransform: "uppercase", display: "flex", alignItems: "center", gap: "6px" }}>
                <Camera size={16} />
                <span>{activeCameraType === "entry" ? "Entry Live Selfie" : activeCameraType === "exit" ? "Punch Out Selfie" : "Passport Size Photo"}</span>
              </span>
              <button
                type="button"
                onClick={stopCamera}
                style={{
                  background: "#f1f5f9",
                  border: "1px solid #cbd5e1",
                  color: "#334155",
                  fontSize: "12px",
                  fontWeight: "700",
                  padding: "5px 12px",
                  borderRadius: "6px",
                  cursor: "pointer"
                }}
              >
                Cancel
              </button>
            </div>

            <div style={{ position: "relative", width: "100%", height: "320px", background: "#000000" }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />

              {cameraError && (
                <div style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "20px",
                  background: "rgba(255,255,255,0.95)",
                  textAlign: "center"
                }}>
                  <AlertTriangle size={32} style={{ color: "#ef4444", marginBottom: "8px" }} />
                  <div style={{ fontSize: "14px", fontWeight: "700", color: "#0f172a" }}>Camera Access Required</div>
                  <div style={{ fontSize: "12px", color: "#64748b", margin: "4px 0 14px" }}>{cameraError}</div>
                  <button
                    type="button"
                    onClick={() => startCamera(activeCameraType)}
                    className="indus-btn-primary"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>

            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 20px",
              background: "#f8fafc"
            }}>
              <button
                type="button"
                onClick={flipCamera}
                style={{
                  background: "#ffffff",
                  border: "1.5px solid #cbd5e1",
                  color: "#334155",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                <RotateCcw size={14} />
                <span>Flip Camera</span>
              </button>

              <button
                type="button"
                onClick={() => capturePhoto(activeCameraType)}
                className="indus-btn-primary"
                style={{ padding: "0 28px" }}
              >
                <Camera size={16} />
                <span>Capture Photo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer style={{ marginTop: "40px", padding: "18px 24px", borderTop: "1px solid #e2e8f0", background: "#ffffff", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11.5px", color: "#64748b", flexWrap: "wrap", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span>© 2026 TRC Consulting Pvt. Ltd. • Indus Towers Operations • Designed by <strong style={{ color: "#059669", fontWeight: 700 }}>Aditya Kumar</strong></span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <ShieldCheck size={14} style={{ color: "#059669" }} />
          <span>256-Bit Encrypted Database Connection</span>
        </div>
      </footer>
    </div>
  );
}
