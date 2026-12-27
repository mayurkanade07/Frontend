import { useCallback, useEffect, useState } from 'react';
import { getFeatureFlags } from '../services/api.js';

export function useFeatureFlags() {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getFeatureFlags()
      .then((data) => {
        if (!cancelled) setFlags(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const isEnabled = useCallback(
    (name) => flags.some((f) => f.featureName === name && f.isEnabled),
    [flags]
  );

  return { flags, setFlags, loading, error, reload, isEnabled };
}
