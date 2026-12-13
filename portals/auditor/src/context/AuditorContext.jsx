import { createContext, useContext } from "react";
import { useAuditorState } from "@auditor/hooks/useAuditor.js";

const AuditorContext = createContext(null);

/**
 * Provides a single shared Auditor state instance (data polling, modals,
 * toasts, navigation) to every route and shell component in the portal.
 */
export function AuditorProvider({ children }) {
  const value = useAuditorState();
  return <AuditorContext.Provider value={value}>{children}</AuditorContext.Provider>;
}

export function useAuditor() {
  const value = useContext(AuditorContext);
  if (!value) {
    throw new Error("useAuditor must be used inside an AuditorProvider.");
  }
  return value;
}
