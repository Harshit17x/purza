import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/lib/client/locale-provider";
import { MockProvider } from "@/lib/client/mock-provider";
import { QueryProvider } from "@/lib/client/query-provider";
import { ThemeProvider } from "@/lib/client/theme-provider";
import "../styles/globals.css";

const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk-latin.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-space-grotesk",
});

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-inter",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin.woff2",
  weight: "400 600",
  display: "swap",
  variable: "--font-jetbrains-mono",
});

const notoDevanagari = localFont({
  src: "./fonts/noto-sans-devanagari.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-noto-devanagari",
});

export const metadata: Metadata = {
  title: "Purza — Breakdown SOS for Nagpur's Industrial Clusters",
  description:
    "Line stopped? Find the spare part nearby — in minutes. WhatsApp-first emergency sourcing for Hingna MIDC, Butibori MIDC, and MIHAN.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const fontVars = `${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable} ${notoDevanagari.variable}`;

  return (
    <html lang="en" className={fontVars}>
      <body className="bg-canvas text-fg antialiased">
        <div className="purza-grain" aria-hidden="true" />
        <MockProvider>
          <ThemeProvider>
            <LocaleProvider>
              <QueryProvider>{children}</QueryProvider>
            </LocaleProvider>
          </ThemeProvider>
        </MockProvider>
      </body>
    </html>
  );
}
