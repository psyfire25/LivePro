"use client";

import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";

export type AsyncState<T> = {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  reload: () => Promise<void>;
};

/** Runs `fn` on mount and whenever `deps` change; ignores results from stale calls. */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList): AsyncState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<Error>();
  const [loading, setLoading] = useState(true);
  const call = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  const reload = useCallback(async () => {
    const id = ++call.current;
    setLoading(true);
    try {
      const result = await run();
      if (id === call.current) {
        setData(result);
        setError(undefined);
      }
    } catch (e) {
      if (id === call.current) setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      if (id === call.current) setLoading(false);
    }
  }, [run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}
