import { Liquid } from "@/components/light/liquid";
import { Backdrop } from "@/components/light/backdrop";
import { LINE } from "@/lib/product";
import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { env } from "@/lib/env";
import { BW_FONTS } from "@/components/home/fonts";
import "./globals.css";
import "@/components/light/light.css";
import "@/components/light/liquid.css";
import "@/components/light/phone.css";

// One type across the site and the product (BRA-79): the landing page's Hanken Grotesk for everything,
// Caveat only where someone signs (components/home/fonts.ts), Geist Mono for codes and addresses.
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });


export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "Brazework: build real work, get it verified", template: "%s · Brazework" },
  description:
    `${LINE} Free to start.`,
  applicationName: "Brazework",
  // Installed from Safari's Share menu: full screen; the status bar takes the theme-color (ThemeChrome).
  appleWebApp: { capable: true, title: "Brazework", statusBarStyle: "default" },
  openGraph: {
    title: "Brazework: build real work, get it verified",
    description: LINE,
    type: "website",
  },
};

export const viewport: Viewport = {
  // Draw under the notch and the home indicator; the app pads itself with the safe-area insets.
  viewportFit: "cover",
  // Light until the member picks dark (ThemeChrome repaints it to match the theme in effect).
  themeColor: "#f4f4f2",
};

// Runs before first paint so a saved theme never flashes the other one. Brazework has one theme in
// light and dark (redesign 2026-11); an old colour skin saved on this device is dropped here. Every
// screen starts light (Josh, 2026-11-27), whatever the device is set to, until the member picks a
// theme: Light or Dark (the toggle or Settings), or System in Settings, saved as "system", which
// leaves html[data-theme] off so the device's setting decides (globals.css).
// The homepage is black in either theme (front-page/ground.tsx), so it's dark from its first paint.
const themeScript = `try{var d=document.documentElement,t=localStorage.getItem("forge-theme");if(t!=="system")d.dataset.theme=t==="dark"?"dark":"light";var p=location.pathname;if(p==="/")d.dataset.front="";if(/^\\/(companies|pricing|plus|engineers|ai|book|privacy|terms)?(\\/|$)/.test(p))d.dataset.site="";localStorage.removeItem("forge-skin")}catch(e){document.documentElement.dataset.theme="light"}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${BW_FONTS} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <Backdrop />
        <Liquid />
        {children}
        {/* /_vercel/insights only exists on Vercel; off it (CI, next start) the script 404s and trips the CSP check. */}
        {process.env.VERCEL_ENV && <Analytics />}
      </body>
    </html>
  );
}
