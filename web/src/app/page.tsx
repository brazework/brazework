import { BW_FONTS } from "@/components/home/fonts";
import { Pilot } from "@/components/front-page/pilot";
import { Finale } from "@/components/front-page/finale";
import { Opening } from "@/components/front-page/opening";
import { KindsScene } from "@/components/front-page/kinds-scene";
import { SawScene } from "@/components/front-page/saw-scene";
import { BuilderStory, CompanyStory } from "@/components/front-page/story";
import { HomeNav } from "@/components/front-page/nav";
import { Faq, HomeFooter, People } from "@/components/front-page/quiet";
import { LegacyLinks } from "@/components/landing/legacy-links";
import { Torch } from "@/components/front-page/torch";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";
import { ThemeChrome } from "@/components/theme-chrome";
import { Ground } from "@/components/front-page/ground";
import "@/components/front-page/front-page.css";

// The homepage, as one journey (2026-12-31 night: the whole engine, not only the brief). It opens on the pain and one piece
// of work growing (opening.tsx): built with Torch, signed, asked about, introduced. Then why a signature
// counts (saw-scene.tsx); each door told all the way through, builders
// then companies, where the brief is one chapter (story.tsx); Torch (torch.tsx); any kind of work, on real open projects
// (kinds-scene.tsx); who it's for, the questions, bringing a club or team, and the box to start (finale.tsx).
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
        <SawScene />
        <BuilderStory />
        <CompanyStory />
        <Torch />
        <KindsScene />
        <People />
        <Faq />
        <Pilot />
        <Finale />
      </main>
      <HomeFooter />
    </div>
  );
}
