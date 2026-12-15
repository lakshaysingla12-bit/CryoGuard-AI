import { useEffect, useState } from "react";
import {
  Snowflake,
  ArrowLeft,
  ArrowRight,
  Bell,
  Sun,
  Moon,
  LogOut,
  Search,
  Building2,
  Truck,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";
import { getInitials } from "../../utils/format.js";
import "../../styles/designTokens.css";
import "../../styles/sharedComponents.css";
import "./portalShell.css";

export default function PortalShell({
  portalRole = "manager",
  theme = "light",
  onToggleTheme,
  collapsed = true,
  onToggleCollapsed,
  dense = false,
  hideContextBelowLg = false,
  navItems = [],
  onSelectNav,
  extraSidebarAction = null,
  statusConnected = true,
  statusText = "Live data connected",
  contextLabel = "PORTAL",
  contextTitle = "CryoGuard AI",
  contextCode = "",
  showContext = true,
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const ContextIcon =
    portalRole === "worker" ? Truck : portalRole === "auditor" ? ShieldCheck : Building2;

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  const handleNavClick = (item) => {
    setMobileNavOpen(false);
    onSelectNav?.(item);
  };

  return (
    <div
      className={`cg-shell${collapsed ? " cg-shell--collapsed" : ""}${dense ? " cg-shell--dense" : ""}${mobileNavOpen ? " cg-shell--mobile-open" : ""}`}
      data-theme={theme}
    >
      {mobileNavOpen && (
        <div
          className="cg-mobile-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`cg-sidebar${mobileNavOpen ? " cg-sidebar--mobile-open" : ""}`}>
        <div
          className="cg-brand"
          title={collapsed ? "CryoGuard AI" : undefined}
        >
          <span className="cg-brand-icon" aria-hidden="true">
            <Snowflake size={20} strokeWidth={2} />
          </span>
          <span className="cg-brand-name">
            CryoGuard <span>AI</span>
          </span>
          <button
            type="button"
            className="cg-sidebar-mobile-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} strokeWidth={1.85} />
          </button>
        </div>

        <nav className="cg-nav" aria-label="Portal Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id || item.path || item.label}
                type="button"
                className={`cg-nav-item${item.active ? " cg-nav-item--active" : ""}`}
                onClick={() => handleNavClick(item)}
                title={collapsed ? item.label : undefined}
                aria-label={item.label}
                data-tooltip={collapsed ? item.label : undefined}
              >
                {Icon && <Icon size={19} strokeWidth={1.75} />}
                <span className="cg-nav-label">{item.label}</span>
                {item.badge > 0 && <span className="cg-nav-badge">{item.badge}</span>}
              </button>
            );
          })}
          {extraSidebarAction && (
            <div className="cg-extra-nav-wrap" onClick={() => setMobileNavOpen(false)}>
              {extraSidebarAction}
            </div>
          )}
        </nav>

        <div className="cg-sidebar-footer">
          <div
            className="cg-status-pill"
            title={statusText}
            aria-label={statusText}
          >
            <span className={`cg-status-dot${statusConnected ? "" : " cg-status-dot--off"}`} />
            <span className="cg-status-label">{statusText}</span>
          </div>

          {onProfileClick && (
            <button
              type="button"
              className="cg-sidebar-profile-btn"
              onClick={() => {
                setMobileNavOpen(false);
                onProfileClick();
              }}
              title={userName ? `${userName} · Profile` : "Profile"}
              aria-label="Open profile"
              data-tooltip={collapsed ? userName || "Profile" : undefined}
            >
              <span className="cg-sidebar-avatar">{getInitials(userName)}</span>
              <span className="cg-sidebar-profile-copy">
                <strong>{userName}</strong>
                {userSubtitle && <small>{userSubtitle}</small>}
              </span>
            </button>
          )}

          {onToggleCollapsed && (
            <button
              type="button"
              className="cg-sidebar-action-btn cg-sidebar-collapse-btn"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              data-tooltip={collapsed ? "Expand menu" : undefined}
            >
              {collapsed ? (
                <ArrowRight size={18} strokeWidth={1.75} />
              ) : (
                <ArrowLeft size={18} strokeWidth={1.75} />
              )}
              <span>Collapse</span>
            </button>
          )}

          {onLogout && (
            <button
              type="button"
              className="cg-sidebar-action-btn cg-sidebar-logout-btn"
              onClick={() => {
                setMobileNavOpen(false);
                onLogout();
              }}
              aria-label="Log out"
              title="Log out"
              data-tooltip={collapsed ? "Log out" : undefined}
            >
              <LogOut size={18} strokeWidth={1.75} />
              <span>Log out</span>
            </button>
          )}
        </div>
      </aside>

      <div className="cg-main">
        <header className="cg-topbar">
          <button
            type="button"
            className="cg-icon-btn cg-mobile-menu-btn"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            title="Menu"
          >
            <Menu size={18} strokeWidth={1.85} />
          </button>

          {showContext && (
            <div
              className={`cg-context-pill${hideContextBelowLg ? " cg-context-pill--lg-only" : ""}`}
              title={contextCode ? `${contextTitle} · ${contextCode}` : contextTitle}
            >
              <span className="cg-context-icon">
                <ContextIcon size={17} strokeWidth={1.8} />
              </span>
              <div className="cg-context-copy">
                <small>{contextLabel}</small>
                <strong>{contextTitle}</strong>
              </div>
              {contextCode && <span className="cg-code-badge">{contextCode}</span>}
            </div>
          )}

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
                <Bell size={17} strokeWidth={1.75} />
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
                {theme === "dark" ? (
                  <Sun size={17} strokeWidth={1.75} />
                ) : (
                  <Moon size={17} strokeWidth={1.75} />
                )}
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
                <LogOut size={17} strokeWidth={1.75} />
              </button>
            )}
          </div>
        </header>

        <main className="cg-content">{children}</main>
      </div>
    </div>
  );
}
