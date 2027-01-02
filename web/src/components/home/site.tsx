import { ThemeChrome } from "@/components/theme-chrome";
import { BW_FONTS } from "./fonts";
import { Ground } from "@/components/front-page/ground";
import { HomeNav } from "@/components/front-page/nav";
import { HomeFooter } from "@/components/front-page/quiet";
import "./home.css";
import "@/components/front/front.css";
import "@/components/front/room.css";
import "@/components/front/night.css";

// The shell for the marketing pages around the landing page (redesign 2026-12): /pricing, /plus, /ai and /book wear the landing page's bar, type, colours and footer, so the site
// reads as one. `.landing` stays for the sections these pages still share with the old landing
// components; `.bw-site` restyles their headings, buttons and cards in the new manner (home.css).
export function BwSite({ children }: { children: React.ReactNode }) {
  return (
    <div id="site-top" className={`landing bw bw-site ${BW_FONTS} flex min-h-dvh flex-col`}>
      <Ground />
      <HomeNav home={false} />
      <ThemeChrome landing />
      {children}
      <HomeFooter />
    </div>
  );
}
