import type { ReactNode } from "react";
import { cn } from "@/lib/client/cn";

/** Small orange eyebrow, one heading, optional short paragraph. */
export function SectionHead({
  kicker,
  title,
  body,
  className,
  center = false,
}: {
  kicker: string;
  title: string;
  body?: ReactNode;
  className?: string;
  center?: boolean;
}) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center", className)}>
      <p className="eyebrow">{kicker}</p>
      <h2 className="display mt-3 text-3xl text-cream sm:text-4xl">{title}</h2>
      {body && <p className="mt-4 text-lg text-muted">{body}</p>}
    </div>
  );
}
