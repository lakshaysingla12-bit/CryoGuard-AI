import React, { useState } from "react";
import { useSelector } from "react-redux";
import { Search, Calendar, ClipboardList } from "lucide-react";
import { predictThermalBreach } from "../../../../src/utils/aiPredictor";

export default function IntakeLedger({
  consignments: propConsignments,
  activeId,
  onSelect,
  filterType,
}) {
  const reduxConsignments = useSelector((state) => state.consignments?.items);
  const consignments = propConsignments || reduxConsignments || [];

  const [localSearch, setLocalSearch] = useState("");

  const filtered = consignments.filter((c) => {
    const fields = [c.id, c.grnId, c.drugName, c.vehicleId, c.carrierDriver, c.companyName, c.status];
    const matchSearch =
      fields.some((value) => String(value || "").toLowerCase().includes(localSearch.toLowerCase()));

    if (filterType === "ADMITTED") return matchSearch && c.receiverDisposition === "ADMITTED";
    if (filterType === "QUARANTINED") return matchSearch && c.receiverDisposition === "QUARANTINED";
    if (filterType === "EXCURSIONS") return matchSearch && c.transitExcursionCount > 0;
    return matchSearch;
  });

  return (
    <section className="ledger-section">
      <div className="ledger-table-wrap">
        <div className="section-header-compact" style={{ flexWrap: "wrap", gap: "8px" }}>
          <div className="title-group" style={{ flexWrap: "wrap", gap: "8px" }}>
            <ClipboardList size={16} className="text-cyan" />
            <h2>Master Intake Ledger</h2>
            <span className="today-badge" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
              <Calendar size={11} />
              {consignments.length} shipment records
            </span>
          </div>

          <div className="compact-search" style={{ minWidth: 0, flex: "1 1 180px", maxWidth: "100%" }}>
            <Search size={14} className="text-muted" />
            <input
              type="text"
              placeholder="Search GRN, shipment, supplier, vehicle..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>GRN / Shipment</th>
                <th>Vehicle</th>
                <th>Arrival</th>
                <th>Cargo / Supplier</th>
                <th>Arrival Temp</th>
                <th>Excursions</th>
                <th>Inspection Status</th>
                <th>Assigned Auditor</th>
                <th>Final Decision</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="empty-table-cell">
                    No shipment records match this search.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const isInSpec =
                    Number.isFinite(c.currentTemp) && c.currentTemp >= c.targetTempBand.min && c.currentTemp <= c.targetTempBand.max;
                  const isActive = activeId === c.id;
                  const prediction = predictThermalBreach(
                    c.timeSeriesData,
                    c.targetTempBand?.max
                  );

                  return (
                    <tr
                      key={c.id}
                      className={isActive ? "row--active" : ""}
                      onClick={() => onSelect(c.id)}
                    >
                      <td>
                        <span className="batch-id mono">{c.grnId || `GRN-${c.id}`}</span>
                        <small className="ledger-subline mono">{c.id}</small>
                      </td>
                      <td>
                        <div className="vehicle-cell">
                          <div className="vid mono">{c.vehicleId}</div>
                          <div className="origin">{c.carrierDriver}</div>
                        </div>
                      </td>
                      <td><span className="mono">{c.date || "Date unavailable"}</span><small className="ledger-subline">{c.dockArrivalTime || c.tripStartTime || "Time unavailable"}</small></td>
                      <td>
                        <div className="drug-cell">
                          <div className="name">{c.drugName}</div>
                          <div className="band mono">
                            Target: {c.targetTempBand.min}° to {c.targetTempBand.max}{c.targetTempBand.unit || "°C"}
                          </div>
                          <div className="origin">{c.companyName || c.origin}</div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`temp-value ${
                            isInSpec ? "temp-value--safe" : "temp-value--breach"
                          }`}
                        >
                          {Number.isFinite(c.currentTemp) ? `${c.currentTemp > 0 ? "+" : ""}${c.currentTemp}°C` : "No reading"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px", alignItems: "flex-start" }}>
                          {!c.transitExcursionCount ? (
                            <span className="badge badge--safe">Safe</span>
                          ) : (
                            <span className="badge badge--breach">
                              ⚠ {c.transitExcursionCount} Breach(es)
                            </span>
                          )}
                          {prediction.riskLevel !== "SAFE" && (
                            <span
                              style={{
                                fontSize: "0.66rem",
                                fontWeight: 700,
                                padding: "2px 6px",
                                borderRadius: "4px",
                                color: prediction.riskLevel === "CRITICAL" ? "#f43f5e" : "#f59e0b",
                                background:
                                  prediction.riskLevel === "CRITICAL"
                                    ? "rgba(244, 63, 94, 0.14)"
                                    : "rgba(245, 158, 11, 0.14)",
                                border:
                                  prediction.riskLevel === "CRITICAL"
                                    ? "1px solid rgba(244, 63, 94, 0.35)"
                                    : "1px solid rgba(245, 158, 11, 0.35)",
                              }}
                            >
                              AI {prediction.riskLevel} · ~{prediction.minutesToBreach}m
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge badge--${c.receiverDisposition.toLowerCase()}`}
                        >
                          {c.status || (c.isDocked ? "Under Inspection" : c.gateArrived ? "Arrived at Facility" : "In Transit")}
                        </span>
                      </td>
                      <td>{c.auditor || "Unassigned"}</td>
                      <td><span className={`badge badge--${c.receiverDisposition.toLowerCase()}`}>{c.receiverDisposition === "PENDING" ? "Pending Decision" : c.receiverDisposition}</span></td>
                      <td>
                        <button
                          className="btn-inspect"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect(c.id);
                            const el = document.getElementById("inspection-hub");
                            if (el) el.scrollIntoView({ behavior: "smooth" });
                          }}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
