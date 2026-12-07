import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar.jsx";
import Topbar from "./Topbar.jsx";
import Toasts from "./Toasts.jsx";
import { useLive } from "../context/LiveContext.jsx";
import { api } from "../api/client.js";
import { predictThermalBreach } from "../../../../src/utils/aiPredictor.js";
import CryoChatBot from "../../../../src/components/CryoChatBot.jsx";

function Layout() {
  const { vehicles, shipments, alerts, summary } = useLive();
  const [aiPredictions, setAiPredictions] = useState([]);

  const activeVehicles = (vehicles || []).filter((v) => v.status === "In Transit").slice(0, 12);

  useEffect(() => {
    if (activeVehicles.length === 0) {
      setAiPredictions([]);
      return;
    }
    let cancelled = false;
    Promise.all(
      activeVehicles.map(async (v) => {
        try {
          const rows = await api(`/vehicles/${encodeURIComponent(v.id)}/telemetry`);
          const prediction = predictThermalBreach(rows, v.maxTemp);
          return {
            vehicleId: v.id,
            shipmentId: v.shipmentId,
            cargo: v.cargo,
            route: v.route,
            currentTemp: v.temp ?? v.temperature,
            maxTemp: v.maxTemp,
            ...prediction,
          };
        } catch {
          return null;
        }
      })
    ).then((items) => {
      if (!cancelled) setAiPredictions(items.filter(Boolean));
    });
    return () => {
      cancelled = true;
    };
  }, [vehicles?.length]);

  const liveContext = {
    portal: "manager",
    summary,
    aiPredictions,
    activeVehicles,
    openAlerts: (alerts || []).filter((a) => !a.resolved).slice(0, 15),
    shipments: (shipments || []).slice(0, 15),
  };

  return (
    <div className="app-shell">
      <Sidebar />

      <div className="main-area">
        <Topbar />
        <main className="page-content">
          <Outlet />
        </main>
      </div>

      <Toasts />
      <CryoChatBot liveContext={liveContext} />
    </div>
  );
}

export default Layout;
