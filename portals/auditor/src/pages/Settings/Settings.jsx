import SettingsView from "@auditor/components/SettingsView.jsx";
import { useAuditor } from "@auditor/context/AuditorContext.jsx";

export default function SettingsPage() {
  const {
    theme,
    toggleTheme,
    handleLogout,
  } = useAuditor();

  return (
    <SettingsView
      theme={theme}
      onToggleTheme={toggleTheme}
      onLogout={handleLogout}
    />
  );
}