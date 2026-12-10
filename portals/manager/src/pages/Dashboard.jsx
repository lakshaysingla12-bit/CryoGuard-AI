import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { api, downloadDashboardSummaryPdf } from "../api/client.js";
import { useLive } from "../context/LiveContext.jsx";
import useFetch from "../context/useFetch.js";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatsRow.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import FleetMap from "../components/LiveFleetMap.jsx";
import TeamSupervision from "../components/TeamSupervision.jsx";
import AiPredictionCard from "../../../../src/components/AiPredictionCard.jsx";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Truck,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext.jsx";
import { timeAgo } from "../utils";
import { useAuth } from "../context/AuthContext.jsx";
import { setShipmentStatusFilter } from "../store/dashboardSlice.js";

const shipmentFilterOptions = ["All", "In Transit", "Delayed", "Critical", "Delivered"];

function Dashboard() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { vehicles, alerts: liveAlerts, summary, tick, showToast } = useLive();
  const [selectedVehicleId, setSelectedVehicleId] = useState(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const dispatch = useDispatch();
  const shipmentStatusFilter = useSelector((state) => state.dashboard.shipmentStatusFilter);

  const shipments = useFetch("/shipments", [tick]);

  const inTransitVehicles = useMemo(() => {
    return (vehicles || []).filter((v) => {
      const st = String(v.status || v.tripStatus || "").trim().toLowerCase();
      if (st.includes("deliver") || st.includes("dock") || st.includes("complet") || st.includes("idle")) {
        return false;
      }
      return (
        st.includes("transit") ||
        st.includes("en route") ||
        st.includes("on track") ||
        (Number(v.progress || 0) > 0 && Number(v.progress || 0) < 100)
      );
    });
  }, [vehicles]);

  const selectedVehicle = useMemo(() => {
    if (!selectedVehicleId) return null;
    return (vehicles || []).find(
      (v) => v.id === selectedVehicleId || v.shipmentId === selectedVehicleId
    ) || null;
  }, [vehicles, selectedVehicleId]);

  const previewVehicle = selectedVehicle || inTransitVehicles[0] || null;
  const [previewTelemetry, setPreviewTelemetry] = useState([]);

  useEffect(() => {
    if (!previewVehicle?.id) {
      setPreviewTelemetry([]);
      return;
    }
    let cancelled = false;
    api(`/vehicles/${encodeURIComponent(previewVehicle.id)}/telemetry`)
      .then((rows) => {
        if (!cancelled && Array.isArray(rows)) {
          setPreviewTelemetry(rows);
        }
      })
      .catch(() => {
        if (!cancelled) setPreviewTelemetry([]);
      });
    return () => {
      cancelled = true;
    };
  }, [previewVehicle?.id]);

  if (!summary) return <p className="text-secondary">Loading dashboard...</p>;

  const inTransit = (shipments.data || []).filter((s) => s.status === "In Transit").slice(0, 5);
  const recentAlerts = [...(liveAlerts || [])]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 2);
  const visibleShipments = (shipments.data || [])
    .filter((shipment) => shipmentStatusFilter === "All" || shipment.displayStatus === shipmentStatusFilter)
    .slice(0, 5);
  const shipmentStatuses = [
    { label: "On track", value: summary.statusBreakdown["On track"] || 0, color: theme === "light" ? "#789dbf" : "#91aec9" },
    { label: "Delayed", value: summary.statusBreakdown.Delayed || 0, color: theme === "light" ? "#d5b77d" : "#e2be78" },
    { label: "Temp excursion", value: summary.statusBreakdown["Temp excursion"] || 0, color: theme === "light" ? "#c9827d" : "#e28d87" },
    { label: "Delivered", value: summary.statusBreakdown.Delivered || 0, color: theme === "light" ? "#8baf91" : "#6ec486" },
  ];
  const pieData = shipmentStatuses.filter((status) => status.value > 0);

  async function handleExportDashboardPdf() {
    setExportingPdf(true);
    try {
      await downloadDashboardSummaryPdf({
        summary,
        vehicles,
        shipments: shipments.data || [],
        alerts: liveAlerts || [],
        user,
      });
      showToast({
        title: "Dashboard PDF downloaded",
        message: "Fleet operations summary report exported successfully.",
        kind: "success",
      });
    } catch (err) {
      showToast({
        title: "PDF export failed",
        message: err?.message || "Could not generate dashboard PDF.",
        kind: "error",
      });
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <>
      <PageHeader title="Dashboard" subtitle={user?.companyId ? `Cold-chain operations · ${user.companyName}` : "Live overview of your cold chain operations"}>
        <button
          type="button"
          className="btn btn-outline-info btn-sm d-inline-flex align-items-center gap-1"
          onClick={handleExportDashboardPdf}
          disabled={exportingPdf}
        >
          <FileText size={14} strokeWidth={1.8} aria-hidden="true" />
          {exportingPdf ? "Generating PDF…" : "Download PDF"}
        </button>
      </PageHeader>

      {/* ---------- summary cards ---------- */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl">
          <StatCard
            icon="bi-box-seam"
            color="primary"
            value={summary.activeShipments}
            label="Active Shipments"
            note={`${summary.deliveredCount} delivered so far`}
          />
        </div>
        <div className="col-sm-6 col-xl">
          <StatCard
            icon="bi-truck"
            color="info"
            value={`${summary.vehiclesOnRoad}/${summary.totalVehicles}`}
            label="Vehicles On Road"
            note={`${summary.delayed} currently delayed`}
          />
        </div>
        <div className="col-sm-6 col-xl">
          <StatCard
            icon="bi-thermometer-half"
            color="danger"
            value={summary.openAlerts}
            label="Open Alerts"
            note={`${summary.criticalAlerts} critical`}
          />
        </div>
        <div className="col-sm-6 col-xl">
          <StatCard
            icon="bi-thermometer-high"
            color="primary"
            value={vehicles.filter((vehicle) => ["warning", "critical"].includes(String(vehicle.tempStatus || "").toLowerCase())).length}
            label="Vehicles Need Attention"
            note="Based on current sensor readings"
          />
        </div>
        <div className="col-sm-6 col-xl">
          <StatCard
            icon="bi-clock-history"
            color="success"
            value={summary.onTimePercent + "%"}
            label="On-Time Delivery"
            note="Based on delivered shipments"
          />
        </div>
      </div>

      {/* ---------- map and alerts ---------- */}
      <div className="row g-3 mb-4">
        <div className="col-lg-8">
          <div className="card-box h-100">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="card-title-text mb-0">Live Fleet Tracking</h5>
              <div className="d-flex gap-3 small align-items-center">
                <span className="d-inline-flex align-items-center gap-1"><span className="legend-status-dot legend-status-dot--success" />Normal</span>
                <span className="d-inline-flex align-items-center gap-1"><span className="legend-status-dot legend-status-dot--warning" />Warning</span>
                <span className="d-inline-flex align-items-center gap-1"><span className="legend-status-dot legend-status-dot--danger" />Critical</span>
              </div>
            </div>
            <FleetMap
              vehicles={inTransitVehicles}
              selectedId={selectedVehicleId}
              onSelect={setSelectedVehicleId}
              height={360}
            />
            {selectedVehicle && (
              <div className="isolated-vehicle-banner mt-2 p-2 px-3 rounded d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className="isolated-vehicle-label fw-semibold d-inline-flex align-items-center gap-1">
                    <Truck size={14} strokeWidth={1.8} aria-hidden="true" />
                    Isolated Vehicle:
                  </span>
                  <span className="fw-bold">{selectedVehicle.id}</span>
                  <span className="text-secondary">({selectedVehicle.cargo})</span>
                  <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle">
                    {selectedVehicle.route}
                  </span>
                  <span>
                    Temp: <strong>{selectedVehicle.temp ?? selectedVehicle.temperature}°C</strong> · Driver: {selectedVehicle.driver}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-info py-1 px-2"
                  style={{ fontSize: "11px" }}
                  onClick={() => setSelectedVehicleId(null)}
                >
                  Show All Fleet
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card-box h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h5 className="card-title-text mb-0">Recent Alerts</h5>
              <Link to="/alerts" className="text-decoration-none small">View all</Link>
            </div>

            {recentAlerts.length === 0 && (
              <p className="text-secondary mt-4 text-center">No alerts to show.</p>
            )}

            {recentAlerts.map((a) => (
              <div className="alert-row" key={a.id}>
                {a.level === "Critical" ? (
                  <AlertOctagon size={19} strokeWidth={1.8} className="alert-icon text-danger flex-shrink-0" aria-hidden="true" />
                ) : a.level === "Warning" ? (
                  <AlertTriangle size={19} strokeWidth={1.8} className="alert-icon text-warning flex-shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={19} strokeWidth={1.8} className="alert-icon text-success flex-shrink-0" aria-hidden="true" />
                )}
                <div className="flex-grow-1">
                  <div>{a.type && a.type !== "Vehicle" ? a.type : a.message || "Fleet Alert"}</div>
                  <small className="text-secondary">{a.vehicleId || a.shipmentId || a.companyId || "Fleet"} · {timeAgo(a.createdAt)}</small>
                </div>
                <StatusBadge status={a.resolved ? "Idle" : a.level} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <TeamSupervision />

      {previewVehicle && (
        <div className="mb-4">
          <AiPredictionCard
            telemetry={previewTelemetry}
            tempMax={previewVehicle.maxTemp}
            batchId={previewVehicle.shipmentId || previewVehicle.id}
            theme={theme}
          />
        </div>
      )}

      {/* ---------- shipments ---------- */}
      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card-box h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="card-title-text mb-0">
                {shipmentStatusFilter === "In Transit" ? "Shipments On The Road" : "Shipments"}
              </h5>
              <div className="d-flex align-items-center gap-2 dashboard-shipment-controls">
                <select
                  className="form-select form-select-sm dashboard-shipment-filter"
                  aria-label="Filter dashboard shipments by status"
                  value={shipmentStatusFilter}
                  onChange={(event) => dispatch(setShipmentStatusFilter(event.target.value))}
                >
                  {shipmentFilterOptions.map((status) => (
                    <option key={status} value={status}>{status === "All" ? "All statuses" : status}</option>
                  ))}
                </select>
                <Link to="/shipments" className="text-decoration-none small dashboard-view-all">
                  View all <ArrowRight size={13} strokeWidth={1.8} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Shipment</th>
                    <th>Route</th>
                    <th>Temp</th>
                    <th style={{ width: 160 }}>Progress</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleShipments.map((s) => (
                    <tr key={s.id}>
                      <td>
                        {s.id}
                        <div className="text-secondary small">{s.cargo}</div>
                      </td>
                      <td>{s.origin} → {s.destination}</td>
                      <td>{s.currentTemp}°C</td>
                      <td>
                        <div className="progress" style={{ height: 6 }}>
                          <div className="progress-bar bg-info" style={{ width: s.progress + "%" }}></div>
                        </div>
                      </td>
                      <td><StatusBadge status={s.displayStatus} /></td>
                    </tr>
                  ))}
                  {visibleShipments.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-center text-secondary py-4">No shipments match this status.</td>
                    </tr>
                  )}
                  {visibleShipments.length === 0 && (
                    <tr>
                      <td colSpan="5" className="text-center text-secondary py-4">
                        No shipments match this status.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card-box h-100">
            <h5 className="card-title-text">Shipment Status</h5>
            <div className="shipment-status-chart">
              <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="label" innerRadius={55} outerRadius={80} paddingAngle={3} stroke="none">
                  {pieData.map((status) => <Cell key={status.label} fill={status.color} />)}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: theme === "light" ? "#fffdf8" : "#182235",
                    border: `1px solid ${theme === "light" ? "#eae8df" : "#28354c"}`,
                    borderRadius: 10,
                    color: theme === "light" ? "#38423d" : "#e7edf7",
                    boxShadow: theme === "light" ? "0 6px 18px rgba(56, 66, 61, 0.08)" : "0 8px 20px rgba(0, 0, 0, 0.35)",
                  }}
                  labelStyle={{ color: theme === "light" ? "#858b82" : "#9ba8bf" }}
                  itemStyle={{ color: theme === "light" ? "#38423d" : "#e7edf7" }}
                />
              </PieChart>
            </ResponsiveContainer>
            </div>
            <div className="d-flex flex-wrap gap-3 justify-content-center small">
              {shipmentStatuses.map((status) => (
                <span key={status.label} className="d-inline-flex align-items-center gap-1">
                  <span className="legend-status-dot" style={{ background: status.color }} />
                  {status.label} ({status.value})
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default Dashboard;
