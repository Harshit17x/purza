import type { ReactNode } from "react";
/** A route change replays the entrance once, without hiding the next page while it loads. */
export default function PageTransition({ children }: { children: ReactNode }) {
  return <div className="route-enter">{children}</div>;
}
