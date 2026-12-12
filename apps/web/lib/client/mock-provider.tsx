"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "1";

interface MocksContextValue {
  enabled: boolean;
  ready: boolean;
}

const MocksContext = createContext<MocksContextValue>({ enabled: USE_MOCKS, ready: !USE_MOCKS });

let workerStart: Promise<void> | null = null;

function ensureMockWorker(): Promise<void> {
  if (!USE_MOCKS || typeof window === "undefined") return Promise.resolve();
  workerStart ??= import("@/mocks/browser")
    .then(({ worker }) => worker.start({ onUnhandledFrame: "bypass", quiet: true }))
    .then(() => undefined)
    .catch((err: unknown) => console.warn("[purza/mocks] could not start the mock worker:", err));
  return workerStart;
}

export const useMocksStatus = () => useContext(MocksContext);

/**
 * Starts the MSW worker in the background when NEXT_PUBLIC_USE_MOCKS=1. It does not block
 * rendering: marketing pages show immediately; data screens wrap themselves in <MocksGate>.
 */
export function MockProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!USE_MOCKS);
  useEffect(() => {
    if (!USE_MOCKS) return;
    let live = true;
    void ensureMockWorker().then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);
  return (
    <MocksContext.Provider value={{ enabled: USE_MOCKS, ready }}>{children}</MocksContext.Provider>
  );
}

/** Holds data screens until the mock worker is intercepting, so no fetch races past it. */
export function MocksGate({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { ready } = useMocksStatus();
  if (ready) return <>{children}</>;
  return (
    fallback ?? (
      <div className="grid min-h-[60dvh] place-items-center" aria-busy="true" aria-live="polite">
        <span className="font-mono text-sm text-muted">Warming up the simulation…</span>
      </div>
    )
  );
}
