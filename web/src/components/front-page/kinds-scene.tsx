import { ArrowUpRight } from "lucide-react";
import Image from "next/image";

// Any work someone saw (2026-12-31): real photos of real open projects, the way the app shows work, in place of made-up signed
// sheets. Each one is credited and linked, and the page says their makers aren't members. Licences: public/open/licenses.
const gh = "https://github.com/";
const WORK = [
  { src: "sls-0", title: "Four rocket engines, fired at once", by: "NASA Stennis Space Center", href: "https://www.nasa.gov/news-release/nasa-mega-moon-rocket-passes-key-test-readies-for-launch/", at: "62% 30%" },
  { src: "driver-0", title: "A motor driver that weighs 13 grams", by: "Open Dynamic Robot Initiative", href: `${gh}open-dynamic-robot-initiative/open_robot_actuator_hardware`, at: "50% 30%" },
  { src: "doggo-0", title: "A four-legged robot that jumps", by: "Stanford Student Robotics", href: `${gh}Nate711/StanfordDoggoProject`, at: "50% 80%" },
  { src: "x57-0", title: "An airplane battery, overheated on purpose", by: "NASA X-57 Maxwell", href: "https://www.nasa.gov/image-article/nasa-successfully-tests-x-57-battery-system/", at: "50% 60%" },
  { src: "rover-0", title: "A six-wheel rover you can build", by: "NASA JPL Open Source Rover", href: `${gh}nasa-jpl/open-source-rover`, at: "50% 50%" },
] as const;

export function KindsScene() {
  return (
    <section id="kinds" aria-labelledby="kinds-h" className="kw">
      <div className="kw-head">
        <h2 id="kinds-h" className="bw-h2">Whatever you build.</h2>
        <p>Class projects, capstones, research, repairs, code. If someone saw you do it, it counts.</p>
      </div>
      <ul className="kw-wall">
        {WORK.map((w) => (
          <li key={w.src}>
            <a href={w.href} target="_blank" rel="noreferrer">
              <Image src={`/open/${w.src}.jpg`} alt="" fill sizes="(min-width: 900px) 40rem, (min-width: 600px) 50vw, 100vw" style={{ objectPosition: w.at }} />
              <span className="kw-say"><b>{w.title}</b><small>{w.by}<ArrowUpRight aria-hidden="true" /></small></span>
            </a>
          </li>
        ))}
      </ul>
      <p className="kw-eg">Real open projects from the web, credited to the people who made them. They aren’t Brazework members.</p>
    </section>
  );
}
