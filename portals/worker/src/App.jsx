import "./App.css";
import { HashRouter, Navigate, Routes, Route } from "react-router-dom";
import Shipments from "./pages/Shipments";
import Sidebar from "./components/Sidebar/Sidebar";
import Worker from "./components/Worker/Worker";
import Monitoring from "./pages/Monitoring";
import { SettingsProvider } from "./context/SettingsContext";
import Alerts from "./pages/Alerts";
import Users from "./pages/Users";
import Settings from "./pages/Settings";
import { WorkerProvider, useWorker } from "./context/WorkerContext";
import { useState } from "react";
import CryoChatBot from "../../../src/components/CryoChatBot.jsx";
import { predictThermalBreach } from "../../../src/utils/aiPredictor.js";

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem("cryoguard_demo_session") || "null");
  } catch {
    session = null;
  }
  if (String(session?.role || "").toLowerCase() !== "worker") {
    session = {
      role: "worker",
      accountId: "wrk-mcpe-001-01",
      user: {
        id: "wrk-mcpe-001-01",
        name: "Priya Singh",
        email: "worker@cryoguard.demo",
        phone: "+91 98765 10000",
        role: "worker",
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
      localStorage.setItem("cryoguard_token", "demo-token:wrk-mcpe-001-01:company:MCPE-001");
    } catch {
      // ignore
    }
  } else if (session.user?.id === "wrk-001") {
    session = {
      ...session,
      accountId: "wrk-mcpe-001-01",
      user: { ...session.user, id: "wrk-mcpe-001-01" },
    };
    try {
      localStorage.setItem("cryoguard_demo_session", JSON.stringify(session));
      localStorage.setItem("cryoguard_token", `demo-token:${session.user.id}:company:${session.user.companyId || "MCPE-001"}`);
    } catch {
      // Keep this tab working even when storage is unavailable.
    }
  }

  return (
    <SettingsProvider>
      <WorkerProvider>
        <HashRouter>
          <div className={`app-layout${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
            <Sidebar
              collapsed={sidebarCollapsed}
              onToggle={() => setSidebarCollapsed((collapsed) => !collapsed)}
            />

            <main>
              <Routes>
                <Route path="/" element={<Worker />} />
                <Route path="/dashboard" element={<Worker />} />
                <Route path="/monitoring" element={<Monitoring />} />
                <Route path="/shipments" element={<Shipments />} />
                <Route path="/alerts" element={<Alerts />} />
                <Route path="/history" element={<Users />} />
                <Route path="/users" element={<Navigate to="/history" replace />} />
                <Route path="/inventory" element={<Navigate to="/" replace />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <WorkerChatMount />
          </div>
        </HashRouter>
      </WorkerProvider>
    </SettingsProvider>
  );
}

export default App;
