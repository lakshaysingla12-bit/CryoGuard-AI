import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { MessageSquare } from "lucide-react";
import PortalShell from "@shared/components/PortalShell/PortalShell.jsx";
import ToastStack from "@shared/components/Toast/ToastStack.jsx";
import { AuditorProvider, useAuditor } from "@auditor/context/AuditorContext.jsx";
import CryoChatBot from "@shared/components/CryoChatBot.jsx";
import { predictThermalBreach } from "@shared/utils/aiPredictor.js";
import AdmitModal from "./components/AdmitModal.jsx";
import QuarantineModal from "./components/QuarantineModal.jsx";
import GRNPreviewModal from "./components/GRNPreviewModal.jsx";
import DriverMessagingModal from "./components/DriverMessagingModal.jsx";
import DashboardPage from "./pages/Dashboard/Dashboard.jsx";
import MonitoringPage from "./pages/Monitoring/Monitoring.jsx";
import LedgerPage from "./pages/Ledger/Ledger.jsx";
import ReportsPage from "./pages/Reports/Reports.jsx";
import ProfilePage from "./pages/Profile/Profile.jsx";
import SettingsPage from "./pages/Settings/Settings.jsx";

function AuditorApp() {
  const {
    // State
    consignments,
    profile,
    facilityId,
    dataError,
    isAuthenticated,
    isSignedOut,
    activeView,
    theme,
    toggleTheme,
    toasts,
    dismissToast,
    unreadNotifs,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    admitTarget,
    setAdmitTarget,
    decisionModal,
    setDecisionModal,
    grnTarget,
    setGrnTarget,
    messagingContext,
    setMessagingContext,
    // Actions
    handleNavigate,
    handleConfirmAdmit,
    handleConfirmRejectOrQuarantine,
    handleLogout,
    addToast,
    // Computed
    activeDashboardConsignment,
    activeMonitoringConsignment,
    auditorNavItems,
  } = useAuditor();

  if (!isAuthenticated || isSignedOut) return <div className="signed-out-screen"><div className="signed-out-card"><h1>Session ended</h1><p>Redirecting to CryoGuard sign-in…</p></div></div>;

  return (
    <>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <PortalShell
        portalRole="auditor"
        theme={theme}
        onToggleTheme={toggleTheme}
        collapsed={isSidebarCollapsed}
        onToggleCollapsed={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
        navItems={auditorNavItems}
        onSelectNav={(item) => handleNavigate(item.id)}
        extraSidebarAction={
          <button
            type="button"
            className="cg-nav-item"
            onClick={() =>
              setMessagingContext({
                driverId: activeMonitoringConsignment?.workerId || "",
                shipmentId: activeMonitoringConsignment?.id || "",
              })
            }
            title={isSidebarCollapsed ? "Driver Messages" : undefined}
            aria-label="Driver Messages"
            data-tooltip={isSidebarCollapsed ? "Driver Messages" : undefined}
          >
            <MessageSquare size={19} strokeWidth={1.75} />
            {!isSidebarCollapsed && <span className="cg-nav-label">Driver Messages</span>}
          </button>
        }
        statusConnected={!dataError}
        statusText={dataError ? "Sync warning" : "QA Ledger connected"}
        contextLabel="FACILITY AUDITOR"
        contextTitle={profile?.firmName || facilityId}
        contextCode={facilityId}
        alertCount={unreadNotifs}
        onAlertClick={() => handleNavigate("tracking")}
        userName={profile?.name || "Auditor"}
        userSubtitle={profile?.designation || "Receiving Quality Auditor"}
        onProfileClick={() => handleNavigate("profile")}
        onLogout={handleLogout}
      >
        <div className="main-content__body">
          {dataError && (
            <div className="alert alert-danger mb-3" role="alert">
              {dataError}
            </div>
          )}

          <Routes>
            <Route
              path="/"
              element={<DashboardPage />}
            />

            <Route
              path="/monitoring"
              element={
                <MonitoringPage />
              }
            />

            <Route
              path="/ledger"
              element={
                <LedgerPage />
              }
            />

            <Route
              path="/reports"
              element={
                <ReportsPage />
              }
            />

            <Route
              path="/profile"
              element={
                <ProfilePage />
              }
            />

            <Route
              path="/settings"
              element={
                <SettingsPage />
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </PortalShell>

      {/* ── MODALS ── */}
      {admitTarget && (
        <AdmitModal
          consignment={admitTarget}
          onClose={() => setAdmitTarget(null)}
          onConfirm={handleConfirmAdmit}
        />
      )}

      {decisionModal && (
        <QuarantineModal
          consignment={decisionModal.consignment}
          mode={decisionModal.mode}
          onClose={() => setDecisionModal(null)}
          onConfirm={handleConfirmRejectOrQuarantine}
        />
      )}

      {grnTarget && (
        <GRNPreviewModal
          consignment={grnTarget}
          onClose={() => setGrnTarget(null)}
        />
      )}

      {messagingContext && (
        <DriverMessagingModal
          consignments={consignments}
          initialDriverId={messagingContext.driverId}
          initialShipmentId={messagingContext.shipmentId}
          profile={profile}
          onClose={() => setMessagingContext(null)}
          onToast={addToast}
        />
      )}

      <CryoChatBot
        liveContext={{
          portal: "auditor",
          facilityId,
          activeView,
          selectedTrip: activeDashboardConsignment || activeMonitoringConsignment,
          aiPredictions: consignments.map((c) => ({
            batchId: c.id,
            vehicleId: c.vehicleId,
            cargo: c.drugName,
            currentTemp: c.currentTemp,
            tempMax: c.targetTempBand?.max,
            disposition: c.receiverDisposition,
            ...predictThermalBreach(c.timeSeriesData, c.targetTempBand?.max),
          })),
          trips: consignments,
        }}
      />
    </>
  );
}

// AuditorApp consumes the single shared state provided by AuditorProvider.
export default function App() {
  return (
    <AuditorProvider>
      <AuditorApp />
    </AuditorProvider>
  );
}