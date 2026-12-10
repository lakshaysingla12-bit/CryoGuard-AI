import {
  AlertOctagon,
  AlertTriangle,
  BadgeCheck,
  Bell,
  Boxes,
  CheckCircle2,
  Clock,
  FileText,
  ParkingSquare,
  Snowflake,
  Thermometer,
  Truck,
  Wrench,
} from "lucide-react";

const ICON_MAP = {
  "bi-box-seam": Boxes,
  "bi-truck": Truck,
  "bi-thermometer-half": Thermometer,
  "bi-thermometer-high": Thermometer,
  "bi-thermometer-snow": Snowflake,
  "bi-clock-history": Clock,
  "bi-exclamation-triangle": AlertTriangle,
  "bi-exclamation-octagon": AlertOctagon,
  "bi-check-circle": CheckCircle2,
  "bi-bell": Bell,
  "bi-file-earmark-text": FileText,
  "bi-patch-check": BadgeCheck,
  "bi-p-square": ParkingSquare,
  "bi-wrench-adjustable": Wrench,
};

// Summary card at the top of a page. color: success, info, danger, warning, primary
function StatsRow({ icon, color = "info", value, label, note }) {
  const IconComp = ICON_MAP[icon] || Boxes;
  return (
    <div className="card-box stats-card h-100">
      <div className="d-flex align-items-center gap-3">
        <span className={"stat-icon stat-icon--" + color}>
          <IconComp size={20} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="stat-value">{value}</div>
          <div className="stat-label">{label}</div>
        </div>
      </div>
      {note && <small className="text-secondary d-block mt-3">{note}</small>}
    </div>
  );
}

export default StatsRow;
