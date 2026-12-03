import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '../contexts/AppContext.jsx';

/**
 * Run an async loader that receives the api; re-runs when deps change.
 * Ignores results from stale runs so fast navigation cannot show the
 * wrong course's data.
 * @returns {{ data, error, loading, reload, setData }}
 */
export function useAsync(loader, deps = []) {
  const api = useApi();
  const [state, setState] = useState({ data: undefined, error: null, loading: true });
  const runId = useRef(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const run = useCallback(() => {
    if (!api) return;
    const id = ++runId.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    Promise.resolve()
      .then(() => loaderRef.current(api))
      .then(
        (data) => id === runId.current && setState({ data, error: null, loading: false }),
        (error) => {
          if (id !== runId.current) return;
          console.error(error);
          setState({ data: undefined, error, loading: false });
        },
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ...deps]);

  useEffect(() => {
    run();
  }, [run]);

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  }, []);

  return { ...state, reload: run, setData };
}

/** Subscribe to a live source (watchDoc/watchQuery) that returns an unsubscribe. */
export function useLive(subscribe, deps = []) {
  const api = useApi();
  const [value, setValue] = useState(undefined);
  useEffect(() => {
    if (!api) return undefined;
    setValue(undefined);
    const unsub = subscribe(api, setValue);
    return typeof unsub === 'function' ? unsub : undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ...deps]);
  return value;
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · EduVerse` : 'EduVerse · Learn what sticks';
  }, [title]);
}
