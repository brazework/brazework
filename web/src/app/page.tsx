import { BuildScene } from "@/components/home/build-scene";
import { BW_FONTS } from "@/components/home/fonts";
import { Finale, Pilot } from "@/components/home/closing";
import { Hero } from "@/components/home/hero";
import { SceneStack } from "@/components/home/scene-stack";
import { HowScene } from "@/components/home/how-scene";
import { HomeNav } from "@/components/home/nav";
import { Faq, HomeFooter, People } from "@/components/home/quiet";
import { CompareScene, SchoolsScene } from "@/components/home/scenes";
import { WorkScene } from "@/components/home/work-scene";
import { LegacyLinks } from "@/components/landing/legacy-links";
import { Torch } from "@/components/landing/torch";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";
import { ThemeChrome } from "@/components/theme-chrome";
import "@/components/home/home.css";

// The marketing page (redesign 2026-12). Brazework's own line, told as a journey: Build it (the 3D
// build, with its proof), Prove it (the person who saw it approves it by typing their name, and it
// becomes their signature), Own it (everything you build on one record), then Torch on the iPhone,
// who it's for, schools, why it counts, the questions, the pilot, and the box to start again.
// Engineering-led for the first schools, never closed to anyone. Brazework's colours (paper, ink,
// brazed copper) and raised cards, laid out calmly in the manner of a modern fintech site, with the
// scenes stacking as cards as you scroll (components/home/scene-stack.tsx, BRA-83).

export default function Landing() {
  return (
    <div className={`bw ${BW_FONTS} min-h-dvh`}>
      <LegacyLinks />
      <HomeNav home />
      <ThemeChrome landing />
      <main>
        <ProductHuntWelcome place="landing" />
        <Hero />
        <SceneStack>
          <BuildScene />
          <HowScene />
          <WorkScene />
          <Torch />
        </SceneStack>
        <People />
        <SchoolsScene />
        <CompareScene />
        <Faq />
        <Pilot />
        <Finale />
      </main>
      <HomeFooter />
    </div>
  );
}
