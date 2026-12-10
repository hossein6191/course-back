import type { Metadata, Viewport } from "next";
import { Cabin_Sketch, JetBrains_Mono, Kalam, Nunito, Vazirmatn } from "next/font/google";

import "./globals.css";
import { AppFrame } from "@/components/app-frame";
import { Providers } from "@/components/providers";
import { SITE_LINE, SITE_NAME, SITE_TAGLINE } from "@/lib/config";

// Cabin Sketch for what is chalked large, Nunito to read, Kalam for the hand, JetBrains Mono for hashes and
// amounts, and Vazirmatn for every Persian line.
const cabin = Cabin_Sketch({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-cabin-sketch", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-nunito", display: "swap" });
const kalam = Kalam({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-kalam", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-jetbrains", display: "swap" });
const vazir = Vazirmatn({ subsets: ["arabic", "latin"], weight: ["400", "600", "700"], variable: "--font-vazir", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${SITE_NAME}: explain it in your own words, get your deposit back`, template: `%s · ${SITE_NAME}` },
  description: SITE_LINE,
  applicationName: SITE_NAME,
  openGraph: { title: SITE_NAME, description: SITE_TAGLINE },
};

export const viewport: Viewport = { themeColor: "#23392f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cabin.variable} ${nunito.variable} ${kalam.variable} ${mono.variable} ${vazir.variable} antialiased`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-paper focus:px-3 focus:py-2">
          Skip to the board
        </a>
        <Providers>
          <AppFrame>{children}</AppFrame>
        </Providers>
      </body>
    </html>
  );
}
