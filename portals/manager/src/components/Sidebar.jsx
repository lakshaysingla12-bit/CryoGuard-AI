import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Boxes,
  Cpu,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Radio,
  Settings,
  Snowflake,
  Truck,
  Users,
  UserRound,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";

const menuItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/monitoring", label: "Monitoring", icon: Radio },
  { path: "/shipments", label: "Shipments", icon: Package },
  { path: "/inventory", label: "Inventory", icon: Boxes },
  { path: "/vehicles", label: "Vehicles", icon: Truck },
  { path: "/alerts", label: "Alerts", icon: Bell, showAlertCount: true },
  { path: "/ai", label: "AI Predictions", icon: Cpu },
  { path: "/reports", label: "Reports", icon: FileText },
  { path: "/users", label: "Drivers & Team", icon: Users, managerOnly: true },
  { path: "/my-profile", label: "My Profile", icon: UserRound },
  { path: "/settings", label: "Settings", icon: Settings },
];

function getInitials(name = "MG") {
  return String(name || "MG")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase();
}

function Sidebar() {
  const [collapsed, setCollapsed] = useState(true);
  const { user, logout } = useAuth();
  const { summary, connected } = useLive();
  const navigate = useNavigate();

  const items = menuItems.filter(
    (item) => !item.managerOnly || user?.role === "Manager"
  );

  const userName = user?.name || "Manager";
  const initials = getInitials(userName);

  return (
    <aside className={`sidebar${collapsed ? " sidebar-collapsed" : ""}`}>
      <div className="brand" title={collapsed ? "CryoGuard AI" : undefined}>
        <span className="brand-icon" aria-hidden="true">
          <Snowflake size={20} strokeWidth={2} />
        </span>

        {!collapsed && (
          <span className="brand-name">
            CryoGuard <span className="brand-ai">AI</span>
          </span>
        )}
      </div>

      <nav className="nav flex-column" aria-label="Manager Navigation">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/"}
            title={collapsed ? item.label : undefined}
            aria-label={item.label}
            data-tooltip={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              "side-link" + (isActive ? " active" : "")
            }
          >
            <item.icon size={19} strokeWidth={1.75} />
            {!collapsed && <span className="side-link-label">{item.label}</span>}

            {item.showAlertCount && summary?.openAlerts > 0 && (
              <span className="badge rounded-pill bg-danger ms-auto">
                {summary.openAlerts}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer-stack">
        <div
          className="link-status"
          title={connected ? "Live data connected" : "Reconnecting…"}
          aria-label={connected ? "Live data connected" : "Reconnecting…"}
        >
          <span className={`status-dot ${connected ? "on" : "off"}`} />
          {!collapsed && (
            <span>{connected ? "Live data connected" : "Reconnecting..."}</span>
          )}
        </div>

        <button
          type="button"
          className="sidebar-profile-btn"
          onClick={() => navigate("/my-profile")}
          title={`${userName} · Profile`}
          aria-label="My Profile"
          data-tooltip={collapsed ? userName : undefined}
        >
          <span className="sidebar-avatar-circle">{initials}</span>
          {!collapsed && (
            <span className="sidebar-profile-copy">
              <strong>{userName}</strong>
              <small>{user?.companyName || "Manager"}</small>
            </span>
          )}
        </button>

        <button
          type="button"
          className="sidebar-action-btn"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          data-tooltip={collapsed ? "Expand menu" : undefined}
        >
          {collapsed ? (
            <ArrowRight size={18} strokeWidth={1.75} />
          ) : (
            <ArrowLeft size={18} strokeWidth={1.75} />
          )}
          {!collapsed && <span>Collapse</span>}
        </button>

        <button
          type="button"
          className="sidebar-action-btn sidebar-logout-btn"
          onClick={logout}
          aria-label="Log out"
          title="Log out"
          data-tooltip={collapsed ? "Log out" : undefined}
        >
          <LogOut size={18} strokeWidth={1.75} />
          {!collapsed && <span>Log out</span>}
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
