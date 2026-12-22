import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import localFont from "next/font/local";
import { PREPAINT } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import "./globals.css";

// Arrivee Sans, the brand typeface (launch package), for every screen
const arriveeSans = localFont({ src: "./fonts/arrivee-sans.woff2", variable: "--font-sans", weight: "300 900", display: "swap" });

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Atlas's typeface, only inside the family preview (.theme-atlas)
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Arrivee", template: "%s · Arrivee" },
  description: "Admissions, visitors and fees in one app",
};

/** The browser's own bars in Pine */
export const viewport: Viewport = { themeColor: "#0E2346" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("h-full font-sans antialiased", arriveeSans.variable, geistMono.variable, inter.variable)}
      // The prepaint script adds the saved dark mode and accent before React hydrates
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT }} />
      </head>
      <body className="flex min-h-full flex-col bg-canvas font-sans text-fg">{children}</body>
    </html>
  );
}
