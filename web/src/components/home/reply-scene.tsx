import { Paperclip } from "lucide-react";
import { Act, Scene } from "@/components/film/film";
import { FIX } from "@/lib/product";
import { Seal } from "./braid";

// The pain and its answer (2026-12-30). First what people know already: applications go out one by one and nothing
// comes back. Then the one page that goes out instead, with the parts the real one has (app/v/[id]): the work, the
// evidence, who saw it, and a button that lets a team answer with no account (intro-answer.tsx). We don't promise a
// reply, here or anywhere. Every name is an example.
const SENT = [["Robotics internship", "Acme Robotics"], ["Test engineer", "Hartwell Labs"], ["Student researcher", "The Motion Lab"], ["Robotics master’s", "Northwind University"], ["Hardware grant", "Quarry Fund"]] as const;

export function ReplyScene() {
  return (
    <Scene id="reply" labelledby="reply-h" screens={3.8} className="rp">
      <div aria-hidden="true" className="film-fire" data-in={0.5} data-out={1.2} data-rise={0} />
      <Act from={0} to={0.42}>
        <div className="film-in rp-in">
          <div className="film-col">
            <h2 id="reply-h" className="film-h">You applied. Nobody answered.</h2>
            <p className="film-p">Anyone can write “improved robot arm efficiency” now. So the person who really did it sounds like everyone else.</p>
          </div>
          <ul aria-label="Applications with no reply (example)" className="rp-sent">
            {SENT.map(([what, who], i) => (
              <li key={who} data-in={0.03 + i * 0.045} data-out={1.2} data-rise={16}>
                <span><b>{what}</b>{who}</span>
                <span data-in={0.08 + i * 0.05} data-out={1.2} data-rise={0} className="rp-none">No reply</span>
              </li>
            ))}
          </ul>
        </div>
      </Act>
      <Act from={0.47} to={1.2}>
        <div className="film-in rp-in">
          <div className="film-col">
            <h3 className="film-h">{FIX}</h3>
            <p className="film-p">One page with what you did, the evidence, and the person who saw it. They can answer right there, with no account.</p>
            <p className="rp-eg">Example. Nobody can promise you a reply. This makes your work easy to check and easy to answer.</p>
          </div>
          <figure className="ff-sheet rp-sheet" aria-label="An example of the page you send">
            <p className="ff-sheet-top"><span>Sent to Acme Robotics</span><span data-on={0.76} className="ff-stamp"><Seal size={18} />Signed</span></p>
            <p className="ff-sheet-work">Made our robot arm 2.3 seconds faster per part</p>
            <p className="rp-files"><Paperclip aria-hidden="true" />cycle-test-500-runs.csv</p>
            <div className="ff-pen" data-fill="0.62 0.755" style={{ "--ink-w": "10.7rem" } as React.CSSProperties}><span aria-hidden="true">x</span><b className="bw-script" aria-hidden="true">Dana Ruiz</b><i aria-hidden="true" /></div>
            <figcaption><span>Prof. Dana Ruiz</span><span>Robotics professor</span><span>Dec 11, 2026</span></figcaption>
            <div className="rp-talk">
              <p>Want to talk to Maya?</p>
              <span data-on={0.85} className="rp-yes">Yes, let’s talk</span>
            </div>
          </figure>
        </div>
      </Act>
    </Scene>
  );
}
