import { BrowserRouter, Routes, Route } from "react-router-dom";
import "../styles/landing.css";
import Landing from "../features/landing/Landing";
import IntroGate from "../features/intro/IntroGate";

export default function App() {
  return (
    <BrowserRouter>
      <IntroGate>
        <Routes>
          <Route path="/" element={<Landing />} />
        </Routes>
      </IntroGate>
    </BrowserRouter>
  );
}
