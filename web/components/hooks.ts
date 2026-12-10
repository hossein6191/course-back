"use client";

import * as React from "react";

import { subscribe } from "@/lib/browser-store";
import { chainVersion } from "@/lib/chain";
import { chainNow } from "@/lib/clock";

export type ReadState<T> = {
  data: T | null;
  loading: boolean;
  /** set when the read threw: the page says "could not reach the network" with a retry, never "no data" */
  error: string;
  retry: () => void;
  /** re-read without clearing what is on screen (after a write landed) */
  refresh: () => Promise<void>;
};

/**
 * One chain read with the three states every page shows: a pencilled placeholder, the data, or "could not reach
 * the network" with a retry. `deps` restarts the read; `enabled: false` waits.
 */
export function useRead<T>(read: () => Promise<T>, deps: React.DependencyList, options: { enabled?: boolean } = {}): ReadState<T> {
  const enabled = options.enabled ?? true;
  const [tick, setTick] = React.useState(0);
  const key = tick + "|" + deps.map((d) => String(d)).join("|");
  const [res, setRes] = React.useState<{ key: string | null; data: T | null; error: string }>({ key: null, data: null, error: "" });
  const readRef = React.useRef(read);
  const seq = React.useRef(0);
  React.useEffect(() => {
    readRef.current = read;
  });
  const run = React.useCallback(async (k: string) => {
    const mine = ++seq.current;
    try {
      const data = await readRef.current();
      if (mine === seq.current) setRes({ key: k, data, error: "" });
    } catch (e) {
      if (mine !== seq.current) return;
      const msg = (e instanceof Error ? e.message : String(e)) || "could not reach the network";
      setRes((prev) => (prev.key === k ? { ...prev, error: msg } : { key: k, data: null, error: msg }));
    }
  }, []);
  React.useEffect(() => {
    if (enabled) void run(key);
  }, [enabled, key, run]);
  const retry = React.useCallback(() => setTick((t) => t + 1), []);
  const refresh = React.useCallback(() => run(key), [run, key]);
  const current = res.key === key;
  return { data: current ? res.data : null, loading: enabled && !current, error: current ? res.error : "", retry, refresh };
}

/** A browser-only value read during render; `server` is what the server renders and hydration starts from. */
export function useLocal<T extends string | number | boolean | null>(read: () => T, server: T): T {
  return React.useSyncExternalStore(subscribe, read, () => server);
}

/** Re-reads in place every time one of this browser's transactions finishes. */
export function useAfterTx(refresh: () => void | Promise<void>): void {
  const version = useLocal(chainVersion, 0);
  const ref = React.useRef(refresh);
  React.useEffect(() => {
    ref.current = refresh;
  });
  React.useEffect(() => {
    if (version > 0) void ref.current();
  }, [version]);
}

function tickEverySecond(cb: () => void): () => void {
  const t = setInterval(cb, 1000);
  const off = subscribe(cb);
  return () => {
    clearInterval(t);
    off();
  };
}

/** The chain's clock in whole seconds, ticking once a second; 0 on the server and during hydration. */
export function useChainNow(): number {
  return React.useSyncExternalStore(tickEverySecond, () => chainNow(), () => 0);
}

/** Polls `refresh` every `ms` while `on` is true (a pending reading, an open demo). */
export function usePoll(refresh: () => void | Promise<void>, ms: number, on: boolean): void {
  const ref = React.useRef(refresh);
  React.useEffect(() => {
    ref.current = refresh;
  });
  React.useEffect(() => {
    if (!on) return;
    const t = setInterval(() => void ref.current(), ms);
    return () => clearInterval(t);
  }, [ms, on]);
}
