import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { Ember } from "@/components/ember/ember";
import { CheckedCard } from "@/components/torch/check/checked-card";
import type { Checked } from "@/lib/torch-check-words";

// Where this goes (Josh, 2026-12-31): the agent pieces, shown rather than said, on real open work from the web, credited
// and linked. Nothing here is signed and nobody here is a member; the card is an example of what Torch writes, marked
// as one. Torch checks evidence and carries signed work; people sign; both sides say yes before anyone is introduced.
const gh = "https://github.com/";
const ROVER = { href: `${gh}nasa-jpl/open-source-rover`, by: "NASA JPL Open Source Rover" };
const DOGGO = { href: `${gh}Nate711/StanfordDoggoProject`, by: "Stanford Student Robotics" };

const EXAMPLE: Checked = {
  claims: [
    { claim: "A steel output gear was made for the rover's drive", seen: "yes", where: "photo 1", saw: "A small steel spur gear with a worn hub, on a cutting mat, next to a caliper." },
    { claim: "It replaced a plastic gear that had stripped", seen: "partly", where: "the repo", saw: "The build log names a stripped plastic gear and a steel replacement; no photo of the old gear." },
    { claim: "The rover drove on it for a full day of testing", seen: "no", where: "", saw: "No run log, video or odometer reading is attached." },
  ],
  read: [],
  missing: ["A photo or short video of the rover driving on the new gear", "The day's run log"],
  line: "The gear is there; the day of driving isn't shown yet. Add one of the two above before you ask someone to sign.",
  counts: { photos: 1, links: 1, github: true },
};

export function AgentsScene() {
  return (
    <section id="agents" aria-labelledby="agents-h" className="ag">
      <div className="ag-head">
        <p className="ag-tag">Where this goes · coming</p>
        <h2 id="agents-h" className="bw-h2">Say what you can do anywhere. Here, someone who saw the work signs it.</h2>
        <p>And Torch, our AI, works for both sides of that signature: it reads the evidence before anyone signs, carries signed work to companies that are looking for it, and asks each side before anyone is introduced. It never signs, ranks or decides.</p>
      </div>
      <div className="ag-grid">
        <article className="ag-panel ag-check">
          <div className="ag-shot">
            <Image src="/open/rover-1.jpg" alt="A small steel gear with a worn hub on a cutting mat" fill sizes="(min-width: 60rem) 30rem, 100vw" />
            <a href={ROVER.href} target="_blank" rel="noreferrer" className="ag-credit">Open project, from the web · {ROVER.by}<ArrowUpRight aria-hidden="true" /></a>
          </div>
          <div className="ag-words">
            <h3>Torch reads the evidence before anyone signs</h3>
            <p>Photos, links, the commit or pull request. It says what it saw, claim by claim, and what nothing shows yet. The person adds the missing piece, then asks someone who saw it to sign.</p>
            <CheckedCard c={EXAMPLE} small className="ag-card" />
            <small>An example of what Torch writes, on an open project. Its makers aren&apos;t members and nothing here is signed.</small>
          </div>
        </article>
        <article className="ag-panel ag-carry">
          <div className="ag-shot">
            <Image src="/open/doggo-0.jpg" alt="A four-legged robot standing in a stone courtyard" fill sizes="(min-width: 60rem) 24rem, 100vw" style={{ objectPosition: "50% 80%" }} />
            <a href={DOGGO.href} target="_blank" rel="noreferrer" className="ag-credit">Open project, from the web · {DOGGO.by}<ArrowUpRight aria-hidden="true" /></a>
          </div>
          <div className="ag-words">
            <h3>Your agent carries your signed work</h3>
            <p>Turn it on and verified companies&apos; agents read your signed results and who signed them. Nobody sees you until you do, and you answer every ask yourself.</p>
          </div>
        </article>
        <article className="ag-panel ag-yes">
          <div className="ag-two" aria-hidden="true"><Ember size={44} mood="happy" /><span /><Ember size={44} mood="happy" /></div>
          <div className="ag-words">
            <h3>Both sides say yes first</h3>
            <p>A company&apos;s agent describes the role and gets back people whose signed work shows it, with the proof behind each, never a score. Torch asks each side on its own. Two yeses open one chat; one opens nothing.</p>
          </div>
        </article>
      </div>
    </section>
  );
}
