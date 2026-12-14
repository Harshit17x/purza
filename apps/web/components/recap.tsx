"use client";
import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Burst, Ribbon, Glyph } from "@/components/brand/graphics";
import { useText } from "@/components/landing/playground";
import { formatElapsedMs, formatPaise } from "@/lib/client/format";
import { CountUp } from "@/components/ui/count-up";

export function Recap({
  qty,
  total,
  elapsed,
  mark,
  simulated = false,
}: {
  qty: number;
  total: number;
  elapsed: number;
  mark: string;
  simulated?: boolean;
}) {
  const [frame, show] = useState(0),
    reduce = useReducedMotion(),
    l = useText();
  const slides = [
    {
      title: l("Parts in hand", "पार्ट मिले", "पार्ट मिळाले"),
      value: qty,
      detail: mark,
      art: <Burst />,
    },
    {
      title: l("Order total", "कुल राशि", "एकूण रक्कम"),
      value: total,
      detail: qty + " × " + formatPaise(total / qty),
      art: <Glyph kind={1} />,
    },
    {
      title: simulated
        ? l("Scenario time", "डेमो समय", "डेमो वेळ")
        : l("Your demo time", "आपका समय", "तुमची वेळ"),
      value: elapsed,
      detail: l("Request to handover", "अनुरोध से हैंडओवर तक", "मागणी ते हस्तांतरण"),
      art: <Ribbon />,
    },
  ];
  const slide = slides[frame]!;
  return (
    <section aria-label="Handover highlights" className="recap" data-frame={frame}>
      <nav aria-label="Recap">
        {slides.map((s, i) => (
          <button key={i} onClick={() => show(i)} aria-label={s.title} aria-pressed={i === frame} />
        ))}
      </nav>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={frame}
          initial={reduce ? false : { x: 30, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: reduce ? 0 : -20, opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="recap-page"
        >
          <div className="recap-art">{slide.art}</div>
          <b aria-live="polite">{slide.title}</b>
          <strong>
            <CountUp
              value={slide.value}
              format={(value) =>
                frame === 2
                  ? formatElapsedMs(value)
                  : frame === 1
                    ? formatPaise(Math.round(value))
                    : String(Math.round(value))
              }
              duration={0.56}
            />
          </strong>
          <span>{slide.detail}</span>
        </motion.div>
      </AnimatePresence>
      <div className="recap-controls">
        <button aria-label="Previous highlight" onClick={() => show((frame + 2) % 3)}>
          <ArrowLeft />
        </button>
        <span>0{frame + 1} / 03</span>
        <button aria-label="Next highlight" onClick={() => show((frame + 1) % 3)}>
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}
