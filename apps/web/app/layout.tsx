import type { Metadata, Viewport } from "next";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/archivo";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/lib/client/locale-provider";
import { MockProvider } from "@/lib/client/mock-provider";
import { QueryProvider } from "@/lib/client/query-provider";
import "../styles/globals.css";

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
    "Try the Nagpur spare-parts demo. Publish a stock register, find a supplier, compare quotes and confirm handover. Includes a Telegram workflow.",
};

export const viewport: Viewport = { themeColor: "#c8b5ff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  const fonts = [inter, jetbrains, devanagari].map((f) => f.variable).join(" ");
  return (
    <html lang="en" data-scroll-behavior="smooth" className={fonts}>
      <body className="bg-paper text-ink antialiased">
        <MockProvider>
          <LocaleProvider>
            <QueryProvider>{children}</QueryProvider>
          </LocaleProvider>
        </MockProvider>
      </body>
    </html>
  );
}
