"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import en from "./i18n/en.json";
import hi from "./i18n/hi.json";
import mr from "./i18n/mr.json";

export type Locale = "en" | "hi" | "mr";
export type Messages = typeof en;

export const LOCALES: readonly { id: Locale; label: string; nativeLabel: string }[] = [
  { id: "en", label: "English", nativeLabel: "EN" },
  { id: "hi", label: "Hindi", nativeLabel: "हिं" },
  { id: "mr", label: "Marathi", nativeLabel: "मरा" },
] as const;

const DICTIONARIES: Record<Locale, Messages> = { en, hi, mr };

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Messages;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  setLocale: () => {},
  t: en,
});

/** Provides EN / हिं / मरा localization strings to the UI. */
export function LocaleProvider({
  children,
  initialLocale = "en",
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, update] = useState<Locale>(initialLocale);

  const setLocale = (next: Locale) => {
    update(next);
    try {
      localStorage.setItem("purza-language", next);
    } catch {
      /* Storage disabled. Keep the current choice in memory. */
    }
  };
  useEffect(() => {
    try {
      const saved = localStorage.getItem("purza-language");
      if (saved === "en" || saved === "hi" || saved === "mr") update(saved);
    } catch {
      /* Keep the initial locale. */
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: DICTIONARIES[locale] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
