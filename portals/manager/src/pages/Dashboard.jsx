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
import { alertIcon, timeAgo } from "../utils";
import { useAuth } from "../context/AuthContext.jsx";
import { useTheme } from "../context/ThemeContext.jsx";
import { setShipmentStatusFilter } from "../store/dashboardSlice.js";

const shipmentFilterOptions = ["All", "In Transit", "Delayed", "Critical", "Delivered"];

function Dashboard() {
  const { theme } = useTheme();
  const { user } = useAuth();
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
    { label: "On track", value: summary.statusBreakdown["On track"] || 0, color: "#38bdf8" },
    { label: "Delayed", value: summary.statusBreakdown.Delayed || 0, color: "#fbbf24" },
    { label: "Temp excursion", value: summary.statusBreakdown["Temp excursion"] || 0, color: "#f87171" },
    { label: "Delivered", value: summary.statusBreakdown.Delivered || 0, color: "#4ade80" },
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
          className="btn btn-outline-info btn-sm"
          onClick={handleExportDashboardPdf}
          disabled={exportingPdf}
        >
          <i className="bi bi-file-earmark-pdf me-1" aria-hidden="true" />
          {exportingPdf ? "Generating PDF…" : "Download PDF"}
        </button>
      </PageHeader>

      {/* ---------- summary cards ---------- */}
      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl">
          <StatCard
            icon="bi-box-seam"
            color="success"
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
              <div className="d-flex gap-3 small">
                <span><i className="bi bi-circle-fill text-success me-1"></i>Normal</span>
                <span><i className="bi bi-circle-fill text-warning me-1"></i>Warning</span>
                <span><i className="bi bi-circle-fill text-danger me-1"></i>Critical</span>
              </div>
            </div>
            <FleetMap
              vehicles={inTransitVehicles}
              selectedId={selectedVehicleId}
              onSelect={setSelectedVehicleId}
              height={360}
            />
            {selectedVehicle && (
              <div
                className="mt-2 p-2 rounded d-flex align-items-center justify-content-between"
                style={{
                  background: "rgba(12, 26, 43, 0.95)",
                  border: "1px solid rgba(56, 189, 248, 0.35)",
                  fontSize: "12px",
                }}
              >
                <div>
                  <span className="text-info fw-bold me-2">
                    <i className="bi bi-truck me-1" aria-hidden="true" />
                    Isolated Vehicle:
                  </span>
                  <span className="fw-bold text-light me-2">{selectedVehicle.id}</span>
                  <span className="text-secondary me-2">({selectedVehicle.cargo})</span>
                  <span className="badge bg-primary bg-opacity-25 text-info border border-info border-opacity-50 me-2">
                    {selectedVehicle.route}
                  </span>
                  <span className="text-light">
                    Temp: <strong>{selectedVehicle.temp ?? selectedVehicle.temperature}°C</strong> · Driver: {selectedVehicle.driver}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-info py-0 px-2"
                  style={{ fontSize: "11px" }}
                  onClick={() => setSelectedVehicleId(null)}
                >
                  Show All Fleet ✕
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
                <i className={"bi alert-icon " + alertIcon(a.level)}></i>
                <div className="flex-grow-1">
                  <div>{a.type && a.type !== "Vehicle" ? a.type : a.message || "Fleet Alert"}</div>
                  <small className="text-secondary">{a.vehicleId || a.shipmentId || a.companyId || "Fleet"} · {timeAgo(a.createdAt)}</small>
                </div>
                <span className={`badge ${a.resolved ? "bg-secondary" : a.level === "Critical" ? "bg-danger" : "bg-warning text-dark"}`}>
                  {a.resolved ? "Resolved" : a.level}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <TeamSupervision />

      {previewVehicle && (
        <div className="mb-4">
          <AiPredictionCard
            theme={theme}
            telemetry={previewTelemetry}
            tempMax={previewVehicle.maxTemp}
            batchId={previewVehicle.shipmentId || previewVehicle.id}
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
                  View all <i className="bi bi-arrow-right" aria-hidden="true" />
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
                    contentStyle={{ background: "#0f1520", border: "1px solid #1f2a3a", borderRadius: 8, color: "#e5e9f0" }}
                    labelStyle={{ color: "#e5e9f0" }}
                    itemStyle={{ color: "#e5e9f0" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="d-flex flex-wrap gap-3 justify-content-center small">
              {shipmentStatuses.map((status) => (
                <span key={status.label}>
                  <i className="bi bi-circle-fill me-1" style={{ color: status.color }} />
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
