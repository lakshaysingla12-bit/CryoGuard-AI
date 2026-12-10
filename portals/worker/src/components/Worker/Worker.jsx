import { useState } from "react";
import { AlertTriangle, CheckCircle2, CheckSquare, Truck } from "lucide-react";
import "./Worker.css";
import Assignments from "./Assignments";
import Temperature from "./Temperature";
import TrainingProgress from "./TrainingProgress";
import WorkerHeader from "./WorkerHeader";
import { useNavigate } from "react-router-dom";
import { useWorker } from "../../context/WorkerContext";
import { useSettings } from "../../context/SettingsContext";
import AiPredictionCard from "../../../../../src/components/AiPredictionCard";

function Worker() {
  const [activeSection, setActiveSection] = useState("dashboard");
  const { settings } = useSettings();
  const {
    pendingTasks,
    completedTasks,
    activeShipmentsCount,
    openAlertsCount,
    worker,
    vehicle,
    vehicleTelemetry,
  } = useWorker();
  const navigate = useNavigate();
  const assignedVehicleId = vehicle?.id || worker?.vehicleId || "TRK-01";
  const vehicleTempMax = Number(vehicle?.maxTemp ?? -18);
  return (
    <div className="worker-dashboard">

      <WorkerHeader />

      <div className="worker-main">

        
        {/* Welcome + Worker Score */}
<section className="welcome-section">

  {/* Welcome Banner */}
  <div className="welcome-card">

    <div className="welcome-content">
      <h1>Welcome back, {worker.name?.split(" ")[0] || "Driver"}</h1>
      <p>Stay safe and keep the cold chain unbroken.</p>
    </div>

    <div className="welcome-image">
      <img
        src="/ChatGPT Image Sep 7, 2026, 05_43_28 PM.png"
        alt="Cold chain driver"
      />
    </div>

  </div>


  {/* Worker Score */}
  <div className="score-card">

    <h3>Driver Score</h3>

    <div className="score-circle">
      <div className="score">92%</div>
    </div>

    <p className="score-message">Great Job!</p>

    <span className="score-subtext">
      On-target compliance
    </span>

  </div>

</section>

        {/* Summary Cards */}
        <section className="summary-section">

          {/* My Tasks */}
          <button
            className={`summary-card ${
              activeSection === "tasks"
                ? "active-summary-card"
                : ""
            }`}
            onClick={() => setActiveSection("tasks")}
          >
            <div className="summary-icon summary-icon--blue">
              <CheckSquare size={18} strokeWidth={1.8} aria-hidden="true" />
            </div>

            <div>
              <h3>My Tasks</h3>
              <strong>{pendingTasks}</strong>
              <p>Pending</p>
            </div>
          </button>


          {/* Active Shipments */}
          <button
            className="summary-card"
            onClick={() => navigate("/shipments")}
          >
            <div className="summary-icon summary-icon--indigo">
              <Truck size={18} strokeWidth={1.8} aria-hidden="true" />
            </div>

            <div>
              <h3>Active Shipments</h3>
              <strong>{activeShipmentsCount}</strong>
              <p>In Progress</p>
            </div>
          </button>

          {/* Alerts */}
          <button
            className="summary-card"
            onClick={() => navigate("/alerts")}
          >
            <div className="summary-icon summary-icon--amber">
              <AlertTriangle size={18} strokeWidth={1.8} aria-hidden="true" />
            </div>

            <div>
              <h3>Alerts</h3>
              <strong>{openAlertsCount}</strong>
              <p>Requires Attention</p>
            </div>
          </button>


          {/* Completed Today */}
          <button
            className={`summary-card ${
              activeSection === "completed"
                ? "active-summary-card"
                : ""
            }`}
            onClick={() => setActiveSection("completed")}
          >
            <div className="summary-icon summary-icon--green">
              <CheckCircle2 size={18} strokeWidth={1.8} aria-hidden="true" />
            </div>

            <div>
              <h3>Completed Today</h3>
              <strong>{completedTasks}</strong>
              <p>Tasks Done</p>
            </div>
          </button>

                </section>


        {/* Selected Summary Section */}
        {activeSection === "tasks" && (
  <div className="section-panel">
    <h2>My Tasks</h2>
    <p>You have {pendingTasks} pending tasks.</p>
  </div>
)}

        {activeSection === "shipments" && (
          <div className="section-panel">
            <h2>Active Shipments</h2>
            <p>You have {activeShipmentsCount} active shipment(s) currently assigned to you.</p>
          </div>
        )}

        {activeSection === "alerts" && (
          <div className="section-panel">
            <h2>Alerts</h2>
            <p>You have {openAlertsCount} open alert(s) requiring attention.</p>
          </div>
        )}

       {activeSection === "completed" && (
  <div className="section-panel">
    <h2>Completed Today</h2>
    <p>You have completed {completedTasks} tasks.</p>
  </div>
)}

        {/* Predictive AI Thermal Warning for Assigned Vehicle */}
        <section style={{ marginBottom: "20px" }}>
          <AiPredictionCard
            telemetry={vehicleTelemetry}
            tempMax={vehicleTempMax}
            batchId={worker?.assignedShipmentId || assignedVehicleId}
            theme={settings?.darkMode === false ? "light" : "dark"}
          />
        </section>

        {/* Lower Dashboard */}
        <section className="dashboard-grid">

          <Assignments />

          <Temperature />

          <TrainingProgress />

        </section>

      </div>

    </div>
  );
}

export default Worker;
