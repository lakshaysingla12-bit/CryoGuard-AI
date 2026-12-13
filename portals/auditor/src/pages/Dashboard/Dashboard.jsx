import PageHeader from "@shared/components/Feedback/PageHeader.jsx";
import KPIStrip from "@auditor/components/KPIStrip.jsx";
import ShipmentMap from "@auditor/components/ShipmentMap.jsx";
import IntakeLedger from "@auditor/components/IntakeLedger.jsx";
import InspectionPanel from "@auditor/components/InspectionPanel.jsx";
import { useAuditor } from "@auditor/context/AuditorContext.jsx";

export default function DashboardPage() {
  const {
    activeLiveConsignments,
    activeDashboardConsignment,
    kpiFilter,
    dispatch,
    navigate,
    theme,
    handleSelect,
    handleAddAuditNote,
    setAdmitTarget,
    setDecisionModal,
    setGrnTarget,
    loadingData,
    consignments,
  } = useAuditor();

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live overview of active cold-chain receiving operations" />

      <KPIStrip
        consignments={consignments}
        activeFilter={kpiFilter}
        onFilterChange={(filter) => dispatch({ type: "consignments/setKpiFilter", payload: filter })}
        onNavigateMonitoringFilter={(filterKey) =>
          navigate(`/monitoring?filter=${encodeURIComponent(filterKey)}`)
        }
      />

      <div className="content-grid">
        <div className="content-grid__map">
          <ShipmentMap
            consignments={activeLiveConsignments}
            activeId={activeDashboardConsignment?.id}
            onSelect={handleSelect}
            theme={theme}
          />
        </div>
        <div className="content-grid__ledger">
          <IntakeLedger
            consignments={consignments}
            activeId={activeDashboardConsignment?.id}
            onSelect={handleSelect}
            filterType={kpiFilter}
          />
        </div>
      </div>

      {loadingData && consignments.length === 0 ? (
        <div className="empty-state">Loading live facility telemetry…</div>
      ) : (
        <InspectionPanel
          consignment={activeDashboardConsignment}
          onOpenAdmit={(c) => setAdmitTarget(c)}
          onOpenReject={(c) => setDecisionModal({ consignment: c, mode: "REJECTED" })}
          onOpenQuarantine={(c) => setDecisionModal({ consignment: c, mode: "QUARANTINED" })}
          onPreviewGRN={(c) => setGrnTarget(c)}
          onAddAuditNote={handleAddAuditNote}
        />
      )}
    </>
  );
}