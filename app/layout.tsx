import type { Metadata, Viewport } from "next";
import { Google_Sans_Flex } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

// Google Sans Flex: ROND (roundness) is used by headline styles.
const sans = Google_Sans_Flex({ variable: "--font-google-sans-flex", subsets: ["latin"], axes: ["ROND"] });
// Material Symbols Rounded, only the icons in lib/icons.ts (see scripts/fetch-icons.mjs).
const symbols = localFont({
  src: "./fonts/material-symbols-rounded.woff2",
  variable: "--font-material-symbols",
  weight: "400 600",
  display: "block",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Dinner Party",
  description: "Our family dinner party: recipes, shortcut suppers, the week’s menu and the Walmart list.",
  appleWebApp: { capable: true, title: "Dinner Party", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9f9f9" },
    { media: "(prefers-color-scheme: dark)", color: "#131313" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${symbols.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
