import { AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function AlertIcon({ severity }) {
  if (severity === "Critical") {
    return <AlertOctagon size={19} strokeWidth={1.8} className="alert-icon text-danger" aria-hidden="true" />;
  }
  if (severity === "Warning") {
    return <AlertTriangle size={19} strokeWidth={1.8} className="alert-icon text-warning" aria-hidden="true" />;
  }
  return <CheckCircle2 size={19} strokeWidth={1.8} className="alert-icon text-success" aria-hidden="true" />;
}
