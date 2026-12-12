"use client";

import { useId, useState } from "react";
import { SectionHead } from "@/components/ui/section-head";
import { useLocale } from "@/lib/client/locale-provider";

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
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-cream">
          {label}
        </label>
        <output htmlFor={id} className="code text-lg text-cream tabular">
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
        className="mt-3 w-full cursor-pointer accent-orange"
      />
    </div>
  );
}

export function Cost() {
  const { t } = useLocale();
  const [perHour, setPerHour] = useState(40_000);
  const [hours, setHours] = useState(4);
  return (
    <section className="mx-auto max-w-6xl px-5 py-20">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <SectionHead kicker={t.cost.kicker} title={t.cost.title} body={t.cost.note} />
        <div className="card space-y-7 p-6">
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
          <div className="border-t border-line pt-6">
            <p className="text-sm text-muted">{t.cost.lost}</p>
            <p className="code mt-1 text-4xl text-orange tabular" aria-live="polite">
              {inr(perHour * hours)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
