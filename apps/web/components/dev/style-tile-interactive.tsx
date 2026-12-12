"use client";

import { useState } from "react";
import { CheckCircle2, Moon, ShieldCheck, Sun } from "lucide-react";

const SAMPLE_QUESTION = {
  id: "q_bore_006",
  text: "Couldn't read a code on the photo. Is the shaft hole (bore) 25 mm?",
  choices: ["Yes, 25 mm", "No", "I'll measure and send"],
};

export function StyleTileInteractive() {
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [previewLight, setPreviewLight] = useState(true);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Clarifying question quick-reply card (updated contract shape) */}
      <div className="purza-card p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/50 bg-violet-400/10 px-2.5 py-0.5 text-xs font-medium text-violet-400">
            AI · needs_info
          </span>
          <span className="type-mono text-xs text-fg-muted">
            MissingQuestion · {SAMPLE_QUESTION.id}
          </span>
        </div>

        <p className="mt-4 text-base font-medium text-fg">{SAMPLE_QUESTION.text}</p>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Clarifying choices">
          {SAMPLE_QUESTION.choices.map((choice, idx) => {
            const active = selectedChoice === choice;
            return (
              <button
                key={choice}
                type="button"
                onClick={() => setSelectedChoice(choice)}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 rounded-[var(--radius-button)] border px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "border-teal-400 bg-teal-400/15 text-teal-400"
                    : "border-border-subtle bg-elevated text-fg hover:border-amber-500/50"
                }`}
              >
                <span className="type-mono text-xs text-fg-muted">{idx + 1}</span>
                <span>{choice}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-[var(--radius-input)] border border-border-subtle bg-deep px-3 py-2">
          <span className="type-mono text-xs text-fg-muted">
            POST /api/requests/:id/answer →{" "}
            <span className="text-fg">
              {selectedChoice
                ? `{ questionId: "${SAMPLE_QUESTION.id}", answer: "${selectedChoice}" }`
                : "Select a quick-reply button to preview AnswerBody"}
            </span>
          </span>
        </div>
      </div>

      {/* Light variant preview (supplier portal / print / PDF challan) */}
      <div
        data-theme={previewLight ? "light" : undefined}
        className="rounded-[var(--radius-card)] border border-border-subtle bg-canvas p-6 text-fg transition-colors duration-250"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="type-small text-fg-muted">
              {previewLight ? "Light Variant · Daylight Counter" : "Night Shift · Default Dark"}
            </p>
            <h3 className="type-h3 mt-0.5 text-fg">Supplier Portal Surface</h3>
          </div>
          <button
            type="button"
            onClick={() => setPreviewLight((v) => !v)}
            className="inline-flex items-center gap-2 rounded-[var(--radius-button)] border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-fg hover:border-amber-500/60"
          >
            {previewLight ? (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>Toggle {previewLight ? "Dark" : "Light"}</span>
          </button>
        </div>

        <div className="mt-4 rounded-[var(--radius-card)] border border-border-subtle bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="part-chip">6205-2RS</span>
              <span className="text-sm font-medium text-fg">Qty 2 · Hingna MIDC</span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-fg-teal">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
              GST Verified
            </span>
          </div>

          <p className="mt-2 text-sm text-fg-muted">
            Contrast-checked tokens: <span className="type-mono">#9A5B00</span> amber link and{" "}
            <span className="type-mono">#0F766E</span> teal text on{" "}
            <span className="type-mono">#FFFFFF</span>.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-button)] bg-amber-500 px-3.5 py-2 text-sm font-semibold text-ink-900 hover:bg-amber-600"
            >
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
              Confirm Stock
            </button>
            <a
              href="#palette"
              className="text-sm font-medium text-fg-amber underline decoration-current/40 underline-offset-4"
            >
              View token specs
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
