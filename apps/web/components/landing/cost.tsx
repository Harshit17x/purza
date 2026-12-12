"use client";

import { useId, useRef, useState } from "react";
import { SectionHead } from "@/components/motion/section-head";
import { CountUp } from "@/components/ui/count-up";
import { Stamp } from "@/components/ui/stamp";
import { cn } from "@/lib/client/cn";
import { gsap, MOTION_OK, useGSAP } from "@/lib/client/gsap";
import { useLocale } from "@/lib/client/locale-provider";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const COIN = 20_000;
const MAX_COINS = 60;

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
        <label htmlFor={id} className="font-semibold text-cream">
          {label}
        </label>
        <output htmlFor={id} className="code text-3xl text-sun tabular">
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
        className="h-4 w-full cursor-pointer appearance-none [&::-moz-range-thumb]:h-7 [&::-moz-range-thumb]:w-7 [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-4 [&::-moz-range-thumb]:border-night [&::-moz-range-thumb]:bg-sun [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-7 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-night [&::-webkit-slider-thumb]:bg-sun [&::-webkit-slider-thumb]:shadow-[0_0_14px_var(--color-sun)]"
        style={{
          background: `linear-gradient(90deg, var(--color-orange) ${pct}%, var(--color-night-4) ${pct}%)`,
        }}
      />
    </div>
  );
}

/** One pixel coin per ₹20,000 lost, stacked in towers; new coins drop in. */
function CoinStacks({ lost }: { lost: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const coins = Math.min(MAX_COINS, Math.max(1, Math.round(lost / COIN)));
  const prev = useRef(coins);
  useGSAP(
    () => {
      if (!window.matchMedia(MOTION_OK).matches) return;
      const all = gsap.utils.toArray<HTMLElement>("[data-coin]", ref.current);
      const fresh = all.slice(prev.current);
      if (fresh.length)
        gsap.from(fresh, {
          y: -160,
          autoAlpha: 0,
          duration: 0.35,
          ease: "steps(6)",
          stagger: 0.02,
        });
      prev.current = coins;
    },
    { dependencies: [coins], scope: ref },
  );
  const towers = Array.from({ length: 6 }, (_, t) =>
    Array.from({ length: coins }, (_, i) => i).filter((i) => i % 6 === t),
  );
  return (
    <div ref={ref} aria-hidden className="flex h-48 items-end justify-center gap-2">
      {towers.map((tower, t) => (
        <div key={t} className="flex flex-col-reverse">
          {tower.map((i) => (
            <span
              key={i}
              data-coin
              className={cn(
                "pixel -mt-1 block h-4 w-10 border-2 border-night text-center text-[0.6rem] leading-3 font-bold text-night",
                i % 2 ? "bg-sun" : "bg-orange",
              )}
            >
              ₹
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Cost() {
  const { t } = useLocale();
  const [perHour, setPerHour] = useState(40_000);
  const [hours, setHours] = useState(4);
  const lost = perHour * hours;
  return (
    <section className="relative overflow-hidden bg-night py-24">
      <div
        aria-hidden
        className="absolute inset-x-0 top-8 h-6 -rotate-1 bg-[repeating-linear-gradient(90deg,var(--color-sun)_0_24px,var(--color-night)_24px_48px)] opacity-80"
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pt-12 lg:grid-cols-2">
        <SectionHead kicker={t.cost.kicker} title={t.cost.title} color="text-sun">
          <p className="mt-6 max-w-lg text-lg text-muted">{t.cost.body}</p>
        </SectionHead>
        <div data-pop className="px relative bg-night-2 p-7 [--pxs:var(--color-sun)] sm:p-9">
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
          <CoinStacks lost={lost} />
          <div className="relative bg-night p-5">
            <Stamp tone="pink" rotate={8} className="absolute -top-8 right-2" delay={0.5}>
              Line down
            </Stamp>
            <p className="pixel flex items-center gap-2 text-sm tracking-widest text-pink uppercase">
              <span className="h-2.5 w-2.5 animate-blink bg-red" />
              {t.cost.lost}
            </p>
            <CountUp
              value={lost}
              format={inr}
              className="code glow-orange mt-2 block text-[clamp(2.6rem,6vw,4.4rem)] leading-none text-orange"
            />
            <p className="mt-3 text-sm text-muted">{t.cost.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
