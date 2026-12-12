"use client";

import { motion } from "motion/react";
import { useId, useState } from "react";
import { CountUp } from "@/components/ui/count-up";
import { useLocale } from "@/lib/client/locale-provider";
import { Serial, Stamp } from "@/components/ui/stamp";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  display,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  display: string;
}) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        <output htmlFor={id} className="display text-3xl tabular">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-4 w-full cursor-pointer appearance-none rounded-full border-2 border-ink [&::-moz-range-thumb]:h-8 [&::-moz-range-thumb]:w-8 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-lime [&::-webkit-slider-thumb]:h-8 [&::-webkit-slider-thumb]:w-8 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-lime [&::-webkit-slider-thumb]:shadow-[3px_3px_0_var(--color-ink)]"
        style={{
          background: `linear-gradient(90deg, var(--color-orange) ${pct}%, var(--color-cream) ${pct}%)`,
        }}
      />
    </div>
  );
}

export function Cost() {
  const { t } = useLocale();
  const [perHour, setPerHour] = useState(40_000);
  const [hours, setHours] = useState(4);
  return (
    <section className="relative overflow-hidden bg-paper py-24">
      {/* hazard tape */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-10 h-8 -rotate-2 border-y-[3px] border-ink bg-[repeating-linear-gradient(-45deg,var(--color-ink)_0_18px,var(--color-lime)_18px_36px)]"
      />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-6 pt-16 lg:grid-cols-2">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-orange-deep uppercase">
            {t.cost.kicker}
          </p>
          <h2 className="display mt-3 text-[clamp(2.4rem,5.4vw,4.6rem)]">{t.cost.title}</h2>
          <p className="mt-6 max-w-lg text-lg text-ink-2">{t.cost.body}</p>
        </div>
        <motion.div
          initial={{ y: 40, rotate: 2, opacity: 0 }}
          whileInView={{ y: 0, rotate: -1, opacity: 1 }}
          viewport={{ once: true, margin: "-15%" }}
          transition={{ type: "spring", stiffness: 140, damping: 18 }}
          className="pop-lg perf rounded-[1.25rem] bg-orange-soft p-7 pt-12 sm:p-9 sm:pt-12"
        >
          <div className="mb-6 flex items-baseline justify-between border-b-2 border-ink/80 pb-2">
            <span className="typed text-sm uppercase">Downtime challan</span>
            <Serial n="0040" />
          </div>
          <div className="space-y-8">
            <Slider
              label={t.cost.slider}
              value={perHour}
              min={5_000}
              max={200_000}
              step={5_000}
              onChange={setPerHour}
              display={inr(perHour)}
            />
            <Slider
              label={t.cost.hours}
              value={hours}
              min={1}
              max={24}
              step={1}
              onChange={setHours}
              display={`${hours} h`}
            />
          </div>
          <div className="relative mt-9 rounded-3xl border-[3px] border-ink bg-ink p-6 text-paper">
            <Stamp tone="red" rotate={9} className="absolute -top-7 right-3" delay={0.6}>
              Line down
            </Stamp>
            <p className="flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
              <span className="h-2.5 w-2.5 animate-blink rounded-full bg-rose" />
              {t.cost.lost}
            </p>
            <CountUp
              value={perHour * hours}
              format={inr}
              className="display mt-2 block text-[clamp(2.8rem,7vw,5rem)] text-lime"
            />
            <p className="mt-2 text-sm text-paper/65">{t.cost.note}</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
