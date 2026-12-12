import { CONTRACT_VERSION } from "@purza/shared";
import Link from "next/link";

// TODO: delete this file when app/(marketing)/page.tsx takes over "/".
export default function Home() {
  return (
    <main className="purza-hero-glow relative flex min-h-dvh items-center justify-center overflow-hidden px-6 py-16">
      <div
        className="purza-blueprint-grid pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div className="purza-card relative max-w-lg p-8">
        <div className="flex items-baseline gap-2.5">
          <h1 className="type-h1 text-fg">Purza</h1>
          <span className="type-devanagari text-sm text-fg/60">पुर्ज़ा</span>
        </div>
        <p className="mt-3 text-fg-secondary">
          Scaffold is up. Contract <span className="part-chip">v{CONTRACT_VERSION}</span>.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/_dev/style"
            className="inline-flex items-center rounded-[var(--radius-button)] bg-amber-500 px-4 py-2 text-sm font-semibold text-ink-900 transition-colors duration-150 hover:bg-amber-600"
          >
            Open /_dev/style
          </Link>
          <Link
            href="/_dev/components"
            className="inline-flex items-center rounded-[var(--radius-button)] border border-border-subtle bg-elevated px-4 py-2 text-sm font-medium text-fg transition-colors duration-150 hover:border-amber-500/45"
          >
            Open /_dev/components
          </Link>
        </div>
      </div>
    </main>
  );
}
