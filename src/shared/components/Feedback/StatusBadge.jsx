const STATUS_COLORS = {
  Normal: "success",
  "In Transit": "info",
  Delivered: "success",
  Success: "success",
  Active: "success",
  Assigned: "secondary",
  "In Progress": "info",
  Completed: "success",
  Idle: "secondary",
  Warning: "warning",
  Delayed: "warning",
  Medium: "warning",
  Critical: "danger",
  High: "danger",
  Low: "success",
  "Low stock": "warning",
  "In stock": "success",
  "Needs review": "warning",
  Accepted: "success",
  Rejected: "danger",
  Compliant: "success",
  "Non-compliant": "danger",
};

export default function StatusBadge({ status }) {
  const color = STATUS_COLORS[status] || "secondary";
  return (
    <span className={`badge bg-${color}-subtle text-${color}-emphasis border border-${color}-subtle`}>
      {status}
    </span>
  );
}
