import "./App.css";
import { HashRouter, Navigate, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Radar,
  Truck,
  Bell,
  History,
  Inbox,
  Settings as SettingsIcon,
} from "lucide-react";
import Shipments from "./pages/Shipments";
import Worker from "./components/Worker/Worker";
import Monitoring from "./pages/Monitoring";
import { SettingsProvider, useSettings } from "./context/SettingsContext";
import Alerts from "./pages/Alerts";
import Users from "./pages/Users";
import Settings from "./pages/Settings";
import MyProfile from "./pages/MyProfile";
import { WorkerProvider, useWorker } from "./context/WorkerContext";
import { WorkerInboxContext } from "./context/InboxContext";
import WorkerInboxDrawer from "./components/Worker/WorkerInboxDrawer";
import { useMessages } from "../../../src/hooks/useCryoData.js";
import { useCallback, useMemo, useState } from "react";
import CryoChatBot from "../../../src/components/CryoChatBot.jsx";
import { predictThermalBreach } from "../../../src/utils/aiPredictor.js";
import PortalShell from "../../../src/components/PortalShell/PortalShell.jsx";

const WORKER_NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
  { id: "monitoring", label: "Monitoring", icon: Radar, path: "/monitoring" },
  { id: "shipments", label: "My Shipments", icon: Truck, path: "/shipments" },
  { id: "alerts", label: "Alerts", icon: Bell, path: "/alerts", showAlertBadge: true },
  { id: "history", label: "Shipment History", icon: History, path: "/history" },
  { id: "inbox", label: "Inbox", icon: Inbox, showInboxBadge: true, isDrawer: true },
  { id: "settings", label: "Settings", icon: SettingsIcon, path: "/settings" },
];

function WorkerShell({ collapsed, onToggleCollapsed, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { worker, vehicle, openAlertsCount } = useWorker();
  const { settings, updateSetting } = useSettings();
  const theme = settings?.darkMode === false ? "light" : "dark";
  const [inboxOpen, setInboxOpen] = useState(false);
  const [optimisticReadIds, setOptimisticReadIds] = useState(() => new Set());

  const {
    messages,
    loading: messagesLoading,
    error: messagesError,
    reload: reloadMessages,
  } = useMessages({
    workerId: worker?.id,
    enabled: Boolean(worker?.id),
  });

  const unreadCount = useMemo(() => {
    if (!worker?.id) return 0;
    return (Array.isArray(messages) ? messages : []).filter(
      (msg) =>
        msg.type !== "worker_problem_report" &&
        msg.fromUserId !== worker.id &&
        (msg.toUserId === worker.id || msg.workerId === worker.id) &&
        msg.read !== true &&
        !optimisticReadIds.has(msg.id)
    ).length;
  }, [messages, worker?.id, optimisticReadIds]);

  const handleMarkLocalRead = useCallback((id) => {
    setOptimisticReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const inboxContextValue = useMemo(
    () => ({
      inboxOpen,
      unreadCount,
      openInbox: () => setInboxOpen(true),
      closeInbox: () => setInboxOpen(false),
      toggleInbox: () => setInboxOpen((prev) => !prev),
    }),
    [inboxOpen, unreadCount]
  );

  const navItems = WORKER_NAV_ITEMS.map((item) => ({
    ...item,
    active: item.isDrawer
      ? inboxOpen
      : !inboxOpen &&
        (location.pathname === item.path ||
          (item.id === "dashboard" && location.pathname === "/") ||
          (item.id === "history" && location.pathname === "/users")),
    badge: item.showAlertBadge
      ? openAlertsCount
      : item.showInboxBadge
      ? unreadCount
      : 0,
  }));

  const handleSelectNav = (item) => {
    if (item.id === "inbox") {
      setInboxOpen((prev) => !prev);
      return;
    }
    setInboxOpen(false);
    if (item.path) navigate(item.path);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem("cryoguard_demo_session");
      localStorage.removeItem("cryoguard_token");
    } catch {
      // ignore
    }
    window.location.assign("/");
  };

  return (
    <WorkerInboxContext.Provider value={inboxContextValue}>
      <PortalShell
        portalRole="worker"
        theme={theme}
        onToggleTheme={() => updateSetting("darkMode", theme !== "dark")}
        collapsed={collapsed}
        onToggleCollapsed={onToggleCollapsed}
        navItems={navItems}
        onSelectNav={handleSelectNav}
        statusConnected={true}
        statusText="In-cab telemetry active"
        contextLabel="VEHICLE COCKPIT"
        contextTitle={vehicle?.route || worker?.companyName || "In-Cab Driver Portal"}
        contextCode={vehicle?.id || worker?.vehicleId || ""}
        alertCount={openAlertsCount}
        onAlertClick={() => {
          setInboxOpen(false);
          navigate("/alerts");
        }}
        userName={worker?.name || "Driver"}
        userSubtitle={worker?.vehicleId ? `Driver · ${worker.vehicleId}` : "Driver"}
        onProfileClick={() => {
          setInboxOpen(false);
          navigate("/my-profile");
        }}
        onLogout={handleLogout}
      >
        {children}
      </PortalShell>
      <WorkerInboxDrawer
        isOpen={inboxOpen}
        onClose={() => setInboxOpen(false)}
        sidebarCollapsed={collapsed}
        messages={messages}
        loading={messagesLoading}
        error={messagesError}
        reload={reloadMessages}
        optimisticReadIds={optimisticReadIds}
        onMarkLocalRead={handleMarkLocalRead}
      />
    </WorkerInboxContext.Provider>
  );
}

function WorkerChatMount() {
  const { worker, assignments, shipments, vehicle, vehicleTelemetry, alerts } = useWorker();
  const tempMax = vehicle?.maxTemp ?? -18;
  const aiPrediction = predictThermalBreach(vehicleTelemetry, tempMax);

  return (
    <CryoChatBot
      liveContext={{
        portal: "worker",
        worker,
        assignedVehicle: vehicle,
        aiPrediction: {
          vehicleId: vehicle?.id || worker?.vehicleId || "",
          tempMax,
          ...aiPrediction,
        },
        shipments,
        openAlerts: (alerts || []).filter((a) => !a.resolved),
        assignments,
      }}
    />
  );
}

function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem("cryoguard_demo_session") || "null");
  } catch {
    session = null;
  }
  if (String(session?.role || "").toLowerCase() !== "worker") {
    session = {
      role: "worker",
      accountId: "DR-MCPE-001-01",
      user: {
        id: "DR-MCPE-001-01",
        name: "Priya Singh",
        email: "worker@example.com",
        phone: "+91 98765 10000",
        role: "Driver",
        companyId: "MCPE-001",
        companyName: "Mumbai Coastal Protein Exports",
        companyManagerId: "cmgr-001",
        companyManagerName: "Arvind Kapoor",
        sourceName: "Mumbai Frozen Foods Processing Plant",
        location: "Mumbai",
        vehicleId: "TRK-01",
        assignedShipmentId: "SHP-1021",
      },
    };
    try {
      localStorage.setItem("cryoguard_demo_session", JSON.stringify(session));
      localStorage.setItem("cryoguard_token", "demo-token:DR-MCPE-001-01:company:MCPE-001");
    } catch {
      // ignore
    }
  } else if (["DR-129", "DR-001", "wrk-mcpe-001-01"].includes(session.user?.id)) {
    session = {
      ...session,
      accountId: "DR-MCPE-001-01",
      user: { ...session.user, id: "DR-MCPE-001-01", accountId: "DR-MCPE-001-01", role: "Driver" },
    };
    try {
      localStorage.setItem("cryoguard_demo_session", JSON.stringify(session));
      localStorage.setItem("cryoguard_token", `demo-token:DR-MCPE-001-01:company:${session.user.companyId || "MCPE-001"}`);
    } catch {
      // Keep this tab working even when storage is unavailable.
    }
  }

  return (
    <SettingsProvider>
      <WorkerProvider>
        <HashRouter>
          <WorkerShell
            collapsed={sidebarCollapsed}
            onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
          >
            <Routes>
              <Route path="/" element={<Worker />} />
              <Route path="/dashboard" element={<Worker />} />
              <Route path="/monitoring" element={<Monitoring />} />
              <Route path="/shipments" element={<Shipments />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="/history" element={<Users />} />
              <Route path="/users" element={<Navigate to="/history" replace />} />
              <Route path="/inventory" element={<Navigate to="/" replace />} />
              <Route path="/my-profile" element={<MyProfile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <WorkerChatMount />
          </WorkerShell>
        </HashRouter>
      </WorkerProvider>
    </SettingsProvider>
  );
}

export default App;
