import type { BuildId } from "@/components/landing/cad/models";
import { pageShots } from "@/lib/film";
import { Act, Film } from "./film";
import { SignSheet } from "./sign-sheet";

// How every page around the homepage opens (2026-12-29): the same forge and the same scroll as the homepage's
// film (home/forge-film.tsx), with the page's own machine and its own story in up to three lines. The first
// screen holds the page's title and what to press; each `beat` after it is one line the scroll arrives at.
// `mode` "make" builds the machine out of the fire; "open" takes a finished one apart, as an interview does; "twins"
// stands two that look the same side by side, and only one has anything in it.
export type Beat = { say: React.ReactNode; more?: string; sheet?: Omit<React.ComponentProps<typeof SignSheet>, "at"> };

export function PageFilm({ build, mode = "make", hid, kicker, title, lead, actions, note, beats = [], callouts, example }: {
  build: BuildId; mode?: "make" | "open" | "twins"; hid: string; kicker?: React.ReactNode; title: React.ReactNode; lead?: React.ReactNode; actions?: React.ReactNode; note?: React.ReactNode;
  beats?: Beat[]; callouts?: Record<string, string>; example?: string;
}) {
  const { shots, phone, ranges, open, screens } = pageShots(mode, beats.length);
  return (
    <>
      <Film id="top" build={build} shots={shots} phone={phone} screens={screens} callouts={callouts} twin={mode === "twins"}>
        <Act from={0} to={open} role="region" aria-labelledby={hid}>
          <div className="film-in"><div className="ff-open">
            {kicker && <p className="pf-kicker">{kicker}</p>}
            <h1 id={hid} className="film-h pf-title">{title}</h1>
            {lead && <p className="film-p">{lead}</p>}
            {actions && <div className="pf-acts">{actions}</div>}
            {note && <p className="pf-note">{note}</p>}
          </div></div>
        </Act>
        {beats.map((b, i) => {
          const [a, z] = ranges[i];
          return (
            <Act key={i} from={a} to={z}>
              <div className={`film-in ${b.sheet ? "ff-prove" : ""}`}>
                <div className="film-col">
                  <p className="film-h pf-beat">{b.say}</p>
                  {b.more && <p className="film-p">{b.more}</p>}
                </div>
                {b.sheet && <SignSheet {...b.sheet} at={[a + (z - a) * 0.3, a + (z - a) * 0.68]} />}
              </div>
            </Act>
          );
        })}
        {example && <p className="ff-eg">{example}</p>}
      </Film>
    </>
  );
}
