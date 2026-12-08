import staticRoutes from "./staticRoutes.json";
import { getCityCoordinates } from "./cityCoordinates";

const routeMemoryCache = new Map();

function cleanCityName(name) {
  if (!name) return "";
  const s = String(name).toLowerCase();
  for (const city of [
    "mumbai",
    "pune",
    "hyderabad",
    "delhi",
    "nagpur",
    "chandigarh",
    "ahmedabad",
    "lucknow",
    "surat",
    "bengaluru",
    "jaipur",
    "indore",
  ]) {
    if (s.includes(city)) return city;
  }
  return "";
}

/**
 * Get highway road coordinates connecting origin and destination
 */
export function getRoadRoute(originCity, destCity, originCoords, destCoords) {
  const oKey = cleanCityName(originCity);
  const dKey = cleanCityName(destCity);

  if (oKey && dKey && oKey !== dKey) {
    const directKey = `${oKey}_${dKey}`;
    const reverseKey = `${dKey}_${oKey}`;

    if (staticRoutes[directKey]) {
      return staticRoutes[directKey];
    }
    if (staticRoutes[reverseKey]) {
      return [...staticRoutes[reverseKey]].reverse();
    }
  }

  // Fallback: 5 smooth intermediate highway corridor points
  const o = originCoords || getCityCoordinates(originCity);
  const d = destCoords || getCityCoordinates(destCity);
  const pts = [];
  const count = 8;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    // Introduce slight natural arc to simulate highway curve
    const arc = Math.sin(t * Math.PI) * 0.08;
    pts.push([
      Number((o[0] + (d[0] - o[0]) * t + arc * 0.5).toFixed(5)),
      Number((o[1] + (d[1] - o[1]) * t + arc).toFixed(5)),
    ]);
  }
  return pts;
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function computeRouteDistanceKm(points) {
  if (!Array.isArray(points) || points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineKm(points[i - 1], points[i]);
  }
  return Math.round(total);
}

function offsetRoutePoints(points, latScale, lngScale) {
  if (!Array.isArray(points) || points.length < 3) return points;
  const n = points.length - 1;
  return points.map((pt, idx) => {
    if (idx === 0 || idx === n) return pt;
    const bell = Math.sin((idx / n) * Math.PI);
    return [
      Number((pt[0] + bell * latScale).toFixed(5)),
      Number((pt[1] + bell * lngScale).toFixed(5)),
    ];
  });
}

/**
 * Returns 3 selectable route corridors between origin and destination
 * with distance (km), estimated duration, and thermal risk notes.
 */
export function getRouteAlternatives(originCity, destCity, originCoords, destCoords) {
  const expressPoints = getRoadRoute(originCity, destCity, originCoords, destCoords);
  const bypassPoints = offsetRoutePoints(expressPoints, 0.14, -0.18);
  const allWeatherPoints = offsetRoutePoints(expressPoints, -0.16, 0.2);

  const expressKm = Math.max(12, computeRouteDistanceKm(expressPoints));
  const bypassKm = Math.max(expressKm + 8, computeRouteDistanceKm(bypassPoints));
  const weatherKm = Math.max(expressKm + 14, computeRouteDistanceKm(allWeatherPoints));

  const formatEta = (km, avgSpeed) => {
    const mins = Math.round((km / avgSpeed) * 60);
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return hrs > 0 ? `${hrs}h ${rem}m` : `${rem}m`;
  };

  return [
    {
      id: "express",
      label: "Express NH",
      badge: "Fastest",
      distanceKm: expressKm,
      etaLabel: formatEta(expressKm, 58),
      riskNote: "Shortest transit time",
      points: expressPoints,
    },
    {
      id: "bypass",
      label: "Low-Congestion Bypass",
      badge: "Smooth",
      distanceKm: bypassKm,
      etaLabel: formatEta(bypassKm, 56),
      riskNote: "Avoids urban toll queues",
      points: bypassPoints,
    },
    {
      id: "allWeather",
      label: "All-Weather Corridor",
      badge: "Cool-Safe",
      distanceKm: weatherKm,
      etaLabel: formatEta(weatherKm, 54),
      riskNote: "Lower ambient heat exposure",
      points: allWeatherPoints,
    },
  ];
}

/**
 * Snaps a given truck coordinate or progress % directly onto the actual road route
 */
export function snapTruckToRoad(routePoints, fallbackCoords, progress = 35) {
  if (!routePoints || routePoints.length === 0) {
    return fallbackCoords || [18.798, 73.367];
  }

  // 1. If progress is provided, calculate the exact road waypoint
  if (typeof progress === "number" && progress >= 0 && progress <= 100) {
    const p = Math.max(0.04, Math.min(0.96, progress / 100));
    const targetIdx = Math.round(p * (routePoints.length - 1));
    return routePoints[targetIdx] || routePoints[0];
  }

  // 2. If fallbackCoords provided, find closest highway waypoint
  if (Array.isArray(fallbackCoords) && fallbackCoords.length === 2) {
    let closest = routePoints[0];
    let minDist = Infinity;
    for (const pt of routePoints) {
      const d = Math.hypot(pt[0] - fallbackCoords[0], pt[1] - fallbackCoords[1]);
      if (d < minDist) {
        minDist = d;
        closest = pt;
      }
    }
    return closest;
  }

  return routePoints[Math.floor(routePoints.length / 2)];
}

/**
 * Splits road route into traversed (Solid) and remaining (Dashed) segments
 */
export function splitRoadRoute(routePoints, truckCoords) {
  if (!routePoints || routePoints.length < 2) {
    return { traversed: routePoints || [], remaining: [] };
  }
  if (!truckCoords) {
    return { traversed: routePoints, remaining: [] };
  }

  let closestIdx = 0;
  let minDist = Infinity;
  for (let i = 0; i < routePoints.length; i++) {
    const pt = routePoints[i];
    const d = Math.hypot(pt[0] - truckCoords[0], pt[1] - truckCoords[1]);
    if (d < minDist) {
      minDist = d;
      closestIdx = i;
    }
  }

  const traversed = [...routePoints.slice(0, closestIdx + 1)];
  const remaining = [truckCoords, ...routePoints.slice(closestIdx + 1)];

  return { traversed, remaining };
}
