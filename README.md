<div align="center">

# CryoGuard AI

**Predictive Cold-Chain Intelligence, Live Fleet Telemetry & GxP Receiving Integrity**

[![React](https://img.shields.io/badge/React-19-38BDF8?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8_MPA-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Leaflet](https://img.shields.io/badge/Maps-Leaflet_Corridors-00B4D8?style=for-the-badge&logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest_5-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![GxP](https://img.shields.io/badge/Compliance-GxP_21_CFR_Part_11-10B981?style=for-the-badge)](#gxp-compliance--reporting)

*Protect every temperature-sensitive shipment before it's too late.*

[Overview](#overview) · [Key Features](#key-features) · [Portals](#role-based-portals) · [Architecture](#system-architecture) · [Quickstart](#quickstart) · [Demo Accounts](#demo-credentials)

</div>

---

## Overview

In pharmaceutical, vaccine, biologics, and cold-food logistics, passive USB temperature loggers only reveal spoilage **after** cargo arrives at the receiving dock. **CryoGuard AI** shifts cold-chain operations from retrospective loss reporting to **active thermal defense**:

- **Forecast thermal breaches before spoilage** using sliding-window temperature drift analysis.
- **Unify every stakeholder**—Fleet Managers, In-Cab Drivers, and Receiving Quality Auditors—on a synchronized multi-portal web platform.
- **Keep maps clean and distraction-free** with click-to-reveal route/basemap options that automatically tuck away when zooming or panning.
- **Export audit-ready GxP records** (Goods Receipt Notes, Master Intake Ledgers, Fleet Summaries, and Driver Records) as formatted PDFs and CSVs.

---

## Key Features

### Predictive Thermal Defense & AI Copilot
- **AI Thermal Breach Predictor (`predictThermalBreach`)**: Computes real-time thermal drift slopes (`°C/tick`) across recent telemetry checkpoints, classifies risk (`SAFE`, `WARNING`, `CRITICAL`), estimates minutes to threshold breach, and recommends operator actions.
- **CryoGuard AI Assistant (`CryoChatBot`)**: Floating, theme-synchronized AI drawer available on the Landing Hub and inside every portal (`Manager`, `Worker`, `Auditor`), pre-loaded with live portal telemetry, active alerts, and starter prompts.
- **Automated Receiving Decision Support**: Evaluates excursion counts, temperature spread, and inspection notes to recommend `ADMIT`, `REJECT`, or `MANUAL REVIEW` at dockside intake.

### Interactive Highway Maps (`UnifiedTripMap`)
- **Uncluttered Map-First View**: Basemap controls (`Map`, `Sat`, `Night`), fleet isolation pills, alternative route selectors (`Express Corridor`, `Low-Congestion Bypass`), and the bottom telemetry HUD stay hidden while viewing the map, appear on map click, and automatically hide when panning or zooming.
- **Realistic Road Corridors & Anti-Collision Spacing**: Renders curved highway polylines (including NH48 Mumbai–Pune and regional corridors) and orthogonally offsets overlapping vehicle markers so every truck remains individually selectable.
- **Single-Route Isolation & Telemetry Popups**: Click any truck to isolate its origin-to-destination corridor, traversed vs. remaining path, and live cargo temperature status.

### Responsive Multi-Portal Experience
- **Mobile-First Portal Shell**: Collapsible desktop sidebar that seamlessly transitions into an off-canvas mobile drawer on smaller viewports (`<= 900px`), paired with responsive tables, modals, pagination, and toast notifications.
- **Adaptive Light & Dark Themes**: Persisted per-portal theme switching across UI surfaces, charts, PDF reports, Leaflet basemaps, and the AI assistant drawer.
- **Direct Cross-Role Messaging**: Real-time Manager/Auditor-to-Driver messaging via the Worker Inbox Drawer and Auditor Driver Messaging Modal.

### Zero-Friction Local & Static Persistence
- **Dual-Mode REST Layer**: Connects to `json-server` (`db.json` on port `3001`) during local development and transparently falls back to an in-browser REST adapter (`fakeWebApi.js` backed by `localStorage` and seeded from `public/db.json`) for static/Vercel deployments.
- **Cross-Tab Live Sync**: Synchronizes mutations instantaneously across open browser tabs via `BroadcastChannel`, `storage` events, and periodic polling, with 1-click **Reset Demo Data** in Settings.

### GxP Compliance & Reporting
- **Dockside Quality Gate**: Auditors track inbound vehicles from highway transit through gate arrival and bay docking, executing 1-click **Admit**, **Quarantine** (with CAPA deviation codes and bay assignment), or **Reject** workflows.
- **1-Click PDF & CSV Exports**: Generates styled A4/Landscape PDFs (`jsPDF` + `jspdf-autotable`) for **Goods Receipt Notes (GRN)**, **Master Intake Ledgers**, **Fleet Dashboard Summaries**, **Shipment Compliance Reports**, and **Driver Shipment Summaries**.

---

## Role-Based Portals

| Portal | Route | Target User | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **Landing & Auth Hub** | `/` | Visitors & New Orgs | Interactive `TRK-1042` risk simulation, feature/workflow walkthroughs, Indian city autocomplete signup, 1-click demo login, AI platform guide |
| **Fleet Manager Portal** | `/portals/manager/` | Logistics & Fleet Managers | Live fleet map, multi-sensor monitoring, shipment dispatch & creation, inventory management, driver supervision & task assignment, alert resolution, AI risk overview, compliance reports |
| **Ground Worker Cockpit** | `/portals/worker/` | In-Cab Drivers | High-contrast driver cockpit, live route guidance, reefer setpoint adjustment, task checklist completion, issue/alert reporting, shipment history & PDF download, right-docked Inbox drawer |
| **Receiving Auditor Gate** | `/portals/auditor/` | Hospital & Cold-Store QA | Inbound transport radar, 9-checkpoint thermal history curves, gate arrival & bay docking actions, Admit/Quarantine/Reject gate with CAPA codes, Intake Ledger, GRN PDF archive, driver messaging |

---

## System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                     CryoGuard AI Multi-Page App (Vite 8)                │
│     Landing (/)  ·  Manager (/portals/manager/)  ·  Worker  ·  Auditor  │
├─────────────────────────────────────────────────────────────────────────┤
│  Shared UI & Intelligence Layer (src/shared/)                           │
│  • PortalShell (Desktop Sidebar + Mobile Off-Canvas Drawer)             │
│  • UnifiedTripMap (Leaflet + Road Polylines + Click-to-Show Controls)   │
│  • AiPredictionCard & predictThermalBreach (Sliding-Window Forecasting) │
│  • CryoChatBot (Context-Aware AI Drawer) · pdfReportService (jsPDF)     │
├─────────────────────────────────────────────────────────────────────────┤
│  Data & Sync Layer (cryoApi.js + fakeWebApi.js)                         │
│  • Local Dev: Vite /api proxy ──► json-server (db.json :3001)           │
│  • Static/Vercel: In-browser REST adapter (localStorage + public/db.json)│
│  • Sync: BroadcastChannel + CustomEvent + 5s polling                    │
└─────────────────────────────────────────────────────────────────────────┘
```

### Tech Stack
- **Frontend:** React `19`, React Router `7`, Redux Toolkit `2`, Bootstrap `5` utilities, Lucide React & FontAwesome icons
- **Visualization & Maps:** Leaflet `1.9` + React-Leaflet `5`, Recharts `3`
- **Documents:** `jsPDF` `4` + `jspdf-autotable` `5`
- **Dev & Mock API:** Vite `8` (`appType: 'mpa'`), `json-server` `0.17`, `concurrently`
- **Quality & Testing:** Vitest `5`, `@testing-library/react`, `@testing-library/jest-dom`, `oxlint`

---

## Quickstart

### Prerequisites
- **Node.js** `18+` and **npm** `9+`

### Local Development
```bash
git clone https://github.com/lakshaysingla12-bit/CryoGuard-AI.git
cd CryoGuard-AI
git checkout demo
npm install
npm run dev
```

Once running:
- **Landing Hub:** `http://localhost:5173/`
- **Manager Portal:** `http://localhost:5173/portals/manager/`
- **Worker Cockpit:** `http://localhost:5173/portals/worker/`
- **Auditor Portal:** `http://localhost:5173/portals/auditor/`
- **Mock REST API:** `http://localhost:3001/`

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server (`:5173`) and `json-server` (`:3001`) concurrently |
| `npm run build` | Builds all 4 MPA entry points (`landing`, `manager`, `worker`, `auditor`) into `dist/` |
| `npm run preview` | Previews the production `dist/` build locally |
| `npm run lint` | Runs `oxlint` across the codebase |
| `npm run test` | Runs Vitest in watch mode |
| `npm run test:run` | Runs the Vitest suite once (`Signup.test.jsx`, `sharedUtils.test.js`) |

> **Optional AI Assistant Key:** To enable live Gemini responses inside `CryoChatBot.jsx` during local testing, configure `VITE_GEMINI_API_KEY` in `.env` (never commit secrets).

---

## Demo Credentials

All pre-configured demo accounts use password **`password123`** (1-click autofill buttons are also available in the **Sign In** modal):

| Role | Portal | Identifier / Email | Password | Representative | Scope / Organization |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Fleet Manager** | Manager | `mcpe@gmail.com` *(or `MCPE-001`)* | `password123` | Arvind Kapoor | Mumbai Coastal Protein Exports (`MCPE-001`) |
| **Ground Driver** | Worker | `9876510000` *(or `DR-MCPE-001-01`)* | `password123` | Priya Singh | Reefer Unit `TRK-01` · NH48 Corridor |
| **Receiving Auditor** | Auditor | `pffd@gmail.com` *(or `aud-001`)* | `password123` | Kabir Anand | Pune Frozen Foods Distribution Hub (`FAC-PUN-001`) |

---

## Team & Project Metadata

- **Project:** CryoGuard AI (`PID: 006`)
- **Contributors:**
  - **Akshita Kaushik** (`2510990763`) — Manager Portal (Fleet Operations, Radar & Dispatch)
  - **Lakshay Singla** (`2510990792`) — Auditor Portal (Receiving Dock, Intake Ledger & GxP Gate)
  - **Yashika Gupta** (`2510990781`) — Worker Portal (In-Cab Driver Cockpit, Navigation & Tasks)

---

<div align="center">
  <b>CryoGuard AI</b> — <i>Protecting every cold-chain shipment before it's too late.</i>
</div>
