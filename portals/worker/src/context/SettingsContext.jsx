import {
  createContext,
  useContext,
  useLayoutEffect,
  useEffect,
  useState,
  useCallback,
} from "react";
import { useToast } from "@shared/hooks/useToast.js";
import ToastStack from "@shared/components/Toast/ToastStack.jsx";

const SettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  notifications: true,
  alerts: true,
  darkMode: false,
};

function getSavedSettings() {
  try {
    const saved = localStorage.getItem("cryoguard-settings");
    return saved
      ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) }
      : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(getSavedSettings);
  const { toasts, addToast, dismissToast } = useToast({ defaultDuration: 3000 });

  useLayoutEffect(() => {
    const theme = settings.darkMode ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    document.documentElement.classList.toggle("dark-mode", settings.darkMode);
    document.body.classList.toggle("dark-mode", settings.darkMode);
  }, [settings.darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem("cryoguard-settings", JSON.stringify(settings));
    } catch {
      // Settings still work for the current session.
    }
  }, [settings]);

  const updateSetting = useCallback((key, value) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));
  }, []);

  const showToast = useCallback(
    (message, type = "success") => {
      addToast({ title: message, type });
    },
    [addToast]
  );

  return (
    <SettingsContext.Provider value={{ settings, updateSetting, showToast }}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used inside SettingsProvider");
  }
  return context;
}
