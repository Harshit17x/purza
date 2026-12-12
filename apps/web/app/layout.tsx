import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { LocaleProvider } from "@/lib/client/locale-provider";
import { MockProvider } from "@/lib/client/mock-provider";
import { QueryProvider } from "@/lib/client/query-provider";
import { THEME_SCRIPT } from "@/lib/client/theme-script";
import "../styles/globals.css";

// Display: a friendly grotesque for headings.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["wdth", "opsz"],
  display: "swap",
  variable: "--font-bricolage",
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

export const viewport: Viewport = { themeColor: "#0f0b2a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  const fonts = [bricolage, inter, jetbrains, devanagari].map((f) => f.variable).join(" ");
  return (
    // The theme script may set data-theme before React hydrates.
    <html lang="en" className={fonts} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="bg-night text-cream antialiased">
        <MockProvider>
          <LocaleProvider>
            <QueryProvider>{children}</QueryProvider>
          </LocaleProvider>
        </MockProvider>
      </body>
    </html>
  );
}
