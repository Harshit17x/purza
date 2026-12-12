"use client";

import { motion } from "motion/react";
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useLocale } from "@/lib/client/locale-provider";
import { Stamp } from "@/components/ui/stamp";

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
      className={`pop rounded-full bg-orange px-3 py-1 text-xs font-bold whitespace-nowrap ${className}`}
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
    <section className="relative overflow-hidden bg-lime py-24">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid items-end gap-6 lg:grid-cols-2">
          <div>
            <p className="font-mono text-sm font-semibold tracking-widest uppercase">
              {t.messy.kicker}
            </p>
            <h2 className="display mt-3 text-[clamp(2.4rem,5vw,4.2rem)]">{t.messy.title}</h2>
          </div>
          <p className="max-w-xl text-lg text-ink-2 lg:justify-self-end">{t.messy.body}</p>
        </div>

        <div
          ref={box}
          className="pop-lg relative mt-12 h-[26rem] touch-none overflow-hidden rounded-[2rem] select-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          {/* After: the clean table (full width underneath) */}
          <div className="absolute inset-0 flex flex-col items-end bg-cream p-4 sm:p-10">
            <div className="mb-4 flex w-[46%] justify-end">
              <span className="rounded-full border-2 border-ink bg-violet px-3 py-1 font-mono text-xs font-bold text-white">
                {t.messy.after}
              </span>
            </div>
            <table className="w-[46%] text-left text-xs sm:text-base">
              <thead>
                <tr className="border-b-2 border-ink font-mono text-xs uppercase">
                  <th className="py-2">Part</th>
                  <th className="hidden md:table-cell">Brand</th>
                  <th className="text-right">Qty</th>
                  <th className="hidden text-right sm:table-cell">Conf.</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => {
                  const low = r.conf < 0.8;
                  return (
                    <tr
                      key={r.part}
                      className={low && !confirmed ? "bg-orange-soft" : "border-b border-line"}
                    >
                      <td className="py-2.5 font-semibold">
                        {r.part}
                        {low && !confirmed && (
                          <ConfirmButton
                            label={t.messy.confirm}
                            onConfirm={() => setConfirmed(true)}
                            className="mt-1 flex sm:hidden"
                          />
                        )}
                      </td>
                      <td className="hidden md:table-cell">{r.brand}</td>
                      <td className="text-right tabular">{low && !confirmed ? "?" : r.qty}</td>
                      <td className="hidden text-right sm:table-cell">
                        {low && !confirmed ? (
                          <ConfirmButton
                            label={t.messy.confirm}
                            onConfirm={() => setConfirmed(true)}
                          />
                        ) : (
                          <span className="font-mono tabular">
                            {Math.round((confirmed && low ? 1 : r.conf) * 100)}%
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {confirmed && (
              <Stamp sub="by supplier · 1 tap" rotate={-7} className="absolute right-[6%] bottom-6">
                Confirmed
              </Stamp>
            )}
          </div>

          {/* Before: the paper register, clipped to the left of the handle */}
          <div
            className="absolute inset-0 bg-[#f6ecd2] p-6 sm:p-10"
            style={{
              clipPath: `inset(0 ${100 - pos}% 0 0)`,
              backgroundImage: "repeating-linear-gradient(transparent 0 38px, #9cb8d8 38px 39px)",
              backgroundPosition: "0 22px",
            }}
            aria-hidden
          >
            <div className="absolute top-0 bottom-0 left-12 w-0.5 bg-rose/60" />
            <span className="inline-block -rotate-2 rounded-full border-2 border-ink bg-cream px-3 py-1 font-mono text-xs font-bold">
              {t.messy.before}
            </span>
            <ul className="mt-5 max-w-[46%] space-y-[7px] pl-6 font-serif text-base text-[#1e3a8a] italic sm:pl-10 sm:text-3xl">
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
            className="absolute inset-y-0 w-1 -translate-x-1/2 bg-ink"
            style={{ left: `${pos}%` }}
          >
            <motion.div
              role="slider"
              tabIndex={0}
              aria-label={t.messy.drag}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pos)}
              onKeyDown={onKey}
              whileHover={{ scale: 1.1 }}
              className="absolute top-1/2 left-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full border-[3px] border-ink bg-orange shadow-[3px_3px_0_var(--color-ink)]"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden>
                <path
                  d="M9 6 3 12l6 6M15 6l6 6-6 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </motion.div>
          </div>
        </div>
        <p className="mt-4 text-center font-mono text-sm">↔ {t.messy.drag}</p>
      </div>
    </section>
  );
}
