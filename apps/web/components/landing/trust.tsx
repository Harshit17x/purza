"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { useLocale } from "@/lib/client/locale-provider";
import { Stamp } from "@/components/ui/stamp";

/** Fictional demo supplier, shown before and after the buyer accepts. */
function FlipCard() {
  const { t } = useLocale();
  const [flipped, setFlipped] = useState(false);
  const face =
    "pop-lg absolute inset-0 flex flex-col rounded-[2rem] p-7 [backface-visibility:hidden]";
  return (
    <button
      type="button"
      aria-pressed={flipped}
      aria-label={t.trust.flip}
      onClick={() => setFlipped((f) => !f)}
      onMouseEnter={() => setFlipped(true)}
      onMouseLeave={() => setFlipped(false)}
      className="relative h-[22rem] w-full max-w-md text-left [perspective:1400px]"
    >
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 90, damping: 14 }}
      >
        <div className={`${face} bg-ink text-paper`}>
          <span className="font-mono text-xs tracking-widest text-lime uppercase">
            {t.trust.before}
          </span>
          <div className="mt-5 flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-2xl border-2 border-paper/40 bg-ink-2 text-3xl">
              ?
            </div>
            <div>
              <p className="display text-3xl">Supplier #3</p>
              <p className="text-paper/70">Dealer · 2.4 km · Hingna</p>
            </div>
          </div>
          <div className="mt-6 space-y-2 font-mono text-sm">
            <p>6205-2RS × 2 · ₹380 each</p>
            <p>Ready in 25 min</p>
          </div>
          <p className="mt-auto flex items-center gap-2 text-sm text-paper/70">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              <rect
                x="5"
                y="10"
                width="14"
                height="10"
                rx="2"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            {t.trust.flip}
          </p>
        </div>
        <div className={`${face} bg-cream [transform:rotateY(180deg)]`}>
          {flipped && (
            <Stamp sub="GST ✓ · demo" rotate={-10} className="absolute top-6 right-6" delay={0.35}>
              Verified
            </Stamp>
          )}
          <span className="font-mono text-xs tracking-widest text-violet-deep uppercase">
            {t.trust.after}
          </span>
          <div className="mt-5 flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-2xl border-2 border-ink bg-orange display text-2xl">
              SB
            </div>
            <div>
              <p className="display text-3xl">Shree Bearings</p>
              <p className="text-ink-2">Plot 14, Hingna MIDC (demo)</p>
            </div>
          </div>
          <ul className="mt-6 space-y-2">
            {[t.trust.gst, t.trust.proof, t.trust.otp, t.trust.returns].map((x) => (
              <li key={x} className="flex items-center gap-2 font-semibold">
                <span className="grid h-6 w-6 place-items-center rounded-full border-2 border-ink bg-lime text-xs">
                  ✓
                </span>
                {x}
              </li>
            ))}
          </ul>
        </div>
      </motion.div>
    </button>
  );
}

export function Trust() {
  const { t } = useLocale();
  return (
    <section className="relative overflow-hidden bg-violet py-24 text-white">
      <svg
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 animate-spin-slow opacity-20"
        viewBox="0 0 200 200"
        aria-hidden
      >
        <circle
          cx="100"
          cy="100"
          r="90"
          fill="none"
          stroke="white"
          strokeWidth="2"
          strokeDasharray="6 10"
        />
        <circle
          cx="100"
          cy="100"
          r="60"
          fill="none"
          stroke="white"
          strokeWidth="2"
          strokeDasharray="2 8"
        />
      </svg>
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-2">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-lime uppercase">
            {t.trust.kicker}
          </p>
          <h2 className="display mt-3 text-[clamp(2.4rem,5vw,4.2rem)]">{t.trust.title}</h2>
          <div className="mt-8 flex flex-wrap gap-3">
            {[t.trust.gst, t.trust.proof, t.trust.otp, t.trust.returns].map((x, i) => (
              <motion.span
                key={x}
                initial={{ opacity: 0, y: 20, rotate: 0 }}
                whileInView={{ opacity: 1, y: 0, rotate: i % 2 ? 2 : -2 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08, type: "spring" }}
                className="pop rounded-full bg-lime px-4 py-2 font-semibold text-ink"
              >
                {x}
              </motion.span>
            ))}
          </div>
        </div>
        <div className="flex justify-center text-ink lg:justify-end">
          <FlipCard />
        </div>
      </div>
    </section>
  );
}
