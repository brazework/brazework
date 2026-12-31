import { BW_FONTS } from "@/components/home/fonts";
import { Pilot } from "@/components/front-page/pilot";
import { ClosingFilm } from "@/components/front-page/closing-film";
import { ForgeFilm } from "@/components/front-page/forge-film";
import { AgentsScene } from "@/components/front-page/agents-scene";
import { KindsScene } from "@/components/front-page/kinds-scene";
import { ReplyScene } from "@/components/front-page/reply-scene";
import { SawScene } from "@/components/front-page/saw-scene";
import { HomeNav } from "@/components/front-page/nav";
import { Faq, HomeFooter, People } from "@/components/front-page/quiet";
import { What } from "@/components/front-page/what";
import { WorksWith } from "@/components/home/works-with";
import { LegacyLinks } from "@/components/landing/legacy-links";
import { Torch } from "@/components/front-page/torch";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";
import { ThemeChrome } from "@/components/theme-chrome";
import { Ground } from "@/components/front-page/ground";
import "@/components/front-page/front-page.css";

// The homepage, as one journey (2026-12-29). It opens on the pain (applying and hearing
// nothing) and a film the scroll plays (forge-film.tsx): pieces in the
// fire become a machine (Build it), someone who saw it signs (Prove it), and it turns to light that carries
// a link (Own it). Then the pain and its answer: applications nobody answered, and the one page to send (reply-scene.tsx); what Brazework is, to try with your own work (what.tsx); any kind of work (kinds-scene.tsx) from
// any tool; Torch, the agent that gets it proven (landing/torch.tsx); who saw it
// (saw-scene.tsx); who it's for, the questions, bringing a club or team, and the box to start: the
// first film's other half, which ends on the finished machine (closing-film.tsx).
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
        <ForgeFilm />
        <ReplyScene />
        <What />
        <KindsScene />
        <AgentsScene />
        <WorksWith />
        <Torch />
        <SawScene />
        <People />
        <Faq />
        <Pilot />
        <ClosingFilm />
      </main>
      <HomeFooter />
    </div>
  );
}
