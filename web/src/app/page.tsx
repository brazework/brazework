import { BW_FONTS } from "@/components/home/fonts";
import { Pilot } from "@/components/front-page/pilot";
import { Finale } from "@/components/front-page/finale";
import { Opening } from "@/components/front-page/opening";
import { OpeningsScene } from "@/components/front-page/openings";
import { KindsScene } from "@/components/front-page/kinds-scene";
import { SawScene } from "@/components/front-page/saw-scene";
import { BuilderStory, CompanyStory, HiringShort } from "@/components/front-page/story";
import { HomeNav } from "@/components/front-page/nav";
import { Faq, HomeFooter, People } from "@/components/front-page/quiet";
import { LegacyLinks } from "@/components/landing/legacy-links";
import { Torch } from "@/components/front-page/torch";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";
import { ThemeChrome } from "@/components/theme-chrome";
import { Ground } from "@/components/front-page/ground";
import "@/components/front-page/front-page.css";
import "@/components/front/night.css";

// The homepage, as one journey (2027-01-01: building and opportunities lead; a signature and Torch are why they work; hiring
// is one part). It opens on one piece of work growing (opening.tsx); three builders, and what their work opened up
// (openings.tsx); why a signature counts (saw-scene.tsx); a builder's way through (story.tsx); Torch (torch.tsx); any kind of
// work, on real open projects (kinds-scene.tsx); the company's side (story.tsx); who it's for, the questions, bringing a club
// or team, and the box to start (finale.tsx).
// The page always scrolls freely (BRA-118): the scenes follow the scroll and never hold it.

export default function Landing() {
  return (
    <div id="site-top" className={`front bw ${BW_FONTS} flex min-h-dvh flex-col`}>
      <Ground front />
      <LegacyLinks />
      <HomeNav home />
      <ThemeChrome landing />
      <main>
        <ProductHuntWelcome place="landing" />
        <Opening />
        <OpeningsScene />
        <HiringShort />
        <SawScene />
        <BuilderStory />
        <Torch />
        <KindsScene />
        <CompanyStory />
        <People />
        <Faq />
        <Pilot />
        <Finale />
      </main>
      <HomeFooter />
    </div>
  );
}
