"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/client/cn";
import { OfflineBanner } from "@/components/ui/states";
import { Navbar } from "./navbar";

export function AppShell({
  leftRail,
  rightRail,
  bottomStrip,
  topBarRight,
  isOffline,
  children,
  className,
}: {
  leftRail?: ReactNode;
  rightRail?: ReactNode;
  bottomStrip?: ReactNode;
  topBarRight?: ReactNode;
  isOffline?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [browserOffline, setBrowserOffline] = useState(false);

  useEffect(() => {
    const sync = () => setBrowserOffline(!window.navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const offline = isOffline ?? browserOffline;

  return (
    <div className={cn("flex min-h-dvh flex-col bg-canvas text-fg", className)}>
      <Navbar variant="app" showLangToggle showThemeToggle rightSlot={topBarRight} />
      {offline && <OfflineBanner />}

      <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4 md:p-6">
        <div
          className={cn(
            "grid flex-1 gap-4",
            leftRail && rightRail
              ? "lg:grid-cols-[300px_minmax(0,1fr)_340px]"
              : leftRail
                ? "lg:grid-cols-[300px_minmax(0,1fr)]"
                : rightRail
                  ? "lg:grid-cols-[minmax(0,1fr)_340px]"
                  : "grid-cols-1",
          )}
        >
          {leftRail && (
            <aside aria-label="Requests rail" className="min-w-0 space-y-3">
              {leftRail}
            </aside>
          )}

          <main className="min-w-0 space-y-4">{children}</main>

          {rightRail && (
            <aside aria-label="Candidates and offers rail" className="min-w-0 space-y-3">
              {rightRail}
            </aside>
          )}
        </div>

        {bottomStrip && (
          <section aria-label="Summary strip" className="min-w-0">
            {bottomStrip}
          </section>
        )}
      </div>
    </div>
  );
}
