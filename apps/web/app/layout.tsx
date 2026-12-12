import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Serif, Special_Elite } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/lib/client/locale-provider";
import { MockProvider } from "@/lib/client/mock-provider";
import { QueryProvider } from "@/lib/client/query-provider";
import "../styles/globals.css";

// Display: expressive grotesque with a width axis (squeezed for huge headlines).
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
  display: "swap",
  variable: "--font-bricolage",
});

// Editorial accent: italic serif for a word or two per headline.
const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-instrument",
});

// Typewriter face for challan serials and typed receipt lines.
const specialElite = Special_Elite({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-special-elite",
});

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-inter",
});

const jetbrains = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "400 600",
  display: "swap",
  variable: "--font-jetbrains",
});

const devanagari = localFont({
  src: "./fonts/noto-sans-devanagari.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-noto-devanagari",
});

export const metadata: Metadata = {
  title: "Purza — the breakdown SOS for Nagpur's factories",
  description:
    "Line stopped? Send one message. Purza finds who nearby has your spare part, even if their stock is on paper, and gets it to your gate.",
};

export const viewport: Viewport = { themeColor: "#fff8ee" };

export default function RootLayout({ children }: { children: ReactNode }) {
  const fonts = [bricolage, instrument, specialElite, inter, jetbrains, devanagari]
    .map((f) => f.variable)
    .join(" ");
  return (
    <html lang="en" className={fonts}>
      <body className="grain bg-paper text-ink antialiased">
        <MockProvider>
          <LocaleProvider>
            <QueryProvider>{children}</QueryProvider>
          </LocaleProvider>
        </MockProvider>
      </body>
    </html>
  );
}
