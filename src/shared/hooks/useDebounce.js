import { useEffect, useState } from "react";

/**
 * Returns a debounced copy of `value` after `delayMs` milliseconds of inactivity.
 */
export function useDebounce(value, delayMs = 200) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
