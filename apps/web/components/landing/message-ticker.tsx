"use client";

import { Arrow } from "@/components/ui/button";
import { Marquee } from "@/components/ui/marquee";
import { useLocale } from "@/lib/client/locale-provider";
import type { ParsedExample } from "@/lib/server/examples";

const isDeva = (s: string) => /[ऀ-ॿ]/.test(s);

export function MessageTicker({ items }: { items: ParsedExample[] }) {
  const { t } = useLocale();
  return (
    <section aria-label={t.marquee.label} className="relative z-10 -my-2 -rotate-2 bg-orange py-3">
      <div
        aria-hidden
        className="absolute inset-x-0 -top-2 h-2 bg-[repeating-linear-gradient(90deg,var(--color-orange)_0_8px,transparent_8px_16px)]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 -bottom-2 h-2 bg-[repeating-linear-gradient(90deg,transparent_0_8px,var(--color-orange)_8px_16px)]"
      />
      <Marquee>
        {items.map((m) => (
          <div key={m.text} className="flex items-center gap-3">
            <span
              lang={isDeva(m.text) ? "hi" : "en"}
              className="bg-night px-3 py-1.5 text-[0.95rem] whitespace-nowrap text-cream"
            >
              “{m.text}”
            </span>
            <Arrow className="text-night" />
            <span
              className={`code px-2.5 py-1 text-base whitespace-nowrap text-night ${m.kind === "match" ? "bg-mint" : "bg-sun"}`}
            >
              {m.result}
            </span>
          </div>
        ))}
      </Marquee>
    </section>
  );
}
