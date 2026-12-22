import { useCallback, useEffect, useState } from "react";
import { apiGet } from "./api";
import { translate } from "@/i18n";

export function useFetch<T>(path: string | null, refreshIntervalMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiGet<T>(path)
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message ?? translate("加载失败"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  // Optional silent background refresh: updates data in place without toggling
  // the loading state (so no spinner/placeholder flicker).
  useEffect(() => {
    if (!path || !refreshIntervalMs || refreshIntervalMs <= 0) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      apiGet<T>(path)
        .then((d) => {
          if (!cancelled) {
            setData(d);
            setError(null);
          }
        })
        .catch(() => {
          // Keep the last successful data if a background refresh fails.
        });
    }, refreshIntervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [path, refreshIntervalMs]);

  return { data, loading, error, reload };
}
