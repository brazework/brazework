"use client";
import { Check, Send } from "lucide-react";
import { useState } from "react";
import { Ember } from "@/components/ember/ember";
import { Scene, Typed } from "@/components/film/film";
import { signupGoals, type GoalKind } from "@/lib/goals";
import { Seal } from "./braid";

// What a record is for: an opportunity, and the signed work that answers it. The six are the ones sign-up asks
// about (lib/goals.ts), and Torch plans for each of them in the app (lib/career.ts), so a visitor can pick theirs.
// The scroll joins each thing they ask for to the result that shows it, with a bead of braze; the one nothing
// shows yet stays open and says so. Then Torch's note writes itself, and it goes only when the member sends it.
// Every name here is an example.
type Eg = { what: string; who: string; asks: [string, string, string]; note: string; then: string };
const WORK = ["Made our robot arm 2.3 seconds faster per part", "Ran 500 cycles to prove the arm held its accuracy"];
const EG: Record<GoalKind, Eg> = {
  internship: { what: "Robotics internship", who: "Acme Robotics asks for", asks: ["Make a robot cell faster", "Plan and run your own tests", "Work with a machine shop"],
    note: "Two of the three things you ask for are already signed by the person who saw them. I’d love to show you the arm.", then: "Acme Robotics wants to talk" },
  job: { what: "Robotics test engineer", who: "Hartwell Labs asks for", asks: ["Improve a working machine", "Test it until you trust it", "Lead a small team"],
    note: "I made a robot arm faster, then tested it 500 times. The person who saw both signed them. Can I show you?", then: "Hartwell Labs wants to talk" },
  research: { what: "Student researcher", who: "The Motion Lab asks for", asks: ["Results you measured", "Tests someone can repeat", "Work with sensors"],
    note: "My professor watched me run 500 cycles and signed the result. I’d like to do that kind of work in your lab.", then: "The Motion Lab wants to talk" },
  grad: { what: "Robotics master’s", who: "Northwind University asks for", asks: ["Work with a measured result", "Careful testing", "Something published"],
    note: "Two results from the work I want to continue are signed by my professor. Could I talk to someone in the program?", then: "Northwind University wants to talk" },
  competition: { what: "Robot arm challenge", who: "The judges ask for", asks: ["A machine that got better", "Proof it works every time", "A parts list and a budget"],
    note: "Our arm is 2.3 seconds faster and held its accuracy for 500 cycles. Both are signed by the person who saw them.", then: "The judges want to see it" },
  funding: { what: "Student hardware grant", who: "Quarry Fund asks for", asks: ["A result you can measure", "Proof it keeps working", "A first customer"],
    note: "The arm works, it’s faster, and someone who saw it signed both results. Here’s what I’d build with the grant.", then: "Quarry Fund wants to talk" },
};

export function OpportunitiesScene() {
  const [goal, setGoal] = useState<GoalKind>("internship");
  const eg = EG[goal];
  return (
    <Scene id="opportunities" labelledby="opportunities-h" screens={3.6} className="os">
      <div className="os-in">
        <div className="os-head">
          <h2 id="opportunities-h" className="bw-h2">Pick an opportunity. Your work answers it.</h2>
          <p>Torch finds out what they ask for and puts it next to the signed work that shows it.</p>
        </div>
        <div role="group" aria-label="Pick an opportunity (example)" className="os-goals no-scrollbar">
          {signupGoals().map((g) => <button key={g.kind} type="button" aria-pressed={g.kind === goal} onClick={() => setGoal(g.kind)}>{g.label}</button>)}
        </div>
        <div className="os-board">
          <p aria-live="polite" className="os-co"><strong key={goal} className="os-swap">{eg.what}</strong>{eg.who}</p>
          <p className="os-you" aria-hidden="true">Your signed work</p>
          <ol>
            {eg.asks.map((ask, i) => {
              const a = 0.08 + i * 0.15, work = WORK[i];
              return (
                <li key={i} data-open={!work || undefined}>
                  <p className="os-need"><span key={goal} className="os-swap">{ask}</span></p>
                  <span aria-hidden="true" className="os-weld" data-fill={`${a} ${a + 0.11}`}><i /></span>
                  <div className="os-work" data-in={a + 0.09} data-out={1} data-rise={14}>
                    {work && <p>{work}</p>}
                    <p className="os-by">{work && <Seal size={17} />}{work ? "Signed by Prof. Dana Ruiz" : "Nothing signed shows this yet, so Torch tells you what to get signed next."}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="os-note" data-in={0.55} data-out={1} data-rise={26}>
          <Ember size={34} />
          <div className="min-w-0">
            <p className="os-say"><Typed words={eg.note} from={0.6} to={0.8} /></p>
            <div className="os-end">
              <span className="os-send" data-on={0.85}><Send className="size-4" aria-hidden="true" /><b>You press send</b></span>
              <span className="os-talk" data-in={0.9} data-out={1} data-rise={10}><Check className="size-4" aria-hidden="true" />{eg.then}</span>
            </div>
          </div>
        </div>
        <p className="os-eg">Examples. Nothing is sent until you send it.</p>
      </div>
    </Scene>
  );
}
