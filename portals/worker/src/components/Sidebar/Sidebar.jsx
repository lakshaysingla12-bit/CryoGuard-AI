import {
  LayoutDashboard,
  Snowflake,
  Radar,
  Truck,
  Bell,
  History,
  Settings,
  ChevronLeft,
  PanelLeftOpen,
} from "lucide-react";

import { useNavigate, useLocation } from "react-router-dom";
import { useWorker } from "../../context/WorkerContext";

import "./Sidebar.css";

const icons = {
  LayoutDashboard,
  Radar,
  Truck,
  Bell,
  History,
  Settings,
};

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: "LayoutDashboard", path: "/dashboard" },
  { id: "monitoring", label: "Monitoring", icon: "Radar", path: "/monitoring" },
  { id: "shipments", label: "My Shipments", icon: "Truck", path: "/shipments" },
  { id: "alerts", label: "Alerts", icon: "Bell", path: "/alerts", showAlertBadge: true },
  { id: "history", label: "Shipment History", icon: "History", path: "/history" },
  { id: "settings", label: "Settings", icon: "Settings", path: "/settings" },
];

export default function Sidebar({ collapsed, onToggle }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { openAlertsCount } = useWorker();

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-header">
        <span className="logo-icon">
          <Snowflake size={18} />
        </span>

        <span className="logo-text">
          CryoGuard <span>AI</span>
        </span>

        <button
          className="sidebar-toggle"
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = icons[item.icon];

          const isActive =
            location.pathname === item.path ||
            (item.id === "dashboard" && location.pathname === "/") ||
            (item.id === "history" && location.pathname === "/users");

          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? "active-nav-item" : ""}`}
              onClick={() => navigate(item.path)}
              title={item.label}
              aria-label={item.label}
            >
              <Icon size={17} />

              <span className="nav-label">{item.label}</span>

              {item.showAlertBadge && openAlertsCount > 0 && (
                <span className="badge">{openAlertsCount}</span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
