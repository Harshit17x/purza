"use client";

import { Marquee } from "@/components/ui/marquee";
import { useLocale } from "@/lib/client/locale-provider";
import type { ParsedExample } from "@/lib/server/examples";

const isDeva = (s: string) => /[ऀ-ॿ]/.test(s);

export function MessageTicker({ items }: { items: ParsedExample[] }) {
  const { t } = useLocale();
  return (
    <section
      aria-label={t.marquee.label}
      className="relative -rotate-1 border-y-[3px] border-ink bg-violet py-4"
    >
      <Marquee>
        {items.map((m) => (
          <div key={m.text} className="flex items-center gap-2.5">
            <span
              lang={isDeva(m.text) ? "hi" : "en"}
              className="rounded-full bg-cream px-4 py-2 text-[0.95rem] font-medium whitespace-nowrap text-ink"
            >
              “{m.text}”
            </span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-lime" aria-hidden>
              <path
                d="M4 12h15m-6-6 6 6-6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={`rounded-lg border-[1.5px] border-ink px-2.5 py-1.5 font-mono text-sm font-semibold whitespace-nowrap ${m.kind === "match" ? "bg-lime" : "bg-orange-soft"}`}
            >
              {m.result}
            </span>
          </div>
        ))}
      </Marquee>
    </section>
  );
}
