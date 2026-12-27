import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { api, errorMessage, listen } from './client';

type State<T> = { url?: string; data?: T; error?: string };

// Data of a GET route, loaded again after each change made in the application and when the page comes back
// to the front (another device may have changed it). keep: show the previous data while a new URL loads.
export function useFetch<T>(url: string | null, { keep = false, failure = 'Données non chargées.' } = {}) {
  const [state, setState] = useState<State<T>>({});
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!url) return undefined;
    const controller = new AbortController();
    api.get<T>(url, { signal: controller.signal }).then(
      ({ data }) => setState({ url, data }),
      (error) => {
        if (!axios.isCancel(error)) setState((s) => ({ url, data: s.url === url || keep ? s.data : undefined, error: errorMessage(error, failure) }));
      },
    );
    return () => controller.abort();
  }, [url, version, keep, failure]);

  useEffect(() => {
    const stop = listen('changed', reload);
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stop(); document.removeEventListener('visibilitychange', onVisible); };
  }, [reload]);

  // Shows a change at once, before the server confirms it
  const mutate = useCallback((update: (data: T) => T) => setState((s) => (s.data === undefined ? s : { ...s, data: update(s.data) })), []);

  const current = url && (state.url === url || keep) ? state : {};
  return { data: current.data, error: current.error, loading: Boolean(url) && state.url !== url, reload, mutate };
}
