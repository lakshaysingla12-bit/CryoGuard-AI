import React, { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Truck, Route, Navigation, Building2, Hospital } from "lucide-react";
import { getCityCoordinates } from "../../utils/cityCoordinates";
import {
  getRoadRoute,
  getRouteAlternatives,
  snapTruckToRoad,
  splitRoadRoute,
} from "../../utils/routeGeometry";

const BASEMAPS = {
  dark: {
    id: "dark",
    label: "Dark",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  light: {
    id: "light",
    label: "Light",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  satellite: {
    id: "satellite",
    label: "Sat",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
  },
};

// ── Custom Modern Leaflet Icons ──

function createTruckIcon(tempStatus = "normal", label = "", isSelected = false, tempValue = null) {
  const color =
    tempStatus === "critical"
      ? "#ef4444"
      : tempStatus === "warning"
      ? "#f59e0b"
      : "#10b981";
  const accent = isSelected ? "#38bdf8" : color;
  const size = isSelected ? 46 : 40;
  const iconSize = isSelected ? 24 : 20;
  const formattedTemp =
    tempValue !== null && Number.isFinite(Number(tempValue))
      ? `${Number(tempValue).toFixed(1)}°C`
      : "";
  const pillText = [label, formattedTemp].filter(Boolean).join(" · ");

  const html = `
    <div style="position: relative; width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
      <div style="position: absolute; inset: -6px; border-radius: 16px; background: ${accent}; opacity: ${isSelected || tempStatus !== "normal" ? 0.32 : 0.14}; animation: cryoPulse 2s ease-in-out infinite;"></div>
      <div style="position: relative; width: ${size}px; height: ${size}px; border-radius: 14px; background: linear-gradient(155deg, rgba(15, 23, 42, 0.96) 0%, rgba(3, 7, 18, 0.98) 100%); border: ${isSelected ? "2.5px" : "2px"} solid ${accent}; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 20px rgba(0,0,0,0.7), 0 0 14px ${accent}55; transition: transform 0.2s ease;">
        <svg width="${iconSize}" height="${iconSize}" viewBox="0 0 24 24" fill="none">
          <path d="M2 7.5C2 6.12 3.12 5 4.5 5H13.5C14.33 5 15 5.67 15 6.5V16H3.5C2.67 16 2 15.33 2 14.5V7.5Z" fill="${accent}28" stroke="${accent}" stroke-width="1.9" stroke-linejoin="round"/>
          <path d="M15 8.5H18.4C19.04 8.5 19.63 8.81 20 9.33L21.75 11.82C21.91 12.05 22 12.33 22 12.61V15C22 15.55 21.55 16 21 16H15V8.5Z" fill="${accent}42" stroke="${accent}" stroke-width="1.9" stroke-linejoin="round"/>
          <path d="M17 10.5H19.4L20.5 12.2H17V10.5Z" fill="#e0f2fe"/>
          <circle cx="6.5" cy="17.5" r="2.1" fill="#070d1a" stroke="#f8fafc" stroke-width="1.8"/>
          <circle cx="18.2" cy="17.5" r="2.1" fill="#070d1a" stroke="#f8fafc" stroke-width="1.8"/>
          <path d="M8.5 8.2V12.8M6.2 10.5H10.8M6.9 8.9L10.1 12.1M10.1 8.9L6.9 12.1" stroke="#38bdf8" stroke-width="1.4" stroke-linecap="round"/>
        </svg>
      </div>
      ${
        pillText
          ? `<div style="position: absolute; top: -23px; left: 50%; transform: translateX(-50%); background: rgba(7, 13, 26, 0.95); color: #f8fafc; border: 1px solid ${accent}; border-radius: 999px; padding: 2px 8px; font-size: 10px; font-weight: 700; white-space: nowrap; box-shadow: 0 3px 10px rgba(0,0,0,0.65); pointer-events: none; display: inline-flex; align-items: center; gap: 4px;"><span style="width:6px;height:6px;border-radius:50%;background:${color};display:inline-block;"></span>${pillText}</div>`
          : ""
      }
    </div>
  `;

  return L.divIcon({
    html,
    className: "cryo-truck-icon",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 6],
  });
}

function createPortalPinIcon(type = "sender", label = "") {
  const isSender = type === "sender";
  const color = isSender ? "#10b981" : "#38bdf8";
  const badgeText = isSender ? "ORIGIN" : "DOCK";

  const svgIcon = isSender
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5Z"/><path d="M2 12l10 5 10-5"/><path d="M2 17l10 5 10-5"/></svg>`
    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3" fill="${color}"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`;

  const html = `
    <div style="position: relative; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; inset: -3px; border-radius: 12px; border: 1px solid ${color}; opacity: 0.35;"></div>
      <div style="width: 32px; height: 32px; border-radius: 10px; background: linear-gradient(155deg, #0f172a, #030718); border: 2px solid ${color}; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(0,0,0,0.6);">
        ${svgIcon}
      </div>
      <div style="position: absolute; top: -20px; left: 50%; transform: translateX(-50%); background: rgba(7, 13, 26, 0.94); color: ${color}; border: 1px solid ${color}; border-radius: 999px; padding: 1px 6px; font-size: 9px; font-weight: 800; white-space: nowrap; letter-spacing: 0.5px; box-shadow: 0 2px 6px rgba(0,0,0,0.5); pointer-events: none;">
        ${badgeText}
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: "cryo-portal-icon",
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -22],
  });
}

function createRouteDirectionIcon(angleDeg = 0, color = "#38bdf8") {
  const html = `
    <div style="width: 22px; height: 22px; border-radius: 50%; background: rgba(7, 13, 26, 0.92); border: 1.5px solid ${color}; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.6); transform: rotate(${angleDeg}deg);">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>
      </svg>
    </div>
  `;
  return L.divIcon({
    html,
    className: "cryo-route-arrow-icon",
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

// ── Camera Controller to smooth-fit the selected route ──
function MapLifecycleManager({ bounds, defaultCenter }) {
  const map = useMap();

  useEffect(() => {
    map.invalidateSize();
    const t1 = setTimeout(() => map.invalidateSize(), 150);
    const t2 = setTimeout(() => {
      map.invalidateSize();
      if (bounds && Array.isArray(bounds) && bounds.length >= 2) {
        try {
          const valid = bounds.filter(
            (b) => Array.isArray(b) && Number.isFinite(b[0]) && Number.isFinite(b[1])
          );
          if (valid.length >= 2) {
            map.fitBounds(valid, { padding: [45, 45], maxZoom: 9, animate: false });
          }
        } catch {
          // ignore
        }
      }
    }, 350);

    const onResize = () => map.invalidateSize();
    window.addEventListener("resize", onResize);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", onResize);
    };
  }, [map]);

  useEffect(() => {
    if (!bounds || !Array.isArray(bounds) || bounds.length < 2) return;
    try {
      const valid = bounds.filter(
        (b) => Array.isArray(b) && Number.isFinite(b[0]) && Number.isFinite(b[1])
      );
      if (valid.length >= 2) {
        map.invalidateSize();
        map.fitBounds(valid, { padding: [48, 48], maxZoom: 9, animate: false });
      }
    } catch {
      // ignore
    }
  }, [map, bounds]);

  return null;
}

function UnifiedTripMapInner({
  trips = [],
  selectedId,
  onSelect,
  height = "380px",
  style = {},
  theme = "dark",
  userRole = "manager",
}) {
  // Normalize trip structure and compute authentic road routes
  const normalizedTrips = useMemo(() => {
    return trips.map((t, index) => {
      const id = t.id || t.shipmentId || t.vehicleId;
      const vehicleId = t.vehicleId || t.id;
      const originCity = t.originCity || t.origin?.split("·").pop()?.trim() || t.origin || "Mumbai";
      const destCity =
        t.destinationCity ||
        t.destCity ||
        t.destination?.split(",").pop()?.trim() ||
        t.destination ||
        "Pune";

      const originCoords = t.senderGps
        ? [t.senderGps.lat, t.senderGps.lng]
        : getCityCoordinates(originCity);

      const destCoords = t.receiverGps
        ? [t.receiverGps.lat, t.receiverGps.lng]
        : getCityCoordinates(destCity);

      // Get real road route (via OSRM / static highway coordinates)
      const roadRoute = getRoadRoute(originCity, destCity, originCoords, destCoords);

      const isDocked = Boolean(
        t.isDocked ||
        t.progress >= 99 ||
        t.tripStatus === "COMPLETED" ||
        t.status === "Delivered" ||
        String(t.eta || "").toLowerCase().includes("dock")
      );

      // Snap truck directly onto the highway route according to its actual progress
      let truckCoords = null;
      if (isDocked) {
        const bayOffsets = [
          [0.012, 0.010],
          [0.012, -0.010],
          [-0.012, 0.010],
          [-0.012, -0.010],
          [0.016, 0.000],
          [-0.016, 0.000],
        ];
        const offset = bayOffsets[index % bayOffsets.length];
        truckCoords = [destCoords[0] + offset[0], destCoords[1] + offset[1]];
      } else {
        const rawCoords = t.lat && t.lng ? [Number(t.lat), Number(t.lng)] : null;
        const progress = Number(t.progress) || 35;
        truckCoords = snapTruckToRoad(roadRoute, rawCoords, progress);
      }

      // Check temperature status
      const currentTemp = Number(t.currentTemp ?? t.temperature ?? t.temp ?? 4.0);
      const minTemp = Number(t.minTemp ?? t.targetTempBand?.min ?? 2);
      const maxTemp = Number(t.maxTemp ?? t.targetTempBand?.max ?? 8);
      let tempStatus = "normal";
      if (currentTemp < minTemp - 2 || currentTemp > maxTemp + 2) {
        tempStatus = "critical";
      } else if (currentTemp < minTemp || currentTemp > maxTemp) {
        tempStatus = "warning";
      }

      return {
        ...t,
        tripKey: id,
        vehicleId,
        cargo: t.cargo || t.drugName || "Cold-chain cargo",
        driver: t.driver || t.carrierDriver || t.workerName || "Priya Singh",
        originCity,
        destCity,
        sourceName: t.sourceName || t.companyName || `${originCity} Dispatch Hub`,
        facilityName: t.facilityName || t.destination || `${destCity} Receiving Facility`,
        originCoords,
        destCoords,
        roadRoute,
        truckCoords,
        currentTemp,
        minTemp,
        maxTemp,
        tempStatus,
        speed: t.speed || "48 km/h",
        progress: t.progress || 35,
        eta: t.eta || "In Transit",
        isDocked,
      };
    });
  }, [trips]);

  const [internalSelectedId, setInternalSelectedId] = useState(selectedId || null);
  const [isIsolated, setIsIsolated] = useState(Boolean(selectedId));
  const [basemap, setBasemap] = useState(theme === "light" ? "light" : "dark");
  const [selectedRouteId, setSelectedRouteId] = useState("express");

  useEffect(() => {
    setBasemap((prev) => (prev === "satellite" ? "satellite" : theme === "light" ? "light" : "dark"));
  }, [theme]);

  useEffect(() => {
    if (selectedId !== undefined && selectedId !== null) {
      setInternalSelectedId(selectedId);
      setIsIsolated(true);
    } else if (selectedId === null) {
      setInternalSelectedId(null);
      setIsIsolated(false);
    }
  }, [selectedId]);

  const selectedTrip = useMemo(() => {
    if (!normalizedTrips.length) return null;
    if (!internalSelectedId) return null;
    return (
      normalizedTrips.find(
        (t) =>
          t.tripKey === internalSelectedId ||
          t.id === internalSelectedId ||
          t.vehicleId === internalSelectedId
      ) || null
    );
  }, [normalizedTrips, internalSelectedId]);

  // When isolated, render ONLY the selected trip. Otherwise render all trips.
  const tripsToRender = isIsolated && selectedTrip ? [selectedTrip] : normalizedTrips;

  const routeAlternatives = useMemo(() => {
    if (!selectedTrip) return [];
    return getRouteAlternatives(
      selectedTrip.originCity,
      selectedTrip.destCity,
      selectedTrip.originCoords,
      selectedTrip.destCoords
    );
  }, [selectedTrip]);

  const activeRouteOption = useMemo(() => {
    if (!routeAlternatives.length) return null;
    return routeAlternatives.find((r) => r.id === selectedRouteId) || routeAlternatives[0];
  }, [routeAlternatives, selectedRouteId]);

  // Anti-collision spacing pass: guarantees trucks never overlap on screen and are individually clickable
  const spacedTripsToRender = useMemo(() => {
    if (!tripsToRender || tripsToRender.length === 0) return [];
    if (tripsToRender.length === 1) return tripsToRender;

    const items = tripsToRender.map((t) => ({ ...t, truckCoords: [...t.truckCoords] }));
    const threshold = 0.055; // ~6km separation

    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i].truckCoords;
        const b = items[j].truckCoords;
        if (!a || !b) continue;

        const dLat = b[0] - a[0];
        const dLng = b[1] - a[1];
        const dist = Math.hypot(dLat, dLng);

        if (dist < threshold) {
          const overlap = threshold - dist;
          let nx = dist > 0.0005 ? dLng / dist : 1;
          let ny = dist > 0.0005 ? dLat / dist : 0;

          // Perpendicular lateral shift
          const perpX = -ny;
          const perpY = nx;

          items[i].truckCoords = [
            Number((a[0] - perpY * (overlap * 0.65)).toFixed(5)),
            Number((a[1] - perpX * (overlap * 0.65)).toFixed(5)),
          ];
          items[j].truckCoords = [
            Number((b[0] + perpY * (overlap * 0.65)).toFixed(5)),
            Number((b[1] + perpX * (overlap * 0.65)).toFixed(5)),
          ];
        }
      }
    }
    return items;
  }, [tripsToRender]);

  // Find common receiver facility if role is auditor or shared
  const commonReceiver = useMemo(() => {
    if (!normalizedTrips.length) return null;
    const first = normalizedTrips[0];
    return {
      destCoords: first.destCoords,
      destCity: first.destCity,
      facilityName: first.facilityName,
    };
  }, [normalizedTrips]);

  // Smart default center directly focused on active shipments
  const defaultCenter = useMemo(() => {
    if (selectedTrip) {
      const o = selectedTrip.originCoords;
      const d = selectedTrip.destCoords;
      if (o && d) return [(o[0] + d[0]) / 2, (o[1] + d[1]) / 2];
      if (selectedTrip.truckCoords) return selectedTrip.truckCoords;
    }
    if (normalizedTrips.length > 0) {
      const first = normalizedTrips[0];
      const o = first.originCoords;
      const d = first.destCoords;
      if (o && d) return [(o[0] + d[0]) / 2, (o[1] + d[1]) / 2];
    }
    return [18.798, 73.367]; // Mumbai-Pune expressway midpoint
  }, [selectedTrip, normalizedTrips]);

  const routeBounds = useMemo(() => {
    if (isIsolated && selectedTrip) {
      const pts = selectedTrip.roadRoute;
      return pts && pts.length >= 2 ? pts : [selectedTrip.originCoords, selectedTrip.destCoords];
    }
    if (spacedTripsToRender.length > 0) {
      const coords = spacedTripsToRender
        .map((t) => t.truckCoords)
        .filter((c) => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]));
      if (commonReceiver?.destCoords) coords.push(commonReceiver.destCoords);
      return coords.length >= 2 ? coords : null;
    }
    return null;
  }, [isIsolated, selectedTrip, spacedTripsToRender, commonReceiver]);

  const handleTruckClick = (t) => {
    const key = t.tripKey || t.id || t.vehicleId;
    setInternalSelectedId(key);
    setIsIsolated(true);
    if (onSelect) onSelect(key);
  };

  const handleShowAll = () => {
    setIsIsolated(false);
    setInternalSelectedId(null);
    if (onSelect) onSelect(null);
  };

  return (
    <div
      className={`cryoguard-unified-map theme-${theme}`}
      data-theme={theme}
      data-basemap={basemap}
      style={{
        width: "100%",
        height: height,
        borderRadius: "12px",
        overflow: "hidden",
        position: "relative",
        boxShadow: "0 6px 20px rgba(0, 0, 0, 0.4)",
        border: "1px solid rgba(56, 189, 248, 0.15)",
        ...style,
      }}
    >
      <style>{`
        @keyframes cryoPulse {
          0%, 100% { transform: scale(1); opacity: 0.35; }
          50% { transform: scale(1.18); opacity: 0.12; }
        }
        .cryoguard-unified-map[data-basemap="dark"] .leaflet-tile-pane {
          filter: invert(1) hue-rotate(192deg) brightness(0.86) contrast(0.95) saturate(0.75) !important;
        }
        .cryoguard-unified-map[data-basemap="light"] .leaflet-tile-pane,
        .cryoguard-unified-map[data-basemap="satellite"] .leaflet-tile-pane {
          filter: none !important;
        }
        .cryoguard-unified-map .leaflet-control-zoom {
          border: 1px solid rgba(56, 189, 248, 0.3) !important;
          border-radius: 8px !important;
          overflow: hidden;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.6) !important;
        }
        .cryoguard-unified-map .leaflet-control-zoom a {
          background-color: #0c1a2b !important;
          color: #38bdf8 !important;
          border-bottom: 1px solid rgba(56, 189, 248, 0.2) !important;
        }
        .cryoguard-unified-map .leaflet-control-zoom a:hover {
          background-color: #152942 !important;
          color: #7dd3fc !important;
        }
        .cryoguard-unified-map .leaflet-control-attribution {
          background: rgba(12, 26, 43, 0.8) !important;
          color: #64748b !important;
          font-size: 10px !important;
          border-radius: 4px;
          margin: 4px;
        }
        .cryoguard-unified-map .leaflet-control-attribution a {
          color: #38bdf8 !important;
        }
        .cryoguard-unified-map .leaflet-popup-content-wrapper {
          background: #0b1329 !important;
          color: #f1f5f9 !important;
          border: 1px solid rgba(56, 189, 248, 0.4) !important;
          border-radius: 8px !important;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.7) !important;
        }
        .cryoguard-unified-map .leaflet-popup-tip {
          background: #0b1329 !important;
        }
        .cryoguard-unified-map .leaflet-popup-close-button {
          color: #94a3b8 !important;
        }
      `}</style>
      {/* Isolation Control Overlay Badge */}
      <div
        style={{
          position: "absolute",
          top: "8px",
          right: "8px",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "6px",
          maxWidth: "calc(100% - 58px)",
          background: "rgba(11, 19, 41, 0.92)",
          backdropFilter: "blur(6px)",
          border: "1px solid rgba(56, 189, 248, 0.3)",
          borderRadius: "8px",
          padding: "4px 8px",
          fontSize: "10.5px",
          color: "#e2e8f0",
          boxShadow: "0 4px 14px rgba(0, 0, 0, 0.6)",
          pointerEvents: "auto",
        }}
      >
        {isIsolated && selectedTrip ? (
          <>
            <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  background: "#38bdf8",
                  boxShadow: "0 0 8px #38bdf8",
                  display: "inline-block",
                }}
              />
              <strong>{selectedTrip.vehicleId}</strong> ({selectedTrip.originCity} → {selectedTrip.destCity})
            </span>
            <button
              type="button"
              onClick={handleShowAll}
              style={{
                background: "rgba(56, 189, 248, 0.16)",
                border: "1px solid rgba(56, 189, 248, 0.4)",
                borderRadius: "5px",
                color: "#38bdf8",
                fontSize: "10.5px",
                fontWeight: "700",
                padding: "2px 7px",
                cursor: "pointer",
              }}
              title={normalizedTrips.length > 1 ? "Click to view all vehicles across the fleet" : "Reset route focus"}
            >
              {normalizedTrips.length > 1 ? `Show All (${normalizedTrips.length}) ✕` : "Reset View"}
            </button>
          </>
        ) : (
          <span style={{ color: "#94a3b8", display: "flex", alignItems: "center", gap: "5px" }}>
            <Truck size={13} color="#38bdf8" /> All Vehicles ({normalizedTrips.length}) · Click truck to isolate
          </span>
        )}
        <div style={{ display: "inline-flex", gap: "2px", marginLeft: "2px", paddingLeft: "6px", borderLeft: "1px solid rgba(56,189,248,0.25)" }}>
          {Object.values(BASEMAPS).map((bm) => (
            <button
              key={bm.id}
              type="button"
              onClick={() => setBasemap(bm.id)}
              style={{
                background: basemap === bm.id ? "rgba(56, 189, 248, 0.22)" : "transparent",
                border: basemap === bm.id ? "1px solid rgba(56, 189, 248, 0.5)" : "1px solid transparent",
                borderRadius: "4px",
                color: basemap === bm.id ? "#38bdf8" : "#94a3b8",
                fontSize: "10px",
                fontWeight: 700,
                padding: "1px 5px",
                cursor: "pointer",
              }}
              title={`Switch to ${bm.label} map`}
            >
              {bm.label}
            </button>
          ))}
        </div>
      </div>

      {/* Route Options Selector (when a trip is isolated) */}
      {isIsolated && selectedTrip && routeAlternatives.length > 0 && (
        <div
          style={{
            position: "absolute",
            bottom: "8px",
            left: "8px",
            zIndex: 1000,
            display: "flex",
            flexWrap: "wrap",
            gap: "4px",
            maxWidth: "calc(100% - 16px)",
            background: "rgba(7, 13, 26, 0.92)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(56, 189, 248, 0.28)",
            borderRadius: "9px",
            padding: "4px 6px",
            boxShadow: "0 6px 18px rgba(0,0,0,0.6)",
          }}
        >
          {routeAlternatives.map((opt) => {
            const active = activeRouteOption?.id === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedRouteId(opt.id)}
                title={opt.riskNote}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  gap: "1px",
                  padding: "3px 7px",
                  borderRadius: "6px",
                  border: active ? "1px solid #38bdf8" : "1px solid rgba(148, 163, 184, 0.2)",
                  background: active ? "rgba(56, 189, 248, 0.16)" : "rgba(15, 23, 42, 0.6)",
                  color: active ? "#f8fafc" : "#94a3b8",
                  cursor: "pointer",
                  fontSize: "10px",
                  lineHeight: 1.2,
                }}
              >
                <span style={{ fontWeight: 700, color: active ? "#38bdf8" : "#cbd5e1", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Route size={11} color={active ? "#38bdf8" : "#94a3b8"} />
                  {opt.label}
                </span>
                <span style={{ fontSize: "9px", color: "#94a3b8" }}>
                  {opt.distanceKm} km · {opt.etaLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <MapContainer
        center={defaultCenter}
        zoom={8}
        scrollWheelZoom={false}
        style={{ width: "100%", height: "100%", background: basemap === "light" ? "#e2e8f0" : "#070d1a" }}
      >
        {/* Modern Vector-Style Basemap (CartoDB Dark Matter / Voyager / Esri Satellite) */}
        <TileLayer
          key={basemap}
          attribution={BASEMAPS[basemap].attribution}
          url={BASEMAPS[basemap].url}
          maxZoom={19}
        />

        <MapLifecycleManager
          bounds={routeBounds}
          defaultCenter={defaultCenter}
        />

        {/* Render Authentic Highway Route Lines for all trips being displayed */}
        {spacedTripsToRender.map((t) => {
          const isSelected = selectedTrip?.tripKey === t.tripKey;
          const routePts = isSelected && activeRouteOption?.points ? activeRouteOption.points : t.roadRoute;
          if (!routePts || routePts.length < 2) return null;

          if (isSelected) {
            const { traversed, remaining } = splitRoadRoute(routePts, t.truckCoords);
            return (
              <React.Fragment key={`route-${t.tripKey || t.vehicleId}`}>
                {/* Preview alternate corridors behind active route */}
                {routeAlternatives
                  .filter((opt) => opt.id !== activeRouteOption?.id)
                  .map((alt) => (
                    <Polyline
                      key={`alt-${alt.id}`}
                      positions={alt.points}
                      eventHandlers={{ click: () => setSelectedRouteId(alt.id) }}
                      pathOptions={{
                        color: "#64748b",
                        weight: 3,
                        dashArray: "4, 8",
                        opacity: 0.45,
                      }}
                    >
                      <Tooltip sticky>
                        {alt.label} · {alt.distanceKm} km ({alt.etaLabel}) · Click to switch
                      </Tooltip>
                    </Polyline>
                  ))}
                {/* Contrast glow underlay */}
                <Polyline
                  positions={routePts}
                  pathOptions={{
                    color: "#020617",
                    weight: 9,
                    opacity: 0.72,
                  }}
                />
                {/* Traversed solid road route (Origin up to Truck) */}
                {traversed.length >= 2 && (
                  <Polyline
                    positions={traversed}
                    pathOptions={{
                      color:
                        t.tempStatus === "critical"
                          ? "#ef4444"
                          : t.tempStatus === "warning"
                          ? "#f59e0b"
                          : "#00e5ff",
                      weight: 5.5,
                      opacity: 0.95,
                    }}
                  />
                )}
                {/* Remaining dashed road route (Truck to Destination) */}
                {remaining.length >= 2 && (
                  <Polyline
                    positions={remaining}
                    pathOptions={{
                      color:
                        t.tempStatus === "critical"
                          ? "#ef4444"
                          : t.tempStatus === "warning"
                          ? "#f59e0b"
                          : "#38bdf8",
                      weight: 4,
                      dashArray: "7, 10",
                      opacity: 0.9,
                    }}
                  />
                )}
                {/* Directional midpoint badge along active route */}
                {routePts.length >= 4 && (() => {
                  const midIdx = Math.floor(routePts.length * 0.6);
                  const p1 = routePts[midIdx - 1];
                  const p2 = routePts[midIdx];
                  if (!p1 || !p2) return null;
                  const angle = Math.round((Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) * 180) / Math.PI - 90);
                  const arrowColor =
                    t.tempStatus === "critical"
                      ? "#ef4444"
                      : t.tempStatus === "warning"
                      ? "#f59e0b"
                      : "#38bdf8";
                  return (
                    <Marker
                      position={p2}
                      interactive={false}
                      zIndexOffset={300}
                      icon={createRouteDirectionIcon(angle, arrowColor)}
                    />
                  );
                })()}
              </React.Fragment>
            );
          }

          // Non-selected fleet route (subtle dashed highway line for each in-transit truck)
          return (
            <Polyline
              key={`route-fleet-${t.tripKey || t.vehicleId}`}
              positions={routePts}
              eventHandlers={{
                click: () => handleTruckClick(t),
              }}
              pathOptions={{
                color:
                  t.tempStatus === "critical"
                    ? "#ef4444"
                    : t.tempStatus === "warning"
                    ? "#f59e0b"
                    : "#38bdf8",
                weight: 3.5,
                dashArray: "6, 8",
                opacity: 0.6,
              }}
            >
              <Tooltip sticky>
                {t.vehicleId}: {t.originCity} → {t.destCity} ({t.cargo}) · Click to isolate
              </Tooltip>
            </Polyline>
          );
        })}

        {/* When a specific trip is selected: render dedicated Sender & Receiver Pins */}
        {selectedTrip && (
          <>
            {/* Sender Pin */}
            <Marker
              position={selectedTrip.originCoords}
              zIndexOffset={200}
              icon={createPortalPinIcon("sender", selectedTrip.originCity)}
            >
              <Popup>
                <div style={{ color: "#f8fafc", fontSize: "12px", minWidth: "190px" }}>
                  <div style={{ fontWeight: 800, color: "#10b981", fontSize: "13px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Building2 size={14} /> Sender Hub (Dispatch)
                  </div>
                  <div><strong style={{ color: "#94a3b8" }}>Facility:</strong> {selectedTrip.sourceName}</div>
                  <div><strong style={{ color: "#94a3b8" }}>Origin:</strong> {selectedTrip.originCity}</div>
                </div>
              </Popup>
              <Tooltip direction="top" offset={[0, -20]}>
                Origin: {selectedTrip.sourceName} ({selectedTrip.originCity})
              </Tooltip>
            </Marker>

            {/* Receiver Pin */}
            <Marker
              position={selectedTrip.destCoords}
              zIndexOffset={200}
              icon={createPortalPinIcon("receiver", selectedTrip.destCity)}
            >
              <Popup>
                <div style={{ color: "#f8fafc", fontSize: "12px", minWidth: "190px" }}>
                  <div style={{ fontWeight: 800, color: "#38bdf8", fontSize: "13px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Hospital size={14} /> Receiver Dock (Intake)
                  </div>
                  <div><strong style={{ color: "#94a3b8" }}>Facility:</strong> {selectedTrip.facilityName}</div>
                  <div><strong style={{ color: "#94a3b8" }}>Destination:</strong> {selectedTrip.destCity}</div>
                  <div><strong style={{ color: "#94a3b8" }}>Expected ETA:</strong> {selectedTrip.eta}</div>
                </div>
              </Popup>
              <Tooltip direction="top" offset={[0, -20]}>
                Receiver: {selectedTrip.facilityName} ({selectedTrip.destCity})
              </Tooltip>
            </Marker>
          </>
        )}

        {/* If no single trip is isolated, show the common Receiver Portal Pin so destination is always visible */}
        {!selectedTrip && commonReceiver && (
          <Marker
            position={commonReceiver.destCoords}
            zIndexOffset={200}
            icon={createPortalPinIcon("receiver", commonReceiver.destCity)}
          >
            <Popup>
              <div style={{ color: "#f8fafc", fontSize: "12px", minWidth: "190px" }}>
                <div style={{ fontWeight: 800, color: "#38bdf8", fontSize: "13px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                  <Hospital size={14} /> Central Receiving Hub
                </div>
                <div><strong style={{ color: "#94a3b8" }}>Facility:</strong> {commonReceiver.facilityName}</div>
                <div><strong style={{ color: "#94a3b8" }}>Destination Hub:</strong> {commonReceiver.destCity}</div>
              </div>
            </Popup>
            <Tooltip direction="top" offset={[0, -20]}>
              Receiving Hub: {commonReceiver.facilityName} ({commonReceiver.destCity})
            </Tooltip>
          </Marker>
        )}

        {/* Render Trucks: When isolated, ONLY the selected truck appears! When not isolated, all appear. */}
        {spacedTripsToRender.map((t) => {
          const isSelected = selectedTrip?.tripKey === t.tripKey;
          return (
            <Marker
              key={t.tripKey || t.vehicleId}
              position={t.truckCoords}
              zIndexOffset={isSelected ? 1200 : 600}
              riseOnHover={true}
              icon={createTruckIcon(
                t.tempStatus,
                t.vehicleId,
                isSelected,
                t.currentTemp
              )}
              eventHandlers={{
                click: () => handleTruckClick(t),
              }}
            >
              <Popup autoPanPaddingTopLeft={[65, 65]} autoPanPaddingBottomRight={[25, 95]}>
                <div style={{ color: "#f8fafc", fontSize: "12px", minWidth: "215px" }}>
                  <div style={{ fontWeight: 800, color: "#f8fafc", fontSize: "14px", borderBottom: "1px solid rgba(56, 189, 248, 0.25)", paddingBottom: "4px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Navigation size={14} color="#38bdf8" /> Vehicle {t.vehicleId}
                  </div>
                  <div><strong style={{ color: "#94a3b8" }}>Cargo:</strong> {t.cargo}</div>
                  <div><strong style={{ color: "#94a3b8" }}>Driver:</strong> {t.driver}</div>
                  <div><strong style={{ color: "#94a3b8" }}>Live Temperature:</strong> <span style={{ fontWeight: 700, color: t.tempStatus === "critical" ? "#ef4444" : t.tempStatus === "warning" ? "#f59e0b" : "#10b981" }}>{t.currentTemp}°C</span> (Band: {t.minTemp}°C to {t.maxTemp}°C)</div>
                  <div><strong style={{ color: "#94a3b8" }}>Route:</strong> {t.originCity} → {t.destCity}</div>
                  <div><strong style={{ color: "#94a3b8" }}>Status:</strong> {t.status || t.displayStatus || "In Transit"} · <strong>ETA:</strong> {t.eta}</div>
                  <div style={{ marginTop: "6px", fontSize: "11px", color: "#38bdf8", fontWeight: 600 }}>
                    {isSelected ? "Route currently isolated on map" : "Click to isolate this truck & route"}
                  </div>
                </div>
              </Popup>
              <Tooltip direction="top" offset={[0, -18]}>
                <strong>{t.vehicleId}</strong> ({t.cargo}) · {t.currentTemp}°C
              </Tooltip>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}

class MapErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("MapErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            width: "100%",
            height: this.props.height || "380px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#0b1329",
            border: "1px solid #1e293b",
            borderRadius: "12px",
            color: "#94a3b8",
            padding: "24px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "28px", marginBottom: "8px" }}>🗺️</div>
          <div style={{ color: "#f8fafc", fontWeight: 700, fontSize: "15px", marginBottom: "6px" }}>
            Map View Temporarily Unavailable
          </div>
          <div style={{ fontSize: "12px", maxWidth: "420px", marginBottom: "16px", color: "#64748b" }}>
            {this.state.error?.message || "An unexpected error occurred while rendering the interactive route map."}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              background: "#0284c7",
              color: "#fff",
              border: "none",
              borderRadius: "6px",
              padding: "8px 16px",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Retry Loading Map
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function UnifiedTripMap(props) {
  return (
    <MapErrorBoundary height={props.height}>
      <UnifiedTripMapInner {...props} />
    </MapErrorBoundary>
  );
}
