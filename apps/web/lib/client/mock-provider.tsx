"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "1";

interface MocksContextValue {
  enabled: boolean;
  ready: boolean;
}

const MocksContext = createContext<MocksContextValue>({
  enabled: USE_MOCKS,
  ready: !USE_MOCKS,
});

let workerStartPromise: Promise<void> | null = null;

function ensureMockWorker(): Promise<void> {
  if (!USE_MOCKS || typeof window === "undefined") {
    return Promise.resolve();
  }
  if (!workerStartPromise) {
    workerStartPromise = import("@/mocks/browser")
      .then(({ worker }) =>
        worker.start({
          onUnhandledFrame: "bypass",
        }),
      )
      .then(() => undefined)
      .catch((err: unknown) => {
        console.warn("[purza/mocks] Failed to start MSW browser worker:", err);
      });
  }
  return workerStartPromise;
}

export function useMocksStatus(): MocksContextValue {
  return useContext(MocksContext);
}

/**
 * Starts the MSW browser worker when NEXT_PUBLIC_USE_MOCKS=1 before rendering children,
 * ensuring no client fetch races ahead of Service Worker registration.
 */
export function MockProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!USE_MOCKS);

  useEffect(() => {
    if (!USE_MOCKS) return;
    let active = true;
    void ensureMockWorker().then(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <MocksContext.Provider value={{ enabled: USE_MOCKS, ready }}>
      {ready ? (
        children
      ) : (
        <div
          className="flex min-h-dvh items-center justify-center bg-canvas text-fg-muted type-small"
          aria-busy="true"
          aria-live="polite"
        >
          <span className="type-mono tracking-wide">Initializing simulation network…</span>
        </div>
      )}
    </MocksContext.Provider>
  );
}
