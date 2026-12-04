import { Caveat, Hanken_Grotesk } from "next/font/google";

// The marketing site's two faces (redesign 2026-12): Hanken Grotesk for everything, and Caveat, a
// plain pen hand, only where someone signs. Shared by the landing page and the pages around it.
const display = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-bw" });
const script = Caveat({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-sig" });
export const BW_FONTS = `${display.variable} ${script.variable}`;
