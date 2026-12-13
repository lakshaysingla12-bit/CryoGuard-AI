import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../../../src/shared/styles/designTokens.css";
import "../../../src/shared/styles/sharedComponents.css";
import "./styles/worker.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
