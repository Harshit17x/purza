import type { ReactNode } from "react";

// Root layout scaffold. Fonts, styles and route-group layouts under app/(marketing)
// and app/(app) replace this as the UI is built.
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
