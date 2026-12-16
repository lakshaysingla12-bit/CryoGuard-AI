import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  Truck,
  Route,
  Navigation,
  Building2,
  Hospital,
  Plus,
  Minus,
  LocateFixed,
  Gauge,
  MapPin,
} from "lucide-react";
import { getCityCoordinates } from "../../utils/cityCoordinates.js";
import {
  getRoadRoute,
  getRouteAlternatives,
  haversineDistanceKm,
  snapTruckToRoad,
  splitRoadRoute,
} from "../../utils/routeGeometry.js";

const BASEMAPS = {
  light: {
    id: "light",
    label: "Map",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    subdomains: undefined,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  satellite: {
    id: "satellite",
    label: "Sat",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    subdomains: undefined,
    attribution: "Tiles &copy; Esri",
  },
  dark: {
    id: "dark",
    label: "Night",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    subdomains: undefined,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
};

function escHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function computeRemainingKm(truckCoords, destCoords, remainingPts) {
  if (Array.isArray(remainingPts) && remainingPts.length >= 2) {
    let total = 0;
    for (let i = 1; i < remainingPts.length; i += 1) {
      total += haversineDistanceKm(remainingPts[i - 1], remainingPts[i]);
    }
    return Math.max(0, Math.round(total));
  }
  if (truckCoords && destCoords) {
    return Math.max(0, Math.round(haversineDistanceKm(truckCoords, destCoords)));
  }
  return 0;
}

function createTruckIcon(
  tempStatus = "normal",
  label = "",
  isSelected = false,
  tempValue = null,
  isDarkUi = false
) {
  const statusColor =
    tempStatus === "critical"
      ? isDarkUi
        ? "#e28d87"
        : "#c9827d"
      : tempStatus === "warning"
      ? isDarkUi
        ? "#e2be78"
        : "#d5b77d"
      : isDarkUi
      ? "#6ec486"
      : "#8baf91";
  const ringColor =
    tempStatus === "critical"
      ? isDarkUi
        ? "#e28d87"
        : "#c9827d"
      : isDarkUi
      ? "#91aec9"
      : "#526f8c";
  const pillBg = isDarkUi ? "#182235" : "#fffdf8";
  const pillTextCol = isDarkUi ? "#e7edf7" : "#38423d";
  const pillBorder = isDarkUi ? "#28354c" : "#eae8df";
  const dotBorder = isDarkUi ? "#182235" : "#fffdf8";
  const dotSize = isSelected ? 18 : 15;
  const formattedTemp =
    tempValue !== null && Number.isFinite(Number(tempValue))
      ? `${Number(tempValue).toFixed(1)}°C`
      : "";
  const pillText = [label, formattedTemp].filter(Boolean).join(" · ");

  const html = `
    <div style="position: relative; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
      <div style="position: absolute; inset: -3px; border-radius: 50%; background: ${ringColor}; opacity: ${isSelected ? 0.26 : 0.16}; animation: cryoPulse 2.2s ease-in-out infinite;"></div>
      <div style="position: relative; width: ${dotSize}px; height: ${dotSize}px; border-radius: 50%; background: ${ringColor}; border: 3px solid ${dotBorder}; box-shadow: 0 2px 8px rgba(15, 22, 36, 0.28);"></div>
      ${
        pillText
          ? `<div style="position: absolute; top: -25px; left: 50%; transform: translateX(-50%); background: ${pillBg}; color: ${pillTextCol}; border: 1px solid ${pillBorder}; border-radius: 999px; padding: 2px 8px; font-size: 10.5px; font-weight: 700; font-family: Inter, sans-serif; white-space: nowrap; box-shadow: 0 3px 10px rgba(15, 22, 36, 0.16); pointer-events: none; display: inline-flex; align-items: center; gap: 5px;"><span style="width:6px;height:6px;border-radius:50%;background:${statusColor};display:inline-block;"></span>${escHtml(pillText)}</div>`
          : ""
      }
    </div>
  `;

  return L.divIcon({
    html,
    className: "cryo-truck-icon",
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18],
  });
}

function createPortalPinIcon(
  type = "sender",
  cityLabel = "",
  subtitleLabel = "",
  isDarkUi = false
) {
  const isSender = type === "sender";
  const pinColor = isDarkUi
    ? isSender
      ? "#91aec9"
      : "#789dbf"
    : isSender
    ? "#789dbf"
    : "#526f8c";
  const pinCenter = isDarkUi ? "#182235" : "#fffdf8";
  const cardBg = isDarkUi ? "#182235" : "#fffdf8";
  const cardBorder = isDarkUi ? "#28354c" : "#eae8df";
  const cardSubCol = isDarkUi ? "#9ba8bf" : "#858b82";
  const cardCityCol = isDarkUi ? "#e7edf7" : "#38423d";
  const safeCity = escHtml(cityLabel || (isSender ? "Origin" : "Destination"));
  const safeSub = escHtml(subtitleLabel || (isSender ? "Dispatch Hub" : "Receiving Dock"));

  const html = `
    <div style="position: relative; width: 28px; height: 34px; display: flex; align-items: flex-end; justify-content: center;">
      <svg width="26" height="32" viewBox="0 0 26 32" fill="none" style="filter: drop-shadow(0 3px 6px rgba(15, 22, 36, 0.25));">
        <path d="M13 0C5.82 0 0 5.82 0 13C0 21.85 11.4 30.86 12.19 31.47C12.67 31.84 13.33 31.84 13.81 31.47C14.6 30.86 26 21.85 26 13C26 5.82 20.18 0 13 0Z" fill="${pinColor}"/>
        <circle cx="13" cy="12.5" r="4.8" fill="${pinCenter}"/>
      </svg>
      <div style="position: absolute; left: 32px; bottom: 8px; background: ${cardBg}; border: 1px solid ${cardBorder}; border-radius: 10px; padding: 5px 10px; box-shadow: 0 4px 14px rgba(15, 22, 36, 0.14); white-space: nowrap; pointer-events: none; font-family: Inter, sans-serif; line-height: 1.25;">
        <div style="font-size: 9.5px; color: ${cardSubCol}; font-weight: 500; max-width: 145px; overflow: hidden; text-overflow: ellipsis;">${safeSub}</div>
        <div style="font-size: 11px; color: ${cardCityCol}; font-weight: 700;">${safeCity}</div>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: "cryo-portal-icon",
    iconSize: [28, 34],
    iconAnchor: [14, 32],
    popupAnchor: [0, -34],
  });
}

function MapLifecycleManager({
  bounds,
  onMapReady,
  programmaticMoveRef,
  onUserMapClick,
  onUserMapMoveOrZoom,
}) {
  const map = useMap();

  const runProgrammatic = useCallback(
    (fn) => {
      if (programmaticMoveRef) programmaticMoveRef.current = true;
      try {
        fn();
      } finally {
        if (programmaticMoveRef) programmaticMoveRef.current = false;
      }
    },
    [programmaticMoveRef]
  );

  useEffect(() => {
    if (onMapReady) onMapReady(map);
    runProgrammatic(() => map.invalidateSize());
    const t1 = setTimeout(() => runProgrammatic(() => map.invalidateSize()), 150);
    const t2 = setTimeout(() => {
      runProgrammatic(() => {
        map.invalidateSize();
        if (bounds && Array.isArray(bounds) && bounds.length >= 2) {
          try {
            const valid = bounds.filter(
              (b) => Array.isArray(b) && Number.isFinite(b[0]) && Number.isFinite(b[1])
            );
            if (valid.length >= 2) {
              map.fitBounds(valid, { padding: [75, 85], maxZoom: 9, animate: false });
            }
          } catch {
            // ignore
          }
        }
      });
    }, 350);

    const onResize = () => runProgrammatic(() => map.invalidateSize());
    window.addEventListener("resize", onResize);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", onResize);
    };
  }, [map, runProgrammatic]);

  useEffect(() => {
    if (!bounds || !Array.isArray(bounds) || bounds.length < 2) return;
    try {
      const valid = bounds.filter(
        (b) => Array.isArray(b) && Number.isFinite(b[0]) && Number.isFinite(b[1])
      );
      if (valid.length >= 2) {
        runProgrammatic(() => {
          map.invalidateSize();
          map.fitBounds(valid, { padding: [75, 85], maxZoom: 9, animate: false });
        });
      }
    } catch {
      // ignore
    }
  }, [map, bounds, runProgrammatic]);

  useEffect(() => {
    const handleClick = (e) => {
      const target = e?.originalEvent?.target;
      if (target?.closest?.(".leaflet-interactive, .leaflet-popup")) {
        return;
      }
      onUserMapClick?.();
    };
    const handleDragStart = () => {
      onUserMapMoveOrZoom?.();
    };
    const handleMoveOrZoomStart = () => {
      if (programmaticMoveRef?.current) return;
      onUserMapMoveOrZoom?.();
    };

    map.on("click", handleClick);
    map.on("dragstart", handleDragStart);
    map.on("movestart", handleMoveOrZoomStart);
    map.on("zoomstart", handleMoveOrZoomStart);

    return () => {
      map.off("click", handleClick);
      map.off("dragstart", handleDragStart);
      map.off("movestart", handleMoveOrZoomStart);
      map.off("zoomstart", handleMoveOrZoomStart);
    };
  }, [map, programmaticMoveRef, onUserMapClick, onUserMapMoveOrZoom]);

  return null;
}

function UnifiedTripMapInner({
  trips = [],
  selectedId,
  onSelect,
  height = "380px",
  style = {},
  theme = "light",
}) {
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

      const roadRoute = getRoadRoute(originCity, destCity, originCoords, destCoords);

      const isDocked = Boolean(
        t.isDocked ||
          t.progress >= 99 ||
          t.tripStatus === "COMPLETED" ||
          t.status === "Delivered" ||
          String(t.eta || "").toLowerCase().includes("dock")
      );

      let truckCoords = null;
      if (isDocked) {
        const bayOffsets = [
          [0.012, 0.01],
          [0.012, -0.01],
          [-0.012, 0.01],
          [-0.012, -0.01],
          [0.016, 0.0],
          [-0.016, 0.0],
        ];
        const offset = bayOffsets[index % bayOffsets.length];
        truckCoords = [destCoords[0] + offset[0], destCoords[1] + offset[1]];
      } else {
        const rawCoords = t.lat && t.lng ? [Number(t.lat), Number(t.lng)] : null;
        const progress = Number(t.progress) || 35;
        truckCoords = snapTruckToRoad(roadRoute, rawCoords, progress);
      }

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
        driver: t.driver || t.carrierDriver || t.workerName || "Assigned Driver",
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
        speed: isDocked ? "0 km/h" : t.speed || "48 km/h",
        progress: t.progress || 35,
        eta: t.eta || "In Transit",
        isDocked,
      };
    });
  }, [trips]);

  const [observedTheme, setObservedTheme] = useState(() => {
    if (theme === "dark" || theme === "light") return theme;
    if (typeof document !== "undefined" && document.documentElement?.dataset?.theme === "dark") {
      return "dark";
    }
    return "light";
  });

  useEffect(() => {
    if (theme === "dark" || theme === "light") {
      setObservedTheme(theme);
    }
  }, [theme]);

  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    const syncDomTheme = () => {
      const domTheme = document.documentElement?.dataset?.theme || document.body?.dataset?.theme;
      if (domTheme === "dark" || domTheme === "light") {
        setObservedTheme(domTheme);
      }
    };
    const observer = new MutationObserver(syncDomTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  const effectiveTheme = theme === "dark" || theme === "light" ? theme : observedTheme;

  const [internalSelectedId, setInternalSelectedId] = useState(selectedId || null);
  const [isIsolated, setIsIsolated] = useState(Boolean(selectedId));
  const [basemap, setBasemap] = useState(() => (effectiveTheme === "dark" ? "dark" : "light"));
  const [selectedRouteId, setSelectedRouteId] = useState("express");
  const [mapInstance, setMapInstance] = useState(null);
  const [controlsVisible, setControlsVisible] = useState(false);
  const programmaticMoveRef = useRef(false);

  const handleUserMapClick = useCallback(() => {
    setControlsVisible((prev) => !prev);
  }, []);

  const handleUserMapMoveOrZoom = useCallback(() => {
    setControlsVisible(false);
  }, []);

  useEffect(() => {
    setBasemap((prev) => (prev === "satellite" ? prev : effectiveTheme === "dark" ? "dark" : "light"));
  }, [effectiveTheme]);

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
    if (!normalizedTrips.length || !internalSelectedId) return null;
    return (
      normalizedTrips.find(
        (t) =>
          t.tripKey === internalSelectedId ||
          t.id === internalSelectedId ||
          t.vehicleId === internalSelectedId
      ) || null
    );
  }, [normalizedTrips, internalSelectedId]);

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

  const spacedTripsToRender = useMemo(() => {
    if (!tripsToRender || tripsToRender.length === 0) return [];
    if (tripsToRender.length === 1) return tripsToRender;

    const items = tripsToRender.map((t) => ({ ...t, truckCoords: [...t.truckCoords] }));
    const threshold = 0.055;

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
          const nx = dist > 0.0005 ? dLng / dist : 1;
          const ny = dist > 0.0005 ? dLat / dist : 0;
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

  const commonReceiver = useMemo(() => {
    if (!normalizedTrips.length) return null;
    const first = normalizedTrips[0];
    return {
      destCoords: first.destCoords,
      destCity: first.destCity,
      facilityName: first.facilityName,
    };
  }, [normalizedTrips]);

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
    return [18.798, 73.367];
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

  const handleZoomIn = useCallback(() => {
    if (mapInstance) mapInstance.zoomIn();
  }, [mapInstance]);

  const handleZoomOut = useCallback(() => {
    if (mapInstance) mapInstance.zoomOut();
  }, [mapInstance]);

  const handleLocate = useCallback(() => {
    if (!mapInstance) return;
    if (selectedTrip?.truckCoords) {
      mapInstance.setView(selectedTrip.truckCoords, 10, { animate: true });
      return;
    }
    if (routeBounds && routeBounds.length >= 2) {
      mapInstance.fitBounds(routeBounds, { padding: [55, 65], maxZoom: 9, animate: true });
      return;
    }
    mapInstance.setView(defaultCenter, 8, { animate: true });
  }, [mapInstance, selectedTrip, routeBounds, defaultCenter]);

  const activeInfoTrip = selectedTrip || normalizedTrips[0] || null;
  const infoMetrics = useMemo(() => {
    if (!activeInfoTrip) return null;
    const activePts =
      selectedTrip && activeRouteOption?.points
        ? activeRouteOption.points
        : activeInfoTrip.roadRoute;
    const { remaining } = splitRoadRoute(activePts, activeInfoTrip.truckCoords);
    const computedKmLeft = activeInfoTrip.isDocked
      ? 0
      : Number.isFinite(Number(activeInfoTrip.remainingDistanceKm))
      ? Math.round(Number(activeInfoTrip.remainingDistanceKm))
      : computeRemainingKm(activeInfoTrip.truckCoords, activeInfoTrip.destCoords, remaining);

    const currentLoc =
      activeInfoTrip.currentLocation ||
      (activeInfoTrip.isDocked
        ? activeInfoTrip.dockLocation || activeInfoTrip.facilityName
        : `${activeInfoTrip.originCity} → ${activeInfoTrip.destCity}`);

    const lastStop =
      activeInfoTrip.lastStop ||
      (activeInfoTrip.gateArrived
        ? `${activeInfoTrip.destCity} Gate`
        : activeInfoTrip.sourceName || activeInfoTrip.originCity);

    return {
      currentLocation: currentLoc,
      speed: activeInfoTrip.speed || "0 km/h",
      kmLeft: `${computedKmLeft} km`,
      lastStop,
    };
  }, [activeInfoTrip, selectedTrip, activeRouteOption]);

  const isDarkUi = effectiveTheme === "dark";
  const surfaceBg = isDarkUi ? "rgba(24, 34, 53, 0.96)" : "rgba(255, 253, 248, 0.96)";
  const surfaceBorder = isDarkUi ? "#28354c" : "#eae8df";
  const textMain = isDarkUi ? "#e7edf7" : "#38423d";
  const textMuted = isDarkUi ? "#9ba8bf" : "#858b82";
  const activeAccent = isDarkUi ? "#91aec9" : "#526f8c";
  const softAccentBg = isDarkUi ? "rgba(120, 157, 191, 0.22)" : "#dceaf7";

  return (
    <div
      className={`cryoguard-unified-map theme-${effectiveTheme}`}
      data-theme={effectiveTheme}
      data-basemap={basemap}
      style={{
        width: "100%",
        height: height,
        borderRadius: "12px",
        overflow: "hidden",
        position: "relative",
        isolation: "isolate",
        zIndex: 1,
        boxShadow: isDarkUi
          ? "0 2px 10px rgba(0, 0, 0, 0.35)"
          : "0 1px 4px rgba(56, 66, 61, 0.06)",
        border: `1px solid ${surfaceBorder}`,
        fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif",
        ...style,
      }}
    >
      <style>{`
        @keyframes cryoPulse {
          0%, 100% { transform: scale(1); opacity: 0.28; }
          50% { transform: scale(1.25); opacity: 0.08; }
        }
        .cryoguard-unified-map[data-basemap="light"] .leaflet-tile-pane {
          filter: saturate(0.38) brightness(1.05) contrast(0.92) sepia(0.10) !important;
        }
        .cryoguard-unified-map[data-basemap="dark"] .leaflet-tile-pane {
          filter: invert(1) hue-rotate(196deg) brightness(0.82) contrast(0.95) saturate(0.45) !important;
        }
        .cryoguard-unified-map[data-basemap="satellite"] .leaflet-tile-pane {
          filter: none !important;
        }
        .cryoguard-unified-map .leaflet-control-attribution {
          background: ${isDarkUi ? "rgba(20, 29, 46, 0.88)" : "rgba(255, 253, 248, 0.90)"} !important;
          color: ${textMuted} !important;
          font-size: 9px !important;
          border-radius: 6px;
          padding: 1px 6px !important;
          margin: 4px !important;
        }
        .cryoguard-unified-map .leaflet-control-attribution a {
          color: ${activeAccent} !important;
        }
        .cryoguard-unified-map .leaflet-popup-content-wrapper {
          background: ${isDarkUi ? "#182235" : "#fffdf8"} !important;
          color: ${textMain} !important;
          border: 1px solid ${surfaceBorder} !important;
          border-radius: 10px !important;
          box-shadow: ${isDarkUi ? "0 8px 24px rgba(0, 0, 0, 0.45)" : "0 8px 22px rgba(56, 66, 61, 0.12)"} !important;
        }
        .cryoguard-unified-map .leaflet-popup-tip {
          background: ${isDarkUi ? "#182235" : "#fffdf8"} !important;
        }
        .cryoguard-unified-map .leaflet-popup-close-button {
          color: ${textMuted} !important;
        }
        @media (max-width: 640px) {
          .cryoguard-unified-map .cg-map-hud {
            left: 8px !important;
            right: 8px !important;
            bottom: 8px !important;
            padding: 8px 10px !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            gap: 8px 10px !important;
          }
          .cryoguard-unified-map .cg-map-hud__item {
            padding-right: 0 !important;
            border-right: none !important;
          }
        }
      `}</style>

      <div
        aria-hidden={!controlsVisible}
        style={{
          position: "absolute",
          top: "12px",
          left: "12px",
          zIndex: 1000,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: "6px",
          maxWidth: "calc(100% - 76px)",
          pointerEvents: "none",
          opacity: controlsVisible ? 1 : 0,
          visibility: controlsVisible ? "visible" : "hidden",
          transition: "opacity 0.18s ease, visibility 0.18s ease",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "6px",
            background: surfaceBg,
            backdropFilter: "blur(8px)",
            border: `1px solid ${surfaceBorder}`,
            borderRadius: "10px",
            padding: "5px 9px",
            fontSize: "11px",
            color: textMain,
            boxShadow: "0 3px 12px rgba(18, 34, 62, 0.08)",
            pointerEvents: controlsVisible ? "auto" : "none",
          }}
        >
          {isIsolated && selectedTrip ? (
            <>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span
                  style={{
                    width: "7px",
                    height: "7px",
                    borderRadius: "50%",
                    background: activeAccent,
                    display: "inline-block",
                  }}
                />
                <strong>{selectedTrip.vehicleId}</strong>
                <span style={{ color: textMuted }}>
                  ({selectedTrip.originCity} → {selectedTrip.destCity})
                </span>
              </span>
              <button
                type="button"
                onClick={handleShowAll}
                style={{
                  background: softAccentBg,
                  border: `1px solid ${isDarkUi ? "rgba(145,174,201,0.35)" : "#c5d9ec"}`,
                  borderRadius: "6px",
                  color: activeAccent,
                  fontSize: "10.5px",
                  fontWeight: 600,
                  padding: "2px 7px",
                  cursor: "pointer",
                }}
                title={
                  normalizedTrips.length > 1
                    ? "View all vehicles across the fleet"
                    : "Reset route focus"
                }
              >
                {normalizedTrips.length > 1
                  ? `All Fleet (${normalizedTrips.length})`
                  : "Reset View"}
              </button>
            </>
          ) : (
            <span
              style={{
                color: textMuted,
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontWeight: 500,
              }}
            >
              <Truck size={13} color={activeAccent} />
              <span>
                Active Fleet ({normalizedTrips.length}) · Click vehicle for route
              </span>
            </span>
          )}

          <div
            style={{
              display: "inline-flex",
              gap: "2px",
              marginLeft: "2px",
              paddingLeft: "6px",
              borderLeft: `1px solid ${surfaceBorder}`,
            }}
          >
            {Object.values(BASEMAPS).map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => setBasemap(bm.id)}
                style={{
                  background: basemap === bm.id ? softAccentBg : "transparent",
                  border: "none",
                  borderRadius: "5px",
                  color: basemap === bm.id ? activeAccent : textMuted,
                  fontSize: "10px",
                  fontWeight: 600,
                  padding: "2px 6px",
                  cursor: "pointer",
                }}
                title={`Switch to ${bm.label} view`}
              >
                {bm.label}
              </button>
            ))}
          </div>
        </div>

        {isIsolated && selectedTrip && routeAlternatives.length > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "4px",
              background: surfaceBg,
              backdropFilter: "blur(8px)",
              border: `1px solid ${surfaceBorder}`,
              borderRadius: "10px",
              padding: "4px",
              boxShadow: "0 3px 12px rgba(18, 34, 62, 0.08)",
              pointerEvents: controlsVisible ? "auto" : "none",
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
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "4px 8px",
                    borderRadius: "7px",
                    border: active
                      ? `1px solid ${activeAccent}`
                      : "1px solid transparent",
                    background: active ? softAccentBg : "transparent",
                    color: active ? activeAccent : textMuted,
                    cursor: "pointer",
                    fontSize: "10.5px",
                    fontWeight: active ? 600 : 500,
                    lineHeight: 1.2,
                  }}
                >
                  <Route size={11} />
                  <span>{opt.label}</span>
                  <span style={{ fontSize: "9.5px", opacity: 0.85 }}>
                    · {opt.distanceKm} km
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div
        style={{
          position: "absolute",
          top: "12px",
          right: "12px",
          zIndex: 1000,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          pointerEvents: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: surfaceBg,
            border: `1px solid ${surfaceBorder}`,
            borderRadius: "10px",
            boxShadow: "0 4px 14px rgba(18, 34, 62, 0.09)",
            overflow: "hidden",
          }}
        >
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            title="Zoom in"
            style={{
              width: "34px",
              height: "34px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              border: "none",
              borderBottom: `1px solid ${surfaceBorder}`,
              color: textMain,
              cursor: "pointer",
            }}
          >
            <Plus size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            title="Zoom out"
            style={{
              width: "34px",
              height: "34px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "transparent",
              border: "none",
              color: textMain,
              cursor: "pointer",
            }}
          >
            <Minus size={15} strokeWidth={2} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleLocate}
          aria-label="Locate active route"
          title="Locate active vehicle / fit route"
          style={{
            width: "34px",
            height: "34px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: surfaceBg,
            border: `1px solid ${surfaceBorder}`,
            borderRadius: "10px",
            boxShadow: "0 4px 14px rgba(18, 34, 62, 0.09)",
            color: textMain,
            cursor: "pointer",
          }}
        >
          <LocateFixed size={15} strokeWidth={1.9} />
        </button>
      </div>

      {infoMetrics && (
        <div
          className="cg-map-hud"
          aria-hidden={!controlsVisible}
          style={{
            position: "absolute",
            left: "12px",
            right: "12px",
            bottom: "12px",
            maxWidth: "660px",
            margin: "0 auto",
            zIndex: 1000,
            background: surfaceBg,
            backdropFilter: "blur(8px)",
            border: `1px solid ${surfaceBorder}`,
            borderRadius: "12px",
            boxShadow: "0 6px 20px rgba(18, 34, 62, 0.10)",
            padding: "9px 14px",
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: "10px",
            pointerEvents: controlsVisible ? "auto" : "none",
            opacity: controlsVisible ? 1 : 0,
            visibility: controlsVisible ? "visible" : "hidden",
            transition: "opacity 0.18s ease, visibility 0.18s ease",
          }}
        >
          <div className="cg-map-hud__item" style={{ minWidth: 0, paddingRight: "8px", borderRight: `1px solid ${surfaceBorder}` }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "10.5px",
                fontWeight: 500,
                color: textMuted,
                marginBottom: "2px",
              }}
            >
              <Navigation size={12} color={activeAccent} strokeWidth={1.9} />
              <span>Current location</span>
            </div>
            <div
              style={{
                fontSize: "11.5px",
                fontWeight: 600,
                color: textMain,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={infoMetrics.currentLocation}
            >
              {infoMetrics.currentLocation}
            </div>
          </div>

          <div className="cg-map-hud__item" style={{ minWidth: 0, paddingRight: "8px", borderRight: `1px solid ${surfaceBorder}` }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "10.5px",
                fontWeight: 500,
                color: textMuted,
                marginBottom: "2px",
              }}
            >
              <Gauge size={12} color={activeAccent} strokeWidth={1.9} />
              <span>Speed</span>
            </div>
            <div
              style={{
                fontSize: "11.5px",
                fontWeight: 600,
                color: textMain,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {infoMetrics.speed}
            </div>
          </div>

          <div className="cg-map-hud__item" style={{ minWidth: 0, paddingRight: "8px", borderRight: `1px solid ${surfaceBorder}` }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "10.5px",
                fontWeight: 500,
                color: textMuted,
                marginBottom: "2px",
              }}
            >
              <Route size={12} color={activeAccent} strokeWidth={1.9} />
              <span>Kilometers left</span>
            </div>
            <div
              style={{
                fontSize: "11.5px",
                fontWeight: 600,
                color: textMain,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {infoMetrics.kmLeft}
            </div>
          </div>

          <div className="cg-map-hud__item" style={{ minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "10.5px",
                fontWeight: 500,
                color: textMuted,
                marginBottom: "2px",
              }}
            >
              <MapPin size={12} color={activeAccent} strokeWidth={1.9} />
              <span>Last stop</span>
            </div>
            <div
              style={{
                fontSize: "11.5px",
                fontWeight: 600,
                color: textMain,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
              title={infoMetrics.lastStop}
            >
              {infoMetrics.lastStop}
            </div>
          </div>
        </div>
      )}

      <MapContainer
        center={defaultCenter}
        zoom={8}
        zoomControl={false}
        scrollWheelZoom={false}
        style={{
          width: "100%",
          height: "100%",
          background: basemap === "dark" ? "#0f1624" : "#f5f3ec",
        }}
      >
        <TileLayer
          key={basemap}
          attribution={BASEMAPS[basemap].attribution}
          url={BASEMAPS[basemap].url}
          subdomains={BASEMAPS[basemap].subdomains || "abc"}
          maxZoom={19}
        />

        <MapLifecycleManager
          bounds={routeBounds}
          onMapReady={setMapInstance}
          programmaticMoveRef={programmaticMoveRef}
          onUserMapClick={handleUserMapClick}
          onUserMapMoveOrZoom={handleUserMapMoveOrZoom}
        />

        {spacedTripsToRender.map((t) => {
          const isSelected = selectedTrip?.tripKey === t.tripKey;
          const routePts =
            isSelected && activeRouteOption?.points ? activeRouteOption.points : t.roadRoute;
          if (!routePts || routePts.length < 2) return null;

          if (isSelected) {
            const { traversed, remaining } = splitRoadRoute(routePts, t.truckCoords);
            const primaryRouteColor =
              t.tempStatus === "critical"
                ? isDarkUi
                  ? "#e28d87"
                  : "#c9827d"
                : isDarkUi
                ? "#789dbf"
                : "#526f8c";
            const traversedColor =
              t.tempStatus === "critical"
                ? isDarkUi
                  ? "#c9827d"
                  : "#994f4a"
                : isDarkUi
                ? "#91aec9"
                : "#789dbf";
            return (
              <React.Fragment key={`route-${t.tripKey || t.vehicleId}`}>
                {routeAlternatives
                  .filter((opt) => opt.id !== activeRouteOption?.id)
                  .map((alt) => (
                    <Polyline
                      key={`alt-${alt.id}`}
                      positions={alt.points}
                      eventHandlers={{ click: () => setSelectedRouteId(alt.id) }}
                      pathOptions={{
                        color: textMuted,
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

                <Polyline
                  positions={routePts}
                  pathOptions={{
                    color: isDarkUi ? "#121a2a" : "#fffdf8",
                    weight: 7,
                    opacity: 0.88,
                  }}
                />

                {traversed.length >= 2 && (
                  <Polyline
                    positions={traversed}
                    pathOptions={{
                      color: traversedColor,
                      weight: 3.5,
                      dashArray: "5, 6",
                      opacity: 0.85,
                    }}
                  />
                )}

                {remaining.length >= 2 && (
                  <Polyline
                    positions={remaining}
                    pathOptions={{
                      color: primaryRouteColor,
                      weight: 4.5,
                      opacity: 0.96,
                    }}
                  />
                )}
              </React.Fragment>
            );
          }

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
                    ? isDarkUi
                      ? "#e28d87"
                      : "#c9827d"
                    : isDarkUi
                    ? "#91aec9"
                    : "#789dbf",
                weight: 3,
                dashArray: "5, 7",
                opacity: 0.68,
              }}
            >
              <Tooltip sticky>
                {t.vehicleId}: {t.originCity} → {t.destCity} ({t.cargo}) · Click to isolate
              </Tooltip>
            </Polyline>
          );
        })}

        {selectedTrip && (
          <>
            <Marker
              position={selectedTrip.originCoords}
              zIndexOffset={200}
              icon={createPortalPinIcon(
                "sender",
                selectedTrip.originCity,
                selectedTrip.sourceName,
                isDarkUi
              )}
            >
              <Popup>
                <div style={{ color: textMain, fontSize: "12px", minWidth: "190px" }}>
                  <div
                    style={{
                      fontWeight: 700,
                      color: activeAccent,
                      fontSize: "13px",
                      marginBottom: "6px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Building2 size={14} /> Dispatch Origin
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Facility:</strong>{" "}
                    {selectedTrip.sourceName}
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Origin:</strong>{" "}
                    {selectedTrip.originCity}
                  </div>
                </div>
              </Popup>
            </Marker>

            <Marker
              position={selectedTrip.destCoords}
              zIndexOffset={200}
              icon={createPortalPinIcon(
                "receiver",
                selectedTrip.destCity,
                selectedTrip.facilityName,
                isDarkUi
              )}
            >
              <Popup>
                <div style={{ color: textMain, fontSize: "12px", minWidth: "190px" }}>
                  <div
                    style={{
                      fontWeight: 700,
                      color: activeAccent,
                      fontSize: "13px",
                      marginBottom: "6px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Hospital size={14} /> Receiving Dock
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Facility:</strong>{" "}
                    {selectedTrip.facilityName}
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Destination:</strong>{" "}
                    {selectedTrip.destCity}
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>ETA:</strong> {selectedTrip.eta}
                  </div>
                </div>
              </Popup>
            </Marker>
          </>
        )}

        {!selectedTrip && commonReceiver && (
          <Marker
            position={commonReceiver.destCoords}
            zIndexOffset={200}
            icon={createPortalPinIcon(
              "receiver",
              commonReceiver.destCity,
              commonReceiver.facilityName,
              isDarkUi
            )}
          >
            <Popup>
              <div style={{ color: textMain, fontSize: "12px", minWidth: "190px" }}>
                <div
                  style={{
                    fontWeight: 700,
                    color: activeAccent,
                    fontSize: "13px",
                    marginBottom: "6px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <Hospital size={14} /> Receiving Hub
                </div>
                <div>
                  <strong style={{ color: textMuted }}>Facility:</strong>{" "}
                  {commonReceiver.facilityName}
                </div>
                <div>
                  <strong style={{ color: textMuted }}>City:</strong>{" "}
                  {commonReceiver.destCity}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {spacedTripsToRender.map((t) => {
          const isSelected = selectedTrip?.tripKey === t.tripKey;
          return (
            <Marker
              key={t.tripKey || t.vehicleId}
              position={t.truckCoords}
              zIndexOffset={isSelected ? 1200 : 600}
              riseOnHover={true}
              icon={createTruckIcon(t.tempStatus, t.vehicleId, isSelected, t.currentTemp, isDarkUi)}
              eventHandlers={{
                click: () => handleTruckClick(t),
              }}
            >
              <Popup autoPanPaddingTopLeft={[65, 65]} autoPanPaddingBottomRight={[25, 110]}>
                <div style={{ color: textMain, fontSize: "12px", minWidth: "215px" }}>
                  <div
                    style={{
                      fontWeight: 700,
                      color: textMain,
                      fontSize: "13.5px",
                      borderBottom: `1px solid ${surfaceBorder}`,
                      paddingBottom: "5px",
                      marginBottom: "6px",
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <Navigation size={14} color={activeAccent} /> Vehicle {t.vehicleId}
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Cargo:</strong> {t.cargo}
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Driver:</strong> {t.driver}
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Live Temp:</strong>{" "}
                    <span
                      style={{
                        fontWeight: 700,
                        color:
                          t.tempStatus === "critical"
                            ? isDarkUi
                              ? "#e28d87"
                              : "#994f4a"
                            : t.tempStatus === "warning"
                            ? isDarkUi
                              ? "#e2be78"
                              : "#8c6e35"
                            : isDarkUi
                            ? "#6ec486"
                            : "#4c7754",
                      }}
                    >
                      {t.currentTemp}°C
                    </span>{" "}
                    (Band: {t.minTemp}°C to {t.maxTemp}°C)
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Route:</strong> {t.originCity} →{" "}
                    {t.destCity}
                  </div>
                  <div>
                    <strong style={{ color: textMuted }}>Status:</strong>{" "}
                    {t.status || t.displayStatus || "In Transit"} · <strong>ETA:</strong> {t.eta}
                  </div>
                  <div style={{ marginTop: "6px", fontSize: "11px", color: activeAccent, fontWeight: 600 }}>
                    {isSelected ? "Route currently isolated" : "Click to isolate this route"}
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
            backgroundColor: "#f8f7f2",
            border: "1px solid #eae8df",
            borderRadius: "12px",
            color: "#858b82",
            padding: "24px",
            textAlign: "center",
          }}
        >
          <div style={{ color: "#38423d", fontWeight: 700, fontSize: "15px", marginBottom: "6px" }}>
            Map View Temporarily Unavailable
          </div>
          <div style={{ fontSize: "12px", maxWidth: "420px", marginBottom: "16px" }}>
            {this.state.error?.message ||
              "An unexpected error occurred while rendering the interactive route map."}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, error: null })}
            style={{
              background: "#789dbf",
              color: "#fffdf8",
              border: "none",
              borderRadius: "8px",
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
