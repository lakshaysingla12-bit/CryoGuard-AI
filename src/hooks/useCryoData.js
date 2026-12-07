import { useCallback, useEffect, useState } from "react";
import {
  fetchCollection,
  fetchConversationMessages,
  subscribeToDataSync,
} from "../api/cryoApi.js";

/**
 * Generic polling + cross-portal synchronized collection hook.
 */
export function useSyncedCollection(resource, params = {}, { intervalMs = 5000, enabled = true } = {}) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");
  const paramsKey = JSON.stringify(params);

  const reload = useCallback(
    async (signal) => {
      if (!enabled) return;
      try {
        const parsedParams = JSON.parse(paramsKey);
        const rows = await fetchCollection(resource, parsedParams, { signal });
        setData(Array.isArray(rows) ? rows : []);
        setError("");
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || `Failed to load ${resource}.`);
        }
      } finally {
        setLoading(false);
      }
    },
    [resource, paramsKey, enabled]
  );

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    reload(controller.signal);

    const timer = window.setInterval(() => reload(), intervalMs);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("focus", onFocusOrVisible);
    const unsubscribe = subscribeToDataSync(() => reload());

    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("focus", onFocusOrVisible);
      unsubscribe();
    };
  }, [enabled, intervalMs, reload]);

  return { data, loading, error, reload, setData };
}

/**
 * Fetches telemetry checkpoints for a given vehicleId.
 */
export function useTelemetry(vehicleId) {
  const { data, loading, error, reload } = useSyncedCollection(
    "temperatureReadings",
    { vehicleId, _sort: "timestamp", _order: "asc" },
    { intervalMs: 10000, enabled: Boolean(vehicleId) }
  );
  return { telemetry: data, loading, error, reload };
}

/**
 * Fetches persisted messages for a driver/facility conversation.
 */
export function useMessages({ workerId, facilityId, companyId, enabled = true } = {}) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      const rows = await fetchConversationMessages({ workerId, facilityId, companyId });
      setMessages(rows);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load messages.");
    } finally {
      setLoading(false);
    }
  }, [workerId, facilityId, companyId, enabled]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    reload();
    const timer = window.setInterval(reload, 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    const unsubscribe = subscribeToDataSync((evt) => {
      if (!evt?.entity || evt.entity === "messages" || evt.entity === "all") {
        reload();
      }
    });
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      unsubscribe();
    };
  }, [enabled, reload]);

  return { messages, loading, error, reload };
}
