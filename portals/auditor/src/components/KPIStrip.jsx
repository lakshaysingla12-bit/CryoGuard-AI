import React from "react";
import { useSelector } from "react-redux";
import { Package, ShieldCheck, AlertOctagon, Activity } from "lucide-react";

export default function KPIStrip({
  consignments: propConsignments,
  activeFilter,
  onFilterChange,
  onNavigateMonitoringFilter,
}) {
  const reduxConsignments = useSelector((state) => state.consignments?.items);
  const consignments = propConsignments || reduxConsignments || [];

  const pendingActive = consignments.filter((c) => c.receiverDisposition === "PENDING");
  const admittedList = consignments.filter((c) => c.receiverDisposition === "ADMITTED");
  const rejectedList = consignments.filter((c) => c.receiverDisposition === "REJECTED");
  const quarantinedList = consignments.filter((c) => c.receiverDisposition === "QUARANTINED");
  const rejectedOrQuarantinedCount = rejectedList.length + quarantinedList.length;

  const totalExcursions = consignments.reduce(
    (acc, c) => acc + Number(c.transitExcursionCount || 0),
    0
  );
  const totalDataPoints = consignments.reduce(
    (acc, c) => acc + (c.timeSeriesData?.length || 0),
    0
  );
  const compliantPoints = consignments.reduce((acc, c) => {
    const inSpec = (c.timeSeriesData || []).filter(
      (dp) => dp.temp >= c.targetTempBand.min && dp.temp <= c.targetTempBand.max
    ).length;
    return acc + inSpec;
  }, 0);
  const compliancePercent =
    totalDataPoints > 0
      ? ((compliantPoints / totalDataPoints) * 100).toFixed(1)
      : "100.0";

  const handleCardClick = (filterKey, monitoringFilter) => {
    if (onNavigateMonitoringFilter && monitoringFilter) {
      onNavigateMonitoringFilter(monitoringFilter);
      return;
    }
    if (onFilterChange) {
      onFilterChange(activeFilter === filterKey ? "ALL" : filterKey);
    }
  };

  return (
    <div className="kpi-strip">
      {/* 1. Active Inbound Assignments */}
      <div
        className={`kpi-card kpi-card--cyan ${activeFilter === "ALL" ? "kpi-card--selected" : ""}`}
        onClick={() => handleCardClick("ALL", "ACTIVE")}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && handleCardClick("ALL", "ACTIVE")}
        title="Click to open active assignments in Monitoring"
      >
        <div className="kpi-card__metric">
          <Package size={18} className="kpi-card__icon text-cyan" />
          <div>
            <div className="kpi-card__value">{pendingActive.length}</div>
            <div className="kpi-card__label">Active Live Assignments</div>
          </div>
        </div>
        <div className="kpi-card__sub">
          {pendingActive.length} awaiting receiving decision ({consignments.length} total)
        </div>
      </div>

      {/* 2. Cleared & Admitted */}
      <div
        className={`kpi-card kpi-card--emerald ${
          activeFilter === "ADMITTED" ? "kpi-card--selected" : ""
        }`}
        onClick={() => handleCardClick("ADMITTED", "ADMITTED")}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && handleCardClick("ADMITTED", "ADMITTED")}
        title="Click to inspect Admitted shipments in Monitoring"
      >
        <div className="kpi-card__metric">
          <ShieldCheck size={18} className="kpi-card__icon text-emerald" />
          <div>
            <div className="kpi-card__value">{admittedList.length}</div>
            <div className="kpi-card__label">Cleared &amp; Admitted</div>
          </div>
        </div>
        <div className="kpi-card__sub">View cleared shipments in Monitoring →</div>
      </div>

      {/* 3. Rejected & Quarantined */}
      <div
        className={`kpi-card kpi-card--rose ${
          activeFilter === "QUARANTINED" ? "kpi-card--selected" : ""
        }`}
        onClick={() => handleCardClick("QUARANTINED", "REJECTED_QUARANTINED")}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && handleCardClick("QUARANTINED", "REJECTED_QUARANTINED")}
        title="Click to inspect Rejected & Quarantined shipments in Monitoring"
      >
        <div className="kpi-card__metric">
          <AlertOctagon size={18} className="kpi-card__icon text-rose" />
          <div>
            <div className="kpi-card__value">{rejectedOrQuarantinedCount}</div>
            <div className="kpi-card__label">Rejected &amp; Quarantined</div>
          </div>
        </div>
        <div className="kpi-card__sub">
          {rejectedList.length} rejected · {quarantinedList.length} quarantined · {totalExcursions} excursion(s)
        </div>
      </div>

      {/* 4. Thermal Compliance Integrity */}
      <div
        className={`kpi-card kpi-card--amber ${
          activeFilter === "EXCURSIONS" ? "kpi-card--selected" : ""
        }`}
        onClick={() => handleCardClick("EXCURSIONS", "ALL")}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === "Enter" && handleCardClick("EXCURSIONS", "ALL")}
        title="Click to inspect all shipments in Monitoring"
      >
        <div className="kpi-card__metric">
          <Activity size={18} className="kpi-card__icon text-amber" />
          <div>
            <div className="kpi-card__value">{compliancePercent}%</div>
            <div className="kpi-card__label">Thermal Compliance Integrity</div>
          </div>
        </div>
        <div className="kpi-card__sub">
          {compliantPoints} / {totalDataPoints} data points compliant
        </div>
      </div>
    </div>
  );
}
