"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { SectionHead } from "@/components/motion/section-head";
import { PixelSprite } from "@/components/pixel/pixel-sprite";
import { SHOP } from "@/components/pixel/sprites";
import { Stamp } from "@/components/ui/stamp";
import { useLocale } from "@/lib/client/locale-provider";

/** Fictional demo supplier, shown before and after the buyer accepts. */
function FlipCard() {
  const { t } = useLocale();
  const [flipped, setFlipped] = useState(false);
  const face = "px absolute inset-0 flex flex-col p-7 [backface-visibility:hidden]";
  return (
    <button
      type="button"
      aria-pressed={flipped}
      aria-label={t.trust.flip}
      onClick={() => setFlipped((f) => !f)}
      onMouseEnter={() => setFlipped(true)}
      onMouseLeave={() => setFlipped(false)}
      className="relative h-[23rem] w-full max-w-md text-left [perspective:1400px]"
    >
      <motion.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 90, damping: 14 }}
      >
        <div className={`${face} bg-night-2 [--pxs:var(--color-pink)]`}>
          <span className="pixel text-xs tracking-widest text-pink uppercase">
            {t.trust.before}
          </span>
          <div className="mt-5 flex items-center gap-4">
            <div className="pixel grid h-16 w-16 place-items-center bg-night-4 text-4xl text-muted">
              ?
            </div>
            <div>
              <p className="display text-3xl text-cream">Supplier #3</p>
              <p className="text-muted">Dealer · 2.4 km · Hingna</p>
            </div>
          </div>
          <div className="code mt-6 space-y-2 text-cream">
            <p>6205-2RS × 2 · ₹380 each</p>
            <p>Ready in 25 min</p>
          </div>
          <p className="pixel mt-auto flex items-center gap-2 text-sm text-muted">
            <span className="animate-blink">▌</span>
            {t.trust.flip}
          </p>
        </div>
        <div className={`${face} bg-night-3 [--pxs:var(--color-mint)] [transform:rotateY(180deg)]`}>
          {flipped && (
            <Stamp
              tone="mint"
              sub="GST ✓ · demo"
              rotate={-10}
              className="absolute top-6 right-6"
              delay={0.35}
            >
              Verified
            </Stamp>
          )}
          <span className="pixel text-xs tracking-widest text-mint uppercase">{t.trust.after}</span>
          <div className="mt-5 flex items-center gap-4">
            <div className="w-16">
              <PixelSprite sprite={SHOP} />
            </div>
            <div>
              <p className="display text-3xl text-cream">Shree Bearings</p>
              <p className="text-muted">Plot 14, Hingna MIDC (demo)</p>
            </div>
          </div>
          <ul className="mt-6 space-y-2">
            {[t.trust.gst, t.trust.proof, t.trust.otp, t.trust.returns].map((x) => (
              <li key={x} className="flex items-center gap-2 font-semibold text-cream">
                <span className="pixel grid h-6 w-6 place-items-center bg-mint text-xs text-night">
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
  const chips = [t.trust.gst, t.trust.proof, t.trust.otp, t.trust.returns];
  const tones = ["bg-mint", "bg-sun", "bg-pink", "bg-sky"];
  return (
    <section className="stars relative overflow-hidden bg-night py-24">
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-2">
        <div>
          <SectionHead kicker={t.trust.kicker} title={t.trust.title} color="text-mint" />
          <div className="mt-8 flex flex-wrap gap-4">
            {chips.map((x, i) => (
              <div key={x} data-speed={(i % 2 ? 0.6 : -0.6).toString()}>
                <span
                  data-float
                  className={`px px-sm pixel inline-block px-3 py-1.5 font-semibold text-night ${tones[i]}`}
                >
                  {x}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-center lg:justify-end">
          <FlipCard />
        </div>
      </div>
    </section>
  );
}
