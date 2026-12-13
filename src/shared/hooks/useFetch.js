import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../api/cryoApi";

/**
 * Generic API data-fetching hook supporting both dependency triggers and optional polling.
 * Uses the shared cryoApi for consistent request handling, retry logic, and cross-portal sync.
 * 
 * Supports two signatures for backward compatibility:
 * 1. useFetch(fetcher, path, optionsOrRefreshOn) - Legacy signature
 * 2. useFetch(path, options) - New signature
 */
export function useFetch(firstArg, secondArg, thirdArg) {
  // Detect legacy signature: useFetch(fetcher, path, optionsOrRefreshOn)
  const isLegacy = typeof firstArg === "function";
  
  let fetcher, path, options;
  
  if (isLegacy) {
    fetcher = firstArg;
    path = secondArg;
    options = thirdArg || [];
  } else {
    fetcher = null;
    path = firstArg;
    options = secondArg || {};
  }

  const isArrayDeps = Array.isArray(options);
  const refreshOn = isArrayDeps ? options : options.refreshOn || [];
  const interval = !isArrayDeps ? options.interval : undefined;
  const enabled = !isArrayDeps && options.enabled !== undefined ? options.enabled : true;
  const method = options.method || "GET";
  const body = options.body;
  const headers = options.headers;
  const signal = options.signal;
  const retries = options.retries;
  const onSuccess = options.onSuccess;
  const onError = options.onError;

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path && enabled));
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (customOptions = {}) => {
    if (!path || !enabled) return null;
    try {
      let result;
      if (fetcher) {
        // Legacy mode: use the provided fetcher function
        result = await fetcher(path);
      } else {
        // New mode: use apiRequest directly
        result = await apiRequest(path, {
          method,
          body,
          headers,
          signal,
          retries,
          ...customOptions,
        });
      }
      if (mountedRef.current) {
        setData(result);
        setError("");
      }
      onSuccess?.(result);
      return result;
    } catch (err) {
      if (mountedRef.current) {
        setError(err?.message || "Failed to load data.");
      }
      onError?.(err);
      return null;
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [fetcher, path, enabled, method, body, headers, signal, retries, onSuccess, onError]);

  const refreshKey = JSON.stringify(refreshOn);

  useEffect(() => {
    if (!path || !enabled) {
      setLoading(false);
      return undefined;
    }
    load();
    if (!interval) return undefined;
    const timer = window.setInterval(load, interval);
    return () => window.clearInterval(timer);
  }, [load, path, enabled, interval, refreshKey]);

  return { data, error, loading, reload: load };
}

/**
 * Hook for fetching collections with query parameters
 */
export function useCollection(resource, params = {}, options = {}) {
  const { refreshOn = [], interval = 5000, enabled = true } = options;
  const paramsKey = JSON.stringify(params);

  const buildPath = useCallback(() => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        search.set(key, String(value));
      }
    });
    const qs = search.toString();
    return `/${resource}${qs ? `?${qs}` : ""}`;
  }, [params, paramsKey]);

  const path = buildPath();

  return useFetch(path, { refreshOn, interval, enabled, ...options });
}

/**
 * Hook for optimistic updates with rollback on error
 */
export function useOptimisticUpdate(updateFn, options = {}) {
  const { onMutate, onError, onSettled } = options;
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState("");

  const mutate = useCallback(async (...args) => {
    setIsMutating(true);
    setError("");

    let rollbackData = null;
    try {
      if (onMutate) {
        rollbackData = await onMutate(...args);
      }
      const result = await updateFn(...args);
      onSettled?.(result, ...args);
      return result;
    } catch (err) {
      setError(err?.message || "Operation failed");
      onError?.(err, rollbackData, ...args);
      throw err;
    } finally {
      setIsMutating(false);
    }
  }, [updateFn, onMutate, onError, onSettled]);

  return { mutate, isMutating, error };
}