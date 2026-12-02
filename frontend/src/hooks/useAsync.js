import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeApiError } from "../lib/errors";

/**
 * Load data for a screen and expose loading / error / reload.
 * Stale responses (from an older call) are ignored.
 *
 * @template T
 * @param {() => Promise<T>} loader
 * @param {any[]} deps Re-run when these change.
 * @param {{ enabled?: boolean, keepData?: boolean }} [options]
 *   `keepData` keeps the previous data visible while reloading (filters, paging).
 * @returns {{ data: T|null, error: {status:number, code:string, message:string}|null,
 *   loading: boolean, reload: () => void, setData: (value: T) => void }}
 */
export function useAsync(loader, deps, { enabled = true, keepData = false } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: enabled });
  const [tick, setTick] = useState(0);
  const callId = useRef(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    if (!enabled) {
      setState((old) => ({ ...old, loading: false }));
      return;
    }
    const id = ++callId.current;
    setState((old) => ({ data: keepData ? old.data : null, error: null, loading: true }));
    loaderRef
      .current()
      .then((data) => {
        if (id === callId.current) setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (id === callId.current)
          setState((old) => ({ data: keepData ? old.data : null, error: normalizeApiError(error), loading: false }));
      });
  }, [enabled, tick, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => setTick((value) => value + 1), []);
  const setData = useCallback((data) => setState((old) => ({ ...old, data })), []);
  return { ...state, reload, setData };
}
