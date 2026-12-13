import { useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Boxes,
  Cpu,
  FileText,
  LayoutDashboard,
  Package,
  Radio,
  Settings,
  Truck,
  UserRound,
  Users,
} from "lucide-react";
import PortalShell from "@shared/components/PortalShell/PortalShell.jsx";
import ToastStack from "@shared/components/Toast/ToastStack.jsx";
import CryoChatBot from "@shared/components/CryoChatBot.jsx";
import { useTheme } from "@shared/contexts/ThemeContext.jsx";
import { useAuth } from "@manager/context/AuthContext.jsx";
import { useLive } from "@manager/context/LiveContext.jsx";
import { getMyProfile } from "@manager/api/client.js";
import { useFleetPredictions } from "@manager/hooks/useFleetTelemetry.js";

const MENU_ITEMS = [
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

function Layout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const { vehicles, shipments, alerts, summary, connected, toasts, dismissToast } = useLive();
  const [collapsed, setCollapsed] = useState(true);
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

  const activeVehicles = (vehicles || []).filter((v) => v.status === "In Transit").slice(0, 12);
  const { predictions: aiPredictions } = useFleetPredictions(vehicles, 12);

  const navItems = MENU_ITEMS.filter(
    (item) => !item.managerOnly || user?.role === "Manager"
  ).map((item) => ({
    ...item,
    active: item.path === "/" ? pathname === "/" : pathname.startsWith(item.path),
    badge: item.showAlertCount ? summary?.openAlerts || 0 : 0,
  }));

  const displayName = user?.companyId ? user.name : profile.name;
  const userSubtitle = user?.companyId
    ? `Manager · ${user.accountId || user.companyId}`
    : "My Profile";

  const liveContext = {
    portal: "manager",
    summary,
    aiPredictions,
    activeVehicles,
    openAlerts: (alerts || []).filter((a) => !a.resolved).slice(0, 15),
    shipments: (shipments || []).slice(0, 15),
  };

  return (
    <>
      <PortalShell
        portalRole="manager"
        theme={theme}
        onToggleTheme={toggleTheme}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((v) => !v)}
        dense
        hideContextBelowLg
        navItems={navItems}
        onSelectNav={(item) => navigate(item.path)}
        statusConnected={connected}
        statusText={connected ? "Live data connected" : "Reconnecting..."}
        showContext={Boolean(user?.companyId)}
        contextLabel="COMPANY PORTAL"
        contextTitle={user?.companyName || ""}
        contextCode={user?.companyId || ""}
        alertCount={summary?.openAlerts || 0}
        onAlertClick={() => navigate("/alerts")}
        userName={displayName}
        userSubtitle={userSubtitle}
        onProfileClick={() => navigate("/my-profile")}
        onLogout={logout}
      >
        <Outlet />
      </PortalShell>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <CryoChatBot liveContext={liveContext} />
    </>
  );
}

export default Layout;
