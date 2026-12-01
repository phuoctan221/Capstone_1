import { useEffect, useRef, useState } from "react";
import { fetchStats } from "../services/learningService";

const MIN_GAP_MS = 60_000;

/** Fire after a review/answer changes the due queue so the nav badge refreshes now. */
export const DUE_CHANGED_EVENT = "sv:due-changed";

/**
 * Number of words due for review (FSRS), for the "Ôn tập" nav badge.
 * Re-fetched when `refreshKey` changes (e.g. the pathname) at most once a minute,
 * and immediately on the `sv:due-changed` event.
 * Returns null while unknown or on error, so the badge is simply hidden.
 */
export function useDueCount(refreshKey) {
  const [count, setCount] = useState(null);
  const lastFetch = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const load = (force) => {
      if (!force && Date.now() - lastFetch.current < MIN_GAP_MS) return;
      lastFetch.current = Date.now();
      fetchStats()
        .then((stats) => {
          const value = Number(stats?.due_today);
          if (mounted.current) setCount(Number.isFinite(value) ? value : null);
        })
        .catch(() => {
          if (mounted.current) setCount(null);
        });
    };
    load(false);
    const onChanged = () => load(true);
    window.addEventListener(DUE_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(DUE_CHANGED_EVENT, onChanged);
  }, [refreshKey]);

  return count;
}
