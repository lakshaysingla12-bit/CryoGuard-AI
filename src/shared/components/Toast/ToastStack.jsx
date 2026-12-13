import { CheckCircle2, AlertTriangle, AlertOctagon, Info, X } from "lucide-react";

/**
 * Unified Toast Notification stack supporting Manager, Worker, and Auditor toasts.
 */
export default function ToastStack({ toasts = [], onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="cg-toast-stack" aria-live="polite">
      {toasts.map((t) => {
        const type = t.type || t.kind || (t.level === "Critical" ? "critical" : "info");
        const Icon =
          type === "success"
            ? CheckCircle2
            : type === "error" || type === "critical"
            ? AlertOctagon
            : type === "warning"
            ? AlertTriangle
            : Info;

        return (
          <div key={t.id} className={`cg-toast cg-toast--${type}`} role="status">
            <Icon size={17} className="cg-toast__icon" aria-hidden="true" />
            <div className="cg-toast__body">
              {(t.title || t.type) && (
                <div className="cg-toast__title">{t.title || t.type}</div>
              )}
              {(t.message || t.vehicleId) && (
                <div className="cg-toast__msg">
                  {[t.vehicleId, t.message].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
            {onDismiss && (
              <button
                type="button"
                className="cg-toast__close"
                onClick={() => onDismiss(t.id)}
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
