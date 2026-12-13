import { useEffect, useState } from "react";
import { api } from "@manager/api/client.js";
import { predictThermalBreach } from "@shared/utils/aiPredictor.js";

/**
 * Fetches telemetry rows for a single active vehicle with abort/unmount guard.
 */
export function useVehicleTelemetry(vehicleId) {
  const [telemetry, setTelemetry] = useState([]);

  useEffect(() => {
    if (!vehicleId) {
      setTelemetry([]);
      return undefined;
    }
    let cancelled = false;
    api(`/vehicles/${encodeURIComponent(vehicleId)}/telemetry`)
      .then((rows) => {
        if (!cancelled && Array.isArray(rows)) {
          setTelemetry(rows);
        }
      })
      .catch(() => {
        if (!cancelled) setTelemetry([]);
      });
    return () => {
      cancelled = true;
    };
  }, [vehicleId]);

  return telemetry;
}

/**
 * Scans up to `limit` in-transit vehicles and runs sliding-window thermal drift predictions.
 */
export function useFleetPredictions(vehicles = [], limit = 12) {
  const [predictions, setPredictions] = useState([]);
  const [checkedCount, setCheckedCount] = useState(0);

  const activeKey = (vehicles || [])
    .filter((v) => v.status === "In Transit")
    .slice(0, limit)
    .map((v) => `${v.id}:${v.maxTemp}`)
    .join("|");

  useEffect(() => {
    const activeVehicles = (vehicles || [])
      .filter((v) => v.status === "In Transit")
      .slice(0, limit);

    if (activeVehicles.length === 0) {
      setPredictions([]);
      setCheckedCount(0);
      return undefined;
    }

    let cancelled = false;
    Promise.all(
      activeVehicles.map(async (v) => {
        try {
          const rows = await api(`/vehicles/${encodeURIComponent(v.id)}/telemetry`);
          const prediction = predictThermalBreach(rows, v.maxTemp);
          return {
            vehicle: v,
            vehicleId: v.id,
            shipmentId: v.shipmentId,
            cargo: v.cargo,
            route: v.route,
            currentTemp: v.temp ?? v.temperature,
            maxTemp: v.maxTemp,
            prediction,
            ...prediction,
          };
        } catch {
          const fallback = predictThermalBreach([], v.maxTemp);
          return {
            vehicle: v,
            vehicleId: v.id,
            shipmentId: v.shipmentId,
            cargo: v.cargo,
            route: v.route,
            currentTemp: v.temp ?? v.temperature,
            maxTemp: v.maxTemp,
            prediction: fallback,
            ...fallback,
          };
        }
      })
    ).then((items) => {
      if (cancelled) return;
      setCheckedCount(items.length);
      setPredictions(items);
    });

    return () => {
      cancelled = true;
    };
  }, [activeKey, limit]);

  return { predictions, checkedCount };
}
