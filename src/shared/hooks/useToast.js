import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Reusable toast notification state manager with automatic cleanup on unmount.
 */
export function useToast({ maxToasts = 4, defaultDuration = 3500 } = {}) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (toast) => {
      const id = toast?.id || `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const duration = toast?.duration ?? defaultDuration;
      const entry = { ...toast, id };

      setToasts((prev) => [...prev.filter((item) => item.id !== id), entry].slice(-maxToasts));

      if (duration > 0) {
        const existing = timersRef.current.get(id);
        if (existing) window.clearTimeout(existing);
        const timer = window.setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [defaultDuration, maxToasts]
  );

  const clearToasts = useCallback(() => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
    setToasts([]);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return { toasts, addToast, dismissToast, clearToasts };
}
