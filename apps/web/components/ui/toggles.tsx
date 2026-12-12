"use client";

import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/client/cn";
import { LOCALES, useLocale } from "@/lib/client/locale-provider";
import { useTheme } from "@/lib/client/theme-provider";

export function ThemeToggle({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLocale();
  const isLight = theme === "light";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? "Switch to Night Shift dark theme" : "Switch to daylight light theme"}
      aria-pressed={isLight}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border border-border-subtle bg-surface px-2.5 py-1.5 text-xs font-medium text-fg transition-colors duration-150 hover:border-amber-500/50",
        className,
      )}
    >
      {isLight ? (
        <Moon className="h-3.5 w-3.5 text-fg-secondary" strokeWidth={1.5} />
      ) : (
        <Sun className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.5} />
      )}
      {!compact && <span>{isLight ? t.controls.themeDark : t.controls.themeLight}</span>}
    </button>
  );
}

export function LangToggle({ className }: { className?: string }) {
  const { locale, setLocale } = useLocale();

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn(
        "inline-flex items-center rounded-[var(--radius-button)] border border-border-subtle bg-surface p-0.5",
        className,
      )}
    >
      {LOCALES.map((item) => {
        const active = locale === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setLocale(item.id)}
            aria-label={item.label}
            aria-pressed={active}
            className={cn(
              "rounded-[9px] px-2.5 py-1 text-xs font-medium transition-colors duration-150",
              item.id !== "en" && "font-devanagari",
              active
                ? "bg-amber-500 text-ink-900 font-semibold"
                : "text-fg-secondary hover:text-fg",
            )}
          >
            {item.nativeLabel}
          </button>
        );
      })}
    </div>
  );
}
