import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Layers,
  MapPin,
  Mic,
  Radio,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { StyleTileInteractive } from "@/components/dev/style-tile-interactive";

export const metadata: Metadata = {
  title: "Style Tile — Purza Night Shift Design System",
  description:
    "Phase 0 moodboard and design system tokens for Purza: palette, typography, surfaces, buttons, cards, and semantic chips.",
};

const SURFACE_SWATCHES = [
  { token: "--ink-950", hex: "#070B16", role: "Deepest canvas & footer" },
  { token: "--ink-900", hex: "#0B1020", role: "Main background" },
  { token: "--ink-800", hex: "#121A2E", role: "Cards & panels" },
  { token: "--ink-700", hex: "#1A2440", role: "Elevated, hover, inputs" },
  { token: "--ink-600", hex: "#26314F", role: "Borders, dividers, roads" },
] as const;

const TEXT_SWATCHES = [
  { token: "--text-100", hex: "#E8ECF5", role: "Primary text" },
  { token: "--text-300", hex: "#B4BDD3", role: "Secondary text" },
  { token: "--text-500", hex: "#8C97B2", role: "Muted / captions (≥ 4.5:1)" },
] as const;

const SIGNAL_SWATCHES = [
  { token: "--amber-400", hex: "#FFC24D", role: "Highlights & glow" },
  { token: "--amber-500", hex: "#FFB020", role: "Primary CTA, urgency, pinged ring" },
  { token: "--amber-600", hex: "#F59300", role: "Primary hover / pressed" },
  { token: "--teal-400", hex: "#2DD4BF", role: "Confirmed offer, exact tier, delivered" },
  { token: "--sky-400", hex: "#60A5FA", role: "Request sent, candidate pinged" },
  { token: "--violet-400", hex: "#A78BFA", role: "AI parsing, OCR, simulated tag" },
  { token: "--orange-400", hex: "#FB923C", role: "Substitute tier, review warning" },
  { token: "--rose-500", hex: "#F43F5E", role: "Line down, safety-critical, errors" },
] as const;

const TIER_CHIPS = [
  {
    label: "Exact match",
    dot: "bg-teal-400",
    cls: "border-teal-400/50 bg-teal-400/10 text-teal-400",
  },
  {
    label: "Interchangeable",
    dot: "bg-amber-500",
    cls: "border-amber-500/50 bg-amber-500/10 text-amber-400",
  },
  {
    label: "Possible substitute",
    dot: "bg-orange-400",
    cls: "border-orange-400/50 bg-orange-400/10 text-orange-400",
  },
] as const;

const STATUS_CHIPS = [
  { label: "line_down", cls: "border-rose-500/50 bg-rose-500/15 text-rose-500" },
  { label: "parsing · AI", cls: "border-violet-400/50 bg-violet-400/10 text-violet-400" },
  { label: "needs_info", cls: "border-violet-400/50 bg-violet-400/10 text-violet-400" },
  { label: "searching · pinged", cls: "border-sky-400/50 bg-sky-400/10 text-sky-400" },
  { label: "offers", cls: "border-amber-500/50 bg-amber-500/10 text-amber-400" },
  { label: "accepted", cls: "border-teal-400/50 bg-teal-400/10 text-teal-400" },
  { label: "fulfilling", cls: "border-teal-400/50 bg-teal-400/10 text-teal-400" },
  { label: "done", cls: "border-teal-400/50 bg-teal-400/15 text-teal-400" },
  { label: "no_reply", cls: "border-border-subtle bg-elevated text-fg-muted" },
] as const;

const HONESTY_PILLS = [
  {
    label: "SIMULATED",
    note: "Scripted replay / placeholder",
    cls: "border-violet-400/70 text-violet-400",
  },
  {
    label: "MEASURED",
    note: "Verified runtime event",
    cls: "border-teal-400/70 text-teal-400",
  },
  {
    label: "TARGET",
    note: "Pilot objective",
    cls: "border-amber-500/70 text-amber-400",
  },
] as const;

const MOTION_TOKENS = [
  { token: "--dur-fast", val: "150 ms", use: "Hover, press" },
  { token: "--dur-base", val: "250 ms", use: "Toggles, small reveals" },
  { token: "--dur-slow", val: "450 ms", use: "Cards entering, panel changes" },
  { token: "--dur-story", val: "700–1200 ms", use: "Hero and section set-pieces" },
  { token: "--ease-out", val: "cubic-bezier(0.22, 1, 0.36, 1)", use: "Default expo-out" },
  { token: "--ease-in-out", val: "cubic-bezier(0.65, 0, 0.35, 1)", use: "Scrubbed scroll" },
] as const;

export default function StyleTilePage() {
  return (
    <div className="min-h-dvh bg-canvas text-fg">
      {/* Glass sticky navbar */}
      <header className="purza-glass-nav sticky top-0 z-40 border-b border-border-subtle backdrop-blur-md">
        <div className="mx-auto flex max-w-[var(--container-landing)] items-center justify-between gap-4 px-4 py-3 md:px-8">
          <div className="flex items-baseline gap-2.5">
            <Link href="/" className="font-display text-xl font-semibold tracking-tight text-fg">
              Purza
            </Link>
            <span className="type-devanagari text-xs text-fg/60">पुर्ज़ा</span>
            <span className="hidden rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 type-mono text-[11px] text-fg-muted sm:inline-block">
              /_dev/style · Phase 0
            </span>
          </div>

          <nav
            aria-label="Style tile sections"
            className="hidden items-center gap-6 text-sm text-fg-secondary md:flex"
          >
            <a href="#palette" className="hover:text-fg">
              Palette
            </a>
            <a href="#typography" className="hover:text-fg">
              Typography
            </a>
            <a href="#buttons" className="hover:text-fg">
              Buttons
            </a>
            <a href="#cards" className="hover:text-fg">
              Cards
            </a>
            <a href="#chips" className="hover:text-fg">
              Chips
            </a>
          </nav>

          <a
            href="#buttons"
            className="inline-flex items-center gap-2 rounded-[var(--radius-button)] border border-border-subtle bg-elevated px-3.5 py-2 text-sm font-medium text-fg transition-colors duration-150 hover:border-amber-500/40"
          >
            <span>Tokens &amp; Actions</span>
            <ArrowRight className="h-4 w-4 text-amber-400" strokeWidth={1.5} />
          </a>
        </div>
      </header>

      {/* Atmospheric hero header with layered blueprint grid + amber/teal radial glow */}
      <section className="purza-hero-glow relative overflow-hidden border-b border-border-subtle">
        <div
          className="purza-blueprint-grid pointer-events-none absolute inset-0"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-[var(--container-landing)] px-4 py-14 md:px-8 md:py-20">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/15 px-3 py-1 text-xs font-semibold tracking-wide text-rose-500">
              <Radio className="h-3.5 w-3.5" strokeWidth={1.5} />
              LINE DOWN · NIGHT SHIFT
            </span>
            <span className="rounded-full border border-violet-400/60 px-2.5 py-0.5 type-mono text-[11px] text-violet-400">
              STYLE TILE
            </span>
          </div>

          <h1 className="type-display-xl mt-6 max-w-4xl text-fg">
            Line stopped?{" "}
            <span className="underline decoration-amber-500 decoration-4 underline-offset-8">
              Find the part nearby
            </span>{" "}
            — in minutes.
          </h1>

          <p className="mt-5 max-w-2xl text-base text-fg-secondary md:text-lg">
            Moodboard and design-token reference for Purza: deep factory-floor ink surfaces, safety
            amber for urgency and action, and signal teal for confirmed resolution.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center gap-3 rounded-full border border-border-subtle bg-surface/90 px-4 py-2">
              <Clock className="h-4 w-4 text-amber-400" strokeWidth={1.5} />
              <span className="text-sm text-fg-secondary">Amber → Teal arc</span>
              <span className="type-mono text-sm text-fg">00:00.0</span>
              <span className="rounded-full border border-violet-400/70 px-2 py-0.5 type-mono text-[10px] tracking-wider text-violet-400">
                SIMULATED
              </span>
            </div>
            <span className="part-chip">6205-2RS</span>
            <span className="part-chip">25 × 52 × 15 mm</span>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-[var(--container-landing)] space-y-16 px-4 py-12 md:px-8 md:py-16">
        {/* 1. PALETTE */}
        <section id="palette" aria-labelledby="heading-palette" className="scroll-mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="type-mono text-xs uppercase tracking-widest text-amber-400">
                01 · Colour System
              </p>
              <h2 id="heading-palette" className="type-h2 mt-1 text-fg">
                Night Shift Palette
              </h2>
            </div>
            <p className="type-small text-fg-muted">
              Text on amber or teal fills is always <span className="type-mono">#0B1020</span>.
            </p>
          </div>

          <div className="mt-6 space-y-6">
            <div>
              <h3 className="type-small mb-3 uppercase tracking-wider text-fg-muted">
                Surfaces & Borders
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {SURFACE_SWATCHES.map((s) => (
                  <div key={s.token} className="purza-card overflow-hidden">
                    <div
                      className="h-16 border-b border-border-subtle"
                      style={{ backgroundColor: s.hex }}
                    />
                    <div className="p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <code className="type-mono text-xs text-fg">{s.token}</code>
                        <span className="type-mono text-xs text-fg-muted">{s.hex}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-fg-secondary">{s.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div>
                <h3 className="type-small mb-3 uppercase tracking-wider text-fg-muted">
                  Typography Inks
                </h3>
                <div className="space-y-3">
                  {TEXT_SWATCHES.map((s) => (
                    <div key={s.token} className="purza-card flex items-center gap-3 p-3.5">
                      <span
                        className="h-9 w-9 shrink-0 rounded-[var(--radius-input)] border border-border-subtle"
                        style={{ backgroundColor: s.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <code className="type-mono text-xs text-fg">{s.token}</code>
                          <span className="type-mono text-xs text-fg-muted">{s.hex}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-fg-secondary">{s.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2">
                <h3 className="type-small mb-3 uppercase tracking-wider text-fg-muted">
                  Semantic & Signal Accents
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SIGNAL_SWATCHES.map((s) => (
                    <div key={s.token} className="purza-card flex items-center gap-3 p-3.5">
                      <span
                        className="h-9 w-9 shrink-0 rounded-[var(--radius-input)] border border-white/10"
                        style={{ backgroundColor: s.hex }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <code className="type-mono text-xs text-fg">{s.token}</code>
                          <span className="type-mono text-xs text-fg-muted">{s.hex}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-fg-secondary">{s.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. TYPOGRAPHY */}
        <section id="typography" aria-labelledby="heading-type" className="scroll-mt-20">
          <div>
            <p className="type-mono text-xs uppercase tracking-widest text-amber-400">
              02 · Type Scale & Scripts
            </p>
            <h2 id="heading-type" className="type-h2 mt-1 text-fg">
              Space Grotesk · Inter · JetBrains Mono · Noto Sans Devanagari
            </h2>
          </div>

          <div className="mt-6 grid gap-4">
            <div className="purza-card p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-3">
                <span className="type-mono text-xs text-fg-muted">
                  Display XL · Space Grotesk 600 · 72/76 → 40/44 · −0.02em
                </span>
                <span className="type-mono text-xs text-amber-400">.type-display-xl</span>
              </div>
              <p className="type-display-xl mt-4 text-fg">Hingna MIDC Breakdown SOS</p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="purza-card p-6">
                <span className="type-mono text-xs text-fg-muted">
                  H1 · Space Grotesk 600 · 48/56 → 32/38
                </span>
                <p className="type-h1 mt-3 text-fg">Parallel supplier network</p>
                <div className="mt-5 border-t border-border-subtle pt-4">
                  <span className="type-mono text-xs text-fg-muted">
                    H2 · Space Grotesk 600 · 32/40 → 24/30
                  </span>
                  <p className="type-h2 mt-2 text-fg">Ranked offers by ETA &amp; trust</p>
                </div>
                <div className="mt-5 border-t border-border-subtle pt-4">
                  <span className="type-mono text-xs text-fg-muted">H3 · Inter 600 · 20/28</span>
                  <p className="type-h3 mt-2 text-fg">Candidate probability signals</p>
                </div>
              </div>

              <div className="purza-card p-6">
                <span className="type-mono text-xs text-fg-muted">
                  Body · Inter 400 · 17/28 → 16/26
                </span>
                <p className="mt-3 text-fg-secondary">
                  One WhatsApp message. Purza identifies the exact part and its cross-brand
                  equivalents, scores nearby factories, dealers, and repair shops even when stock is
                  on paper, and routes delivery with OTP handover.
                </p>

                <div className="mt-5 border-t border-border-subtle pt-4">
                  <span className="type-mono text-xs text-fg-muted">
                    Mono · JetBrains Mono 500 · tabular-nums
                  </span>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <span className="part-chip">SKF 6205-2RS</span>
                    <span className="part-chip">B-54 V-BELT</span>
                    <span className="type-mono text-2xl text-teal-400">04:18.6</span>
                  </div>
                </div>

                <div className="mt-5 border-t border-border-subtle pt-4">
                  <span className="type-mono text-xs text-fg-muted">
                    Devanagari · Noto Sans Devanagari 500 (+2 px)
                  </span>
                  <p className="type-devanagari mt-2 text-fg">लाइन रुकी? पास में पुर्ज़ा ढूँढें — मिनटों में।</p>
                  <p className="type-devanagari mt-1 text-fg-secondary">
                    लाइन थांबली? जवळचा पार्ट शोधा — काही मिनिटांत.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. BUTTONS & INTERACTIVE STATES */}
        <section id="buttons" aria-labelledby="heading-buttons" className="scroll-mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="type-mono text-xs uppercase tracking-widest text-amber-400">
                03 · Actions & Controls
              </p>
              <h2 id="heading-buttons" className="type-h2 mt-1 text-fg">
                Buttons &amp; Focus States
              </h2>
            </div>
            <p className="type-small text-fg-muted">
              At most one primary amber CTA per viewport · 2 px amber focus ring (+2 px offset).
            </p>
          </div>

          <div className="purza-card mt-6 p-6">
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[var(--radius-button)] bg-amber-500 px-5 py-2.5 text-sm font-semibold text-ink-900 transition-colors duration-150 hover:bg-amber-600"
              >
                <span>Run the live demo</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[var(--radius-button)] border border-border-subtle bg-elevated px-4 py-2.5 text-sm font-medium text-fg transition-colors duration-150 hover:border-amber-500/40"
              >
                <Layers className="h-4 w-4 text-fg-secondary" strokeWidth={1.5} />
                <span>Secondary Ink</span>
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[var(--radius-button)] px-4 py-2.5 text-sm font-medium text-fg-secondary transition-colors duration-150 hover:bg-elevated hover:text-fg"
              >
                <span>Ghost Action</span>
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[var(--radius-button)] border border-teal-400/60 bg-teal-400/15 px-4 py-2.5 text-sm font-semibold text-teal-400 transition-colors duration-150 hover:bg-teal-400/25"
              >
                <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
                <span>Accept Offer</span>
              </button>

              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[var(--radius-button)] border border-rose-500/50 bg-rose-500/15 px-4 py-2.5 text-sm font-medium text-rose-500 transition-colors duration-150 hover:bg-rose-500/25"
              >
                <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                <span>Danger / Escalate</span>
              </button>

              <button
                type="button"
                disabled
                className="cursor-not-allowed rounded-[var(--radius-button)] border border-border-subtle bg-surface px-4 py-2.5 text-sm font-medium text-fg-muted opacity-50"
              >
                Disabled
              </button>
            </div>

            <div className="mt-6 grid gap-3 border-t border-border-subtle pt-5 sm:grid-cols-3">
              <div className="rounded-[var(--radius-input)] border border-border-subtle bg-deep p-3">
                <span className="type-mono text-xs text-fg-muted">Radii</span>
                <p className="mt-1 text-xs text-fg-secondary">
                  Inputs 8 px · Buttons 12 px · Cards 16 px · Hero panels 24 px · Pills full
                </p>
              </div>
              <div className="rounded-[var(--radius-input)] border border-border-subtle bg-deep p-3">
                <span className="type-mono text-xs text-fg-muted">Selection</span>
                <p className="mt-1 text-xs text-fg-secondary">
                  Amber at 30% (<span className="type-mono">rgba(255,176,32,0.3)</span>)
                </p>
              </div>
              <div className="rounded-[var(--radius-input)] border border-border-subtle bg-deep p-3">
                <span className="type-mono text-xs text-fg-muted">Keyboard Focus</span>
                <p className="mt-1 text-xs text-fg-secondary">
                  Press{" "}
                  <kbd className="rounded border border-border-subtle bg-elevated px-1.5 py-0.5 type-mono text-[11px] text-fg">
                    Tab
                  </kbd>{" "}
                  to verify 2 px amber focus ring
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. CARDS */}
        <section id="cards" aria-labelledby="heading-cards" className="scroll-mt-20">
          <div>
            <p className="type-mono text-xs uppercase tracking-widest text-amber-400">
              04 · Domain Cards &amp; Surfaces
            </p>
            <h2 id="heading-cards" className="type-h2 mt-1 text-fg">
              Masked Offers, Safety Alert, Clarifying Question &amp; Light Mode
            </h2>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            {/* Masked Offer Card */}
            <article className="purza-card p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      Interchangeable
                    </span>
                    <span className="rounded-full border border-border-subtle bg-elevated px-2.5 py-0.5 text-xs text-fg-secondary">
                      New · Sealed
                    </span>
                    <span className="rounded-full border border-border-subtle px-2.5 py-0.5 type-mono text-[11px] text-fg-muted">
                      Masked until accept
                    </span>
                  </div>
                  <h3 className="type-h3 mt-3 text-fg">
                    <span className="part-chip mr-2">NBC 6205-2RS</span>
                    Dealer · Hingna MIDC, Sector C
                  </h3>
                </div>

                <div className="text-right">
                  <div className="type-mono text-2xl text-teal-400">25 min</div>
                  <div className="text-xs text-fg-muted">ETA to gate</div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3 rounded-[var(--radius-input)] border border-border-subtle bg-deep/70 p-3.5">
                <div>
                  <div className="text-xs text-fg-muted">Distance</div>
                  <div className="type-mono mt-0.5 text-sm text-fg">3.1 km</div>
                </div>
                <div>
                  <div className="text-xs text-fg-muted">Unit Price</div>
                  <div className="type-mono mt-0.5 text-sm text-fg">₹380 × 2</div>
                </div>
                <div>
                  <div className="text-xs text-fg-muted">Trust</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-fg">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Star className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.5} />
                      <span className="type-mono">4.7</span>
                    </span>
                    <span className="whitespace-nowrap text-xs text-fg-muted">(12 fills)</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                  <MapPin className="h-3.5 w-3.5 text-sky-400" strokeWidth={1.5} />
                  <span>Ring 1 · Register photo 21d ago · 8/10 replies</span>
                </div>
                <span className="type-mono text-xs text-teal-400">Score 0.81</span>
              </div>
            </article>

            {/* Safety-critical banner + AI voice card */}
            <div className="space-y-4">
              <div className="rounded-[var(--radius-card)] border border-rose-500/60 bg-rose-500/10 p-5">
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-rose-500"
                    strokeWidth={1.5}
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-rose-500">Safety-Critical Part</h3>
                    <p className="mt-1 text-xs leading-relaxed text-fg-secondary">
                      Verify specification and certification with your safety officer before
                      fitting. Used condition excluded.
                    </p>
                  </div>
                </div>
              </div>

              <div className="purza-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-400">
                    <Mic className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ASR + Normaliser
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-fg-muted">
                    <Sparkles className="h-3.5 w-3.5 text-violet-400" strokeWidth={1.5} />
                    Confidence 0.96
                  </span>
                </div>
                <p className="mt-2.5 text-sm text-fg">
                  &ldquo;SKF 6205 2rs bearing 2 pcs line band hai Hingna&rdquo;
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="part-chip">6205-2RS</span>
                  <span className="part-chip">25×52×15</span>
                  <span className="part-chip">qty 2</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <StyleTileInteractive />
          </div>
        </section>

        {/* 5. CHIPS & MOTION */}
        <section id="chips" aria-labelledby="heading-chips" className="scroll-mt-20">
          <div>
            <p className="type-mono text-xs uppercase tracking-widest text-amber-400">
              05 · Chips, Badges &amp; Motion Tokens
            </p>
            <h2 id="heading-chips" className="type-h2 mt-1 text-fg">
              Semantic Badges &amp; Honesty Labels
            </h2>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="purza-card space-y-5 p-6">
              <div>
                <h3 className="type-small mb-2.5 text-fg-muted">Honesty Pills</h3>
                <div className="flex flex-wrap gap-3">
                  {HONESTY_PILLS.map((p) => (
                    <div
                      key={p.label}
                      className="inline-flex items-center gap-2 rounded-[var(--radius-input)] border border-border-subtle bg-deep px-3 py-1.5"
                    >
                      <span
                        className={`rounded-full border px-2 py-0.5 type-mono text-[10px] tracking-wider ${p.cls}`}
                      >
                        {p.label}
                      </span>
                      <span className="text-xs text-fg-secondary">{p.note}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-border-subtle pt-4">
                <h3 className="type-small mb-2.5 text-fg-muted">Equivalence Tiers</h3>
                <div className="flex flex-wrap gap-2">
                  {TIER_CHIPS.map((t) => (
                    <span
                      key={t.label}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${t.cls}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
                      {t.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-border-subtle pt-4">
                <h3 className="type-small mb-2.5 text-fg-muted">Pipeline &amp; Request Statuses</h3>
                <div className="flex flex-wrap gap-2">
                  {STATUS_CHIPS.map((s) => (
                    <span
                      key={s.label}
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 type-mono text-xs ${s.cls}`}
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="purza-card p-6">
              <h3 className="type-small mb-3 text-fg-muted">Motion Language (§4.4)</h3>
              <div className="divide-y divide-border-subtle">
                {MOTION_TOKENS.map((m) => (
                  <div key={m.token} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <code className="type-mono text-xs text-fg">{m.token}</code>
                      <p className="text-xs text-fg-muted">{m.use}</p>
                    </div>
                    <span className="type-mono text-xs text-amber-400">{m.val}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-fg-muted">
                Spring reorder:{" "}
                <span className="type-mono text-fg-secondary">stiffness 260, damping 26</span> ·
                Stagger <span className="type-mono text-fg-secondary">40–60 ms</span> · Respects{" "}
                <span className="type-mono text-fg-secondary">prefers-reduced-motion</span>.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border-subtle bg-deep">
        <div className="mx-auto flex max-w-[var(--container-landing)] flex-wrap items-center justify-between gap-4 px-4 py-8 text-xs text-fg-muted md:px-8">
          <span>Purza · Night Shift Design System · Phase 0 Style Tile</span>
          <Link
            href="/"
            className="text-fg-secondary underline-offset-4 hover:text-fg hover:underline"
          >
            Back to scaffold home
          </Link>
        </div>
      </footer>
    </div>
  );
}
