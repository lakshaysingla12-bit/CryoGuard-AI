import { AlertTriangle } from "lucide-react";

export function Loading() {
  return (
    <div className="text-center text-secondary py-5">
      <div className="spinner-border spinner-border-sm me-2" />
      Loading...
    </div>
  );
}

export function ErrorMessage({ message }) {
  if (!message) return null;
  return (
    <div className="alert alert-danger py-2 d-flex align-items-center gap-2" role="alert">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
