import React, { useState, useEffect } from "react";
import trcLogo from "../assets/trc-logo-dark.png";
import PodLayout from "./PodLayout";
import PodDashboardHeader from "./PodDashboardHeader";
import { API_BASE_URL, authFetch } from "../config";
import {
  Users,
  ShieldCheck,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  Filter,
  Download,
  Eye,
  Check,
  X,
  RefreshCw,
  LogOut,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Package,
  Calendar,
  Layers,
  LocateFixed,
  Camera,
  Trash2,
  Truck,
  Scale,
  Radio,
  FileText,
  ArrowLeft,
  KeyRound,
  Copy
} from "lucide-react";

const INDIAN_STATES = [
  "ALL",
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

const SCRAP_CATEGORIES = [
  "ALL",
  "Battery Scrap",
  "Copper Cable Scrap",
  "Tower Structural Iron Scrap",
  "Diesel Generator (DG) Scrap",
  "Optical Fiber & Cable Scrap",
  "SMPS / Power Plant Scrap",
  "Aluminium & Metal Scrap",
  "Shelter & Enclosure Scrap"
];

const parseJsonArray = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function IndusAdminPortal({ currentUser, onLogout, onSwitchToAuditor }) {
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "audits" | "auditors" | "attendance"
  const [activeNav, setActiveNav] = useState("dashboard"); // "dashboard" | "documents" | "users" | "logs"
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Stats
  const [stats, setStats] = useState({
    totalAudits: 0,
    approvedAudits: 0,
    pendingAudits: 0,
    totalTonnageMT: 0,
    totalAuditors: 0,
    activeSites: 0,
  });

  // Audits and Auditors lists
  const [audits, setAudits] = useState([]);
  const [auditors, setAuditors] = useState([]);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [manDaysSummary, setManDaysSummary] = useState([]);
  const [manDaysMonth, setManDaysMonth] = useState("ALL");
  const [manDaysSearch, setManDaysSearch] = useState("");
  const [attendanceSubTab, setAttendanceSubTab] = useState("mandays"); // "mandays" | "logs"
  const [selectedManDayAuditor, setSelectedManDayAuditor] = useState(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [auditorSearch, setAuditorSearch] = useState("");
  const [auditorStateFilter, setAuditorStateFilter] = useState("ALL");
  const [resetCodeModal, setResetCodeModal] = useState(null);

  // Selected for Inspect / Review
  const [selectedAudit, setSelectedAudit] = useState(null);
  const [dismissedPopupIds, setDismissedPopupIds] = useState([]);
  const [confirmingPopupId, setConfirmingPopupId] = useState(null);
  const [selectedAuditor, setSelectedAuditor] = useState(null);
  const [reviewStatus, setReviewStatus] = useState("APPROVED");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [previewImage, setPreviewImage] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Fetch all Indus Data
  useEffect(() => {
    fetchData();
  }, [refreshKey]);

  // Background polling every 10s so Admin gets real-time popup when an auditor completes an audit
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const [overviewRes, auditsRes] = await Promise.all([
          authFetch(`${API_BASE_URL}/indus/overview`),
          authFetch(`${API_BASE_URL}/indus/audits`),
        ]);
        if (overviewRes.ok) {
          const d = await overviewRes.json();
          if (d.overview) setStats(d.overview);
        }
        if (auditsRes.ok) {
          const d = await auditsRes.json();
          if (d.audits) setAudits(d.audits);
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  // Quick Confirm from Admin Popup Notification
  const handleQuickConfirmAudit = async (audit) => {
    if (!audit?.id) return;
    setConfirmingPopupId(audit.id);
    try {
      const res = await authFetch(`${API_BASE_URL}/indus/audits/${audit.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "APPROVED",
          remarks: "Confirmed by HQ Admin — Official Gate-Pass Issued",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("success", `Audit #IND-${audit.id} confirmed! Gate-Pass issued to ${audit.auditor_name}.`);
        setRefreshKey((k) => k + 1);
      } else {
        showToast("error", data.message || "Failed to confirm audit");
      }
    } catch {
      showToast("error", "Network error while confirming audit");
    } finally {
      setConfirmingPopupId(null);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [overviewRes, auditsRes, auditorsRes] = await Promise.all([
        authFetch(`${API_BASE_URL}/indus/overview`),
        authFetch(`${API_BASE_URL}/indus/audits`),
        authFetch(`${API_BASE_URL}/indus/auditors`),
      ]);

      if (overviewRes.ok) {
        const d = await overviewRes.json();
        if (d.overview) setStats(d.overview);
      }
      if (auditsRes.ok) {
        const d = await auditsRes.json();
        if (d.audits) setAudits(d.audits);
      }
      if (auditorsRes.ok) {
        const d = await auditorsRes.json();
        if (d.auditors) setAuditors(d.auditors);
      }
    } catch (err) {
      console.error("Fetch Indus data error:", err);
      showToast("error", "Failed to refresh data from server");
    } finally {
      setLoading(false);
    }
  };

  // Fetch Attendance Logs & Man-Days Summary when on attendance tab
  useEffect(() => {
    if (activeTab !== "attendance") return;
    const fetchAttendance = async () => {
      try {
        const [attRes, mdRes] = await Promise.all([
          authFetch(`${API_BASE_URL}/admin/attendance`),
          authFetch(`${API_BASE_URL}/indus/man-days?month=${encodeURIComponent(manDaysMonth)}`),
        ]);
        const attData = await attRes.json();
        if (attData.success) {
          setAttendanceLogs(attData.logs || []);
        }
        const mdData = await mdRes.json();
        if (mdData.success) {
          setManDaysSummary(mdData.summary || []);
        }
      } catch (err) {
        console.error("Attendance / Man-days fetch error:", err);
      }
    };
    fetchAttendance();
  }, [activeTab, refreshKey, manDaysMonth]);

  // Review Audit (Approve / Reject)
  const handleReviewAudit = async () => {
    if (!selectedAudit) return;
    try {
      const res = await authFetch(`${API_BASE_URL}/indus/audits/${selectedAudit.id}/review`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: reviewStatus,
          remarks: reviewRemarks || `Scrap audit ${reviewStatus.toLowerCase()} by Indus Admin`,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showToast("success", `Record #IND-${selectedAudit.id} marked as ${reviewStatus}`);
        setSelectedAudit(null);
        setReviewRemarks("");
        setRefreshKey(prev => prev + 1);
      } else {
        showToast("error", data.message || "Failed to update review status");
      }
    } catch (err) {
      console.error("Review audit error:", err);
      showToast("error", "Network error during review");
    }
  };

  // Delete Audit Record
  const handleDeleteAudit = async (id, doNo) => {
    if (!window.confirm(`Are you sure you want to delete scrap dispatch record #IND-${id} (DO: ${doNo || "N/A"})?`)) {
      return;
    }
    try {
      const res = await authFetch(`${API_BASE_URL}/indus/audits/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("success", `Record #IND-${id} deleted successfully`);
        if (selectedAudit?.id === id) setSelectedAudit(null);
        setRefreshKey(prev => prev + 1);
      } else {
        showToast("error", data.message || "Failed to delete record");
      }
    } catch (err) {
      console.error("Delete audit error:", err);
      showToast("error", "Connection error");
    }
  };

  // Update Auditor Status (Approved / Suspended)
  const handleUpdateAuditorStatus = async (auditorId, newStatus) => {
    try {
      const res = await authFetch(`${API_BASE_URL}/admin/auditors/${auditorId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("success", `Auditor status updated to ${newStatus.toUpperCase()}`);
        setRefreshKey(prev => prev + 1);
      } else {
        showToast("error", data.message || "Failed to update auditor status");
      }
    } catch {
      showToast("error", "Network error updating auditor status");
    }
  };

  // Generate one-time 6-digit password reset code for an auditor
  const handleGenerateResetCode = async (auditor) => {
    try {
      const res = await authFetch(`${API_BASE_URL}/admin/auditors/${auditor.id}/reset-code`, {
        method: "POST"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResetCodeModal({
          full_name: data.full_name || auditor.full_name,
          email: data.email || auditor.email,
          code: data.code,
          expiresInMinutes: data.expiresInMinutes || 15
        });
      } else {
        showToast("error", data.message || "Failed to generate reset code");
      }
    } catch {
      showToast("error", "Network error generating reset code");
    }
  };

  // Delete Auditor
  const handleDeleteAuditor = async (auditorId, auditorName) => {
    if (!window.confirm(`Are you sure you want to delete auditor "${auditorName}"?`)) return;
    try {
      const res = await authFetch(`${API_BASE_URL}/admin/auditors/${auditorId}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("success", `Auditor ${auditorName} deleted successfully`);
        setRefreshKey(prev => prev + 1);
      } else {
        showToast("error", data.message || "Failed to delete auditor");
      }
    } catch {
      showToast("error", "Network error deleting auditor");
    }
  };

  // Filtered Audits
  const filteredAudits = audits.filter(a => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !searchQuery ||
      (a.site_id && a.site_id.toLowerCase().includes(q)) ||
      (a.site_name && a.site_name.toLowerCase().includes(q)) ||
      (a.vendor_name && a.vendor_name.toLowerCase().includes(q)) ||
      (a.vehicle_number && a.vehicle_number.toLowerCase().includes(q)) ||
      (a.auditor_name && a.auditor_name.toLowerCase().includes(q)) ||
      (a.employee_code && a.employee_code.toLowerCase().includes(q)) ||
      (a.do_no && a.do_no.toLowerCase().includes(q)) ||
      (a.lot_no && a.lot_no.toLowerCase().includes(q)) ||
      (a.auction_no && a.auction_no.toLowerCase().includes(q)) ||
      (a.warehouse_location && a.warehouse_location.toLowerCase().includes(q)) ||
      (a.asset_name && a.asset_name.toLowerCase().includes(q));

    const matchStatus = statusFilter === "ALL" || a.audit_status === statusFilter;
    const matchCategory = categoryFilter === "ALL" || a.scrap_category === categoryFilter || a.asset_name === categoryFilter;

    return matchSearch && matchStatus && matchCategory;
  });

  // Filtered Auditors
  const filteredAuditors = auditors.filter(aud => {
    const q = auditorSearch.toLowerCase();
    const matchSearch =
      !auditorSearch ||
      (aud.full_name && aud.full_name.toLowerCase().includes(q)) ||
      (aud.employee_code && aud.employee_code.toLowerCase().includes(q)) ||
      (aud.email && aud.email.toLowerCase().includes(q));

    const matchState = auditorStateFilter === "ALL" || aud.assigned_state === auditorStateFilter;
    return matchSearch && matchState;
  });

  // Download Photo
  const handleDownloadPhoto = (dataUrl, filename) => {
    if (!dataUrl) {
      showToast("error", "No photo available to download");
      return;
    }
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename || "Indus_Photo.jpg";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", `Downloaded ${filename}`);
  };

  // Helper: Expand an audit into flat 21-column rows (one row per invoice/lot)
  const buildIndusExportRows = (auditsList) => {
    const rows = [];
    for (const a of auditsList) {
      const lots = parseJsonArray(a.equipment_lots);
      const invs = parseJsonArray(a.invoices);
      const primaryLot = lots[0] || {};

      const rowCount = Math.max(invs.length, lots.length, 1);
      for (let i = 0; i < rowCount; i++) {
        const lot = lots[i] || primaryLot;
        const inv = invs[i] || {};
        rows.push({
          circle: a.state || "",
          whLocation: a.warehouse_location || a.site_name || "",
          equipmentCategory: lot.equipmentCategory || a.asset_name || a.scrap_category || "",
          auctionNumber: lot.auctionNo || a.auction_no || "",
          lotNumber: lot.lotNo || a.lot_no || "",
          auctionDate: lot.auctionDate || a.auction_date || "",
          tenPercentDate: a.ten_percent_date || "",
          ninetyPercentDate: a.ninety_percent_date || "",
          doNumber: a.do_no || a.site_id || "",
          doDate: a.do_date || "",
          lastDateOfDo: a.last_delivery_date || "",
          totalDoQuantity: a.total_quantity || "",
          qtyLifted: inv.qtyLifted ?? (i === 0 ? (a.qty_lifted ?? a.net_weight ?? a.quantity ?? "") : ""),
          uom: inv.uom || (i === 0 ? (a.uom || a.weight_unit || "MT") : "MT"),
          ratePerUnit: inv.ratePerUnit ?? (i === 0 ? (a.rate_per_unit ?? "") : ""),
          invoiceValue: inv.invoiceValue ?? (i === 0 ? (a.invoice_value ?? a.total_value ?? "") : ""),
          transactionNumber: inv.transactionNo || (i === 0 ? (a.transaction_no || "") : ""),
          invoiceNo: inv.invoiceNo || (i === 0 ? (a.invoice_no || "") : ""),
          invoiceDate: inv.invoiceDate || (i === 0 ? (a.invoice_date || "") : ""),
          buyerName: inv.buyerName || (i === 0 ? (a.buyer_name || a.vendor_name || "") : ""),
          vehicleNumber: inv.vehicleNumber || (i === 0 ? (a.vehicle_number || "") : ""),
        });
      }
    }
    return rows;
  };

  const renderIndusSeparatedExcel = (rows, filename) => {
    const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const rowsHtml = rows.map((r) => `
      <tr>
        <td>${esc(r.circle)}</td>
        <td>${esc(r.whLocation)}</td>
        <td>${esc(r.equipmentCategory)}</td>
        <td style="mso-number-format:'\\@';">${esc(r.auctionNumber)}</td>
        <td style="mso-number-format:'\\@';">${esc(r.lotNumber)}</td>
        <td>${esc(r.auctionDate)}</td>
        <td>${esc(r.tenPercentDate)}</td>
        <td>${esc(r.ninetyPercentDate)}</td>
        <td style="mso-number-format:'\\@';">${esc(r.doNumber)}</td>
        <td>${esc(r.doDate)}</td>
        <td>${esc(r.lastDateOfDo)}</td>
        <td>${esc(r.totalDoQuantity)}</td>
        <td>${esc(r.qtyLifted)}</td>
        <td>${esc(r.uom)}</td>
        <td>${esc(r.ratePerUnit)}</td>
        <td>${esc(r.invoiceValue)}</td>
        <td style="mso-number-format:'\\@';">${esc(r.transactionNumber)}</td>
        <td style="mso-number-format:'\\@';">${esc(r.invoiceNo)}</td>
        <td>${esc(r.invoiceDate)}</td>
        <td>${esc(r.buyerName)}</td>
        <td>${esc(r.vehicleNumber)}</td>
      </tr>`).join("");

    const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
  <head>
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
    <style>
      body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; }
      table { border-collapse: collapse; }
      th { color: #ffffff; font-weight: bold; border: 1px solid #0f172a; padding: 8px 10px; font-size: 10pt; white-space: nowrap; text-align: center; }
      th.hdr-green { background-color: #009a44; }
      th.hdr-navy { background-color: #0b2d5b; }
      td { border: 1px solid #cbd5e1; padding: 6px 10px; font-size: 10pt; vertical-align: middle; white-space: nowrap; }
    </style>
  </head>
  <body>
    <table>
      <thead>
        <tr>
          <th class="hdr-green">Circle</th>
          <th class="hdr-green">WH Location</th>
          <th class="hdr-green">Equipment Category</th>
          <th class="hdr-green">Auction Number</th>
          <th class="hdr-green">Lot Number</th>
          <th class="hdr-green">Auction Date</th>
          <th class="hdr-green">10% Payment date</th>
          <th class="hdr-green">90% Payment date</th>
          <th class="hdr-green">DO Number</th>
          <th class="hdr-green">DO Date</th>
          <th class="hdr-green">Last date of DO</th>
          <th class="hdr-green">Total DO Quantity</th>
          <th class="hdr-green">Qty Lifted</th>
          <th class="hdr-green">UOM</th>
          <th class="hdr-navy">Rate/unit (INR)</th>
          <th class="hdr-navy">Invoice Value (excluding tax)</th>
          <th class="hdr-navy">Transaction number</th>
          <th class="hdr-navy">Invoice No</th>
          <th class="hdr-navy">Invoice date</th>
          <th class="hdr-navy">Buyer Name</th>
          <th class="hdr-navy">Vehicle Number</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  </body>
</html>`;

    const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export Single Audit with all 21 separated columns
  const handleExportSingleAuditExcel = (audit) => {
    if (!audit) return;
    const rows = buildIndusExportRows([audit]);
    const passNo = `IND-${audit.id}`;
    renderIndusSeparatedExcel(rows, `Indus_Scrap_Report_${passNo}.xls`);
    showToast("success", `Downloaded Gate-Pass #${passNo} (${rows.length} row${rows.length > 1 ? "s" : ""})`);
  };

  // Export All Audits to Master Excel with all 21 separated columns
  const handleExportAllAuditsExcel = (auditsList) => {
    if (!auditsList || auditsList.length === 0) {
      showToast("error", "No scrap audits available to export");
      return;
    }
    const rows = buildIndusExportRows(auditsList);
    renderIndusSeparatedExcel(rows, `Indus_Scrap_Master_${new Date().toISOString().split("T")[0]}.xls`);
    showToast("success", `Exported ${rows.length} separated rows from ${auditsList.length} audits`);
  };

  return (
    <PodLayout
      currentUser={currentUser}
      roleBadge="ADM"
      activeNav={activeNav}
      onNavChange={(navKey) => {
        setActiveNav(navKey);
        if (navKey === "dashboard") setActiveTab("overview");
        else if (navKey === "documents" || navKey === "review") setActiveTab("audits");
        else if (navKey === "users") setActiveTab("auditors");
        else if (navKey === "logs") setActiveTab("attendance");
        else setActiveTab(navKey);
      }}
      onLogout={onLogout}
      onSwitchRole={onSwitchToAuditor}
      switchRoleLabel="Indus Auditor"
      reviewQueueBadge={String(stats.pendingAudits || 0)}
      title="TRC Consulting — Indus Scrap Admin Console"
    >
      {/* Toast Alert */}
      {toast && (
        <div className={`landing-toast ${toast.type}`}>
          {toast.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Main Viewport Content Area */}
      <div className="admin-main-viewport" style={{ width: "100%" }}>
        <div className="admin-main-container" style={{ width: "100%", display: "flex", flexDirection: "column", gap: "18px" }}>

          {/* =========================================================
              TAB 1: DASHBOARD OVERVIEW
          ========================================================= */}
          {activeTab === "overview" && (
            <div className="admin-overview-view" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              {/* Signature Hero Banner and 6 KPI cards */}
              <PodDashboardHeader
                title="Indus Scrap Surveillance & Operations Console"
                subtitle={`${stats.totalAudits || 0} scrap gate-passes recorded • ${stats.totalTonnageMT || 0} MT net scrap lifted • ${stats.pendingAudits || 0} awaiting review`}
                primaryBtnText="Sync Records"
                onPrimaryClick={() => {
                  setRefreshKey(prev => prev + 1);
                  showToast("success", "Syncing Indus database records...");
                }}
                secondaryBtnText="Review Scrap Audits"
                secondaryBadge={String(stats.pendingAudits || 0)}
                onSecondaryClick={() => {
                  setActiveNav("documents");
                  setActiveTab("audits");
                }}
                kpiData={{
                  totalAudits: String(stats.totalAudits ?? 0),
                  pendingAudits: String(stats.pendingAudits ?? 0),
                  approvedAudits: String(stats.approvedAudits ?? 0),
                  totalAuditors: String(stats.totalAuditors ?? 0),
                  totalCartons: `${stats.totalTonnageMT || 0} MT`,
                  totalDiscrepancies: String(stats.activeSites ?? 0)
                }}
              />

              {/* Split Grids: Recent Auditors & Recent Audits */}
              <div className="admin-overview-columns">
                {/* Left Column: Recent Registered Indus Auditors */}
                <div className="admin-panel-card">
                  <div className="panel-card-header">
                    <div className="flex items-center gap-2">
                      <Users size={16} className="text-emerald-400" />
                      <h3>Recently Registered Indus Auditors</h3>
                    </div>
                    <button
                      type="button"
                      className="btn-view-all"
                      onClick={() => {
                        setActiveTab("auditors");
                        setActiveNav("users");
                      }}
                    >
                      View All Auditors →
                    </button>
                  </div>

                  <div className="auditors-mini-list">
                    {auditors.length === 0 ? (
                      <div className="empty-state-card">No Indus auditors registered yet.</div>
                    ) : (
                      auditors.slice(0, 5).map((aud) => (
                        <div key={aud.id} className="auditor-mini-item">
                          <div className="auditor-avatar-mini">
                            {aud.full_name?.substring(0, 2).toUpperCase() || "IN"}
                          </div>
                          <div className="auditor-mini-info">
                            <div className="auditor-header-line">
                              <span className="auditor-name-text">{aud.full_name}</span>
                              <span className="auditor-code-badge">
                                {aud.employee_code || "AUD-INDUS"}
                              </span>
                              <span
                                className={`status-chip ${aud.account_status === "approved" || aud.account_status === "active"
                                  ? "approved"
                                  : aud.account_status === "suspended"
                                    ? "suspended"
                                    : "pending"
                                  }`}
                              >
                                <span className="chip-dot" />
                                {aud.account_status || "active"}
                              </span>
                            </div>
                            <div className="auditor-meta-sub">
                              <span className="auditor-state-tag">📍 {aud.assigned_state || "Delhi NCR"}</span>
                              <span className="dot-sep">•</span>
                              <span className="auditor-gps-tag text-emerald-400">
                                Indus Scrap Division
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            className="btn-action-small"
                            onClick={() => {
                              setSelectedAuditor(aud);
                              setActiveTab("auditors");
                              setActiveNav("users");
                            }}
                          >
                            Review
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Right Column: Recent Scrap Dispatches */}
                <div className="admin-panel-card">
                  <div className="panel-card-header">
                    <div className="flex items-center gap-2">
                      <Truck size={16} className="text-emerald-400" />
                      <h3>Recent Scrap Dispatches & Passes</h3>
                    </div>
                    <button
                      type="button"
                      className="btn-view-all"
                      onClick={() => {
                        setActiveTab("audits");
                        setActiveNav("documents");
                      }}
                    >
                      View All Dispatches →
                    </button>
                  </div>

                  <div className="audits-mini-list">
                    {audits.length === 0 ? (
                      <div className="empty-state-card">No scrap audits submitted yet.</div>
                    ) : (
                      audits.slice(0, 5).map((audit) => (
                        <div key={audit.id} className="audit-mini-item">
                          <div className="audit-mini-header">
                            <div className="audit-title-block">
                              <span className="audit-id-badge">#IND-{audit.id}</span>
                              <span className="audit-facility-name" title={audit.warehouse_location || audit.site_name}>
                                {audit.warehouse_location || audit.site_name || "Indus Yard"} • DO: {audit.do_no || audit.site_id || "N/A"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <span className={`status-chip ${audit.audit_status?.toLowerCase() || "submitted"}`}>
                                <span className="chip-dot" />
                                {audit.audit_status || "SUBMITTED"}
                              </span>
                              <button
                                type="button"
                                className="btn-action-icon text-red-400 hover:text-red-300 hover:bg-red-500/15"
                                onClick={() => handleDeleteAudit(audit.id, audit.do_no)}
                                title="Delete Scrap Audit"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          <div className="audit-mini-details">
                            <span className="detail-item">👤 {audit.auditor_name} ({audit.employee_code})</span>
                            <span className="dot-sep">•</span>
                            <span className="detail-item text-amber-400 font-semibold">
                              ⚖️ {audit.net_weight || 0} MT Net
                            </span>
                            <span className="dot-sep">•</span>
                            <span className="detail-item text-emerald-400">
                              📦 {audit.asset_name || audit.scrap_category || "Scrap"}
                            </span>
                          </div>

                          {/* Dual Photo Punch Slots */}
                          <div className="audit-mini-selfies-row">
                            <div className="selfie-card-slot">
                              <div className="selfie-slot-header">
                                <span className="selfie-slot-tag entry">
                                  <Camera size={11} />
                                  <span>Entry Punch</span>
                                </span>
                              </div>
                              {audit.login_selfie ? (
                                <div
                                  className="selfie-thumb-wrap"
                                  onClick={() =>
                                    setPreviewImage({
                                      url: audit.login_selfie,
                                      title: `Entry Punch Selfie - ${audit.auditor_name}`,
                                      gps: audit.login_gps,
                                      time: audit.created_at,
                                      filename: `Indus_Entry_${audit.id}.jpg`
                                    })
                                  }
                                >
                                  <img src={audit.login_selfie} alt="Entry Punch" />
                                  <div className="selfie-overlay-pill">
                                    <Eye size={10} />
                                    <span>Enlarge</span>
                                  </div>
                                </div>
                              ) : (
                                <div className="no-selfie-box-mini">
                                  <span>No Entry Photo</span>
                                </div>
                              )}
                            </div>

                            <div className="selfie-card-slot">
                              <div className="selfie-slot-header">
                                <span className="selfie-slot-tag exit">
                                  <Camera size={11} />
                                  <span>Exit Gate-Out</span>
                                </span>
                              </div>
                              {audit.exit_selfie ? (
                                <div
                                  className="selfie-thumb-wrap"
                                  onClick={() =>
                                    setPreviewImage({
                                      url: audit.exit_selfie,
                                      title: `Exit Gate-Out Selfie - ${audit.auditor_name}`,
                                      gps: audit.exit_gps,
                                      time: audit.exit_time,
                                      filename: `Indus_Exit_${audit.id}.jpg`
                                    })
                                  }
                                >
                                  <img src={audit.exit_selfie} alt="Exit Gate-Out" />
                                  <div className="selfie-overlay-pill">
                                    <Eye size={10} />
                                    <span>Enlarge</span>
                                  </div>
                                </div>
                              ) : (
                                <div className="no-selfie-box-mini">
                                  <span>Pending Gate-Out</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="audit-mini-actions">
                            <button
                              type="button"
                              className="btn-download-mini"
                              onClick={() => handleExportSingleAuditExcel(audit)}
                            >
                              <FileSpreadsheet size={12} />
                              <span>Forms Gate-Pass Excel (.xls)</span>
                              <Download size={11} className="ml-1 opacity-70" />
                            </button>
                            <button
                              type="button"
                              className="btn-review-mini"
                              onClick={() => {
                                setSelectedAudit(audit);
                                setReviewStatus(audit.audit_status === "SUBMITTED" ? "APPROVED" : audit.audit_status);
                                setReviewRemarks(audit.admin_remarks || "");
                              }}
                            >
                              Review & Verify
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 2: SUBMISSIONS & SELFIES (SCRAP AUDITS)
          ========================================================= */}
          {activeTab === "audits" && (
            <div className="admin-audits-view">
              <div className="admin-view-header-strip">
                <button
                  type="button"
                  className="btn-back-breadcrumb"
                  onClick={() => {
                    setActiveTab("overview");
                    setActiveNav("dashboard");
                  }}
                  title="Return to Dashboard Overview"
                >
                  <ArrowLeft size={16} />
                  <span>Back to Dashboard</span>
                </button>
                <div className="view-header-badge">
                  <Truck size={15} />
                  <span>Indus Towers Scrap Dispatches ({filteredAudits.length})</span>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="admin-filter-bar">
                <div className="search-box">
                  <Search size={15} className="text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by DO No, Lot No, Yard, Vendor, Truck No, Auditor..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="btn-clear-search"
                      onClick={() => setSearchQuery("")}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="filter-select-wrapper">
                  <Filter size={13} className="text-slate-400" />
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="filter-select"
                  >
                    {SCRAP_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === "ALL" ? "All Categories" : cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="filter-select-wrapper">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="filter-select"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="SUBMITTED">Pending (Submitted)</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>

                <button
                  type="button"
                  className="btn-filter-refresh"
                  onClick={() => handleExportAllAuditsExcel(filteredAudits)}
                  style={{ background: "#064e3b", borderColor: "#059669", color: "#ffffff", fontWeight: 700 }}
                  title="Export All Audits to Microsoft Forms Master Excel"
                >
                  <FileSpreadsheet size={14} />
                  <span>Export Master Excel (.xls)</span>
                </button>

                <button
                  type="button"
                  className="btn-filter-refresh"
                  onClick={() => {
                    setRefreshKey(prev => prev + 1);
                    showToast("success", "Refreshing audits from database...");
                  }}
                  title="Sync Audits"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                  <span>Sync</span>
                </button>
              </div>

              {/* Audits Deck Showcase */}
              <div className="admin-audits-deck">
                {filteredAudits.length === 0 ? (
                  <div className="empty-state-card" style={{ gridColumn: "1 / -1", padding: "48px 24px", textAlign: "center" }}>
                    <Truck size={36} className="text-slate-500 mb-2" style={{ display: "inline-block" }} />
                    <p className="text-slate-300 font-bold">No scrap lifting audits match the selected filters.</p>
                  </div>
                ) : (
                  filteredAudits.map((audit) => (
                    <div key={audit.id} className="audit-showcase-card">
                      <div className="audit-card-top-bar">
                        <div className="audit-card-meta-pills">
                          <span className="audit-id-tag">#IND-{audit.id}</span>
                          <span className="audit-state-tag">
                            <MapPin size={11} className="text-emerald-400" />
                            {audit.state || audit.warehouse_location || "Warehouse Yard"}
                          </span>
                          <span className="audit-date-tag">
                            <Calendar size={11} className="text-slate-400" />
                            {new Date(audit.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </div>

                        <div className="audit-card-actions-quick">
                          <span className={`status-chip ${audit.audit_status?.toLowerCase() || "submitted"}`}>
                            <span className="chip-dot" />
                            {audit.audit_status || "SUBMITTED"}
                          </span>
                          <button
                            type="button"
                            className="btn-card-delete-icon"
                            onClick={() => handleDeleteAudit(audit.id, audit.do_no)}
                            title="Delete Dispatch Record"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      <div className="audit-site-header">
                        <h4 className="audit-site-title" title={audit.warehouse_location || audit.site_name}>
                          {audit.warehouse_location || audit.site_name || "Indus Yard"} • DO: {audit.do_no || audit.site_id || "N/A"}
                        </h4>
                      </div>

                      <div className="audit-auditor-strip" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                          {audit.passport_photo ? (
                            <img
                              src={audit.passport_photo}
                              alt="Passport"
                              title="Click to preview Passport Photo"
                              onClick={() => setPreviewImage({
                                url: audit.passport_photo,
                                title: `Passport Photo — ${audit.auditor_name}`,
                                filename: `Passport_${audit.employee_code || audit.id}.jpg`
                              })}
                              style={{ width: "38px", height: "44px", objectFit: "cover", borderRadius: "8px", border: "1.5px solid #059669", cursor: "pointer", flexShrink: 0 }}
                            />
                          ) : (
                            <div className="auditor-avatar-mini">
                              {audit.auditor_name?.substring(0, 2).toUpperCase() || "IN"}
                            </div>
                          )}
                          <div className="auditor-details-block">
                            <div className="auditor-name-row">
                              <span className="auditor-name-text">{audit.auditor_name}</span>
                              <span className="auditor-code-tag">{audit.employee_code}</span>
                            </div>
                            <div className="auditor-shift-time" style={{ flexWrap: "wrap" }}>
                              <span className="shift-time-item">
                                <Clock size={11} className="text-emerald-400" />
                                <span>In: {new Date(audit.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                              </span>
                              {audit.exit_time && (
                                <span className="shift-time-item">
                                  <span className="time-sep">•</span>
                                  <Clock size={11} className="text-blue-400" />
                                  <span>Out: {new Date(audit.exit_time).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
                                </span>
                              )}
                              {(audit.phone || audit.blood_group || audit.qualification) && (
                                <span className="shift-time-item" style={{ color: "#334155", fontWeight: 600 }}>
                                  <span className="time-sep">•</span>
                                  <span>{[audit.phone, audit.qualification, audit.blood_group].filter(Boolean).join(" • ")}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {audit.passport_photo && (
                          <button
                            type="button"
                            onClick={() => handleDownloadPhoto(
                              audit.passport_photo,
                              `Passport_${audit.auditor_name || "Auditor"}_${audit.employee_code || audit.id}.jpg`
                            )}
                            title="Download Auditor Passport Photo"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "5px 10px",
                              borderRadius: "8px",
                              border: "1px solid #86efac",
                              background: "#f0fdf4",
                              color: "#065f46",
                              fontSize: "11px",
                              fontWeight: 700,
                              cursor: "pointer",
                              whiteSpace: "nowrap"
                            }}
                          >
                            <Download size={12} />
                            <span>Passport</span>
                          </button>
                        )}
                      </div>

                      {/* Scrap Metrics Banner */}
                      <div className="audit-metrics-banner" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "10px", margin: "12px 0", background: "#f0fdf4", padding: "12px 14px", borderRadius: "10px", border: "1px solid #bbf7d0" }}>
                        <div>
                          <span style={{ fontSize: "10px", color: "#64748b", textTransform: "uppercase", fontWeight: 700, display: "block", marginBottom: "2px" }}>Asset / Category</span>
                          <span style={{ fontSize: "12.5px", color: "#0f172a", fontWeight: 700 }} className="truncate block" title={audit.asset_name || audit.scrap_category}>
                            {audit.asset_name || audit.scrap_category || "Scrap"}
                          </span>
                        </div>
                        <div>
                          <span style={{ fontSize: "10px", color: "#64748b", textTransform: "uppercase", fontWeight: 700, display: "block", marginBottom: "2px" }}>Vendor (Buyer)</span>
                          <span style={{ fontSize: "12.5px", color: "#047857", fontWeight: 700 }} className="truncate block" title={audit.vendor_name}>
                            {audit.vendor_name || "N/A"}
                          </span>
                        </div>
                        <div>
                          <span style={{ fontSize: "10px", color: "#64748b", textTransform: "uppercase", fontWeight: 700, display: "block", marginBottom: "2px" }}>Truck / Slip</span>
                          <span style={{ fontSize: "12.5px", color: "#0f172a", fontWeight: 700 }} className="truncate block">
                            {audit.vehicle_number || "N/A"} • #{audit.weighbridge_slip_no || "-"}
                          </span>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <span style={{ fontSize: "10px", color: "#059669", textTransform: "uppercase", display: "block", fontWeight: 800, marginBottom: "2px" }}>Net Tonnage</span>
                          <span style={{ fontSize: "14px", color: "#065f46", fontWeight: 900 }}>
                            {audit.net_weight || 0} MT
                          </span>
                        </div>
                      </div>

                      {/* Dual Selfies Showcase */}
                      <div className="audit-selfies-deck">
                        <div className="selfie-slot-card entry-theme">
                          <div className="selfie-slot-header">
                            <div className="selfie-slot-title">
                              <span className="slot-dot entry-dot" />
                              <span>Arrival Punch</span>
                            </div>
                            {audit.login_selfie && (
                              <button
                                type="button"
                                className="btn-selfie-dl"
                                title="Download Entry Photo"
                                onClick={() => handleDownloadPhoto(audit.login_selfie, `Indus_Entry_${audit.id}.jpg`)}
                              >
                                <Download size={11} />
                                <span>Save</span>
                              </button>
                            )}
                          </div>

                          {audit.login_selfie ? (
                            <div
                              className="selfie-slot-media"
                              onClick={() =>
                                setPreviewImage({
                                  url: audit.login_selfie,
                                  title: `Arrival Punch Selfie - ${audit.auditor_name}`,
                                  gps: audit.login_gps,
                                  time: audit.created_at,
                                  filename: `Indus_Entry_${audit.id}.jpg`
                                })
                              }
                            >
                              <img src={audit.login_selfie} alt="Arrival Punch" />
                              <div className="selfie-hover-overlay">
                                <Eye size={12} />
                                <span>Click to enlarge</span>
                              </div>
                            </div>
                          ) : (
                            <div className="selfie-slot-empty">
                              <Camera size={18} className="text-slate-600 mb-1" />
                              <span>No entry selfie</span>
                            </div>
                          )}

                          <div className="selfie-slot-footer" title={audit.login_gps || "GPS Stamped"}>
                            <MapPin size={11} className="text-emerald-400 shrink-0" />
                            <span className="truncate">{audit.login_gps || "GPS Verified"}</span>
                          </div>
                        </div>

                        <div className="selfie-slot-card exit-theme">
                          <div className="selfie-slot-header">
                            <div className="selfie-slot-title">
                              <span className="slot-dot exit-dot" />
                              <span>Departure / Gate-Out</span>
                            </div>
                            {audit.exit_selfie && (
                              <button
                                type="button"
                                className="btn-selfie-dl"
                                title="Download Exit Photo"
                                onClick={() => handleDownloadPhoto(audit.exit_selfie, `Indus_Exit_${audit.id}.jpg`)}
                              >
                                <Download size={11} />
                                <span>Save</span>
                              </button>
                            )}
                          </div>

                          {audit.exit_selfie ? (
                            <div
                              className="selfie-slot-media"
                              onClick={() =>
                                setPreviewImage({
                                  url: audit.exit_selfie,
                                  title: `Exit Gate-Out Selfie - ${audit.auditor_name}`,
                                  gps: audit.exit_gps,
                                  time: audit.exit_time,
                                  filename: `Indus_Exit_${audit.id}.jpg`
                                })
                              }
                            >
                              <img src={audit.exit_selfie} alt="Exit Gate-Out" />
                              <div className="selfie-hover-overlay">
                                <Eye size={12} />
                                <span>Click to enlarge</span>
                              </div>
                            </div>
                          ) : (
                            <div className="selfie-slot-empty">
                              <Camera size={18} className="text-slate-600 mb-1" />
                              <span>Pending gate-out</span>
                            </div>
                          )}

                          <div className="selfie-slot-footer" title={audit.exit_gps || "GPS Stamped"}>
                            <MapPin size={11} className="text-blue-400 shrink-0" />
                            <span className="truncate">{audit.exit_gps || "Exit GPS Verified"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="audit-card-footer-strip">
                        <button
                          type="button"
                          className="btn-download-audit-sheet"
                          onClick={() => handleExportSingleAuditExcel(audit)}
                        >
                          <FileSpreadsheet size={13} />
                          <span>Microsoft Forms Gate-Pass (.xls)</span>
                          <Download size={12} className="opacity-70 ml-1" />
                        </button>

                        <button
                          type="button"
                          className="btn-review-audit-primary"
                          onClick={() => {
                            setSelectedAudit(audit);
                            setReviewStatus(audit.audit_status === "SUBMITTED" ? "APPROVED" : audit.audit_status);
                            setReviewRemarks(audit.admin_remarks || "");
                          }}
                        >
                          Review & Sign-Off
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 3: MANAGE AUDITORS
          ========================================================= */}
          {activeTab === "auditors" && (
            <div className="admin-auditors-view">
              <div className="admin-view-header-strip">
                <button
                  type="button"
                  className="btn-back-breadcrumb"
                  onClick={() => {
                    setActiveTab("overview");
                    setActiveNav("dashboard");
                  }}
                  title="Return to Dashboard Overview"
                >
                  <ArrowLeft size={16} />
                  <span>Back to Dashboard</span>
                </button>
                <div className="view-header-badge">
                  <Users size={15} />
                  <span>Indus Field Auditors Management ({filteredAuditors.length})</span>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="admin-filter-bar">
                <div className="search-box">
                  <Search size={15} className="text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by Name, Employee Code, or Email..."
                    value={auditorSearch}
                    onChange={(e) => setAuditorSearch(e.target.value)}
                  />
                  {auditorSearch && (
                    <button
                      type="button"
                      className="btn-clear-search"
                      onClick={() => setAuditorSearch("")}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="filter-select-wrapper">
                  <Filter size={13} className="text-slate-400" />
                  <select
                    value={auditorStateFilter}
                    onChange={(e) => setAuditorStateFilter(e.target.value)}
                    className="filter-select"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st === "ALL" ? "All States (National)" : st}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  className="btn-filter-refresh"
                  onClick={() => {
                    setRefreshKey(prev => prev + 1);
                    showToast("success", "Refreshing auditors list...");
                  }}
                  title="Sync Auditors"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                  <span>Sync</span>
                </button>
              </div>

              {/* Auditors Table */}
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Auditor</th>
                      <th>Email & Role</th>
                      <th>Assigned State</th>
                      <th>Assigned Portal</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAuditors.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={{ textAlign: "center", padding: "40px" }}>
                          No Indus auditors found matching the criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredAuditors.map((aud) => {
                        const isApproved = aud.account_status === "approved" || aud.account_status === "active";
                        const isSuspended = aud.account_status === "suspended";

                        return (
                          <tr key={aud.id}>
                            <td>
                              <div className="auditor-identity-cell">
                                <div className="auditor-avatar-table">
                                  {aud.full_name?.substring(0, 2).toUpperCase() || "IN"}
                                </div>
                                <div className="auditor-names-block">
                                  <span className="auditor-name-main">{aud.full_name}</span>
                                  <span className="auditor-code-sub">{aud.employee_code || "AUD-INDUS"}</span>
                                </div>
                              </div>
                            </td>

                            <td>
                              <div className="text-xs">
                                <span className="text-slate-300 block">{aud.email}</span>
                                <span className="text-emerald-400 font-semibold text-[11px]">{aud.role || "Auditor"}</span>
                              </div>
                            </td>

                            <td>
                              <span className="auditor-state-chip">
                                📍 {aud.assigned_state || "Delhi NCR"}
                              </span>
                            </td>

                            <td>
                              <span className="badge-portal-pill" style={{ background: "rgba(16, 185, 129, 0.15)", color: "#34d399", padding: "4px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 700 }}>
                                🗼 {aud.assigned_portal || "INDUS"}
                              </span>
                            </td>

                            <td>
                              <span className={`status-chip ${isApproved ? "approved" : isSuspended ? "suspended" : "pending"}`}>
                                <span className="chip-dot" />
                                {aud.account_status || "active"}
                              </span>
                            </td>

                            <td>
                              <div className="table-actions-cell" style={{ justifyContent: "flex-end" }}>
                                {isApproved ? (
                                  <button
                                    type="button"
                                    className="btn-action-pill suspend"
                                    onClick={() => handleUpdateAuditorStatus(aud.id, "suspended")}
                                    title="Suspend Auditor Access"
                                  >
                                    <X size={12} />
                                    <span>Suspend</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn-action-pill activate"
                                    onClick={() => handleUpdateAuditorStatus(aud.id, "approved")}
                                    title="Activate / Approve Auditor"
                                  >
                                    <Check size={12} />
                                    <span>Activate</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  className="btn-action-icon inspect"
                                  onClick={() => handleGenerateResetCode(aud)}
                                  title="Generate One-Time Password Reset Code"
                                >
                                  <KeyRound size={13} />
                                </button>

                                <button
                                  type="button"
                                  className="btn-action-icon delete"
                                  onClick={() => handleDeleteAuditor(aud.id, aud.full_name)}
                                  title="Delete Auditor"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 4: ATTENDANCE LOGS
          ========================================================= */}
          {activeTab === "attendance" && (
            <div className="admin-attendance-view">
              <div className="admin-view-header-strip" style={{ flexWrap: "wrap", gap: "10px" }}>
                <button
                  type="button"
                  className="btn-back-breadcrumb"
                  onClick={() => {
                    setActiveTab("overview");
                    setActiveNav("dashboard");
                  }}
                  title="Return to Dashboard Overview"
                >
                  <ArrowLeft size={16} />
                  <span>Back to Dashboard</span>
                </button>
                <div className="view-header-badge">
                  <Clock size={15} />
                  <span>Auditor Man-Days & Shift Attendance</span>
                </div>

                <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setAttendanceSubTab("mandays")}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "9px",
                      fontSize: "12.5px",
                      fontWeight: 800,
                      border: attendanceSubTab === "mandays" ? "1.5px solid #059669" : "1px solid #b8dcbe",
                      background: attendanceSubTab === "mandays" ? "#073322" : "#ffffff",
                      color: attendanceSubTab === "mandays" ? "#ffffff" : "#073322",
                      cursor: "pointer"
                    }}
                  >
                    📊 Man-Days Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceSubTab("logs")}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "9px",
                      fontSize: "12.5px",
                      fontWeight: 800,
                      border: attendanceSubTab === "logs" ? "1.5px solid #059669" : "1px solid #b8dcbe",
                      background: attendanceSubTab === "logs" ? "#073322" : "#ffffff",
                      color: attendanceSubTab === "logs" ? "#ffffff" : "#073322",
                      cursor: "pointer"
                    }}
                  >
                    🕒 Raw Punch Logs ({attendanceLogs.length})
                  </button>
                </div>
              </div>

              {attendanceSubTab === "mandays" && (() => {
                const q = manDaysSearch.trim().toLowerCase();
                const filteredManDays = manDaysSummary.filter((m) =>
                  !q ||
                  (m.full_name || "").toLowerCase().includes(q) ||
                  (m.employee_code || "").toLowerCase().includes(q) ||
                  (m.assigned_state || "").toLowerCase().includes(q)
                );

                return (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginBottom: "18px" }}>
                  {/* Search, Month Filter & CSV Export */}
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", background: "#ffffff", border: "1px solid #b8dcbe", borderRadius: "12px", padding: "14px 16px", boxShadow: "0 4px 14px rgba(7, 42, 27, 0.05)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", flex: "1 1 320px" }}>
                      <div className="search-box" style={{ minWidth: "220px", flex: "1 1 220px" }}>
                        <Search size={14} />
                        <input
                          type="text"
                          placeholder="Search auditor by name, code, or state..."
                          value={manDaysSearch}
                          onChange={(e) => setManDaysSearch(e.target.value)}
                        />
                        {manDaysSearch && (
                          <button type="button" className="btn-clear-search" onClick={() => setManDaysSearch("")}>
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      <span style={{ fontSize: "12px", fontWeight: 800, color: "#073322" }}>Month:</span>
                      <button
                        type="button"
                        onClick={() => setManDaysMonth("ALL")}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "8px",
                          fontSize: "12px",
                          fontWeight: 700,
                          border: manDaysMonth === "ALL" ? "1.5px solid #059669" : "1px solid #cbd5e1",
                          background: manDaysMonth === "ALL" ? "#059669" : "#f8fafc",
                          color: manDaysMonth === "ALL" ? "#ffffff" : "#334155",
                          cursor: "pointer"
                        }}
                      >
                        All Time
                      </button>
                      <input
                        type="month"
                        value={manDaysMonth === "ALL" ? "" : manDaysMonth}
                        onChange={(e) => setManDaysMonth(e.target.value || "ALL")}
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #b8dcbe",
                          color: "#0f172a",
                          fontWeight: 700,
                          borderRadius: "8px",
                          padding: "5px 10px",
                          fontSize: "12px"
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const headers = ["Auditor Name", "Employee Code", "State", "Days Attended", "Man-Days", "Full Days", "Half Days", "Total Hours", "Audits Done", "Last Active"];
                        const rows = filteredManDays.map(m => [
                          `"${(m.full_name || "").replace(/"/g, '""')}"`,
                          m.employee_code,
                          `"${(m.assigned_state || "").replace(/"/g, '""')}"`,
                          m.days_attended,
                          m.man_days,
                          m.full_days,
                          m.half_days,
                          m.total_hours,
                          m.total_audits,
                          m.last_active_date || "N/A"
                        ].join(","));
                        const csv = [headers.join(","), ...rows].join("\n");
                        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `Auditor_ManDays_${manDaysMonth}.csv`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 15px",
                        borderRadius: "9px",
                        background: "#073322",
                        color: "#ffffff",
                        fontSize: "12px",
                        fontWeight: 800,
                        border: "none",
                        cursor: "pointer"
                      }}
                    >
                      <Download size={14} />
                      <span>Export Man-Days CSV</span>
                    </button>
                  </div>

                  {/* High-Contrast KPI Cards */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px" }}>
                    <div style={{ background: "#ffffff", border: "1px solid #b8dcbe", borderRadius: "12px", padding: "16px", boxShadow: "0 4px 12px rgba(7, 42, 27, 0.04)" }}>
                      <div style={{ fontSize: "11px", color: "#475569", fontWeight: 800, textTransform: "uppercase" }}>Total Auditors</div>
                      <div style={{ fontSize: "26px", fontWeight: 900, color: "#0f172a", marginTop: "4px" }}>{filteredManDays.length}</div>
                    </div>
                    <div style={{ background: "#f0fdf4", border: "1px solid #86efac", borderRadius: "12px", padding: "16px" }}>
                      <div style={{ fontSize: "11px", color: "#047857", fontWeight: 800, textTransform: "uppercase" }}>Total Days Attended</div>
                      <div style={{ fontSize: "26px", fontWeight: 900, color: "#065f46", marginTop: "4px" }}>
                        {filteredManDays.reduce((s, m) => s + (m.days_attended || 0), 0)}
                      </div>
                    </div>
                    <div style={{ background: "#ecfeff", border: "1px solid #67e8f9", borderRadius: "12px", padding: "16px" }}>
                      <div style={{ fontSize: "11px", color: "#0e7490", fontWeight: 800, textTransform: "uppercase" }}>Total Man-Days</div>
                      <div style={{ fontSize: "26px", fontWeight: 900, color: "#155e75", marginTop: "4px" }}>
                        {filteredManDays.reduce((s, m) => s + (m.man_days || 0), 0).toFixed(1)}
                      </div>
                    </div>
                    <div style={{ background: "#eff6ff", border: "1px solid #93c5fd", borderRadius: "12px", padding: "16px" }}>
                      <div style={{ fontSize: "11px", color: "#1d4ed8", fontWeight: 800, textTransform: "uppercase" }}>Total Field Audits</div>
                      <div style={{ fontSize: "26px", fontWeight: 900, color: "#1e40af", marginTop: "4px" }}>
                        {filteredManDays.reduce((s, m) => s + (m.total_audits || 0), 0)}
                      </div>
                    </div>
                  </div>

                  {/* Man-Days Summary Table */}
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Auditor</th>
                          <th>State</th>
                          <th>Days Attended</th>
                          <th>Man-Days</th>
                          <th>Full / Half</th>
                          <th>Shift Hours</th>
                          <th>Audits Done</th>
                          <th>Last Active</th>
                          <th>Breakdown</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredManDays.length === 0 ? (
                          <tr>
                            <td colSpan="9" style={{ textAlign: "center", padding: "36px", color: "#475569", fontWeight: 600 }}>
                              No auditor attendance or man-day data available for this period.
                            </td>
                          </tr>
                        ) : (
                          filteredManDays.map((m) => (
                            <tr key={m.employee_code}>
                              <td>
                                <div className="auditor-identity-cell">
                                  <div className="auditor-avatar-table">
                                    {m.full_name?.substring(0, 2).toUpperCase() || "AU"}
                                  </div>
                                  <div className="auditor-names-block">
                                    <span className="auditor-name-main">{m.full_name}</span>
                                    <span className="auditor-code-sub">{m.employee_code}</span>
                                  </div>
                                </div>
                              </td>
                              <td><span style={{ fontSize: "12.5px", fontWeight: 600, color: "#334155" }}>{m.assigned_state || "India"}</span></td>
                              <td>
                                <span style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "5px",
                                  padding: "4px 10px",
                                  borderRadius: "8px",
                                  background: "#f0fdf4",
                                  border: "1px solid #bbf7d0",
                                  fontWeight: 900,
                                  fontSize: "13px",
                                  color: "#065f46",
                                  whiteSpace: "nowrap"
                                }}>
                                  {m.days_attended} {m.days_attended === 1 ? "Day" : "Days"}
                                </span>
                              </td>
                              <td>
                                <span style={{
                                  padding: "4px 10px",
                                  borderRadius: "999px",
                                  fontSize: "12px",
                                  fontWeight: 800,
                                  whiteSpace: "nowrap",
                                  background: m.man_days > 0 ? "#d1fae5" : "#f1f5f9",
                                  color: m.man_days > 0 ? "#065f46" : "#475569",
                                  border: m.man_days > 0 ? "1px solid #6ee7b7" : "1px solid #cbd5e1"
                                }}>
                                  {m.man_days.toFixed(1)} Man-Days
                                </span>
                              </td>
                              <td>
                                <span style={{ fontSize: "12.5px", fontWeight: 600, color: "#334155", whiteSpace: "nowrap" }}>
                                  {m.full_days} Full &bull; {m.half_days} Half
                                </span>
                              </td>
                              <td><span style={{ fontSize: "12.5px", fontWeight: 700, fontFamily: "monospace", color: "#0f172a", whiteSpace: "nowrap" }}>{m.total_hours} hrs</span></td>
                              <td><span style={{ fontSize: "13px", fontWeight: 800, color: "#059669" }}>{m.total_audits}</span></td>
                              <td><span style={{ fontSize: "12px", fontWeight: 600, color: "#475569", whiteSpace: "nowrap" }}>{m.last_active_date || "—"}</span></td>
                              <td>
                                <button
                                  type="button"
                                  onClick={() => setSelectedManDayAuditor(m)}
                                  style={{
                                    padding: "6px 12px",
                                    borderRadius: "8px",
                                    background: "#073322",
                                    color: "#ffffff",
                                    border: "none",
                                    fontSize: "11.5px",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    whiteSpace: "nowrap"
                                  }}
                                >
                                  View Dates
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                );
              })()}

              {attendanceSubTab === "logs" && (
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Auditor</th>
                      <th>Punch Type</th>
                      <th>Time</th>
                      <th>Location / GPS Coordinates</th>
                      <th>Biometric Selfie</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceLogs.length === 0 ? (
                      <tr>
                        <td colSpan="6" style={{ textAlign: "center", padding: "40px" }}>
                          No attendance shift records logged yet.
                        </td>
                      </tr>
                    ) : (
                      attendanceLogs.map((log) => (
                        <tr key={log.id}>
                          <td>
                            <div className="auditor-identity-cell">
                              <div className="auditor-avatar-table">
                                {log.auditor_name?.substring(0, 2).toUpperCase() || "AU"}
                              </div>
                              <div className="auditor-names-block">
                                <span className="auditor-name-main">{log.auditor_name}</span>
                                <span className="auditor-code-sub">{log.employee_code}</span>
                              </div>
                            </div>
                          </td>

                          <td>
                            <span className={`status-chip ${log.punch_type === "IN" ? "approved" : "pending"}`}>
                              <span className="chip-dot" />
                              Shift Punch {log.punch_type}
                            </span>
                          </td>

                          <td>
                            <span className="text-xs text-slate-300">
                              {new Date(log.timestamp).toLocaleString("en-IN")}
                            </span>
                          </td>

                          <td>
                            <div className="text-xs">
                              <span className="font-semibold text-slate-200 block truncate max-w-[240px]" title={log.location_name}>
                                📍 {log.location_name || "Verified Live"}
                              </span>
                              {log.gps_lat && (
                                <span className="font-mono text-[10px] text-slate-500">
                                  {Number(log.gps_lat).toFixed(4)}°, {Number(log.gps_lng).toFixed(4)}°
                                </span>
                              )}
                            </div>
                          </td>

                          <td>
                            {log.selfie_data ? (
                              <div
                                className="w-10 h-10 rounded border border-emerald-500/40 overflow-hidden cursor-pointer hover:border-emerald-400"
                                style={{ width: "36px", height: "36px" }}
                                onClick={() =>
                                  setPreviewImage({
                                    url: log.selfie_data,
                                    title: `Attendance Selfie - ${log.auditor_name}`,
                                    gps: log.location_name,
                                    time: log.timestamp,
                                    filename: `Attendance_${log.employee_code}.jpg`
                                  })
                                }
                              >
                                <img src={log.selfie_data} alt="Biometric Selfie" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-500">No Photo</span>
                            )}
                          </td>

                          <td>
                            <span className="status-chip approved">
                              <span className="chip-dot" />
                              {log.verification_status || "VERIFIED"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* =========================================================
          AUDITOR DATE-BY-DATE MAN-DAYS BREAKDOWN MODAL
      ========================================================= */}
      {selectedManDayAuditor && (
        <div
          className="modal-backdrop"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(4, 24, 15, 0.65)",
            backdropFilter: "blur(6px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px"
          }}
          onClick={() => setSelectedManDayAuditor(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "880px",
              background: "#ffffff",
              borderRadius: "16px",
              border: "1px solid #b8dcbe",
              boxShadow: "0 24px 60px rgba(4, 24, 15, 0.28)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column"
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                padding: "18px 22px",
                background: "#073322",
                color: "#ffffff",
                borderBottom: "1px solid #0b4a32"
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 800, color: "#ffffff" }}>
                  {selectedManDayAuditor.full_name} — Attendance &amp; Man-Days
                </h3>
                <span style={{ fontSize: "12px", color: "#a7f3d0", fontWeight: 600, display: "inline-block", marginTop: "3px" }}>
                  {selectedManDayAuditor.employee_code} &bull; {selectedManDayAuditor.days_attended} Days Attended &bull; {selectedManDayAuditor.man_days.toFixed(1)} Man-Days
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedManDayAuditor(null)}
                aria-label="Close modal"
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.22)",
                  background: "rgba(255,255,255,0.1)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  flexShrink: 0
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ maxHeight: "65vh", overflowY: "auto", overflowX: "auto", padding: "18px 22px", background: "#f8fcf9" }}>
              {(!selectedManDayAuditor.daily_breakdown || selectedManDayAuditor.daily_breakdown.length === 0) ? (
                <div style={{ textAlign: "center", padding: "36px 20px", color: "#475569", fontSize: "13.5px", fontWeight: 600 }}>
                  No field attendance or audit dates recorded for this auditor in the selected period.
                </div>
              ) : (
                <div style={{ background: "#ffffff", borderRadius: "12px", border: "1px solid #cce4d2", overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "660px" }}>
                    <thead>
                      <tr style={{ background: "#e2f2e5", borderBottom: "1px solid #cce4d2" }}>
                        <th style={{ padding: "12px 14px", textAlign: "left", fontSize: "11px", fontWeight: 800, color: "#073322", textTransform: "uppercase", whiteSpace: "nowrap" }}>Date</th>
                        <th style={{ padding: "12px 14px", textAlign: "left", fontSize: "11px", fontWeight: 800, color: "#073322", textTransform: "uppercase", whiteSpace: "nowrap" }}>First Punch IN</th>
                        <th style={{ padding: "12px 14px", textAlign: "left", fontSize: "11px", fontWeight: 800, color: "#073322", textTransform: "uppercase", whiteSpace: "nowrap" }}>Last Punch OUT</th>
                        <th style={{ padding: "12px 14px", textAlign: "left", fontSize: "11px", fontWeight: 800, color: "#073322", textTransform: "uppercase", whiteSpace: "nowrap" }}>Hours</th>
                        <th style={{ padding: "12px 14px", textAlign: "left", fontSize: "11px", fontWeight: 800, color: "#073322", textTransform: "uppercase", whiteSpace: "nowrap" }}>Man-Day</th>
                        <th style={{ padding: "12px 14px", textAlign: "left", fontSize: "11px", fontWeight: 800, color: "#073322", textTransform: "uppercase" }}>Location / Site</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedManDayAuditor.daily_breakdown.map((d) => (
                        <tr key={d.date} style={{ borderBottom: "1px solid #eef6f0" }}>
                          <td style={{ padding: "12px 14px", fontWeight: 700, fontSize: "13px", color: "#0f172a", whiteSpace: "nowrap" }}>{d.date}</td>
                          <td style={{ padding: "12px 14px", fontWeight: 700, fontSize: "13px", color: "#059669", whiteSpace: "nowrap" }}>{d.first_in}</td>
                          <td style={{ padding: "12px 14px", fontWeight: 700, fontSize: "13px", color: "#2563eb", whiteSpace: "nowrap" }}>{d.last_out}</td>
                          <td style={{ padding: "12px 14px", fontSize: "13px", fontWeight: 600, color: "#334155", whiteSpace: "nowrap" }}>{d.hours} hrs</td>
                          <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "4px 10px",
                                borderRadius: "999px",
                                fontSize: "11.5px",
                                fontWeight: 800,
                                whiteSpace: "nowrap",
                                background: d.man_day === 1.0 ? "#d1fae5" : "#fef3c7",
                                color: d.man_day === 1.0 ? "#065f46" : "#92400e",
                                border: d.man_day === 1.0 ? "1px solid #6ee7b7" : "1px solid #fcd34d"
                              }}
                            >
                              {d.day_type}
                            </span>
                          </td>
                          <td style={{ padding: "12px 14px", fontSize: "12.5px", fontWeight: 500, color: "#1e293b", lineHeight: 1.4 }}>{d.location}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                padding: "14px 22px",
                background: "#ffffff",
                borderTop: "1px solid #e2efe5"
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedManDayAuditor(null)}
                style={{
                  padding: "9px 20px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#073322",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          REVIEW AUDIT DECISION MODAL (ALIGNED & COMPLETE DETAILS)
      ========================================================= */}
      {selectedAudit && (() => {
        let parsedLots = [];
        let parsedInvoices = [];
        try {
          parsedLots = typeof selectedAudit.equipment_lots === "string"
            ? JSON.parse(selectedAudit.equipment_lots || "[]")
            : Array.isArray(selectedAudit.equipment_lots)
            ? selectedAudit.equipment_lots
            : [];
        } catch { parsedLots = []; }
        try {
          parsedInvoices = typeof selectedAudit.invoices === "string"
            ? JSON.parse(selectedAudit.invoices || "[]")
            : Array.isArray(selectedAudit.invoices)
            ? selectedAudit.invoices
            : [];
        } catch { parsedInvoices = []; }

        return (
        <div
          className="modal-backdrop"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(4, 24, 15, 0.65)",
            backdropFilter: "blur(6px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px"
          }}
          onClick={() => setSelectedAudit(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "880px",
              background: "#ffffff",
              borderRadius: "16px",
              border: "1px solid #b8dcbe",
              boxShadow: "0 24px 60px rgba(4, 24, 15, 0.28)",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column"
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                padding: "16px 22px",
                background: "#073322",
                color: "#ffffff",
                borderBottom: "1px solid #0b4a32"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <Truck size={20} style={{ color: "#34d399", flexShrink: 0 }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: "16.5px", fontWeight: 800, color: "#ffffff" }}>
                    Review &amp; Confirm Dispatch #IND-{selectedAudit.id}
                  </h3>
                  <span style={{ fontSize: "11.5px", color: "#a7f3d0", fontWeight: 600 }}>
                    DO: {selectedAudit.do_no || selectedAudit.site_id || "N/A"} &bull; {selectedAudit.warehouse_location || selectedAudit.site_name || "Indus Yard"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAudit(null)}
                aria-label="Close modal"
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.22)",
                  background: "rgba(255,255,255,0.1)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer"
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ maxHeight: "72vh", overflowY: "auto", padding: "18px 22px", background: "#f8fcf9", display: "flex", flexDirection: "column", gap: "16px" }}>
              {/* 1. Auditor Profile + Passport Photo Download */}
              <div style={{ background: "#ffffff", padding: "16px", borderRadius: "12px", border: "1px solid #cce4d2", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", flex: "1 1 320px" }}>
                  <div style={{ width: "68px", height: "80px", borderRadius: "10px", overflow: "hidden", border: "1.5px solid #86efac", background: "#f0fdf4", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {selectedAudit.passport_photo ? (
                      <img
                        src={selectedAudit.passport_photo}
                        alt="Passport Photo"
                        style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "pointer" }}
                        onClick={() => setPreviewImage({
                          url: selectedAudit.passport_photo,
                          title: `Passport Photo — ${selectedAudit.auditor_name}`,
                          filename: `Passport_${selectedAudit.employee_code || selectedAudit.id}.jpg`
                        })}
                      />
                    ) : (
                      <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b", textAlign: "center", padding: "4px" }}>No Passport Photo</span>
                    )}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "8px 16px", flex: 1, fontSize: "12.5px" }}>
                    <div>
                      <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, textTransform: "uppercase", display: "block" }}>Auditor Name</span>
                      <strong style={{ color: "#0f172a" }}>{selectedAudit.auditor_name || "N/A"}</strong>
                    </div>
                    <div>
                      <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, textTransform: "uppercase", display: "block" }}>Employee Code</span>
                      <strong style={{ color: "#047857", fontFamily: "monospace" }}>{selectedAudit.employee_code || "N/A"}</strong>
                    </div>
                    <div>
                      <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, textTransform: "uppercase", display: "block" }}>Phone Number</span>
                      <strong style={{ color: "#0f172a" }}>{selectedAudit.phone || "Not Provided"}</strong>
                    </div>
                    <div>
                      <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, textTransform: "uppercase", display: "block" }}>Qualification / Blood</span>
                      <strong style={{ color: "#0f172a" }}>{selectedAudit.qualification || "N/A"} &bull; {selectedAudit.blood_group || "N/A"}</strong>
                    </div>
                  </div>
                </div>

                {selectedAudit.passport_photo && (
                  <button
                    type="button"
                    onClick={() => handleDownloadPhoto(
                      selectedAudit.passport_photo,
                      `Passport_${selectedAudit.auditor_name || "Auditor"}_${selectedAudit.employee_code || selectedAudit.id}.jpg`
                    )}
                    style={{
                      padding: "9px 14px",
                      borderRadius: "9px",
                      border: "none",
                      background: "#059669",
                      color: "#ffffff",
                      fontSize: "12px",
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      whiteSpace: "nowrap"
                    }}
                  >
                    <Download size={14} />
                    <span>Download Passport Photo</span>
                  </button>
                )}
              </div>

              {/* 2. Dispatch & DO Details Card */}
              <div style={{ background: "#ffffff", padding: "16px", borderRadius: "12px", border: "1px solid #cce4d2" }}>
                <div style={{ fontSize: "11.5px", fontWeight: 800, color: "#073322", textTransform: "uppercase", letterSpacing: "0.4px", marginBottom: "10px", borderBottom: "1px solid #eef6f0", paddingBottom: "6px" }}>
                  Delivery Order (DO) &amp; Dispatch Details
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", fontSize: "12.5px" }}>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, display: "block" }}>State &amp; Warehouse Yard</span>
                    <strong style={{ color: "#0f172a" }}>{selectedAudit.state || "India"} &bull; {selectedAudit.warehouse_location || selectedAudit.site_name || "N/A"}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, display: "block" }}>DO Number &amp; Date</span>
                    <strong style={{ color: "#047857" }}>{selectedAudit.do_no || selectedAudit.site_id || "N/A"} {selectedAudit.do_date ? `(${selectedAudit.do_date})` : ""}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, display: "block" }}>Total DO Qty / Lifted</span>
                    <strong style={{ color: "#0f172a" }}>{selectedAudit.total_quantity || "-"} / {selectedAudit.qty_lifted || selectedAudit.net_weight || 0} {selectedAudit.uom || "MT"}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, display: "block" }}>Scrap / Asset Category</span>
                    <strong style={{ color: "#0f172a" }}>{selectedAudit.asset_name || selectedAudit.scrap_category || "Scrap"}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, display: "block" }}>Vendor / Buyer</span>
                    <strong style={{ color: "#047857" }}>{selectedAudit.buyer_name || selectedAudit.vendor_name || "N/A"}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, display: "block" }}>Vehicle / Slip No</span>
                    <strong style={{ color: "#0f172a" }}>{selectedAudit.vehicle_number || "N/A"} &bull; #{selectedAudit.weighbridge_slip_no || "-"}</strong>
                  </div>
                  {(selectedAudit.ten_percent_date || selectedAudit.ninety_percent_date) && (
                    <div>
                      <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, display: "block" }}>AL Payment Dates (10% / 90%)</span>
                      <strong style={{ color: "#1d4ed8" }}>
                        {selectedAudit.ten_percent_date || "-"} / {selectedAudit.ninety_percent_date || "-"}
                      </strong>
                    </div>
                  )}
                </div>

                {(selectedAudit.excel_file_data || selectedAudit.al_file_data || selectedAudit.payment_file_data) && (
                  <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    {selectedAudit.excel_file_data && (
                      <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#ecfdf5", border: "1px solid #a7f3d0", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#065f46", fontWeight: 700 }}>
                          <FileText size={15} />
                          <span>Official DO Document: {selectedAudit.excel_file_name || `DO_${selectedAudit.do_no || selectedAudit.id}`}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadPhoto(
                            selectedAudit.excel_file_data,
                            selectedAudit.excel_file_name || `DO_${selectedAudit.do_no || selectedAudit.id}`
                          )}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#059669",
                            color: "#ffffff",
                            fontSize: "11.5px",
                            fontWeight: 800,
                            cursor: "pointer"
                          }}
                        >
                          <Download size={13} />
                          <span>Download DO Document</span>
                        </button>
                      </div>
                    )}

                    {selectedAudit.al_file_data && (
                      <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#eff6ff", border: "1px solid #bfdbfe", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#1e40af", fontWeight: 700 }}>
                          <FileText size={15} />
                          <span>Official AL Document: {selectedAudit.al_file_name || `AL_${selectedAudit.do_no || selectedAudit.id}`}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadPhoto(
                            selectedAudit.al_file_data,
                            selectedAudit.al_file_name || `AL_${selectedAudit.do_no || selectedAudit.id}`
                          )}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#0284c7",
                            color: "#ffffff",
                            fontSize: "11.5px",
                            fontWeight: 800,
                            cursor: "pointer"
                          }}
                        >
                          <Download size={13} />
                          <span>Download AL Document</span>
                        </button>
                      </div>
                    )}

                    {selectedAudit.payment_file_data && (
                      <div style={{ padding: "10px 12px", borderRadius: "10px", background: "#f5f3ff", border: "1px solid #ddd6fe", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "#5b21b6", fontWeight: 700 }}>
                          <FileText size={15} />
                          <span>Payment Receipt (90%): {selectedAudit.payment_file_name || `Receipt_${selectedAudit.do_no || selectedAudit.id}`}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadPhoto(
                            selectedAudit.payment_file_data,
                            selectedAudit.payment_file_name || `Receipt_${selectedAudit.do_no || selectedAudit.id}`
                          )}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: "none",
                            background: "#7c3aed",
                            color: "#ffffff",
                            fontSize: "11.5px",
                            fontWeight: 800,
                            cursor: "pointer"
                          }}
                        >
                          <Download size={13} />
                          <span>Download Receipt</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Equipment Lots & Invoices Filled by Auditor */}
              {(parsedLots.length > 0 || parsedInvoices.length > 0) && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "12px" }}>
                  {parsedLots.length > 0 && (
                    <div style={{ background: "#ffffff", padding: "14px", borderRadius: "12px", border: "1px solid #cce4d2" }}>
                      <div style={{ fontSize: "11.5px", fontWeight: 800, color: "#073322", textTransform: "uppercase", marginBottom: "8px" }}>
                        Equipment / Lots ({parsedLots.length})
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        {parsedLots.map((lot, i) => (
                          <div key={i} style={{ padding: "8px 10px", borderRadius: "8px", background: "#f0fdf4", border: "1px solid #dcfce7", fontSize: "12px", color: "#0f172a" }}>
                            <strong>{lot.equipmentCategory || lot.assetName || lot.category || "Scrap Lot"}</strong> &bull; Lot: {lot.lotNo || "-"} {lot.auctionNo ? `(${lot.auctionNo})` : ""} {lot.auctionDate ? `&bull; Start: ${lot.auctionDate}` : ""} &bull; {lot.rate ? `Rate: ${lot.rate}` : `Qty: ${lot.lotQty || lot.quantity || lot.totalQuantity || "-"}`}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {parsedInvoices.length > 0 && (
                    <div style={{ background: "#ffffff", padding: "14px", borderRadius: "12px", border: "1px solid #cce4d2" }}>
                      <div style={{ fontSize: "11.5px", fontWeight: 800, color: "#073322", textTransform: "uppercase", marginBottom: "8px" }}>
                        Invoices ({parsedInvoices.length})
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        {parsedInvoices.map((inv, i) => (
                          <div key={i} style={{ padding: "8px 10px", borderRadius: "8px", background: "#f8fafc", border: "1px solid #e2e8f0", fontSize: "12px", color: "#0f172a" }}>
                            <strong>#{inv.invoiceNo || "-"}</strong> &bull; {inv.buyerName || "Buyer"} &bull; {inv.qtyLifted || 0} {inv.uom || "MT"} &bull; ₹{Number(inv.invoiceValue || 0).toLocaleString("en-IN")}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. Photos Comparison */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                <div style={{ background: "#ffffff", padding: "12px", borderRadius: "12px", border: "1px solid #cce4d2" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                    <span style={{ fontSize: "11.5px", color: "#047857", fontWeight: 800 }}>Arrival Live Punch</span>
                    {selectedAudit.login_selfie && (
                      <button
                        type="button"
                        onClick={() => handleDownloadPhoto(selectedAudit.login_selfie, `Arrival_${selectedAudit.employee_code}_${selectedAudit.id}.jpg`)}
                        style={{ fontSize: "11px", fontWeight: 700, color: "#059669", background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: "6px", padding: "2px 8px", cursor: "pointer" }}
                      >
                        Save
                      </button>
                    )}
                  </div>
                  {selectedAudit.login_selfie ? (
                    <img src={selectedAudit.login_selfie} alt="Arrival" style={{ width: "100%", height: "145px", objectFit: "cover", borderRadius: "8px", border: "1px solid #86efac" }} />
                  ) : (
                    <div style={{ height: "145px", background: "#f8fafc", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", color: "#64748b", fontSize: "12px" }}>No Entry Photo</div>
                  )}
                </div>

                <div style={{ background: "#ffffff", padding: "12px", borderRadius: "12px", border: "1px solid #cce4d2" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                    <span style={{ fontSize: "11.5px", color: "#1d4ed8", fontWeight: 800 }}>Exit Gate-Out Live Punch</span>
                    {selectedAudit.exit_selfie && (
                      <button
                        type="button"
                        onClick={() => handleDownloadPhoto(selectedAudit.exit_selfie, `Exit_${selectedAudit.employee_code}_${selectedAudit.id}.jpg`)}
                        style={{ fontSize: "11px", fontWeight: 700, color: "#1d4ed8", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "6px", padding: "2px 8px", cursor: "pointer" }}
                      >
                        Save
                      </button>
                    )}
                  </div>
                  {selectedAudit.exit_selfie ? (
                    <img src={selectedAudit.exit_selfie} alt="Exit" style={{ width: "100%", height: "145px", objectFit: "cover", borderRadius: "8px", border: "1px solid #93c5fd" }} />
                  ) : (
                    <div style={{ height: "145px", background: "#f8fafc", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", color: "#64748b", fontSize: "12px" }}>Pending Exit Photo</div>
                  )}
                </div>
              </div>

              {/* 5. Sign-off Decision & Remarks */}
              <div style={{ background: "#ffffff", padding: "16px", borderRadius: "12px", border: "1px solid #cce4d2", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label style={{ fontSize: "12px", fontWeight: 800, color: "#0f172a", display: "block", marginBottom: "8px" }}>Sign-off Decision</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <button
                      type="button"
                      onClick={() => setReviewStatus("APPROVED")}
                      style={{
                        padding: "10px",
                        borderRadius: "10px",
                        border: `2px solid ${reviewStatus === "APPROVED" ? "#059669" : "#cbd5e1"}`,
                        background: reviewStatus === "APPROVED" ? "#d1fae5" : "#f8fafc",
                        color: reviewStatus === "APPROVED" ? "#065f46" : "#475569",
                        fontWeight: 800,
                        fontSize: "12.5px",
                        cursor: "pointer"
                      }}
                    >
                      ✓ APPROVE DISPATCH
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewStatus("REJECTED")}
                      style={{
                        padding: "10px",
                        borderRadius: "10px",
                        border: `2px solid ${reviewStatus === "REJECTED" ? "#dc2626" : "#cbd5e1"}`,
                        background: reviewStatus === "REJECTED" ? "#fee2e2" : "#f8fafc",
                        color: reviewStatus === "REJECTED" ? "#991b1b" : "#475569",
                        fontWeight: 800,
                        fontSize: "12.5px",
                        cursor: "pointer"
                      }}
                    >
                      ✕ REJECT DISPATCH
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "12px", fontWeight: 800, color: "#0f172a", display: "block", marginBottom: "6px" }}>Admin Sign-Off Remarks</label>
                  <textarea
                    rows="3"
                    value={reviewRemarks}
                    onChange={(e) => setReviewRemarks(e.target.value)}
                    placeholder="Enter review notes (e.g., Weighbridge slip and gate-pass verified with physical manifest)..."
                    style={{ width: "100%", background: "#f8fafc", border: "1.5px solid #cbd5e1", borderRadius: "10px", padding: "10px 12px", color: "#0f172a", fontSize: "12.5px", outline: "none" }}
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", padding: "14px 22px", background: "#ffffff", borderTop: "1px solid #e2efe5" }}>
              <button
                type="button"
                onClick={() => setSelectedAudit(null)}
                style={{
                  padding: "9px 18px",
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#334155",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReviewAudit}
                style={{
                  padding: "9px 20px",
                  borderRadius: "10px",
                  border: "none",
                  background: reviewStatus === "APPROVED" ? "#059669" : "#dc2626",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 800,
                  cursor: "pointer"
                }}
              >
                Confirm {reviewStatus}
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* =========================================================
          HIGH-RES IMAGE PREVIEW MODAL
      ========================================================= */}
      {previewImage && (
        <div className="modal-backdrop" onClick={() => setPreviewImage(null)}>
          <div className="modal-container image-preview-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "680px" }}>
            <div className="modal-header">
              <h3>{previewImage.title || "Photo Record"}</h3>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setPreviewImage(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ textAlign: "center", padding: "16px" }}>
              <img
                src={previewImage.url}
                alt="Enlarged Record"
                style={{ maxWidth: "100%", maxHeight: "60vh", borderRadius: "10px", objectFit: "contain", border: "1px solid #1a2c20" }}
              />
              {previewImage.gps && (
                <div style={{ marginTop: "12px", fontSize: "12px", color: "#34d399", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                  <MapPin size={14} />
                  <span>{previewImage.gps}</span>
                </div>
              )}
              {previewImage.time && (
                <div style={{ marginTop: "4px", fontSize: "11px", color: "#94a3b8" }}>
                  Timestamp: {new Date(previewImage.time).toLocaleString("en-IN")}
                </div>
              )}
            </div>
            <div className="modal-footer" style={{ display: "flex", justifyContent: "space-between" }}>
              <button
                type="button"
                className="btn-modal-cancel"
                onClick={() => setPreviewImage(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn-modal-submit"
                onClick={() => handleDownloadPhoto(previewImage.url, previewImage.filename)}
                style={{ background: "#10b981", color: "#040905", fontWeight: 700 }}
              >
                <Download size={14} className="mr-1" />
                <span>Download Photo</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* =========================================================
          LIVE ADMIN POPUP NOTIFICATION FOR COMPLETED AUDITS
      ========================================================= */}
      {(() => {
        const pendingAudits = audits.filter(
          (a) =>
            (a.audit_status || "SUBMITTED").toUpperCase() === "SUBMITTED" &&
            !dismissedPopupIds.includes(a.id)
        );
        if (pendingAudits.length === 0) return null;
        const latestPending = pendingAudits[0];

        return (
          <div
            style={{
              position: "fixed",
              bottom: "22px",
              right: "22px",
              zIndex: 9998,
              width: "min(420px, calc(100vw - 28px))",
              background: "#ffffff",
              border: "2px solid #10b981",
              borderRadius: "16px",
              boxShadow: "0 20px 50px rgba(4, 32, 21, 0.28)",
              overflow: "hidden"
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                padding: "12px 16px",
                background: "linear-gradient(135deg, #062c1e 0%, #0b4430 100%)",
                color: "#ffffff"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span
                  style={{
                    width: "9px",
                    height: "9px",
                    borderRadius: "999px",
                    background: "#34d399",
                    boxShadow: "0 0 8px #34d399"
                  }}
                />
                <span style={{ fontSize: "12.5px", fontWeight: "800", letterSpacing: "0.3px" }}>
                  Audit Completed &bull; Confirmation Required
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {pendingAudits.length > 1 && (
                  <span style={{ fontSize: "10.5px", fontWeight: "800", background: "#10b981", color: "#042014", padding: "2px 8px", borderRadius: "999px" }}>
                    {pendingAudits.length} Pending
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setDismissedPopupIds((prev) => [...prev, latestPending.id])}
                  title="Dismiss notification"
                  style={{
                    background: "rgba(255,255,255,0.12)",
                    border: "none",
                    color: "#ffffff",
                    width: "26px",
                    height: "26px",
                    borderRadius: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer"
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontSize: "13.5px", fontWeight: "800", color: "#0f172a" }}>
                {latestPending.auditor_name}{" "}
                <span style={{ fontSize: "11.5px", fontFamily: "monospace", color: "#047857", background: "#ecfdf5", padding: "2px 7px", borderRadius: "6px" }}>
                  {latestPending.employee_code}
                </span>
              </div>
              <div style={{ fontSize: "12.5px", color: "#334155", lineHeight: 1.45 }}>
                Completed audit <strong>#IND-{latestPending.id}</strong> at{" "}
                <strong>{latestPending.warehouse_location || latestPending.site_name || "Indus Yard"}</strong>
                {" • "}DO: <strong>{latestPending.do_no || "N/A"}</strong> ({latestPending.net_weight || 0} MT).
                Please check &amp; confirm before Gate-Pass is issued.
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "4px" }}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("audits");
                    setReviewStatus("APPROVED");
                    setReviewRemarks(latestPending.admin_remarks || "");
                    setSelectedAudit(latestPending);
                  }}
                  style={{
                    flex: "1 1 130px",
                    padding: "9px 12px",
                    borderRadius: "9px",
                    border: "1px solid #073322",
                    background: "#ffffff",
                    color: "#073322",
                    fontSize: "12px",
                    fontWeight: "800",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px"
                  }}
                >
                  <Eye size={14} />
                  <span>Check Details</span>
                </button>

                <button
                  type="button"
                  disabled={confirmingPopupId === latestPending.id}
                  onClick={() => handleQuickConfirmAudit(latestPending)}
                  style={{
                    flex: "1 1 150px",
                    padding: "9px 12px",
                    borderRadius: "9px",
                    border: "none",
                    background: "#059669",
                    color: "#ffffff",
                    fontSize: "12px",
                    fontWeight: "800",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px"
                  }}
                >
                  <CheckCircle2 size={14} />
                  <span>{confirmingPopupId === latestPending.id ? "Confirming..." : "Confirm & Issue Gate-Pass"}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ONE-TIME PASSWORD RESET CODE MODAL */}
      {resetCodeModal && (
        <div className="modal-backdrop" onClick={() => setResetCodeModal(null)}>
          <div className="admin-modal-card max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <div className="flex items-center gap-2">
                <KeyRound size={16} className="text-emerald-700" />
                <h3 className="font-bold text-slate-900 text-sm">One-Time Password Reset Code</h3>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setResetCodeModal(null)}
                title="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="admin-modal-body" style={{ textAlign: "center" }}>
              <p className="text-xs text-slate-700 mb-2">
                Share this 6-digit code with <strong>{resetCodeModal.full_name}</strong> ({resetCodeModal.email}):
              </p>
              <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "6px", padding: "12px", background: "#ecfdf5", border: "1px solid #10b981", borderRadius: "10px", color: "#065f46", margin: "10px 0" }}>
                {resetCodeModal.code}
              </div>
              <p className="text-xs text-slate-500">
                Valid for {resetCodeModal.expiresInMinutes} minutes (single use). The auditor can enter this under &ldquo;Forgot password?&rdquo; on the login screen.
              </p>
            </div>

            <div className="admin-modal-footer">
              <button
                type="button"
                className="btn-cancel"
                onClick={() => setResetCodeModal(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn-action-glow"
                onClick={() => {
                  navigator.clipboard?.writeText(resetCodeModal.code);
                  showToast("success", "Reset code copied to clipboard");
                }}
              >
                <Copy size={14} />
                <span>Copy Code</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </PodLayout>
  );
}
