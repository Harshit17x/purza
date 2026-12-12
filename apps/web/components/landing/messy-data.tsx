"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { SectionHead } from "@/components/motion/section-head";
import { Stamp } from "@/components/ui/stamp";
import { cn } from "@/lib/client/cn";
import { useLocale } from "@/lib/client/locale-provider";

/** Handwritten register lines a dealer might keep. Fictional demo stock. */
const REGISTER = [
  "6205 2RS — 14 nos (SKF)",
  "62O5 ZZ  — 6",
  "A-38 belt fenner – 9 pc",
  "oil seal 35x52x7 …… 20",
  "6305 — 4 (rack 3)",
  "B-52 ?? check",
];

const ROWS: { part: string; brand: string; qty: number; conf: number }[] = [
  { part: "6205-2RS", brand: "SKF", qty: 14, conf: 0.98 },
  { part: "6205-ZZ", brand: "—", qty: 6, conf: 0.93 },
  { part: "V-belt A38", brand: "Fenner", qty: 9, conf: 0.95 },
  { part: "Oil seal 35×52×7", brand: "—", qty: 20, conf: 0.97 },
  { part: "6305", brand: "—", qty: 4, conf: 0.91 },
  { part: "V-belt B52", brand: "—", qty: 0, conf: 0.42 },
];

function ConfirmButton({
  label,
  onConfirm,
  className = "",
}: {
  label: string;
  onConfirm: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onConfirm}
      className={cn(
        "pixel bg-pink px-2.5 py-1 text-xs font-bold whitespace-nowrap text-night hover:bg-sun",
        className,
      )}
    >
      {label}
    </button>
  );
}

export function MessyData() {
  const { t } = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(50);
  const [confirmed, setConfirmed] = useState(false);
  const dragging = useRef(false);
  // Phones: start with more of the clean table showing.
  useEffect(() => {
    if (window.innerWidth < 640) setPos(40);
  }, []);

  const setFrom = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  }, []);

  const onDown = (e: PointerEvent) => {
    dragging.current = true;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setFrom(e.clientX);
  };
  const onMove = (e: PointerEvent) => dragging.current && setFrom(e.clientX);
  const onUp = () => (dragging.current = false);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 5));
    if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 5));
  };

  return (
    <section className="relative overflow-hidden bg-night-2 py-24">
      <div aria-hidden className="px-grid absolute inset-0" />
      <div className="relative mx-auto max-w-7xl px-6">
        <div className="grid items-end gap-6 lg:grid-cols-2">
          <SectionHead kicker={t.messy.kicker} title={t.messy.title} color="text-sky" />
          <p className="max-w-xl text-lg text-muted lg:justify-self-end">{t.messy.body}</p>
        </div>

        <div
          ref={box}
          data-pop
          className="px relative mt-12 h-[26rem] touch-none overflow-hidden select-none [--pxs:var(--color-sky)]"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          {/* After: what Purza publishes */}
          <div className="absolute inset-0 flex flex-col items-end bg-night p-4 sm:p-10">
            <div className="mb-4 flex w-[58%] justify-end sm:w-[46%]">
              <span className="pixel bg-sky px-2.5 py-1 text-xs font-bold text-night">
                {t.messy.after}
              </span>
            </div>
            <table className="w-[58%] text-left text-xs text-cream sm:w-[46%] sm:text-base">
              <thead>
                <tr className="pixel border-b-4 border-night-4 text-xs text-muted uppercase">
                  <th className="py-2">Part</th>
                  <th className="hidden md:table-cell">Brand</th>
                  <th className="text-right">Qty</th>
                  <th className="hidden text-right sm:table-cell">Conf.</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => {
                  const low = r.conf < 0.8 && !confirmed;
                  return (
                    <tr key={r.part} className={low ? "bg-pink/20" : "border-b-2 border-night-3"}>
                      <td className="py-2.5 font-semibold">
                        {r.part}
                        {low && (
                          <ConfirmButton
                            label={t.messy.confirm}
                            onConfirm={() => setConfirmed(true)}
                            className="mt-1 flex sm:hidden"
                          />
                        )}
                      </td>
                      <td className="hidden md:table-cell">{r.brand}</td>
                      <td className="pixel text-right tabular">{low ? "?" : r.qty}</td>
                      <td className="hidden text-right sm:table-cell">
                        {low ? (
                          <ConfirmButton
                            label={t.messy.confirm}
                            onConfirm={() => setConfirmed(true)}
                          />
                        ) : (
                          <span className="pixel text-mint tabular">
                            {Math.round((r.conf < 0.8 ? 1 : r.conf) * 100)}%
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {confirmed && (
              <Stamp
                tone="mint"
                sub="by supplier · 1 tap"
                rotate={-7}
                className="absolute right-[6%] bottom-6"
              >
                Confirmed
              </Stamp>
            )}
          </div>

          {/* Before: the paper register, clipped to the left of the handle */}
          <div
            className="absolute inset-0 bg-paper p-6 sm:p-10"
            style={{
              clipPath: `inset(0 ${100 - pos}% 0 0)`,
              backgroundImage: "repeating-linear-gradient(transparent 0 38px, #9cb8d8 38px 40px)",
              backgroundPosition: "0 22px",
            }}
            aria-hidden
          >
            <div className="absolute top-0 bottom-0 left-12 w-1 bg-red/60" />
            <span className="pixel inline-block -rotate-2 bg-night px-2.5 py-1 text-xs text-cream">
              {t.messy.before}
            </span>
            <ul className="mt-5 max-w-[38%] space-y-[7px] sm:max-w-[46%] pl-6 text-base text-[#1e3a8a] italic sm:pl-10 sm:text-2xl [font-family:'Bradley_Hand','Segoe_Print','Comic_Sans_MS',cursive]">
              {REGISTER.map((l, i) => (
                <li
                  key={l}
                  style={{ transform: `rotate(${(i % 3) - 1}deg) translateX(${(i % 2) * 8}px)` }}
                >
                  {l}
                </li>
              ))}
            </ul>
          </div>

          {/* Handle */}
          <div
            className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-sun"
            style={{ left: `${pos}%` }}
          >
            <div
              role="slider"
              tabIndex={0}
              aria-label={t.messy.drag}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pos)}
              onKeyDown={onKey}
              className="pixel absolute top-1/2 left-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center bg-sun text-2xl font-bold text-night shadow-[0_0_20px_var(--color-sun)] transition-transform hover:scale-110"
            >
              ⇆
            </div>
          </div>
        </div>
        <p className="pixel mt-5 text-center text-sm text-muted">⇆ {t.messy.drag}</p>
      </div>
    </section>
  );
}
