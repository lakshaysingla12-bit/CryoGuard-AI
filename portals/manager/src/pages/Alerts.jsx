import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useLive } from "../context/LiveContext.jsx";
import useFetch from "../context/useFetch.js";
import PageHeader from "../components/PageHeader.jsx";
import StatsRow from "../components/StatsRow.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { timeAgo } from "../utils";
import { predictThermalBreach } from "../../../../src/utils/aiPredictor.js";
import { BrainCircuit, AlertTriangle, AlertOctagon, ShieldCheck, CheckCircle2 } from "lucide-react";

const levels = ["All", "Critical", "Warning"];

function Alerts() {
  const { alertCount, showToast, vehicles } = useLive();
  const [status, setStatus] = useState("open");
  const [level, setLevel] = useState("All");
  const [predictiveAlerts, setPredictiveAlerts] = useState([]);
  const [checkedFleetCount, setCheckedFleetCount] = useState(0);

  const inTransitVehicles = (vehicles || []).filter((v) => v.status === "In Transit");

  useEffect(() => {
    if (inTransitVehicles.length === 0) {
      setPredictiveAlerts([]);
      setCheckedFleetCount(0);
      return;
    }
    let cancelled = false;
    const sample = inTransitVehicles.slice(0, 12);
    Promise.all(
      sample.map(async (v) => {
        try {
          const rows = await api(`/vehicles/${encodeURIComponent(v.id)}/telemetry`);
          const prediction = predictThermalBreach(rows, v.maxTemp);
          return { vehicle: v, prediction };
        } catch {
          return {
            vehicle: v,
            prediction: predictThermalBreach([], v.maxTemp),
          };
        }
      })
    ).then((results) => {
      if (cancelled) return;
      setCheckedFleetCount(results.length);
      setPredictiveAlerts(
        results.filter((entry) => entry.prediction.riskLevel !== "SAFE")
      );
    });
    return () => {
      cancelled = true;
    };
  }, [vehicles?.length]);

  // reloads by itself when a new alert arrives or a filter changes
  const query = `/alerts?status=${status}` + (level !== "All" ? `&level=${level}` : "");
  const { data, loading, reload } = useFetch(query, [alertCount]);
  const { data: openAlertsData, reload: reloadOpenAlerts } = useFetch("/alerts?status=open", [alertCount]);
  const openAlerts = openAlertsData || [];
  const openCount = openAlerts.length;
  const criticalCount = openAlerts.filter((alert) => alert.level === "Critical").length;
  const warningCount = Math.max(0, openCount - criticalCount);

  async function resolve(id) {
    try {
      await api(`/alerts/${id}/resolve`, { method: "PATCH" });
      reload();
      reloadOpenAlerts();
      showToast({ title: "Alert resolved", message: `${id} has been marked resolved.`, kind: "success" });
    } catch (error) {
      showToast({ title: "Could not resolve alert", message: error.message, kind: "error" });
    }
  }

  return (
    <>
      <PageHeader title="Alerts" subtitle="Temperature, door and AI warnings from your fleet" />

      <div className="row g-3 mb-3">
        <div className="col-sm-6 col-xl-4">
          <StatsRow icon="bi-bell" color="info" value={openCount} label="Open alerts" />
        </div>
        <div className="col-sm-6 col-xl-4">
          <StatsRow icon="bi-exclamation-octagon" color="danger" value={criticalCount} label="Critical" />
        </div>
        <div className="col-sm-6 col-xl-4">
          <StatsRow icon="bi-exclamation-triangle" color="warning" value={warningCount} label="Warnings" />
        </div>
      </div>

      {/* AI Predictive Early Warnings */}
      <div className="card-box ai-predictive-banner mb-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex align-items-center gap-2">
            <span className="ai-banner-icon">
              <BrainCircuit size={18} strokeWidth={1.8} />
            </span>
            <div>
              <h5 className="card-title-text mb-0">AI Predictive Breach Alerts</h5>
              <small className="text-secondary">
                Sliding-window drift scan across {checkedFleetCount || inTransitVehicles.length} active vehicle(s)
              </small>
            </div>
          </div>
          <Link to="/ai" className="btn btn-outline-info btn-sm">
            Open AI Predictions
          </Link>
        </div>

        {predictiveAlerts.length === 0 ? (
          <div className="d-flex align-items-center gap-2 small text-success fw-medium">
            <ShieldCheck size={16} strokeWidth={1.8} />
            <span>All monitored in-transit vehicles show stable thermal trajectories (no breach projected).</span>
          </div>
        ) : (
          <div className="d-flex flex-column gap-2">
            {predictiveAlerts.map(({ vehicle, prediction }) => {
              const isCritical = prediction.riskLevel === "CRITICAL";
              return (
                <div
                  key={vehicle.id}
                  className={`ai-predictive-row p-3 rounded d-flex flex-wrap align-items-center justify-content-between gap-2 ${
                    isCritical ? "ai-predictive-row--critical" : "ai-predictive-row--warning"
                  }`}
                >
                  <div className="d-flex align-items-start gap-2">
                    {isCritical ? (
                      <AlertOctagon size={17} strokeWidth={1.8} className="text-danger mt-1 flex-shrink-0" />
                    ) : (
                      <AlertTriangle size={17} strokeWidth={1.8} className="text-warning mt-1 flex-shrink-0" />
                    )}
                    <div>
                      <div className="fw-semibold small">
                        {vehicle.id} · {vehicle.shipmentId || vehicle.cargo} ({vehicle.route})
                      </div>
                      <div className="small text-secondary">{prediction.message}</div>
                      <div className="small ai-action-hint">
                        Action: {prediction.recommendedAction}
                      </div>
                    </div>
                  </div>
                  <div className="text-end">
                    <span
                      className={`badge ${
                        isCritical
                          ? "bg-danger-subtle text-danger-emphasis border border-danger-subtle"
                          : "bg-warning-subtle text-warning-emphasis border border-warning-subtle"
                      }`}
                    >
                      {prediction.riskLevel} · ~{prediction.minutesToBreach}m (+{prediction.slope}°C/tick)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="card-box">
        <div className="d-flex flex-wrap justify-content-between gap-3 mb-2">
          <div className="btn-group btn-group-sm">
            {["open", "resolved"].map((s) => (
              <button
                key={s}
                className={"btn " + (status === s ? "btn-info" : "btn-outline-secondary")}
                onClick={() => setStatus(s)}
              >
                {s === "open" ? "Open" : "Resolved"}
              </button>
            ))}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="small text-secondary align-self-center">Severity</span>
            {levels.map((l) => (
              <button
                key={l}
                className={"btn btn-sm " + (level === l ? "btn-info" : "btn-outline-secondary")}
                onClick={() => setLevel(l)}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {!loading && data?.length === 0 && (
          <p className="text-secondary text-center my-4 d-flex align-items-center justify-content-center gap-2">
            <CheckCircle2 size={16} strokeWidth={1.8} className="text-success" />
            <span>{status === "open" ? "No open alerts. Everything looks good." : "No resolved alerts to show."}</span>
          </p>
        )}

        {data?.map((a) => (
          <div className="alert-row" key={a.id}>
            {a.level === "Critical" ? (
              <AlertOctagon size={19} strokeWidth={1.8} className="alert-icon text-danger flex-shrink-0" />
            ) : a.level === "Warning" ? (
              <AlertTriangle size={19} strokeWidth={1.8} className="alert-icon text-warning flex-shrink-0" />
            ) : (
              <CheckCircle2 size={19} strokeWidth={1.8} className="alert-icon text-success flex-shrink-0" />
            )}

            <div className="flex-grow-1">
              <div className="fw-medium">{a.type}</div>
              {a.source === "worker_report" && (
                <small className="d-block text-info">Reported by {a.workerName || "Driver"}</small>
              )}
              <small className="text-secondary">
                {a.vehicleId} · {a.shipmentId} · {timeAgo(a.createdAt)}
              </small>
              <div className="small">{a.message}</div>
            </div>

            <StatusBadge status={a.level} />

            {!a.resolved && (
              <button className="btn btn-outline-info btn-sm" onClick={() => resolve(a.id)}>
                Mark resolved
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

export default Alerts;
