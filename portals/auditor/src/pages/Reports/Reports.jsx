import GRNReportsView from "@auditor/components/GRNReportsView.jsx";
import { useAuditor } from "@auditor/context/AuditorContext.jsx";

export default function ReportsPage() {
  const {
    consignments,
    setGrnTarget,
    addToast,
  } = useAuditor();

  return (
    <GRNReportsView
      consignments={consignments}
      onPreviewGRN={(c) => setGrnTarget(c)}
      onToast={addToast}
    />
  );
}