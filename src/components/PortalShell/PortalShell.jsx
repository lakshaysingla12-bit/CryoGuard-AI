import {
  Snowflake,
  ChevronLeft,
  PanelLeftOpen,
  Bell,
  Sun,
  Moon,
  LogOut,
  Search,
  Building2,
  Truck,
  ShieldCheck,
} from "lucide-react";
import "./portalShell.css";

function getInitials(name = "CG") {
  return String(name || "CG")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase();
}

export default function PortalShell({
  portalRole = "manager",
  theme = "dark",
  onToggleTheme,
  collapsed = false,
  onToggleCollapsed,
  navItems = [],
  onSelectNav,
  extraSidebarAction = null,
  statusConnected = true,
  statusText = "Live data connected",
  contextLabel = "PORTAL",
  contextTitle = "CryoGuard AI",
  contextCode = "",
  alertCount = 0,
  onAlertClick,
  userName = "User",
  userSubtitle = "",
  onProfileClick,
  onLogout,
  searchPlaceholder = "",
  searchValue = "",
  onSearchChange,
  children,
}) {
  const ContextIcon =
    portalRole === "worker" ? Truck : portalRole === "auditor" ? ShieldCheck : Building2;

  return (
    <div
      className={`cg-shell${collapsed ? " cg-shell--collapsed" : ""}`}
      data-theme={theme}
    >
      {/* Unified Left Sidebar */}
      <aside className="cg-sidebar">
        <div className="cg-brand" title={collapsed ? "CryoGuard AI" : undefined}>
          <span className="cg-brand-icon">
            <Snowflake size={18} />
          </span>
          {!collapsed && (
            <span className="cg-brand-name">
              CryoGuard <span>AI</span>
            </span>
          )}
          {onToggleCollapsed && (
            <button
              type="button"
              className="cg-collapse-btn"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={15} /> : <ChevronLeft size={15} />}
            </button>
          )}
        </div>

        <nav className="cg-nav" aria-label="Portal Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id || item.path || item.label}
                type="button"
                className={`cg-nav-item${item.active ? " cg-nav-item--active" : ""}`}
                onClick={() => onSelectNav?.(item)}
                title={collapsed ? item.label : undefined}
              >
                {Icon && <Icon size={17} />}
                {!collapsed && <span className="cg-nav-label">{item.label}</span>}
                {item.badge > 0 && <span className="cg-nav-badge">{item.badge}</span>}
              </button>
            );
          })}
          {extraSidebarAction}
        </nav>

        <div className="cg-sidebar-footer">
          <div className="cg-status-pill" title={collapsed ? statusText : undefined}>
            <span className={`cg-status-dot${statusConnected ? "" : " cg-status-dot--off"}`} />
            {!collapsed && <span className="cg-status-label">{statusText}</span>}
          </div>
        </div>
      </aside>

      {/* Unified Main Area & Topbar */}
      <div className="cg-main">
        <header className="cg-topbar">
          <div className="cg-context-pill">
            <span className="cg-context-icon">
              <ContextIcon size={17} />
            </span>
            <div className="cg-context-copy">
              <small>{contextLabel}</small>
              <strong>{contextTitle}</strong>
            </div>
            {contextCode && <span className="cg-code-badge">{contextCode}</span>}
          </div>

          <div className="cg-topbar-actions">
            {onSearchChange && (
              <div className="cg-search-wrap">
                <Search size={14} className="cg-search-icon" />
                <input
                  type="search"
                  className="cg-search-input"
                  placeholder={searchPlaceholder || "Search shipments, vehicles..."}
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                />
              </div>
            )}

            {onAlertClick && (
              <button
                type="button"
                className="cg-icon-btn"
                onClick={onAlertClick}
                aria-label="Alerts"
                title="Alerts"
              >
                <Bell size={16} />
                {alertCount > 0 && <span className="cg-bell-count">{alertCount}</span>}
              </button>
            )}

            {onToggleTheme && (
              <button
                type="button"
                className="cg-icon-btn"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              >
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            )}

            <button
              type="button"
              className="cg-user-chip"
              onClick={onProfileClick}
              title={userName}
            >
              <span className="cg-user-avatar">{getInitials(userName)}</span>
              <span className="cg-user-meta">
                <strong>{userName}</strong>
                {userSubtitle && <small>{userSubtitle}</small>}
              </span>
            </button>

            {onLogout && (
              <button
                type="button"
                className="cg-icon-btn"
                onClick={onLogout}
                aria-label="Log out"
                title="Log out"
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </header>

        <main className="cg-content">{children}</main>
      </div>
    </div>
  );
}
