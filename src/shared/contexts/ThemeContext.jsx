import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext(null);

/**
 * Shared ThemeProvider supporting portal-specific localStorage keys while keeping
 * documentElement and body data-theme attributes synchronized.
 */
export function ThemeProvider({
  children,
  storageKey = "cryoguard-theme",
  defaultTheme = "light",
  syncDarkClass = false,
}) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      // Ignore storage errors
    }
    return defaultTheme === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    if (syncDarkClass) {
      document.documentElement.classList.toggle("dark-mode", theme === "dark");
      document.body.classList.toggle("dark-mode", theme === "dark");
    }
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme, storageKey, syncDarkClass]);

  const toggleTheme = () => {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  };

  return (
    <ThemeContext.Provider
      value={{ theme, isDark: theme === "dark", toggleTheme, setTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return context;
}
