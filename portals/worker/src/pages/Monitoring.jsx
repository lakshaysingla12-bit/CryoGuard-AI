import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Route,
  Thermometer,
  Truck,
  X,
} from "lucide-react";
import "./Monitoring.css";
import LogoutButton from "../components/LogoutButton.jsx";
import UnifiedTripMap from "../../../../src/components/UI/UnifiedTripMap.jsx";
import AiPredictionCard from "../../../../src/components/AiPredictionCard.jsx";
import { useWorker } from "../context/WorkerContext.jsx";
import { useSettings } from "../context/SettingsContext.jsx";

const getTemperatureStatus = (vehicle) => {
  if (!vehicle) return "Normal";
  const temp = Number(vehicle.temperature ?? vehicle.temp ?? 4.0);
  const min = Number(vehicle.minTemperature ?? vehicle.minTemp ?? 2.0);
  const max = Number(vehicle.maxTemperature ?? vehicle.maxTemp ?? 8.0);
  if (temp < min - 2 || temp > max + 2) return "Critical";
  if (temp < min || temp > max) return "Warning";
  return "Normal";
};

const formatTemp = (value) => `${Number(value).toFixed(1)}°C`;

function Monitoring() {
  const { settings } = useSettings();
  const mapTheme = settings?.darkMode === false ? "light" : "dark";
  const {
    worker,
    vehicle,
    activeShipments,
    vehicleTelemetry,
    loading,
    error,
    refreshWorkerData,
    updateVehicleSetpoint,
  } = useWorker();

  const [editing, setEditing] = useState(false);
  const [editTemperature, setEditTemperature] = useState("-20");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const activeShipment = activeShipments[0] || null;

  useEffect(() => {
    if (vehicle) {
      setEditTemperature(String(vehicle.targetTemperature ?? vehicle.targetTemp ?? -20));
    }
  }, [vehicle?.id, vehicle?.targetTemp, vehicle?.targetTemperature]);

  const driverMapTrips = useMemo(() => {
    if (!vehicle) return [];
    return [
      {
        ...vehicle,
        shipmentId: activeShipment?.id || vehicle.shipmentId || "",
        cargo: activeShipment?.cargo || vehicle.cargo || "Cold-Chain Cargo",
        originCity: activeShipment?.originCity || vehicle.originCity || vehicle.origin,
        destinationCity:
          activeShipment?.destinationCity || vehicle.destinationCity || vehicle.destination,
        facilityName: activeShipment?.facilityName || vehicle.facilityName,
        progress: activeShipment?.progress ?? vehicle.progress ?? 25,
        status: activeShipment?.status || vehicle.status,
      },
    ];
  }, [vehicle, activeShipment]);

  const vehicleStatus = getTemperatureStatus(vehicle);

  const startEditing = () => {
    if (!vehicle) return;
    setEditTemperature(String(vehicle.targetTemperature ?? vehicle.targetTemp ?? -20));
    setSaveError("");
    setEditing(true);
  };

  const saveTemperature = async () => {
    if (!vehicle) return;
    const parsed = Number(editTemperature);
    if (!Number.isFinite(parsed) || parsed < -80 || parsed > 25) {
      setSaveError("Enter a valid setpoint between -80°C and 25°C.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      await updateVehicleSetpoint(parsed);
      setEditing(false);
    } catch (err) {
      setSaveError(err.message || "Could not update reefer setpoint.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="monitoring-page">
      <header className="monitoring-header">
        <div>
          <span className="monitoring-subtitle">Driver Route &amp; Live Vehicle Telemetry</span>
          <h1>My Vehicle Monitoring</h1>
        </div>
        <div className="monitoring-header-actions">
          <span className="monitoring-sync-badge">
            <span className="live-dot" /> Assigned Vehicle Only
          </span>
          <button
            className="monitoring-refresh-btn"
            onClick={refreshWorkerData}
            title="Refresh Vehicle Telemetry"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <LogoutButton />
        </div>
      </header>

      {error && (
        <div className="monitoring-error">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button onClick={refreshWorkerData}>Retry</button>
        </div>
      )}

      {loading && !vehicle ? (
        <div className="card-box text-secondary p-4">Loading your assigned vehicle telemetry…</div>
      ) : !vehicle ? (
        <div className="card-box text-secondary p-4">
          No vehicle is currently assigned to driver {worker.name} ({worker.id}).
        </div>
      ) : (
        <>
          <section className="monitoring-stats">
            <StatCard
              icon={<Truck />}
              label="Assigned Vehicle"
              value={vehicle.id}
              detail={activeShipment ? `Shipment ${activeShipment.id}` : vehicle.plate || "Ready"}
            />
            <StatCard
              icon={<Route />}
              label="Assigned Route"
              value={`${vehicle.originCity || vehicle.origin || "Origin"} → ${vehicle.destinationCity || vehicle.destination || "Destination"}`}
              detail={`${activeShipment?.progress ?? vehicle.progress ?? 0}% route progress · ${vehicle.eta || vehicle.status}`}
            />
            <StatCard
              icon={<Thermometer />}
              label="Current Temperature"
              value={formatTemp(vehicle.temperature ?? vehicle.temp ?? -19.6)}
              detail={`Target: ${formatTemp(vehicle.targetTemp ?? -20)} · Humidity: ${vehicle.humidity ?? 48}%`}
              warning={vehicleStatus !== "Normal"}
            />
            <StatCard
              icon={<LocateFixed />}
              label="GPS & Speed"
              value={vehicle.speed || "0 km/h"}
              detail={
                vehicle.lat != null && vehicle.lng != null
                  ? `${Number(vehicle.lat).toFixed(3)}, ${Number(vehicle.lng).toFixed(3)}`
                  : "Location synced"
              }
            />
          </section>

          <section className="monitoring-grid" style={{ gridTemplateColumns: "1fr" }}>
            <div className="monitoring-map-panel">
              <div className="panel-title-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "nowrap" }}>
                <div style={{ minWidth: 0 }}>
                  <h2>
                    <MapPin size={18} /> Live Route Guidance — {vehicle.id}
                  </h2>
                  <p>
                    {activeShipment
                      ? `${activeShipment.id} · ${activeShipment.cargo} · ${vehicle.originCity || vehicle.origin} → ${activeShipment.facilityName || vehicle.destinationCity || vehicle.destination}`
                      : `${vehicle.cargo || "Cold-Chain Unit"} · ${vehicle.route || `${vehicle.origin} → ${vehicle.destination}`}`}
                  </p>
                </div>
                <span
                  style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                  className={`monitoring-status ${
                    vehicleStatus === "Critical"
                      ? "danger"
                      : vehicleStatus === "Warning"
                      ? "warning"
                      : ""
                  }`}
                >
                  {vehicleStatus === "Normal" ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}{" "}
                  {vehicleStatus}
                </span>
              </div>

              <div className="monitoring-map-frame">
                <UnifiedTripMap
                  trips={driverMapTrips}
                  selectedId={vehicle.id}
                  height="420px"
                  theme={mapTheme}
                  userRole="worker"
                />
              </div>
            </div>
          </section>

          <section className="monitoring-control-panel">
            <div style={{ marginBottom: "16px" }}>
              <AiPredictionCard
                theme={mapTheme}
                telemetry={vehicleTelemetry}
                tempMax={vehicle.maxTemp ?? vehicle.maxTemperature ?? -18}
                batchId={activeShipment?.id || vehicle.id}
                theme={mapTheme}
              />
            </div>

            <div className="temperature-control">
              <div className="temperature-control-heading">
                <div className="temperature-control-icon">
                  <Thermometer size={20} />
                </div>
                <div>
                  <h3>Reefer Unit Temperature Control — {vehicle.id}</h3>
                  <p>
                    Adjust and verify the refrigeration setpoint for{" "}
                    {activeShipment?.cargo || vehicle.cargo}.
                  </p>
                </div>
              </div>

              {editing ? (
                <div className="temperature-edit-form">
                  <label htmlFor="target-temperature">Target temperature (°C)</label>
                  <input
                    id="target-temperature"
                    type="number"
                    min="-80"
                    max="25"
                    step="0.5"
                    value={editTemperature}
                    onChange={(event) => setEditTemperature(event.target.value)}
                  />
                  <button
                    className="monitoring-primary-btn"
                    onClick={saveTemperature}
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save Setpoint"}
                  </button>
                  <button
                    className="monitoring-secondary-btn"
                    onClick={() => setEditing(false)}
                    disabled={saving}
                  >
                    <X size={15} /> Cancel
                  </button>
                  {saveError && (
                    <span className="text-danger small" role="alert">
                      {saveError}
                    </span>
                  )}
                </div>
              ) : (
                <div className="temperature-control-summary">
                  <div>
                    <strong>{formatTemp(vehicle.targetTemperature ?? vehicle.targetTemp ?? -20)}</strong>
                    <span>Current Reefer Setpoint</span>
                  </div>
                  <button className="monitoring-primary-btn" onClick={startEditing}>
                    <Thermometer size={16} /> Adjust Reefer Target
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, detail, warning }) {
  return (
    <div className={`monitoring-stat-card ${warning ? "stat-warning" : ""}`}>
      <div className="monitoring-stat-icon">{icon}</div>
      <div className="monitoring-stat-content">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
    </div>
  );
}

export default Monitoring;
