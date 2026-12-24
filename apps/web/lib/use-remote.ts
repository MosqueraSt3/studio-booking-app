import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data and keeps a failure apart from an empty result, so a lost connection never looks like "no bookings".
 * Only the newest request counts: a late answer for another date cannot replace the one on screen.
 * `load` must come from useCallback; it runs again when it changes.
 */
export function useRemote<T>(load: () => Promise<T>, initial: T) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setLoading(true);
    try {
      const result = await load();
      if (id !== latest.current) return;
      setData(result);
      setFailed(false);
    } catch {
      if (id === latest.current) setFailed(true);
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, failed, reload };
}
