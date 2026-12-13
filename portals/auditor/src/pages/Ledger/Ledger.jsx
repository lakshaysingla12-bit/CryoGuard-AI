import IntakeLedgerView from "@auditor/components/IntakeLedgerView.jsx";
import { useAuditor } from "@auditor/context/AuditorContext.jsx";

export default function LedgerPage() {
  const {
    consignments,
    activeId,
    handleSelect,
    setAdmitTarget,
    setDecisionModal,
    addToast,
  } = useAuditor();

  return (
    <IntakeLedgerView
      consignments={consignments}
      activeId={activeId}
      onSelect={handleSelect}
      onOpenAdmit={(c) => setAdmitTarget(c)}
      onOpenQuarantine={(c) => setDecisionModal({ consignment: c, mode: "REJECTED" })}
      onToast={addToast}
    />
  );
}