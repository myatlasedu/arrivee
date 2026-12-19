import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { PREPAINT } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import "./globals.css";

// The shadcn preset's typeface, for every screen
const geist = Geist({ variable: "--font-sans", subsets: ["latin"] });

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
  description: "Arrivee for mentors and school teams",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn("h-full font-sans antialiased", geist.variable, geistMono.variable, inter.variable)}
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
