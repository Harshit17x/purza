"use client";

import { useCallback, useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "dark" | "light";

const THEME_COLOR: Record<Theme, string> = { dark: "#0f0b2a", light: "#fff4e3" };

function read(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function apply(theme: Theme) {
  const root = document.documentElement;
  if (theme === "light") root.dataset.theme = "light";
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
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => "dark");

  /** Switch theme; the new one opens as a stepped circle from (x, y) where the browser allows. */
  const toggle = useCallback((x?: number, y?: number) => {
    const next: Theme = read() === "light" ? "dark" : "light";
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
