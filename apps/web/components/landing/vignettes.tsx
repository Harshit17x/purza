"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { r2 } from "@/lib/client/round";

/**
 * One small looping animation per pipeline step. Each shows the real step (no decoration): the
 * message, the parse, the alias collapse, the ranked search, the pings, the offer sort, the handover.
 */

const SPRING = { type: "spring", stiffness: 320, damping: 22 } as const;

function useLoop(ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-20%" });
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!inView || reduce) return;
    const id = window.setInterval(() => setTick((n) => n + 1), ms);
    return () => window.clearInterval(id);
  }, [inView, reduce, ms]);
  return { ref, tick, inView };
}

const Chip = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <span
    className={`inline-flex items-center rounded-lg border-[1.5px] border-ink px-2.5 py-1 font-mono text-sm font-semibold whitespace-nowrap ${className}`}
  >
    {children}
  </span>
);

export function MessageVignette() {
  const { ref, inView } = useLoop(9999);
  const bars = [10, 22, 34, 18, 40, 26, 12, 30, 20, 36, 14, 24];
  return (
    <div ref={ref} className="flex h-full flex-col justify-center gap-3">
      <motion.div
        initial={{ x: -30, opacity: 0 }}
        animate={inView ? { x: 0, opacity: 1 } : {}}
        transition={SPRING}
        className="max-w-[85%] self-start rounded-2xl rounded-bl-sm border-[1.5px] border-ink bg-cream px-4 py-2.5 font-medium"
      >
        SKF 6205 2rs bearing 2 pcs, line band hai 🙏
      </motion.div>
      <motion.div
        initial={{ x: 30, opacity: 0 }}
        animate={inView ? { x: 0, opacity: 1 } : {}}
        transition={{ ...SPRING, delay: 0.25 }}
        className="flex items-center gap-1 self-end rounded-2xl rounded-br-sm border-[1.5px] border-ink bg-violet px-4 py-3"
      >
        <span className="mr-1 text-white">▶</span>
        {bars.map((h, i) => (
          <motion.span
            key={i}
            className="w-1.5 rounded-full bg-white"
            animate={{ height: [h * 0.4, h, h * 0.5] }}
            transition={{ duration: 0.9, repeat: Infinity, repeatType: "mirror", delay: i * 0.07 }}
            style={{ height: h }}
          />
        ))}
      </motion.div>
    </div>
  );
}

export function UnderstandVignette() {
  const { ref, tick } = useLoop(3200);
  const chips = [
    { t: "6205-2RS", c: "bg-lime" },
    { t: "25×52×15 mm", c: "bg-sky" },
    { t: "qty 2", c: "bg-pink" },
    { t: "LINE DOWN", c: "bg-rose text-white" },
  ];
  return (
    <div ref={ref} className="flex h-full flex-col justify-center gap-4">
      <p className="font-mono text-sm text-ink-2">“SKF 6205 2rs bearing 2 pcs line band hai”</p>
      <div className="flex flex-wrap gap-2" key={tick}>
        {chips.map((c, i) => (
          <motion.span
            key={c.t}
            initial={{ scale: 0, rotate: -12, y: 20 }}
            animate={{ scale: 1, rotate: 0, y: 0 }}
            transition={{ ...SPRING, delay: 0.15 + i * 0.18 }}
          >
            <Chip className={c.c}>{c.t}</Chip>
          </motion.span>
        ))}
      </div>
    </div>
  );
}

export function NormaliseVignette() {
  const { ref, tick } = useLoop(3000);
  const merged = tick % 2 === 1;
  const aliases = ["6205 2RS", "6205-2RS1", "6205 DDU", "6205LLU"];
  return (
    <div ref={ref} className="relative grid h-full place-items-center">
      {aliases.map((a, i) => (
        <motion.span
          key={a}
          className="absolute"
          animate={
            merged
              ? { x: 0, y: 0, opacity: 0, scale: 0.6 }
              : {
                  x: (i % 2 ? 1 : -1) * 70,
                  y: (i < 2 ? -1 : 1) * 38,
                  opacity: 1,
                  scale: 1,
                  rotate: (i - 1.5) * 5,
                }
          }
          transition={{ ...SPRING, delay: i * 0.05 }}
        >
          <Chip className="bg-cream">{a}</Chip>
        </motion.span>
      ))}
      <motion.span
        animate={merged ? { scale: 1.15, opacity: 1 } : { scale: 0.3, opacity: 0 }}
        transition={SPRING}
      >
        <Chip className="bg-lime px-4 py-2 text-lg">6205-2RS ✓</Chip>
      </motion.span>
    </div>
  );
}

export function FindVignette() {
  const { ref, inView } = useLoop(9999);
  const pins = [
    { x: 62, y: 40, p: "94%", c: "var(--color-teal)" },
    { x: 30, y: 30, p: "71%", c: "var(--color-teal)" },
    { x: 74, y: 72, p: "65%", c: "var(--color-orange)" },
    { x: 22, y: 70, p: "35%", c: "var(--color-sky)" },
  ];
  return (
    <div ref={ref} className="relative h-full">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        {[16, 32, 48].map((r, i) => (
          <motion.circle
            key={r}
            cx="50"
            cy="52"
            r={r}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="0.8"
            strokeDasharray="2 2"
            initial={{ scale: 0 }}
            animate={inView ? { scale: 1 } : {}}
            transition={{ ...SPRING, delay: i * 0.2 }}
            style={{ transformOrigin: "50px 52px" }}
          />
        ))}
        <motion.line
          x1="50"
          y1="52"
          x2="50"
          y2="4"
          stroke="var(--color-violet)"
          strokeWidth="1.4"
          animate={{ rotate: 360 }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "50px 52px" }}
        />
        <circle
          cx="50"
          cy="52"
          r="3.5"
          fill="var(--color-rose)"
          stroke="var(--color-ink)"
          strokeWidth="1"
        />
      </svg>
      {pins.map((p, i) => (
        <motion.div
          key={i}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          initial={{ scale: 0 }}
          animate={inView ? { scale: 1 } : {}}
          transition={{ ...SPRING, delay: 0.7 + i * 0.2 }}
        >
          <span
            className="rounded-full border-[1.5px] border-ink px-2 py-0.5 font-mono text-xs font-bold text-ink"
            style={{ background: p.c }}
          >
            {p.p}
          </span>
        </motion.div>
      ))}
    </div>
  );
}

export function AskVignette() {
  const { ref, tick } = useLoop(3600);
  const nodes = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    return {
      x: r2(50 + Math.cos(a) * 38),
      y: r2(50 + Math.sin(a) * 38),
      yes: [0, 2, 3, 6].includes(i),
    };
  });
  return (
    <div ref={ref} className="relative h-full">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden key={tick}>
        {nodes.map((n, i) => (
          <motion.line
            key={i}
            x1="50"
            y1="50"
            x2={n.x}
            y2={n.y}
            stroke="var(--color-sky)"
            strokeWidth="1.6"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, delay: i * 0.04 }}
          />
        ))}
        {nodes.map((n, i) => (
          <motion.circle
            key={`n${i}`}
            cx={n.x}
            cy={n.y}
            r="6"
            stroke="var(--color-ink)"
            strokeWidth="1.2"
            initial={{ fill: "var(--color-cream)" }}
            animate={{ fill: n.yes ? "var(--color-teal)" : "#cfc6bb" }}
            transition={{ delay: 1 + i * 0.15 }}
          />
        ))}
        {nodes.map((n, i) => (
          <motion.text
            key={`t${i}`}
            x={n.x}
            y={n.y + 2.2}
            textAnchor="middle"
            fontSize="6.5"
            fontWeight="800"
            fill="var(--color-ink)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.1 + i * 0.15 }}
          >
            {n.yes ? "✓" : "✕"}
          </motion.text>
        ))}
        <circle
          cx="50"
          cy="50"
          r="8"
          fill="var(--color-orange)"
          stroke="var(--color-ink)"
          strokeWidth="1.4"
        />
      </svg>
    </div>
  );
}

export function RankVignette() {
  const { ref, tick } = useLoop(1900);
  const offers = [
    { k: "a", label: "SKF 6205-2RS", meta: "25 min · ₹420", score: 84, c: "bg-lime" },
    { k: "b", label: "NBC 6205-2RS", meta: "40 min · price soon", score: 66, c: "bg-cream" },
    { k: "c", label: "6205-ZZ", meta: "15 min · substitute", score: 62, c: "bg-orange-soft" },
  ];
  // Offers arrive in reply order, then settle into score order.
  const order =
    tick % 3 === 0 ? ["c", "b", "a"] : tick % 3 === 1 ? ["b", "a", "c"] : ["a", "b", "c"];
  return (
    <div ref={ref} className="flex h-full flex-col justify-center gap-2">
      {order.map((k) => {
        const o = offers.find((x) => x.k === k)!;
        return (
          <motion.div
            layout
            key={k}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className={`flex items-center justify-between rounded-xl border-[1.5px] border-ink px-3 py-2 ${o.c}`}
          >
            <span className="font-mono text-sm font-bold">{o.label}</span>
            <span className="text-xs text-ink-2">{o.meta}</span>
            <span className="display text-lg tabular">{o.score}</span>
          </motion.div>
        );
      })}
    </div>
  );
}

export function DeliverVignette() {
  const { ref, tick } = useLoop(4200);
  const d = "M 10 80 C 30 80, 30 30, 55 40 S 80 70, 92 22";
  return (
    <div ref={ref} className="relative h-full">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden key={tick}>
        <path
          d={d}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="7"
          strokeLinecap="round"
          opacity="0.12"
        />
        <motion.path
          d={d}
          fill="none"
          stroke="var(--color-orange)"
          strokeWidth="3"
          strokeDasharray="5 4"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 2.4, ease: "easeInOut" }}
        />
        <circle
          cx="10"
          cy="80"
          r="5"
          fill="var(--color-violet)"
          stroke="var(--color-ink)"
          strokeWidth="1.2"
        />
        <rect
          x="85"
          y="12"
          width="14"
          height="14"
          rx="3"
          fill="var(--color-lime)"
          stroke="var(--color-ink)"
          strokeWidth="1.2"
        />
      </svg>
      <motion.div
        key={`otp${tick}`}
        initial={{ rotateX: 90, opacity: 0 }}
        animate={{ rotateX: 0, opacity: 1 }}
        transition={{ delay: 2.5, ...SPRING }}
        className="absolute right-2 bottom-2 rounded-xl border-[1.5px] border-ink bg-teal px-3 py-1.5 font-mono text-sm font-bold"
      >
        OTP ✓ Delivered
      </motion.div>
    </div>
  );
}
