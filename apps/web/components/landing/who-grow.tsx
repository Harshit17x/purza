"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useLocale } from "@/lib/client/locale-provider";

function Wrench() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-16 w-16 origin-center transition-transform duration-500 group-hover:rotate-[-25deg]"
      aria-hidden
    >
      <path
        d="M44 8a12 12 0 0 0-11 16L10 47a5 5 0 0 0 7 7l23-23a12 12 0 0 0 16-11l-7 4-6-2-2-6 7-4c-1-1-3-4-4-4Z"
        fill="var(--color-orange)"
        stroke="var(--color-ink)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Shop() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-16 w-16 transition-transform duration-500 group-hover:-translate-y-1"
      aria-hidden
    >
      <path
        d="M8 26h48v30H8z"
        fill="var(--color-cream)"
        stroke="var(--color-ink)"
        strokeWidth="3"
      />
      <path
        d="M6 26 12 10h40l6 16"
        fill="var(--color-violet)"
        stroke="var(--color-ink)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M26 56V40h12v16"
        fill="var(--color-lime)"
        stroke="var(--color-ink)"
        strokeWidth="3"
      />
    </svg>
  );
}
function Factory() {
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden>
      <path
        d="M6 56V30l14 8v-8l14 8v-8l14 8V12h10v44z"
        fill="var(--color-sky)"
        stroke="var(--color-ink)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle className="animate-float" cx="53" cy="6" r="4" fill="var(--color-ink)" opacity=".3" />
    </svg>
  );
}

const PERSONAS: { bg: string; tilt: string; icon: ReactNode; k: 1 | 2 | 3 }[] = [
  { bg: "bg-orange-soft", tilt: "-rotate-2", icon: <Wrench />, k: 1 },
  { bg: "bg-violet-soft", tilt: "rotate-1", icon: <Shop />, k: 2 },
  { bg: "bg-sky-soft", tilt: "-rotate-1", icon: <Factory />, k: 3 },
];

export function Who() {
  const { t } = useLocale();
  return (
    <section className="bg-paper py-24">
      <div className="mx-auto max-w-7xl px-6">
        <p className="font-mono text-sm font-semibold tracking-widest text-orange-deep uppercase">
          {t.who.kicker}
        </p>
        <h2 className="display mt-3 text-[clamp(2.4rem,5vw,4.2rem)]">{t.who.title}</h2>
        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {PERSONAS.map((p, i) => (
            <motion.article
              key={p.k}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-10%" }}
              transition={{ delay: i * 0.1, type: "spring", stiffness: 110, damping: 16 }}
              className={`group pop-lg rounded-[2rem] p-8 transition-transform duration-300 hover:rotate-0 ${p.bg} ${p.tilt}`}
            >
              {p.icon}
              <h3 className="display mt-6 text-3xl">{t.who[`p${p.k}t` as const]}</h3>
              <p className="mt-3 text-lg text-ink-2">{t.who[`p${p.k}b` as const]}</p>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Schematic, not a real map: three clusters around Nagpur, lit in phases. */
const NODES = [
  { id: "hingna", label: "Hingna MIDC", x: 150, y: 150, phase: 1 },
  { id: "butibori", label: "Butibori MIDC", x: 330, y: 270, phase: 2 },
  { id: "mihan", label: "MIHAN", x: 300, y: 150, phase: 2 },
  { id: "kalmeshwar", label: "Kalmeshwar", x: 90, y: 50, phase: 3 },
  { id: "wardha", label: "Wardha road", x: 440, y: 340, phase: 3 },
];
const NAGPUR = { x: 260, y: 110 };
const PHASE_COLOR = {
  1: "var(--color-orange)",
  2: "var(--color-violet)",
  3: "var(--color-teal)",
} as const;

export function Grow() {
  const { t } = useLocale();
  const phases = [t.grow.phase1, t.grow.phase2, t.grow.phase3];
  return (
    <section className="relative overflow-hidden bg-coal py-24 text-chalk">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-lime uppercase">
            {t.grow.kicker}
          </p>
          <h2 className="display mt-3 text-[clamp(2.4rem,5vw,4.2rem)]">{t.grow.title}</h2>
          <ol className="mt-10 space-y-5">
            {phases.map((p, i) => (
              <motion.li
                key={p}
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.5 }}
                className="flex items-center gap-4"
              >
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-chalk font-mono font-bold text-coal"
                  style={{ background: PHASE_COLOR[(i + 1) as 1 | 2 | 3] }}
                >
                  {i + 1}
                </span>
                <span className="text-xl font-semibold">{p}</span>
              </motion.li>
            ))}
          </ol>
        </div>
        <div className="relative rounded-[2rem] border-2 border-chalk/20 bg-coal-2 p-4 dot-grid">
          <svg
            viewBox="0 0 520 400"
            className="w-full"
            role="img"
            aria-label="Schematic of Nagpur's industrial clusters, not to scale"
          >
            {NODES.map((n) => (
              <motion.line
                key={`l-${n.id}`}
                x1={NAGPUR.x}
                y1={NAGPUR.y}
                x2={n.x}
                y2={n.y}
                stroke={PHASE_COLOR[n.phase as 1 | 2 | 3]}
                strokeWidth="3"
                strokeDasharray="8 8"
                initial={{ pathLength: 0, opacity: 0 }}
                whileInView={{ pathLength: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + (n.phase - 1) * 0.5, duration: 0.8 }}
              />
            ))}
            <circle cx={NAGPUR.x} cy={NAGPUR.y} r="14" fill="var(--color-chalk)" />
            <text
              x={NAGPUR.x + 20}
              y={NAGPUR.y - 12}
              fill="var(--color-chalk)"
              className="font-mono text-[13px] font-bold"
            >
              NAGPUR
            </text>
            {NODES.map((n) => (
              <motion.g
                key={n.id}
                initial={{ scale: 0, opacity: 0 }}
                whileInView={{ scale: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.6 + (n.phase - 1) * 0.5, type: "spring" }}
                style={{ transformOrigin: `${n.x}px ${n.y}px` }}
              >
                {n.phase === 1 && (
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r="26"
                    fill="none"
                    stroke="var(--color-orange)"
                    strokeWidth="3"
                    className="animate-ping-ring"
                    style={{ transformOrigin: `${n.x}px ${n.y}px` }}
                  />
                )}
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={n.phase === 1 ? 18 : 12}
                  fill={PHASE_COLOR[n.phase as 1 | 2 | 3]}
                  stroke="var(--color-chalk)"
                  strokeWidth="3"
                />
                <text
                  x={n.x}
                  y={n.y + (n.phase === 1 ? 40 : 32)}
                  textAnchor="middle"
                  fill="var(--color-chalk)"
                  className="text-[14px] font-semibold"
                >
                  {n.label}
                </text>
              </motion.g>
            ))}
          </svg>
          <p className="absolute right-5 bottom-4 font-mono text-[11px] text-chalk/50">
            SCHEMATIC · NOT TO SCALE
          </p>
        </div>
      </div>
    </section>
  );
}
