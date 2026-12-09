import React, { useState, useCallback, useEffect, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Radio,
  ClipboardList,
  FileCheck2,
  UserRound,
  Settings,
  MessageSquare,
} from "lucide-react";
import PortalShell from "../../../src/components/PortalShell/PortalShell.jsx";
import KPIStrip from "./components/KPIStrip";
import ShipmentMap from "./components/ShipmentMap";
import IntakeLedger from "./components/IntakeLedger";
import InspectionPanel from "./components/InspectionPanel";
import LiveTrackingView from "./components/LiveTrackingView";
import IntakeLedgerView from "./components/IntakeLedgerView";
import GRNReportsView from "./components/GRNReportsView";
import AdmitModal from "./components/AdmitModal";
import QuarantineModal from "./components/QuarantineModal";
import NewConsignmentModal from "./components/NewConsignmentModal";
import GRNPreviewModal from "./components/GRNPreviewModal";
import AuditTrailModal from "./components/AuditTrailModal";
import DriverMessagingModal from "./components/DriverMessagingModal";
import ToastContainer from "./components/ToastContainer";
import ProfileView from "./components/ProfileView";
import SettingsView from "./components/SettingsView";
import CryoChatBot from "../../../src/components/CryoChatBot";
import { predictThermalBreach } from "../../../src/utils/aiPredictor";
import { clearDemoSession } from "../../../src/api/demoAuth.js";
import {
  isShipmentActiveForReceiving,
  normalizeConsignmentFromDb,
} from "../../../src/utils/statusConstants.js";
import {
  fetchCollection,
  patchResource,
  postResource,
  subscribeToDataSync,
} from "../../../src/api/cryoApi.js";
import { useTheme } from "./context/ThemeContext";
import {
  setConsignments,
  setActiveId,
  setKpiFilter,
  admitConsignment,
  rejectConsignment,
  quarantineConsignment,
  arriveAtGate,
  dockConsignment,
  addConsignment,
  appendAuditNote,
  updateProfile,
  addAuditLog,
  addNotification,
} from "./store";
import "./styles/index.css";
import { isAssignmentDocked } from "./utils/decisionSupport";

const VIEW_TO_PATH = {
  dashboard: "/",
  tracking: "/monitoring",
  ledger: "/ledger",
  reports: "/reports",
  profile: "/profile",
  settings: "/settings",
};

function getActiveViewFromPath(pathname) {
  if (pathname.startsWith("/monitoring")) return "tracking";
  if (pathname.startsWith("/ledger")) return "ledger";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/profile")) return "profile";
  if (pathname.startsWith("/settings")) return "settings";
  return "dashboard";
}

export default function App() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  // Redux state
  const consignments = useSelector((state) => state.consignments.items);
  const activeId = useSelector((state) => state.consignments.activeId);
  const kpiFilter = useSelector((state) => state.consignments.kpiFilter);
  const profile = useSelector((state) => state.profile);
  const auditLogs = useSelector((state) => state.auditLogs.logs);

  const facilityId = useMemo(() => {
    try {
      const session = JSON.parse(localStorage.getItem("cryoguard_demo_session") || "null");
      if (String(session?.role || "").toLowerCase() === "auditor" && session.user?.facilityId) {
        return session.user.facilityId;
      }
    } catch {
      // ignore storage failure
    }
    return profile?.facilityId || "FAC-PUN-001";
  }, [profile?.facilityId]);

  // Local UI state
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [admitTarget, setAdmitTarget] = useState(null);
  const [decisionModal, setDecisionModal] = useState(null); // { consignment, mode: "QUARANTINED" | "REJECTED" }
  const [grnTarget, setGrnTarget] = useState(null);
  const [isNewIntakeOpen, setIsNewIntakeOpen] = useState(false);
  const [isAuditTrailOpen, setIsAuditTrailOpen] = useState(false);
  const [messagingContext, setMessagingContext] = useState(null); // { driverId, shipmentId }
  const [isSignedOut, setIsSignedOut] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState("");
  const [toasts, setToasts] = useState([]);

  const activeView = getActiveViewFromPath(location.pathname);

  const addToast = useCallback(
    (toast) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
      dispatch(addNotification({ ...toast, id }));
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    [dispatch]
  );

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logAudit = useCallback(
    (action, batchId, details, actor) => {
      const actorName = actor || profile?.name || "Kabir Anand";
      dispatch(addAuditLog({ action, batchId, details, actor: actorName }));
    },
    [dispatch, profile?.name]
  );

  const loadFacilityConsignments = useCallback(
    async (signal) => {
      try {
        const [
          rawShipments,
          rawVehicles,
          rawUsers,
          rawFacilities,
          rawReadings,
          rawAlerts,
          rawReports,
        ] = await Promise.all([
          fetchCollection("shipments", { facilityId }, { signal }),
          fetchCollection("vehicles", {}, { signal }),
          fetchCollection("users", {}, { signal }),
          fetchCollection("facilities", {}, { signal }),
          fetchCollection("temperatureReadings", {}, { signal }),
          fetchCollection("alerts", { facilityId }, { signal }),
          fetchCollection("reports", { facilityId }, { signal }),
        ]);

        const vehiclesById = new Map((rawVehicles || []).map((v) => [v.id, v]));
        const usersById = new Map((rawUsers || []).map((u) => [u.id, u]));
        const facilitiesById = new Map((rawFacilities || []).map((f) => [f.id, f]));

        const readingsByVehicle = new Map();
        (rawReadings || []).forEach((r) => {
          if (!r.vehicleId) return;
          if (!readingsByVehicle.has(r.vehicleId)) readingsByVehicle.set(r.vehicleId, []);
          readingsByVehicle.get(r.vehicleId).push(r);
        });
        readingsByVehicle.forEach((arr) =>
          arr.sort((a, b) => new Date(a.timestamp || 0) - new Date(b.timestamp || 0))
        );

        const alertsByShipment = new Map();
        (rawAlerts || []).forEach((a) => {
          if (!a.shipmentId) return;
          if (!alertsByShipment.has(a.shipmentId)) alertsByShipment.set(a.shipmentId, []);
          alertsByShipment.get(a.shipmentId).push(a);
        });

        const reportsByShipment = new Map();
        (rawReports || []).forEach((r) => {
          if (r.shipmentId) reportsByShipment.set(r.shipmentId, r);
        });

        // Strict facility isolation
        const facilityShipments = (Array.isArray(rawShipments) ? rawShipments : [])
          .filter((s) => (s.facilityId || s.destinationFacilityId) === facilityId)
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

        const normalized = facilityShipments.map((s) =>
          normalizeConsignmentFromDb(s, {
            vehiclesById,
            usersById,
            facilitiesById,
            readingsByVehicle,
            alertsByShipment,
            reportsByShipment,
          })
        );

        dispatch(setConsignments(normalized));
        setDataError("");
      } catch (err) {
        if (err.name !== "AbortError") {
          setDataError(err.message || "Could not synchronize facility shipments from JSON Server.");
        }
      } finally {
        setLoadingData(false);
      }
    },
    [dispatch, facilityId]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadFacilityConsignments(controller.signal);

    const timer = window.setInterval(() => loadFacilityConsignments(), 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") loadFacilityConsignments();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const unsubscribe = subscribeToDataSync(() => loadFacilityConsignments());

    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      unsubscribe();
    };
  }, [loadFacilityConsignments]);

  // Keyboard shortcut '/' for search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        const searchInput = document.querySelector(".topbar__search-box input");
        if (searchInput) searchInput.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleNavigate = useCallback(
    (viewId) => {
      navigate(VIEW_TO_PATH[viewId] || "/");
    },
    [navigate]
  );

  const handleSelect = useCallback(
    (id) => {
      dispatch(setActiveId(id));
    },
    [dispatch]
  );

  const handleConfirmAdmit = async (id, storageLocation, notes, decisionMeta = {}) => {
    const target = consignments.find((c) => c.id === id);
    if (!target) throw new Error("Shipment not found.");
    if ((target.facilityId || "") !== facilityId) {
      throw new Error("Unauthorized: Shipment belongs to another facility.");
    }
    if (target.receiverDisposition !== "PENDING") {
      throw new Error(`Decision already locked (${target.receiverDisposition}).`);
    }
    const currentRows = await fetchCollection("shipments", { facilityId });
    const currentAssignment = (Array.isArray(currentRows) ? currentRows : []).find((row) => String(row.id) === String(id));
    if (!currentAssignment) throw new Error("Shipment no longer belongs to this facility.");
    if ((currentAssignment.facilityId || currentAssignment.destinationFacilityId || "") !== facilityId) throw new Error("Unauthorized: Shipment belongs to another facility.");
    if ((currentAssignment.receiverDisposition || "PENDING") !== "PENDING") {
      throw new Error(`Decision already locked (${currentAssignment.receiverDisposition}).`);
    }
    if (!isAssignmentDocked(currentAssignment)) throw new Error("Assignment must be docked before admission.");

    const auditedAt = new Date().toISOString();
    const auditorName = profile?.name || "Kabir Anand";

    // 1. Persist shipment receiving disposition in JSON Server
    await patchResource(
      "shipments",
      id,
      {
        receiverDisposition: "ADMITTED",
        storageLocation,
        auditNotes: notes,
        auditedAt,
        auditorId: profile?.userId || facilityId,
        auditorName,
        aiDecisionSuggestion: decisionMeta.decisionSuggestion,
        decisionOverrideReason: decisionMeta.overrideReason || "",
      },
      "shipments"
    );

    // 2. Persist compliance report record in JSON Server
    await postResource(
      "reports",
      {
        id: `RPT-${Date.now()}`,
        title: `${target.category || target.drugName} receiving audit`,
        shipmentId: target.id,
        date: auditedAt.slice(0, 10),
        auditedAt,
        auditor: auditorName,
        auditorId: profile?.userId || facilityId,
        status: "Passed",
        compliance: target.transitExcursionCount === 0 ? 100 : 88,
        facilityId,
        facilityName: target.facilityName || profile?.firmName || "",
        companyId: target.companyId || "",
        companyName: target.companyName || "",
        originCity: target.originCity || "",
        temperatureAtDelivery: target.currentTemp,
        temperatureUnit: "°C",
        temperatureWithinRange:
          target.currentTemp >= target.targetTempBand.min &&
          target.currentTemp <= target.targetTempBand.max,
        qualityCondition: "Good",
        packagingCondition: "Intact",
        auditNotes: notes,
        aiDecisionSuggestion: decisionMeta.decisionSuggestion,
        decisionOverrideReason: decisionMeta.overrideReason || "",
      },
      "reports"
    );

    // 3. Update Redux & notify after API confirms
    dispatch(admitConsignment({ id, location: storageLocation, notes, auditedAt }));
    logAudit("BATCH_ACCEPTED_ADMITTED", id, `Accepted and admitted to ${storageLocation}.`);
    addToast({
      type: "success",
      title: "Consignment Admitted",
      message: `${id} cleared and released to ${storageLocation}.`,
    });
  };

  const handleConfirmRejectOrQuarantine = async (
    id,
    reason,
    capaCode,
    quarantineBay,
    notes,
    _notifyQA,
    mode = "QUARANTINED",
    decisionMeta = {}
  ) => {
    const target = consignments.find((c) => c.id === id);
    if (!target) throw new Error("Shipment not found.");
    if ((target.facilityId || "") !== facilityId) {
      throw new Error("Unauthorized: Shipment belongs to another facility.");
    }
    if (target.receiverDisposition !== "PENDING") {
      throw new Error(`Decision already locked (${target.receiverDisposition}).`);
    }
    const currentRows = await fetchCollection("shipments", { facilityId });
    const currentAssignment = (Array.isArray(currentRows) ? currentRows : []).find((row) => String(row.id) === String(id));
    if (!currentAssignment) throw new Error("Shipment no longer belongs to this facility.");
    if ((currentAssignment.facilityId || currentAssignment.destinationFacilityId || "") !== facilityId) throw new Error("Unauthorized: Shipment belongs to another facility.");
    if ((currentAssignment.receiverDisposition || "PENDING") !== "PENDING") {
      throw new Error(`Decision already locked (${currentAssignment.receiverDisposition}).`);
    }
    if (!isAssignmentDocked(currentAssignment)) throw new Error("Assignment must be docked before recording a disposition.");

    const disposition = mode === "REJECTED" ? "REJECTED" : "QUARANTINED";
    const auditedAt = new Date().toISOString();
    const auditorName = profile?.name || "Kabir Anand";

    await patchResource(
      "shipments",
      id,
      {
        receiverDisposition: disposition,
        quarantineReason: reason,
        capaCode,
        quarantineBay,
        auditNotes: notes,
        auditedAt,
        auditorId: profile?.userId || facilityId,
        auditorName,
        aiDecisionSuggestion: decisionMeta.decisionSuggestion,
        decisionOverrideReason: decisionMeta.overrideReason || "",
      },
      "shipments"
    );

    await postResource(
      "reports",
      {
        id: `RPT-${Date.now()}`,
        title: `${target.category || target.drugName} ${disposition.toLowerCase()} audit`,
        shipmentId: target.id,
        date: auditedAt.slice(0, 10),
        auditedAt,
        auditor: auditorName,
        auditorId: profile?.userId || facilityId,
        status: disposition === "REJECTED" ? "Rejected" : "Needs review",
        compliance: 60,
        facilityId,
        facilityName: target.facilityName || profile?.firmName || "",
        companyId: target.companyId || "",
        companyName: target.companyName || "",
        originCity: target.originCity || "",
        temperatureAtDelivery: target.currentTemp,
        temperatureUnit: "°C",
        temperatureWithinRange:
          target.currentTemp >= target.targetTempBand.min &&
          target.currentTemp <= target.targetTempBand.max,
        qualityCondition: disposition === "REJECTED" ? "Rejected" : "Quarantined",
        packagingCondition: "Non-conformance flagged",
        auditNotes: `${capaCode}: ${reason}. ${notes}`,
        aiDecisionSuggestion: decisionMeta.decisionSuggestion,
        decisionOverrideReason: decisionMeta.overrideReason || "",
      },
      "reports"
    );

    if (disposition === "REJECTED") {
      dispatch(rejectConsignment({ id, reason, capaCode, quarantineBay, notes, auditedAt }));
      logAudit("BATCH_REJECTED", id, `Rejected under ${capaCode} (${quarantineBay}). Reason: ${reason}`);
      addToast({
        type: "error",
        title: "Batch Rejected",
        message: `${id} rejected under deviation ${capaCode}.`,
      });
    } else {
      dispatch(quarantineConsignment({ id, reason, capaCode, quarantineBay, notes, auditedAt }));
      logAudit("BATCH_REJECTED_QUARANTINED", id, `Quarantined under ${capaCode} (${quarantineBay}). Reason: ${reason}`);
      addToast({
        type: "error",
        title: "Batch Quarantined",
        message: `${id} segregated under CAPA ${capaCode}.`,
      });
    }
  };

  const handleArriveAtGate = useCallback(
    async (id) => {
      const target = consignments.find((c) => c.id === id);
      if (!target) return;
      const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      try {
        await patchResource(
          "shipments",
          id,
          {
            gateArrived: true,
            progress: 98,
            gps: target.receiverGps || target.gps,
          },
          "shipments"
        );
        dispatch(arriveAtGate({ id }));
        logAudit("GEOFENCE_GATE_ARRIVAL", id, `Vehicle reached facility gate at ${nowTime}.`);
        addToast({
          type: "info",
          title: "Vehicle Arrived at Facility Gate",
          message: `${target.vehicleId || id} reached Gate B and is ready to dock.`,
        });
      } catch (err) {
        addToast({
          type: "error",
          title: "Gate Arrival Update Failed",
          message: err.message || "Could not update gate arrival.",
        });
      }
    },
    [consignments, dispatch, logAudit, addToast]
  );

  const handleDockCargo = useCallback(
    async (id) => {
      const target = consignments.find((c) => c.id === id);
      if (!target) return;
      const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const deliveredAt = new Date().toISOString();
      const dockLocation =
        target.dockLocation && !target.dockLocation.startsWith("Allocated")
          ? target.dockLocation
          : `${target.destinationCity || "Facility"} Terminal · Bay 01`;

      try {
        await patchResource(
          "shipments",
          id,
          {
            isDocked: true,
            gateArrived: true,
            tripStatus: "COMPLETED",
            status: "Delivered",
            displayStatus: "Delivered",
            deliveredAt,
            deliveryDate: deliveredAt.slice(0, 10),
            dockArrivalTime: nowTime,
            dockLocation,
            progress: 100,
            gps: target.receiverGps || target.gps,
          },
          "shipments"
        );

        if (target.vehicleId && target.vehicleId !== "—") {
          await patchResource(
            "vehicles",
            target.vehicleId,
            {
              status: "Idle",
              progress: 100,
              shipmentId: "",
            },
            "vehicles"
          ).catch(() => {});
        }

        dispatch(dockConsignment({ id, nowTime }));
        logAudit("TRANSPORT_DOCKED", id, `Vehicle docked at receiving bay (${nowTime}).`);
        addToast({
          type: "success",
          title: "Cargo Docked at Facility",
          message: `${target.vehicleId || id} docked at bay and marked Delivered.`,
        });
      } catch (err) {
        addToast({
          type: "error",
          title: "Docking Update Failed",
          message: err.message || "Could not update docking status.",
        });
      }
    },
    [consignments, dispatch, logAudit, addToast]
  );

  const handleAddConsignment = async (newBatch) => {
    try {
      const created = await postResource("shipments", {
        ...newBatch,
        facilityId,
        destinationFacilityId: facilityId,
        cargo: newBatch.drugName,
        minTemp: newBatch.targetTempBand?.min ?? 2,
        maxTemp: newBatch.targetTempBand?.max ?? 8,
        status: newBatch.isDocked ? "Delivered" : "In Transit",
        displayStatus: newBatch.isDocked ? "Delivered" : "In Transit",
      });
      dispatch(addConsignment({ ...newBatch, id: created?.id || newBatch.id, facilityId }));
      logAudit("NEW_CONSIGNMENT_INTAKE", newBatch.id, `Transport registered: ${newBatch.drugName}`);
      addToast({
        type: "success",
        title: "Consignment Registered",
        message: `${newBatch.id} added to receiving queue.`,
      });
    } catch (err) {
      addToast({
        type: "error",
        title: "Registration Failed",
        message: err.message || "Could not register consignment.",
      });
    }
  };

  const handleAddAuditNote = async (id, noteText) => {
    try {
      await patchResource("shipments", id, { auditNotes: noteText }, "shipments");
      dispatch(appendAuditNote({ id, noteText }));
      logAudit("AUDITOR_NOTE_APPENDED", id, noteText);
      addToast({
        type: "success",
        title: "Audit Note Saved",
        message: "Observation permanently recorded in database.",
      });
    } catch (err) {
      addToast({
        type: "error",
        title: "Could Not Save Note",
        message: err.message || "API request failed.",
      });
    }
  };

  const handleUpdateProfile = async (updatedProfile) => {
    const accountId = authSession?.user?.id;
    if (!accountId) throw new Error("Your auditor session has expired. Sign in again to update your profile.");
    const [users, managers] = await Promise.all([
      fetchCollection("users"),
      fetchCollection("companyManagers"),
    ]);
    const existing = (Array.isArray(users) ? users : []).find((user) => String(user.id) === String(accountId));
    if (!existing) throw new Error("The auditor account record could not be found.");
    const duplicate = [...(Array.isArray(users) ? users : []), ...(Array.isArray(managers) ? managers : [])].some((user) =>
      String(user.id) !== String(accountId) && String(user.email || "").toLowerCase() === updatedProfile.email.toLowerCase()
    );
    if (duplicate) throw new Error("That email address is already used by another account.");
    const changes = {
      name: updatedProfile.name,
      email: updatedProfile.email,
      phone: updatedProfile.contactNo,
      designation: updatedProfile.designation,
      department: updatedProfile.department,
      avatarDataUrl: updatedProfile.avatarDataUrl || "",
    };
    await patchResource("users", accountId, changes, "users");
    const nextUser = { ...authSession.user, ...changes };
    try {
      const nextSession = { ...authSession, user: nextUser, accountId };
      localStorage.setItem("cryoguard_demo_session", JSON.stringify(nextSession));
      localStorage.setItem("cryoguard_token", `demo-token:${accountId}:facility:${nextUser.facilityId || facilityId}`);
      const registered = JSON.parse(localStorage.getItem("cryoguard_registered_accounts") || "[]");
      localStorage.setItem("cryoguard_registered_accounts", JSON.stringify(registered.map((user) => String(user.id) === String(accountId) ? { ...user, ...nextUser } : user)));
    } catch { /* the user record remains persisted in the shared API */ }
    dispatch(updateProfile({ ...updatedProfile, userId: accountId }));
  };

  const handleLogout = () => {
    try {
      clearDemoSession();
    } catch { /* storage may be unavailable */ }
    setIsSignedOut(true);
  };

  // Dashboard Live Telemetry shows ONLY active/pending receiving assignments (A1)
  const activeLiveConsignments = useMemo(
    () => consignments.filter((c) => isShipmentActiveForReceiving(c)),
    [consignments]
  );

  const activeDashboardConsignment =
    activeLiveConsignments.find((c) => c.id === activeId) ||
    activeLiveConsignments[0] ||
    null;

  const activeMonitoringConsignment =
    consignments.find((c) => c.id === activeId) ||
    consignments[0] ||
    null;

  if (isSignedOut) {
    return (
      <div className="signed-out-screen">
        <div className="signed-out-card">
          <div className="signed-out-card__mark">CG</div>
          <h1>Session ended</h1>
          <p>You have been logged out of the Cold Chain Portal.</p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "16px" }}>
            <button type="button" onClick={() => setIsSignedOut(false)}>
              Return to portal
            </button>
            <a
              href="/"
              style={{
                padding: "8px 16px",
                borderRadius: "6px",
                background: "#22c8ef",
                color: "#0b101b",
                fontWeight: 600,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Back to CryoGuard sign-in
            </a>
          </div>
        </div>
      </div>
    );
  }

  const [auditorSearch, setAuditorSearch] = useState("");
  const unreadNotifs = useSelector((state) => (state.notifications?.items || []).filter((n) => n.unread).length);

  const auditorNavItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, active: activeView === "dashboard" },
    { id: "tracking", label: "Live Monitoring", icon: Radio, active: activeView === "tracking" },
    { id: "ledger", label: "Intake Ledger", icon: ClipboardList, active: activeView === "ledger" },
    { id: "reports", label: "GRN Reports", icon: FileCheck2, active: activeView === "reports" },
    { id: "profile", label: "Auditor Profile", icon: UserRound, active: activeView === "profile" },
    { id: "settings", label: "Settings", icon: Settings, active: activeView === "settings" },
  ];

  return (
    <>
      <ToastContainer toasts={toasts} onDismiss={removeToast} />
      <PortalShell
        portalRole="auditor"
        theme={theme}
        onToggleTheme={toggleTheme}
        collapsed={isSidebarCollapsed}
        onToggleCollapsed={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
        navItems={auditorNavItems}
        onSelectNav={(item) => handleNavigate(item.id)}
        extraSidebarAction={
          <button
            type="button"
            className="cg-nav-item"
            onClick={() =>
              setMessagingContext({
                driverId: activeMonitoringConsignment?.workerId || "",
                shipmentId: activeMonitoringConsignment?.id || "",
              })
            }
            title={isSidebarCollapsed ? "Driver Messages" : undefined}
          >
            <MessageSquare size={17} />
            {!isSidebarCollapsed && <span className="cg-nav-label">Driver Messages</span>}
          </button>
        }
        statusConnected={!dataError}
        statusText={dataError ? "Sync warning" : "QA Ledger connected"}
        contextLabel="FACILITY AUDITOR"
        contextTitle={profile?.firmName || facilityId}
        contextCode={facilityId}
        alertCount={unreadNotifs}
        onAlertClick={() => handleNavigate("tracking")}
        userName={profile?.name || "Auditor"}
        userSubtitle={profile?.designation || "Receiving Quality Auditor"}
        onProfileClick={() => handleNavigate("profile")}
        onLogout={() => {
          localStorage.removeItem("cryoguard_demo_session");
          localStorage.removeItem("cryoguard_token");
          setIsSignedOut(true);
        }}
        searchPlaceholder="Search batch, vehicle, driver..."
        searchValue={auditorSearch}
        onSearchChange={(q) => {
          setAuditorSearch(q);
          if (q) {
            const match = consignments.find(
              (c) =>
                c.id.toLowerCase().includes(q.toLowerCase()) ||
                c.drugName.toLowerCase().includes(q.toLowerCase()) ||
                c.vehicleId.toLowerCase().includes(q.toLowerCase()) ||
                c.carrierDriver.toLowerCase().includes(q.toLowerCase())
            );
            if (match) dispatch(setActiveId(match.id));
          }
        }}
      >
        <div className="main-content__body">
          {dataError && (
            <div className="alert alert-danger mb-3" role="alert">
              {dataError}
            </div>
          )}

          <Routes>
            <Route
              path="/"
              element={
                <>
                  <div className="dashboard-page-header">
                    <h1>Dashboard</h1>
                    <p>
                      Live overview of active cold-chain receiving operations ·{" "}
                      {profile?.firmName || facilityId}
                    </p>
                  </div>

                  <KPIStrip
                    consignments={consignments}
                    activeFilter={kpiFilter}
                    onFilterChange={(filter) => dispatch(setKpiFilter(filter))}
                    onNavigateMonitoringFilter={(filterKey) =>
                      navigate(`/monitoring?filter=${encodeURIComponent(filterKey)}`)
                    }
                  />

                  <div className="content-grid">
                    <div className="content-grid__map">
                      <ShipmentMap
                        consignments={activeLiveConsignments}
                        activeId={activeDashboardConsignment?.id}
                        onSelect={handleSelect}
                        theme={theme}
                      />
                    </div>
                    <div className="content-grid__ledger">
                      <IntakeLedger
                        consignments={consignments}
                        activeId={activeDashboardConsignment?.id}
                        onSelect={handleSelect}
                        filterType={kpiFilter}
                      />
                    </div>
                  </div>

                  {loadingData && consignments.length === 0 ? (
                    <div className="empty-state">Loading live facility telemetry…</div>
                  ) : (
                    <InspectionPanel
                      consignment={activeDashboardConsignment}
                      onOpenAdmit={(c) => setAdmitTarget(c)}
                      onOpenReject={(c) => setDecisionModal({ consignment: c, mode: "REJECTED" })}
                      onOpenQuarantine={(c) =>
                        setDecisionModal({ consignment: c, mode: "QUARANTINED" })
                      }
                      onPreviewGRN={(c) => setGrnTarget(c)}
                      onAddAuditNote={handleAddAuditNote}
                      onToast={addToast}
                    />
                  )}
                </>
              }
            />

            <Route
              path="/monitoring"
              element={
                <LiveTrackingView
                  consignments={consignments}
                  activeId={activeId}
                  onSelect={handleSelect}
                  onDockCargo={handleDockCargo}
                  onArriveAtGate={handleArriveAtGate}
                  onNavigate={handleNavigate}
                  onOpenAdmit={(c) => setAdmitTarget(c)}
                  onOpenReject={(c) => setDecisionModal({ consignment: c, mode: "REJECTED" })}
                  onOpenQuarantine={(c) =>
                    setDecisionModal({ consignment: c, mode: "QUARANTINED" })
                  }
                  onContactDriver={(c) =>
                    setMessagingContext({
                      driverId: c.workerId || "",
                      shipmentId: c.id || "",
                    })
                  }
                  theme={theme}
                />
              }
            />

            <Route
              path="/ledger"
              element={
                <IntakeLedgerView
                  consignments={consignments}
                  activeId={activeId}
                  onSelect={handleSelect}
                  onOpenAdmit={(c) => setAdmitTarget(c)}
                  onOpenQuarantine={(c) =>
                    setDecisionModal({ consignment: c, mode: "QUARANTINED" })
                  }
                  onToast={addToast}
                />
              }
            />

            <Route
              path="/reports"
              element={
                <GRNReportsView
                  consignments={consignments}
                  onPreviewGRN={(c) => setGrnTarget(c)}
                  onToast={addToast}
                />
              }
            />

            <Route
              path="/profile"
              element={
                <ProfileView
                  profile={profile}
                  onUpdateProfile={handleUpdateProfile}
                  onToast={addToast}
                  onAddAuditLog={logAudit}
                />
              }
            />

            <Route
              path="/settings"
              element={
                <SettingsView
                  theme={theme}
                  onToggleTheme={toggleTheme}
                  onLogout={() => {
                    localStorage.removeItem("cryoguard_demo_session");
                    localStorage.removeItem("cryoguard_token");
                    setIsSignedOut(true);
                  }}
                />
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </PortalShell>

      {/* ── MODALS ── */}
      {admitTarget && (
        <AdmitModal
          consignment={admitTarget}
          onClose={() => setAdmitTarget(null)}
          onConfirm={handleConfirmAdmit}
        />
      )}

      {decisionModal && (
        <QuarantineModal
          consignment={decisionModal.consignment}
          mode={decisionModal.mode}
          onClose={() => setDecisionModal(null)}
          onConfirm={handleConfirmRejectOrQuarantine}
        />
      )}

      {isNewIntakeOpen && (
        <NewConsignmentModal
          onClose={() => setIsNewIntakeOpen(false)}
          onAdd={handleAddConsignment}
        />
      )}

      {grnTarget && (
        <GRNPreviewModal
          consignment={grnTarget}
          onClose={() => setGrnTarget(null)}
          onToast={addToast}
        />
      )}

      {isAuditTrailOpen && (
        <AuditTrailModal
          auditLogs={auditLogs}
          onClose={() => setIsAuditTrailOpen(false)}
          onToast={addToast}
        />
      )}

      {messagingContext && (
        <DriverMessagingModal
          consignments={consignments}
          initialDriverId={messagingContext.driverId}
          initialShipmentId={messagingContext.shipmentId}
          profile={profile}
          onClose={() => setMessagingContext(null)}
          onToast={addToast}
        />
      )}

      <CryoChatBot
        liveContext={{
          portal: "auditor",
          facilityId,
          activeView,
          selectedTrip: activeDashboardConsignment || activeMonitoringConsignment,
          aiPredictions: consignments.map((c) => ({
            batchId: c.id,
            vehicleId: c.vehicleId,
            cargo: c.drugName,
            currentTemp: c.currentTemp,
            tempMax: c.targetTempBand?.max,
            disposition: c.receiverDisposition,
            ...predictThermalBreach(c.timeSeriesData, c.targetTempBand?.max),
          })),
          trips: consignments,
        }}
      />
    </>
  );
}
