import type { ReactNode } from "react";

// Root layout: Claude scaffold. Antigravity owns fonts, styles and route-group layouts
// under app/(marketing) and app/(app); move or replace this freely in an ag/* PR.
export const metadata = {
  title: "Purza",
  description: "Breakdown SOS for Nagpur's industrial clusters",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
