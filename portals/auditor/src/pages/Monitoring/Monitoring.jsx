import { useSearchParams } from "react-router-dom";
import {
  Truck,
  AlertTriangle,
  CheckCircle2,
  Wifi,
  BatteryCharging,
  Radio,
  Lock,
  MapPin,
  ExternalLink,
  MessageSquare,
  Phone,
  ShieldAlert,
  AlertOctagon,
  Clock,
  FileText,
} from "lucide-react";
import ShipmentMap from "@auditor/components/ShipmentMap.jsx";
import { useTheme } from "@shared/contexts/ThemeContext.jsx";
import AiPredictionCard from "@shared/components/AiPredictionCard.jsx";
import { MONITORING_FILTERS } from "@shared/constants/statusConstants.js";
import { isAssignmentDocked } from "@auditor/utils/decisionSupport.js";
import { useAuditor } from "@auditor/context/AuditorContext.jsx";

const FILTER_OPTIONS = [
  { key: MONITORING_FILTERS.ALL, label: "All" },
  { key: MONITORING_FILTERS.ACTIVE, label: "Active" },
  { key: MONITORING_FILTERS.ADMITTED, label: "Admitted" },
  { key: MONITORING_FILTERS.REJECTED, label: "Rejected" },
  { key: MONITORING_FILTERS.QUARANTINED, label: "Quarantined" },
];

export default function MonitoringPage() {
  const { theme: contextTheme } = useTheme();
  const {
    consignments,
    activeId,
    theme: propTheme,
    handleSelect,
    handleDockCargo,
    handleArriveAtGate,
    handleNavigate,
    setAdmitTarget,
    setDecisionModal,
    setMessagingContext,
  } = useAuditor();

  const theme = propTheme || contextTheme;
  const [searchParams, setSearchParams] = useSearchParams();

  const rawParamFilter = String(searchParams.get("filter") || MONITORING_FILTERS.ALL).toUpperCase();
  const validFilters = Object.values(MONITORING_FILTERS);
  const filter = validFilters.includes(rawParamFilter)
    ? rawParamFilter
    : MONITORING_FILTERS.ALL;

  const setFilter = (nextFilter) => {
    const next = new URLSearchParams(searchParams);
    if (!nextFilter || nextFilter === MONITORING_FILTERS.ALL) {
      next.delete("filter");
    } else {
      next.set("filter", nextFilter);
    }
    setSearchParams(next);
  };

  const isDockedCheck = (c) =>
    c.isDocked ||
    c.tripStatus === "COMPLETED" ||
    String(c.status || "").toLowerCase() === "delivered" ||
    (c.eta && (c.eta.startsWith("Docked") || c.eta.startsWith("Completed")));

  const isAtGateCheck = (c) => Boolean(c.gateArrived && !isDockedCheck(c));

  const counts = {
    ALL: consignments.length,
    ACTIVE: consignments.filter((c) => c.receiverDisposition === "PENDING").length,
    ADMITTED: consignments.filter((c) => c.receiverDisposition === "ADMITTED").length,
    REJECTED: consignments.filter((c) => c.receiverDisposition === "REJECTED").length,
    QUARANTINED: consignments.filter((c) => c.receiverDisposition === "QUARANTINED").length,
  };

  const inTransitCount = consignments.filter((c) => !isDockedCheck(c)).length;
  const attentionCount = consignments.filter(
    (c) =>
      c.transitExcursionCount > 0 ||
      c.receiverDisposition === "QUARANTINED" ||
      c.receiverDisposition === "REJECTED"
  ).length;
  const criticalTempCount = consignments.filter(
    (c) =>
      c.currentTemp < c.targetTempBand?.min ||
      c.currentTemp > c.targetTempBand?.max
  ).length;

  const filteredConsignments = consignments.filter((c) => {
    if (filter === MONITORING_FILTERS.ACTIVE) {
      return c.receiverDisposition === "PENDING";
    }
    if (filter === MONITORING_FILTERS.ADMITTED) {
      return c.receiverDisposition === "ADMITTED";
    }
    if (filter === MONITORING_FILTERS.REJECTED) {
      return c.receiverDisposition === "REJECTED";
    }
    if (filter === MONITORING_FILTERS.QUARANTINED) {
      return c.receiverDisposition === "QUARANTINED";
    }
    if (filter === MONITORING_FILTERS.REJECTED_QUARANTINED) {
      return c.receiverDisposition === "REJECTED" || c.receiverDisposition === "QUARANTINED";
    }
    return true;
  });

  const activeConsignment =
    filteredConsignments.find((c) => c.id === activeId) ||
    filteredConsignments[0] ||
    null;

  const isSelectedDocked = activeConsignment ? isDockedCheck(activeConsignment) : false;
  const isSelectedAtGate = activeConsignment ? isAtGateCheck(activeConsignment) : false;
  const isSelectedInSpec = activeConsignment
    ? activeConsignment.currentTemp >= activeConsignment.targetTempBand?.min &&
      activeConsignment.currentTemp <= activeConsignment.targetTempBand?.max
    : true;

  const tripProgress = isSelectedDocked
    ? 100
    : isSelectedAtGate
    ? 98
    : activeConsignment?.progress
    ? Math.max(8, Math.min(96, Number(activeConsignment.progress)))
    : 25;

  const isDecisionLocked =
    activeConsignment && activeConsignment.receiverDisposition !== "PENDING";

  return (
    <div className="monitoring-view">
      {/* ── 1. Page Header ── */}
      <div className="monitoring-header">
        <h1>Auditor Monitoring &amp; Receiving Gate</h1>
        <p>
          Track facility consignments, inspect telemetry, contact assigned drivers, and execute receiving decisions
        </p>
      </div>

      {/* ── 2. Top Stats Strip ── */}
      <div className="monitoring-stats-strip">
        <div className="monitoring-stat-card">
          <div className="stat-icon-wrap stat-icon-wrap--cyan">
            <Truck size={22} className="text-cyan" />
          </div>
          <div className="stat-info">
            <div className="stat-val">{inTransitCount}</div>
            <div className="stat-lbl">Vehicles on the road</div>
          </div>
        </div>

        <div className="monitoring-stat-card">
          <div className="stat-icon-wrap stat-icon-wrap--amber">
            <AlertTriangle size={22} className="text-amber" />
          </div>
          <div className="stat-info">
            <div className="stat-val">{attentionCount}</div>
            <div className="stat-lbl">Need attention</div>
          </div>
        </div>

        <div className="monitoring-stat-card">
          <div className="stat-icon-wrap stat-icon-wrap--rose">
            <AlertOctagon size={22} className="text-rose" />
          </div>
          <div className="stat-info">
            <div className="stat-val">{criticalTempCount}</div>
            <div className="stat-lbl">Critical temperature</div>
          </div>
        </div>
      </div>

      {/* ── 3. Middle Main Grid: Map on Left, Vehicles on Right ── */}
      <div className="monitoring-main-grid">
        <div className="monitoring-map-card">
          <ShipmentMap
            consignments={filteredConsignments}
            activeId={activeConsignment?.id}
            onSelect={handleSelect}
            theme={theme}
          />
        </div>

        <div className="vehicles-panel">
          <div className="vehicles-panel__header" style={{ flexDirection: "column", alignItems: "stretch", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3>Facility Assignments ({filteredConsignments.length})</h3>
              {filter === MONITORING_FILTERS.REJECTED_QUARANTINED && (
                <span className="badge badge--quarantined" style={{ fontSize: "0.7rem" }}>
                  Rejected &amp; Quarantined
                </span>
              )}
            </div>
            <div className="vehicles-panel__filter-chips" style={{ flexWrap: "wrap", gap: "5px" }}>
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`filter-chip ${filter === opt.key ? "filter-chip--active" : ""}`}
                  onClick={() => setFilter(opt.key)}
                >
                  {opt.label} ({counts[opt.key]})
                </button>
              ))}
            </div>
          </div>

          <div className="vehicles-panel__list">
            {filteredConsignments.length === 0 ? (
              <div style={{ padding: "24px 12px", textAlign: "center", color: "var(--text-muted, #94a3b8)", fontSize: "0.84rem" }}>
                No consignments match the selected filter ({filter}).
              </div>
            ) : (
              filteredConsignments.map((c) => {
                const isActive = c.id === activeConsignment?.id;
                const isDocked = isDockedCheck(c);
                const isAtGate = isAtGateCheck(c);
                const inSpec =
                  c.currentTemp >= c.targetTempBand?.min &&
                  c.currentTemp <= c.targetTempBand?.max;
                const hasExcursion = c.transitExcursionCount > 0;

                return (
                  <div
                    key={c.id}
                    className={`vehicle-card ${isActive ? "vehicle-card--active" : ""} ${
                      hasExcursion ? "vehicle-card--excursion" : ""
                    }`}
                    onClick={() => handleSelect(c.id)}
                  >
                    <div className="vehicle-card__row-top">
                      <span className="vehicle-card__id">
                        {c.id} · {c.vehicleId}
                      </span>
                      <div className="vehicle-card__temp-group">
                        <span
                          className={`vehicle-card__temp mono ${
                            inSpec ? "text-emerald" : "text-rose"
                          }`}
                        >
                          {c.currentTemp > 0 ? "+" : ""}
                          {c.currentTemp}°C
                        </span>
                        <span
                          className={`vehicle-card__badge ${
                            c.receiverDisposition === "ADMITTED"
                              ? "badge--docked"
                              : c.receiverDisposition === "REJECTED" ||
                                c.receiverDisposition === "QUARANTINED"
                              ? "badge--critical"
                              : isDocked
                              ? "badge--docked"
                              : isAtGate
                              ? "badge--gate"
                              : "badge--intransit"
                          }`}
                        >
                          {c.receiverDisposition !== "PENDING"
                            ? c.receiverDisposition
                            : isDocked
                            ? "Docked"
                            : isAtGate
                            ? "At Gate"
                            : "In Transit"}
                        </span>
                      </div>
                    </div>
                    <div className="vehicle-card__row-bottom" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                      <span className="vehicle-card__cargo" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>
                        {c.drugName} · {c.carrierDriver}
                      </span>
                      <span className="vehicle-card__loc-tag" style={{ flexShrink: 0, whiteSpace: "nowrap" }}>
                        {(c.originCity || String(c.origin || "").split(",")[0] || "").trim()} → {(c.destinationCity || "Pune").trim()}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ── 4. Selected Shipment Complete Details & Receiving Actions ── */}
      {activeConsignment && (
        <div className="monitoring-detail-panel">
          <div className="detail-header">
            <div className="detail-title-group">
              <h2>
                {activeConsignment.id} · {activeConsignment.vehicleId} · {activeConsignment.drugName}
              </h2>
              <div className="detail-subtitle">
                <span>{activeConsignment.origin}</span>
                <span className="route-arrow">→</span>
                <span>
                  {isSelectedDocked
                    ? activeConsignment.dockLocation || activeConsignment.facilityName
                    : isSelectedAtGate
                    ? `${activeConsignment.destinationCity || "Facility"} Gate B`
                    : activeConsignment.facilityName}
                </span>
                <span className="dot-divider">·</span>
                <span>Driver: <strong>{activeConsignment.carrierDriver}</strong></span>
                <span className="dot-divider">·</span>
                <span className="mono">
                  <Phone size={12} style={{ verticalAlign: "middle", marginRight: "4px" }} />
                  {activeConsignment.carrierPhone || "N/A"}
                </span>
                <span className="dot-divider">·</span>
                <span className="text-cyan font-bold">
                  {isSelectedDocked
                    ? "Delivery Completed (Docked)"
                    : isSelectedAtGate
                    ? "Arrived at Gate"
                    : `${tripProgress}% route progress`}
                </span>
              </div>
            </div>

            <div className="detail-actions" style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
              {/* Contact Driver Action */}
              {activeConsignment.workerId && (
                <button
                  type="button"
                  className="btn-view-ledger"
                  onClick={() => setMessagingContext({
                    driverId: activeConsignment.workerId,
                    shipmentId: activeConsignment.id,
                  })}
                  title={`Message ${activeConsignment.carrierDriver}`}
                >
                  <MessageSquare size={14} />
                  <span>Contact Driver</span>
                </button>
              )}

              {/* Disposition Pill */}
              <span
                className={`detail-status-pill ${
                  activeConsignment.receiverDisposition === "ADMITTED"
                    ? "pill--docked"
                    : activeConsignment.receiverDisposition === "REJECTED" ||
                      activeConsignment.receiverDisposition === "QUARANTINED"
                    ? "pill--critical"
                    : isSelectedDocked
                    ? "pill--docked"
                    : isSelectedAtGate
                    ? "pill--gate"
                    : "pill--intransit"
                }`}
              >
                Disposition: {activeConsignment.receiverDisposition}
              </span>

              {/* 3-Stage Arrival / Docking Workflow */}
              {isSelectedDocked ? (
                <button
                  type="button"
                  className="btn-view-ledger"
                  onClick={() => handleNavigate("ledger")}
                >
                  <ExternalLink size={14} />
                  <span>View in Intake Ledger</span>
                </button>
              ) : isSelectedAtGate ? (
                <button
                  type="button"
                  className="btn-dock-cargo btn-dock-ready"
                  onClick={() => handleDockCargo(activeConsignment.id)}
                >
                  <CheckCircle2 size={15} />
                  <span>Authorize &amp; Dock at Bay</span>
                </button>
              ) : (
                <div className="en-route-actions">
                  <button
                    type="button"
                    className="btn-dock-locked"
                    disabled
                    title={`Vehicle is currently ${activeConsignment.remainingDistanceKm || "42"} km away.`}
                  >
                    <Lock size={13} />
                    <span>Docking Locked</span>
                  </button>
                  <button
                    type="button"
                    className="btn-gate-arrival"
                    onClick={() => handleArriveAtGate(activeConsignment.id)}
                  >
                    <MapPin size={13} className="text-cyan" />
                    <span>Simulate Gate Arrival</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 4 Sensor Telemetry Tiles */}
          <div className="detail-metrics-grid">
            <div className="metric-tile">
              <div className="metric-tile__lbl">Temperature</div>
              <div
                className={`metric-tile__val ${
                  isSelectedInSpec ? "text-emerald" : "text-rose"
                }`}
              >
                {activeConsignment.currentTemp > 0 ? "+" : ""}
                {activeConsignment.currentTemp}°C
              </div>
              <div className="metric-tile__sub">
                Target: {activeConsignment.targetTempBand?.min}° to{" "}
                {activeConsignment.targetTempBand?.max}°C
              </div>
            </div>

            <div className="metric-tile">
              <div className="metric-tile__lbl">Humidity</div>
              <div className="metric-tile__val">{activeConsignment.currentHumidity}%</div>
              <div className="metric-tile__sub">Relative Humidity</div>
            </div>

            <div className="metric-tile">
              <div className="metric-tile__lbl">Lifecycle &amp; Timestamps</div>
              <div className="metric-tile__val text-cyan" style={{ fontSize: "1.05rem" }}>
                {activeConsignment.displayStatus || activeConsignment.status}
              </div>
              <div className="metric-tile__sub">
                <Clock size={11} style={{ verticalAlign: "middle", marginRight: "4px" }} />
                Started: {activeConsignment.tripStartTime}
                {activeConsignment.dockArrivalTime ? ` · Docked: ${activeConsignment.dockArrivalTime}` : ""}
              </div>
            </div>

            <div className="metric-tile">
              <div className="metric-tile__lbl">Speed &amp; Cargo</div>
              <div className="metric-tile__val text-cyan">
                {isSelectedDocked || isSelectedAtGate
                  ? "0 km/h"
                  : `${activeConsignment.currentSpeedKmh || 48} km/h`}
              </div>
              <div className="metric-tile__sub">
                {activeConsignment.category} · {activeConsignment.transitExcursionCount} excursion(s)
              </div>
            </div>
          </div>

          <AiPredictionCard
            telemetry={activeConsignment.timeSeriesData}
            tempMax={activeConsignment.targetTempBand?.max}
            batchId={activeConsignment.id}
            theme={contextTheme}
          />

          {/* Inspection / Disposition Info & Receiving Decision Actions */}
          <div
            style={{
              marginTop: "14px",
              padding: "14px",
              borderRadius: "10px",
              background: "var(--bg-card-alt)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.86rem", fontWeight: 700 }}>
                <FileText size={15} className="text-cyan" />
                <span>Receiving Inspection &amp; Decision Gate</span>
              </div>
              <span className="mono" style={{ fontSize: "0.74rem", color: "var(--text-muted, #94a3b8)" }}>
                Auditor: {activeConsignment.auditor}
                {activeConsignment.auditedAt
                  ? ` · Decided: ${new Date(activeConsignment.auditedAt).toLocaleString("en-IN")}`
                  : ""}
              </span>
            </div>

            {(activeConsignment.notes || activeConsignment.quarantineReason || activeConsignment.storageLocation) && (
              <div style={{ fontSize: "0.8rem", color: "var(--text-secondary, #cbd5e1)", lineHeight: 1.5 }}>
                {activeConsignment.storageLocation && (
                  <div>
                    <strong>Allocated Storage:</strong> {activeConsignment.storageLocation}
                  </div>
                )}
                {activeConsignment.quarantineReason && (
                  <div style={{ color: "var(--cg-danger)" }}>
                    <strong>Reason:</strong> {activeConsignment.quarantineReason}{" "}
                    {activeConsignment.capaCode ? `(${activeConsignment.capaCode})` : ""}
                  </div>
                )}
                {activeConsignment.quarantineBay && (
                  <div>
                    <strong>Hold Location:</strong> {activeConsignment.quarantineBay}
                  </div>
                )}
                {activeConsignment.notes && (
                  <div>
                    <strong>Audit Notes:</strong> {activeConsignment.notes}
                  </div>
                )}
              </div>
            )}

            {isDecisionLocked ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  color:
                    activeConsignment.receiverDisposition === "ADMITTED"
                      ? "var(--cg-success)"
                      : "var(--cg-danger)",
                }}
              >
                {activeConsignment.receiverDisposition === "ADMITTED" ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <ShieldAlert size={16} />
                )}
                <span>
                  Decision Locked: Shipment {activeConsignment.id} has been{" "}
                  {activeConsignment.receiverDisposition}. Duplicate decisions are disabled.
                </span>
              </div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                {isAssignmentDocked(activeConsignment) ? (
                  <>
                    <button
                      type="button"
                      className="btn-disposition btn-disposition--admit"
                      onClick={() => setAdmitTarget(activeConsignment)}
                    >
                      <CheckCircle2 size={16} />
                      <span>Admit</span>
                    </button>
                    <button
                      type="button"
                      className="btn-disposition btn-disposition--quarantine"
                      onClick={() => setDecisionModal({ consignment: activeConsignment, mode: "REJECTED" })}
                    >
                      <AlertOctagon size={16} />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      className="btn-disposition btn-disposition--quarantine"
                      onClick={() => setDecisionModal({ consignment: activeConsignment, mode: "QUARANTINED" })}
                    >
                      <ShieldAlert size={16} />
                      <span>Quarantine</span>
                    </button>
                  </>
                ) : (
                  <span className="decision-gate-note">Admit, Reject, and Quarantine become available after this assignment is docked.</span>
                )}
              </div>
            )}
          </div>

          {/* Telemetry Status Bar */}
          <div className="detail-footer-telemetry">
            <div className="telemetry-badges">
              <span className="telemetry-badge">
                <Wifi size={13} className="text-emerald" />
                <span>IoT 5G Gateway Active</span>
              </span>
              <span className="telemetry-badge">
                <BatteryCharging size={13} className="text-cyan" />
                <span>Sensor Battery 98%</span>
              </span>
              <span className="telemetry-badge">
                <Radio size={13} className="text-emerald animate-pulse" />
                <span>Live Telemetry Synchronized</span>
              </span>
            </div>
            <div className="telemetry-id mono">BATCH ID: {activeConsignment.id}</div>
          </div>
        </div>
      )}
    </div>
  );
}