import { Paperclip } from "lucide-react";
import { Act, Scene } from "@/components/front-page/film";
import { FIX } from "@/components/front-page/words";
import { Seal } from "@/components/home/braid";

// The pain and its answer (2026-12-30). First what people know already: applications go out one by one and nothing
// comes back. Then the one page that goes out instead, with the parts the real one has (app/v/[id]): the work, the
// evidence and who saw it. We don't promise a
// reply, here or anywhere. Every name is an example.
const SENT = [["Robotics internship", "Acme Robotics"], ["Test engineer", "Hartwell Labs"], ["Student researcher", "The Motion Lab"], ["Robotics master’s", "Northwind University"], ["Hardware grant", "Quarry Fund"]] as const;

export function ReplyScene() {
  return (
    <Scene id="reply" labelledby="reply-h" screens={2.6} className="rp">
      <div aria-hidden="true" className="film-fire" data-in={0.46} data-out={1.2} data-rise={0} />
      <Act from={0} to={0.47}>
        <div className="film-in rp-in">
          <div className="film-col">
            <h2 id="reply-h" className="film-h">You applied. Nobody answered.</h2>
            <p className="film-p">Anyone can write “improved robot arm efficiency” now. So the person who really did it sounds like everyone else.</p>
          </div>
          <ul aria-label="Applications with no reply (example)" className="rp-sent">
            {SENT.map(([what, who], i) => (
              <li key={who} data-in={0.02 + i * 0.03} data-out={1.2} data-rise={16}>
                <span><b>{what}</b>{who}</span>
                <span data-in={0.05 + i * 0.035} data-out={1.2} data-rise={0} className="rp-none">No reply</span>
              </li>
            ))}
          </ul>
        </div>
      </Act>
      <Act from={0.485} to={1.2}>
        <div className="film-in rp-in">
          <div className="film-col">
            <h3 className="film-h">{FIX}</h3>
            <p className="film-p">One page with what you did, the evidence, and the person who saw it. Anyone can open it, with no account.</p>
            <p className="rp-eg">Example. Nobody can promise you a reply. This makes your work easy to check.</p>
          </div>
          <figure className="ff-sheet rp-sheet" aria-label="An example of the page you send">
            <p className="ff-sheet-top"><span>The page you send</span><span data-on={0.74} className="ff-stamp"><Seal size={18} />Signed</span></p>
            <p className="ff-sheet-work">Made our robot arm 2.3 seconds faster per part</p>
            <p className="rp-files"><Paperclip aria-hidden="true" />cycle-test-500-runs.csv</p>
            <div className="ff-pen" data-fill="0.6 0.72" style={{ "--ink-w": "10.7rem" } as React.CSSProperties}><span aria-hidden="true">x</span><b className="bw-script" aria-hidden="true">Dana Ruiz</b><i aria-hidden="true" /></div>
            <figcaption><span>Prof. Dana Ruiz</span><span>Robotics professor</span><span>Dec 11, 2026</span></figcaption>
            <p className="rp-to" data-in={0.8} data-out={1.2} data-rise={8}><span>LinkedIn</span><span>Résumé</span><span>Application</span></p>
          </figure>
        </div>
      </Act>
    </Scene>
  );
}
