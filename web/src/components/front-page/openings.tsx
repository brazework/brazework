"use client";
import { ArrowRight, BadgeCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Ember } from "@/components/ember/ember";
import { Fire } from "@/components/front/fire";

// What the work opens up, told through the people who use Brazework (2027-01-01).
// One builder at a time: what they built and who verified it, then the fire writes what it opened up and
// Torch says why it fits. Each opening comes from the work, and they're different kinds on purpose. Everyone here and everything
// that happened to them is an example, and the page says so; no real company is named. Software has no photo, so its result is
// drawn; the board is a photo of real public work, credited.
type Story = { id: string; tab: string; who: string; built: string; proof: string; by: string; says: string; opened: string; why: string; next: string };
const STORIES: readonly Story[] = [
  { id: "platform", tab: "Platform engineer", who: "Marcus Lee", built: "Failover in 12 seconds, down from 4 minutes", proof: "Verified by Dana Ruiz", by: "On call the night it ran for real", says: "A staff role", opened: "Staff platform engineer, at a hospital network", why: "They need systems that stay up when a data center goes down. Yours did, on a real night, and the engineer on call confirmed it.", next: "Both said yes. They talk on Thursday." },
  { id: "hardware", tab: "Hardware engineer", who: "Priya Nair", built: "A motor driver that runs four hours without overheating", proof: "Verified by Ray Okoro", by: "Ran the test bench", says: "A team", opened: "Three people building a walking robot", why: "Their motors keep cutting out from heat. You solved that, and the test log shows all four hours.", next: "Priya joined. First build night is Saturday." },
  { id: "ai", tab: "AI engineer", who: "Sam Ortiz", built: "Reads handwritten lab forms, right 94 times in 100", proof: "Verified by Lena Iyer", by: "Runs the lab, checked 500 of them", says: "$50,000", opened: "A grant to bring it to more labs", why: "It backs tools a lab can use today. Yours already runs in one, and the person who runs it checked the results.", next: "Sam applied with the record attached." },
];

function Shown({ id }: { id: string }) {
  if (id === "hardware") return <Image src="/open/driver-3.jpg" alt="Two green circuit boards wired together on a white bench" fill sizes="(min-width: 60rem) 36rem, 100vw" quality={90} />;
  if (id === "ai") return <div className="uo-dots" role="img" aria-label="94 of 100 forms read right, up from 71">{Array.from({ length: 100 }, (_, i) => <i key={i} data-on={i < 71 ? "was" : i < 94 ? "now" : undefined} style={{ "--i": i } as React.CSSProperties} />)}</div>;
  return <div className="uo-bars" role="img" aria-label="Failover time: 4 minutes before, 12 seconds after"><p><span>Before</span><b>4 min</b></p><i /><p><span>After</span><b>12 sec</b></p><i data-now="" /></div>;
}

export function OpeningsScene() {
  const [at, setAt] = useState(0), s = STORIES[at];
  return (
    <section id="openings" aria-labelledby="openings-h" className="nt uo">
      <header>
        <h2 id="openings-h" className="film-h">See what good work opens up.</h2>
        <div className="ow-pick" role="group" aria-label="Whose work?">{STORIES.map((x, i) => <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{x.tab}</button>)}</div>
      </header>
      <div className="uo-in" aria-live="polite">
        <article key={s.id} className="st-open uo-work">
          <div className="uo-shown"><Shown id={s.id} /></div>
          <p className="uo-who">{s.who} built</p>
          <h3>{s.built}</h3>
          <p className="uo-ok"><BadgeCheck aria-hidden="true" /><span><b>{s.proof}</b>{s.by}</span></p>
        </article>
        <div className="uo-got">
          <p className="uo-who">What it opened up</p>
          <Fire say={s.says} big className="uo-fire" />
          <div key={s.id} className="uo-why">
            <h3>{s.opened}</h3>
            <p><Ember size={26} aria-hidden="true" /><span><b>Torch, on why it fits</b>{s.why}</span></p>
            <p className="uo-next">{s.next}</p>
          </div>
        </div>
      </div>
      <div className="uo-end">
        <Link href="/signup" className="bw-btn">Start your record <ArrowRight className="size-4" aria-hidden="true" /></Link>
        <p>Example people, work and outcomes.{s.id === "hardware" && <> Photo: <a href="https://github.com/open-dynamic-robot-initiative/open_robot_actuator_hardware" target="_blank" rel="noreferrer">Open Dynamic Robot Initiative, BSD 3-Clause</a>.</>}</p>
      </div>
    </section>
  );
}
