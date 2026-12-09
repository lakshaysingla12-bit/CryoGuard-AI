import { configureStore, createSlice } from "@reduxjs/toolkit";

// ── Consignments Slice (Hydrated from json-server) ──
const consignmentsSlice = createSlice({
  name: "consignments",
  initialState: {
    items: [],
    activeId: null,
    kpiFilter: "ALL",
  },
  reducers: {
    setConsignments: (state, action) => {
      state.items = Array.isArray(action.payload) ? action.payload : [];
      if (state.items.length > 0 && !state.items.some((c) => c.id === state.activeId)) {
        const firstActive = state.items.find((c) => c.receiverDisposition === "PENDING");
        state.activeId = (firstActive || state.items[0]).id;
      }
    },
    setActiveId: (state, action) => {
      state.activeId = action.payload;
    },
    setKpiFilter: (state, action) => {
      state.kpiFilter = action.payload;
    },
    admitConsignment: (state, action) => {
      const { id, location, notes, auditedAt } = action.payload;
      const target = state.items.find((c) => c.id === id);
      if (target) {
        target.receiverDisposition = "ADMITTED";
        target.storageLocation = location;
        target.notes = notes;
        target.auditedAt = auditedAt || new Date().toISOString();
      }
    },
    rejectConsignment: (state, action) => {
      const { id, reason, capaCode, quarantineBay, notes, auditedAt } = action.payload;
      const target = state.items.find((c) => c.id === id);
      if (target) {
        target.receiverDisposition = "REJECTED";
        target.quarantineReason = reason;
        target.capaCode = capaCode;
        target.quarantineBay = quarantineBay;
        target.notes = notes;
        target.auditedAt = auditedAt || new Date().toISOString();
      }
    },
    quarantineConsignment: (state, action) => {
      const { id, reason, capaCode, quarantineBay, notes, auditedAt } = action.payload;
      const target = state.items.find((c) => c.id === id);
      if (target) {
        target.receiverDisposition = "QUARANTINED";
        target.quarantineReason = reason;
        target.capaCode = capaCode;
        target.quarantineBay = quarantineBay;
        target.notes = notes;
        target.auditedAt = auditedAt || new Date().toISOString();
      }
    },
    arriveAtGate: (state, action) => {
      const { id } = action.payload;
      const target = state.items.find((c) => c.id === id);
      if (target) {
        target.gateArrived = true;
        target.remainingDistanceKm = 0;
        target.currentSpeedKmh = 0;
        target.etaMinutes = 0;
        target.eta = `At ${target.destinationCity || "Facility"} Gate B — Awaiting Dock Entry`;
        if (target.receiverGps) {
          target.gps = { ...target.receiverGps };
        }
      }
    },
    dockConsignment: (state, action) => {
      const { id, nowTime } = action.payload;
      const target = state.items.find((c) => c.id === id);
      if (target) {
        target.isDocked = true;
        target.gateArrived = true;
        target.tripStatus = "COMPLETED";
        target.status = "Delivered";
        target.displayStatus = "Delivered";
        target.dockLocation =
          target.dockLocation && !target.dockLocation.startsWith("Allocated")
            ? target.dockLocation
            : `${target.destinationCity || "Facility"} Terminal · Bay 01`;
        target.dockArrivalTime = nowTime;
        target.eta = `Docked (${nowTime})`;
        target.remainingDistanceKm = 0;
        target.currentSpeedKmh = 0;
        if (target.receiverGps) {
          target.gps = { ...target.receiverGps };
        }
      }
    },
    addConsignment: (state, action) => {
      state.items.unshift(action.payload);
      state.activeId = action.payload.id;
    },
    appendAuditNote: (state, action) => {
      const { id, noteText } = action.payload;
      const target = state.items.find((c) => c.id === id);
      if (target) {
        target.notes = noteText;
      }
    },
  },
});

let portalUser = null;
try {
  const session = JSON.parse(localStorage.getItem("cryoguard_demo_session") || "null");
  if (String(session?.role || "").toLowerCase() === "auditor") portalUser = session.user;
} catch {
  portalUser = null;
}

const defaultProfile = {
  name: portalUser?.name || "Kabir Anand",
  designation: portalUser?.designation || (portalUser ? `${portalUser.facilityType || "Facility"} Quality Auditor` : "Lead Quality Assurance Auditor"),
  username: portalUser?.email?.split("@")[0] || "kabir_anand",
  accountId: portalUser?.accountId || portalUser?.id || "aud-001",
  userId: portalUser?.id || portalUser?.facilityId || "aud-001",
  facilityId: portalUser?.facilityId || "FAC-PUN-001",
  firmName: portalUser?.facilityName || "Pune Frozen Foods Distribution Hub",
  department: portalUser?.department || "Quality Assurance & Inward Cold-Chain Verification",
  hospitalAddress:
    [portalUser?.location, portalUser?.facilityName].filter(Boolean).join(" · ") ||
    "Plot 42, Hinjawadi Phase II, Pune, Maharashtra 411057",
  contactNo: portalUser?.phone || "+91 98230 45678",
  extension: "Ext. 4021 (Intake Quality Desk)",
  email: portalUser?.email || "pffd@gmail.com",
  licenseNo: portalUser?.facilityId ? `LIC-${portalUser.facilityId}` : "LIC-MH-PUN-001 (FSSAI/GxP Certified)",
  terminalId: portalUser?.facilityId ? `${portalUser.facilityId}-TERM-01` : "FAC-PUN-001-TERM-01",
  avatarDataUrl: portalUser?.avatarDataUrl || "",
};

// ── Profile Slice ──
const profileSlice = createSlice({
  name: "profile",
  initialState: defaultProfile,
  reducers: {
    updateProfile: (state, action) => {
      return { ...state, ...action.payload };
    },
  },
});

// ── Audit Logs Slice ──
const auditLogsSlice = createSlice({
  name: "auditLogs",
  initialState: {
    logs: [
      {
        id: "log-1",
        timestamp: "2026-10-21 08:00:14 IST",
        actor: "CRYOGUARD_GATEWAY",
        type: "info",
        action: "TELEMETRY_INITIALIZED",
        batchId: "SHP-1021",
        details: "Hardware data logger synchronized from live facility database.",
      },
    ],
  },
  reducers: {
    addAuditLog: (state, action) => {
      const { action: act, batchId, details, actor = "Kabir Anand" } = action.payload;
      const now = new Date();
      const timestamp = `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString()} IST`;
      state.logs.unshift({
        id: `log-${Date.now()}`,
        timestamp,
        actor,
        type: act.includes("ADMIT") ? "success" : act.includes("QUARANTINE") || act.includes("REJECT") ? "error" : "info",
        action: act,
        batchId,
        details,
      });
    },
  },
});

// ── Notifications Slice ──
const notificationsSlice = createSlice({
  name: "notifications",
  initialState: {
    items: [
      {
        id: "notif-1",
        type: "info",
        title: "CryoGuard AI System Active",
        message: "Live Inward Cold-Chain Quality Verification synchronized with JSON Server.",
        timestamp: "Just now",
        unread: true,
      },
    ],
  },
  reducers: {
    addNotification: (state, action) => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const item = {
        id: action.payload.id || `notif-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        type: action.payload.type || "info",
        title: action.payload.title || "Notification",
        message: action.payload.message || "",
        timestamp: action.payload.timestamp || timeStr,
        unread: true,
      };
      state.items.unshift(item);
    },
    markAllRead: (state) => {
      state.items.forEach((item) => {
        item.unread = false;
      });
    },
    markRead: (state, action) => {
      const target = state.items.find((item) => item.id === action.payload);
      if (target) {
        target.unread = false;
      }
    },
    removeNotification: (state, action) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
    clearAllNotifications: (state) => {
      state.items = [];
    },
  },
});

export const {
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
} = consignmentsSlice.actions;

export const { updateProfile } = profileSlice.actions;
export const { addAuditLog } = auditLogsSlice.actions;

export const {
  addNotification,
  markAllRead,
  markRead,
  removeNotification,
  clearAllNotifications,
} = notificationsSlice.actions;

export const store = configureStore({
  reducer: {
    consignments: consignmentsSlice.reducer,
    profile: profileSlice.reducer,
    auditLogs: auditLogsSlice.reducer,
    notifications: notificationsSlice.reducer,
  },
});
