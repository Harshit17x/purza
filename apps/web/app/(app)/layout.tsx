import type { ReactNode } from "react";

/**
 * Route-group layout for authenticated / operational surfaces (/demo, /control-room, /requests/[id], /supplier).
 * Individual screens render <AppShell /> with their own left/right rails and top controls.
 */
export default function AppRouteGroupLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh bg-canvas text-fg">{children}</div>;
}
