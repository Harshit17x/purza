"use client";

import { useCallback, useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "light" | "dark";

const THEME_COLOR: Record<Theme, string> = { light: "#fff8ee", dark: "#14110f" };

function read(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme]);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode: the switch still works for this visit.
  }
  listeners.forEach((l) => l());
}

export function useTheme() {
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => "light");

  /** Switch theme; the new one grows as a circle from (x, y) where the browser allows. */
  const toggle = useCallback((x?: number, y?: number) => {
    const next: Theme = read() === "dark" ? "light" : "dark";
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || still) return apply(next);
    const root = document.documentElement;
    root.style.setProperty("--theme-x", `${x ?? innerWidth / 2}px`);
    root.style.setProperty("--theme-y", `${y ?? 0}px`);
    doc.startViewTransition(() => apply(next));
  }, []);

  return { theme, toggle };
}
