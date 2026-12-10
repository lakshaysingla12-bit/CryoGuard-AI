import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Building2, LogOut, Moon, Sun } from "lucide-react";
import { useLive } from "../context/LiveContext";
import { getMyProfile } from "../api/myProfileApi.js";
import { useTheme } from "../context/ThemeContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function Topbar() {
  const { summary } = useLive();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState({ name: "Aarav Sharma" });

  useEffect(() => {
    const handleProfileUpdate = (event) => setProfile(event.detail);

    window.addEventListener("cryoguard-demo-profile-updated", handleProfileUpdate);

    getMyProfile()
  .then((myProfile) => {
    if (myProfile) setProfile(myProfile);
  })
  .catch(() => {});

    return () => {
      window.removeEventListener("cryoguard-demo-profile-updated", handleProfileUpdate);
    };
  }, []);

  const displayName = user?.companyId ? user.name : profile.name;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <header className="topbar">
      {user?.companyId && (
        <div className="company-context d-none d-lg-flex" title={`${user.companyName} · ${user.companyId}`}>
          <span className="company-context-icon"><Building2 size={17} strokeWidth={1.75} /></span>
          <span className="company-context-copy">
            <small>COMPANY PORTAL</small>
            <strong>{user.companyName}</strong>
          </span>
          <span className="company-code-pill">{user.companyId}</span>
        </div>
      )}

      <div className="d-flex align-items-center topbar-actions-group">
        <Link to="/alerts" className="icon-btn position-relative" aria-label="Alerts">
          <Bell size={17} strokeWidth={1.75} />
          {summary?.openAlerts > 0 && (
            <span className="notif-count">{summary.openAlerts}</span>
          )}
        </Link>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? <Sun size={17} strokeWidth={1.75} /> : <Moon size={17} strokeWidth={1.75} />}
        </button>

        <Link
          to="/my-profile"
          className="user-box d-flex align-items-center gap-2 text-decoration-none"
          aria-label="My Profile"
        >
          <div className="avatar">{initials}</div>
          <div className="lh-sm d-none d-md-block">
            <div className="fw-semibold">{displayName}</div>
            <small className="text-secondary">{user?.companyId ? `Manager · ${user.accountId || user.companyId}` : "My Profile"}</small>
          </div>
        </Link>

        <button
          type="button"
          className="icon-btn"
          onClick={logout}
          title="Log out"
          aria-label="Log out"
        >
          <LogOut size={17} strokeWidth={1.75} />
        </button>

      </div>
    </header>
  );
}

export default Topbar;
