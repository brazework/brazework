import { BW_FONTS } from "@/components/home/fonts";
import { Pilot } from "@/components/home/closing";
import { ClosingFilm } from "@/components/home/closing-film";
import { ForgeFilm } from "@/components/home/forge-film";
import { KindsScene } from "@/components/home/kinds-scene";
import { OpportunitiesScene } from "@/components/home/opportunities-scene";
import { ReplyScene } from "@/components/home/reply-scene";
import { SawScene } from "@/components/home/saw-scene";
import { HomeNav } from "@/components/home/nav";
import { Faq, HomeFooter, People } from "@/components/home/quiet";
import { What } from "@/components/home/what";
import { WorksWith } from "@/components/home/works-with";
import { LegacyLinks } from "@/components/landing/legacy-links";
import { Torch } from "@/components/landing/torch";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";
import { ThemeChrome } from "@/components/theme-chrome";
import "@/components/home/home.css";

// The homepage, as one journey (2026-12-29). It opens on the pain (applying and hearing
// nothing) and a film the scroll plays (forge-film.tsx): pieces in the
// fire become a machine (Build it), someone who saw it signs (Prove it), and it turns to light that answers for
// you (Own it). Then the pain and its answer: applications nobody answered, and the one page to send (reply-scene.tsx); what Brazework is, to try with your own work (what.tsx); any kind of work (kinds-scene.tsx) from
// any tool; Torch, the agent that gets it proven (landing/torch.tsx) and the opportunity it answers (opportunities-scene.tsx); who saw it
// (saw-scene.tsx); who it's for, the questions, bringing a club or team, and the box to start: the
// first film's other half, which ends on the finished machine (closing-film.tsx).
// The page always scrolls freely (BRA-118): the scenes follow the scroll and never hold it. The words follow
// docs/product.md.

export default function Landing() {
  return (
    <div id="site-top" className={`bw ${BW_FONTS} flex min-h-dvh flex-col`}>
      <LegacyLinks />
      <HomeNav home />
      <ThemeChrome landing />
      <main>
        <ProductHuntWelcome place="landing" />
        <ForgeFilm />
        <ReplyScene />
        <What />
        <KindsScene />
        <WorksWith />
        <Torch />
        <OpportunitiesScene />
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
