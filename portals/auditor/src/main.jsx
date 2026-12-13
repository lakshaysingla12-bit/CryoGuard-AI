import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { HashRouter } from "react-router-dom";
import { store } from "./store";
import { ThemeProvider } from "@shared/contexts/ThemeContext.jsx";
import "@shared/styles/designTokens.css";
import "@shared/styles/sharedComponents.css";
import "./styles/auditor.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <ThemeProvider storageKey="cryoguard_theme" defaultTheme="light">
        <HashRouter>
          <App />
        </HashRouter>
      </ThemeProvider>
    </Provider>
  </StrictMode>
);
