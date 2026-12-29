import { BuildScene } from "@/components/home/build-scene";
import { BW_FONTS } from "@/components/home/fonts";
import { Finale, Pilot } from "@/components/home/closing";
import { Hero } from "@/components/home/hero";
import { ScrollTrack } from "@/components/home/scene-stack";
import { HowScene } from "@/components/home/how-scene";
import { HomeNav } from "@/components/home/nav";
import { Faq, HomeFooter, People } from "@/components/home/quiet";
import { CompareScene } from "@/components/home/scenes";
import { What } from "@/components/home/what";
import { WorkScene } from "@/components/home/work-scene";
import { WorksWith } from "@/components/home/works-with";
import { LegacyLinks } from "@/components/landing/legacy-links";
import { Torch } from "@/components/landing/torch";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";
import { ThemeChrome } from "@/components/theme-chrome";
import "@/components/home/home.css";

// The marketing page (redesign 2026-12). Brazework's own line, what it is in
// three steps for people and for companies (what.tsx), then the journey: Build it (the 3D
// build, with its proof), Prove it (the person who saw it approves it by typing their name, and it
// becomes their signature), Own it (everything you build on one record), then Torch on the iPhone,
// who it's for, why it counts, the questions, bringing a club or team, and the box to start again.
// Brazework's colours (paper, ink,
// brazed copper) and raised cards, laid out calmly in the manner of a modern fintech site. The page always
// scrolls (BRA-118): scenes play their steps by themselves while on screen and hold once picked.

export default function Landing() {
  return (
    <div id="site-top" className={`bw ${BW_FONTS} flex min-h-dvh flex-col`}>
      <LegacyLinks />
      <HomeNav home />
      <ThemeChrome landing />
      <main>
        <ProductHuntWelcome place="landing" />
        <Hero />
        <What />
        <WorksWith />
        <ScrollTrack><BuildScene /></ScrollTrack>
        <ScrollTrack><HowScene /></ScrollTrack>
        <ScrollTrack><WorkScene /></ScrollTrack>
        <ScrollTrack><Torch /></ScrollTrack>
        <People />
        <ScrollTrack><CompareScene /></ScrollTrack>
        <Faq />
        <Pilot />
        <ScrollTrack><Finale /></ScrollTrack>
      </main>
      <HomeFooter />
    </div>
  );
}
