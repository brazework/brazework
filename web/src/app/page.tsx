import { BW_FONTS } from "@/components/home/fonts";
import { Pilot } from "@/components/front-page/pilot";
import { Finale } from "@/components/front-page/finale";
import { Opening } from "@/components/front-page/opening";
import { AgentsScene } from "@/components/front-page/agents-scene";
import { KindsScene } from "@/components/front-page/kinds-scene";
import { ReplyScene } from "@/components/front-page/reply-scene";
import { SawScene } from "@/components/front-page/saw-scene";
import { HomeNav } from "@/components/front-page/nav";
import { Faq, HomeFooter, People } from "@/components/front-page/quiet";
import { LegacyLinks } from "@/components/landing/legacy-links";
import { Torch } from "@/components/front-page/torch";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";
import { ThemeChrome } from "@/components/theme-chrome";
import { Ground } from "@/components/front-page/ground";
import "@/components/front-page/front-page.css";

// The homepage, as one journey (2026-12-31 night: cleaner, with the product itself to touch). It opens on the pain and a
// record that goes through the whole loop with the visitor's own words (opening.tsx): build, sign, ask, send. Then the
// pain and its answer (reply-scene.tsx); why a signature counts (saw-scene.tsx); Torch, the agent that gets it proven
// (torch.tsx); any kind of work, on real open projects (kinds-scene.tsx); where this goes (agents-scene.tsx); who it's
// for, the questions, bringing a club or team, and the last word with the box to start (finale.tsx).
// The page always scrolls freely (BRA-118): the scenes follow the scroll and never hold it.

export default function Landing() {
  return (
    <div id="site-top" className={`front bw ${BW_FONTS} flex min-h-dvh flex-col`}>
      <Ground />
      <LegacyLinks />
      <HomeNav home />
      <ThemeChrome landing />
      <main>
        <ProductHuntWelcome place="landing" />
        <Opening />
        <ReplyScene />
        <SawScene />
        <Torch />
        <KindsScene />
        <AgentsScene />
        <People />
        <Faq />
        <Pilot />
        <Finale />
      </main>
      <HomeFooter />
    </div>
  );
}
