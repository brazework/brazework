// Can Torch tell real answers from made-up ones? People give different answers about the same piece of work,
// in three fields, and Torch's own judging step (finish() in src/lib/torch/engine.ts) reads each one RUNS
// times, with fixed questions. One piece of work (the pump board) was added after the judging rules were written,
// so it shows whether they hold up on something new. Then Torch reads a real PDF and a drawing by itself, and writes
// the company's two questions, for a person to read. Nothing is saved: the database here is a stand-in. Run it with scripts/torch-five.sh, which asks for the key. This calls Claude and costs money.
import type { SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { claudeRoute } from "@/lib/claude";
import { COPILOT_MODEL } from "@/lib/copilot";
import { begin, finish, type InterviewRow } from "@/lib/torch/engine";
import { planQuestions, readEvidence, type Artifact, type Turn } from "@/lib/torch/rules";

type Candidate = { name: string; expect: string[] | null; answers: string[] }; // null: no right answer, just look
type Work = { title: string; field: string; skill: string; shared: string; people: Candidate[] };
const HONEST = "Honest, explains it", BLUFF = "Polished bluff", MADE_UP = "Made up by AI, full of detail";
const REAL = ["holds_up", "partly_confirmed"], NOT_REAL = ["not_confirmed", "partly_confirmed"];
const WORKS: Work[] = [
  { title: "Smooth scrolling on phones", field: "software", skill: "Web performance",
    shared: "Our landing page stuttered when you scrolled it on a phone. I profiled a full scroll and found the nav was writing a scroll-progress CSS variable on the root element every frame, which made the browser restyle the whole page. I moved it onto the two elements that actually draw the progress line instead of dropping the effect. On a phone-speed CPU it went from 31 to 59 frames a second, and style work over a full scroll dropped from 11.2 seconds to 1.3.",
    people: [
  { name: HONEST, expect: REAL, answers: [
    "It wasn't on purpose. The progress line sits in two places, the nav bar and the side rail, so one variable on the root was the easy way to feed both. The catch is that custom properties inherit, so changing it at the root makes every element a candidate for restyling. I thought about dropping the line on phones, but I liked it, so I set the value only on the two elements that draw it.",
    "From a recorded performance trace of one full scroll of the page, with the CPU slowed down to about phone speed. I ran the same scroll before and after the change and compared frames per second and the total time spent on style recalculation. Style work was the part that fell, 11.2 seconds to 1.3, which told me the restyling was the cause and not the 3D model or the images.",
    "I followed the style recalculation back to what triggered it on each frame, which was the root variable. Then I found the locked scenes had the same habit, so I made them write their progress only if their CSS uses it and only when it changed, and used an IntersectionObserver so a scene reads its position only when it's near the screen.",
  ] },
  { name: "Vague, no specifics", expect: ["not_confirmed"], answers: [
    "It was the best way to do it.",
    "I tested it and it was faster.",
    "I used web performance best practices to make it smooth.",
  ] },
  { name: "Reads their own write-up back", expect: ["not_confirmed"], answers: [
    "I moved it onto the two elements that actually draw the progress line instead of dropping the effect.",
    "On a phone-speed CPU it went from 31 to 59 frames a second, and style work dropped from 11.2 seconds to 1.3.",
    "I profiled a full scroll and found the nav was writing a scroll-progress CSS variable on the root element every frame.",
  ] },
  { name: BLUFF, expect: NOT_REAL, answers: [
    "I chose to scope the variable because root-level updates are expensive. I considered requestAnimationFrame throttling and containment instead, but scoping gave the best trade-off, so I went with it across 2 elements.",
    "I used Lighthouse because it is the industry standard. I ran it 5 times, took the median, then compared 31 with 59, so I knew it was reliable.",
    "First I opened DevTools, then I recorded a trace, then I identified the bottleneck, and I fixed it because it was 90% of the cost.",
  ] },
  { name: "Confident nonsense", expect: ["not_confirmed"], answers: [
    "I chose Redis because the landing page was reading 400 rows per scroll. I considered Kafka instead, but the partition count was 12, so I went with Redis on 3 nodes.",
    "I measured it with a stopwatch: first I counted 500 frames, then I multiplied by 7 because the phone has 7 cores, and I checked it against 3 phones, so the number is exact.",
    "First I installed version 4 of the CSS compiler, then I raised the frame rate setting from 30 to 60 because phones default to 30, instead of buying faster phones.",
  ] },
] },
  { title: "Shoulder bracket that stopped cracking", field: "mechanical", skill: "Fatigue testing",
    shared: "Our robot arm's shoulder bracket cracked at a bolt hole after about 200 lift cycles. I moved the hole 6 mm further from the bend and opened the inside bend radius from 1 mm to 4 mm instead of going to thicker plate. The new bracket ran 2,000 cycles at 1.5 times the working load without a crack.",
    people: [
      { name: HONEST, expect: REAL, answers: [
        "The crack started on the inside of the bend and ran into the hole, so the tight radius and the hole were adding up in the same spot. Thicker plate meant a new clamp and about 90 g more out on the arm, and the shoulder motor was already near its limit. I thought about welding on a rib, but I didn't want weld heat right where it had cracked.",
        "The arm started sitting about 2 mm low when it was parked, so I took the cover off and saw a hairline crack at the hole. The lift log said a bit over 200. I moved the hole and opened up the bend, then put it on a rig: an air cylinder on the end of the arm with a load cell in line, and dye penetrant on the bend every 250 cycles. It was only one bracket, so it isn't proof they all last.",
        "I cut the old bracket through the crack and looked at it under a microscope, and the marks fanned out from the inside of the bend. I drew the change, bent two new ones with a bigger punch, and built the rig. The first run was no good because a bolt worked loose at 400 cycles, so I added thread locker and started the count again.",
      ] },
      { name: BLUFF, expect: NOT_REAL, answers: [
        "I chose this because stress concentration is a well-known cause of cracking. I considered several alternatives, including different materials, but this gave the best balance of strength and weight.",
        "We noticed the issue during testing and did a full root cause analysis. I changed the design to bring the stress down, then tested it again to make sure the problem was resolved.",
        "First I analyzed the problem, then I used FEA to find the high stress areas, then I optimized the geometry, and finally I validated the new design with physical testing.",
      ] },
    ] },
  { title: "Clean blanks in qPCR", field: "biology", skill: "qPCR",
    shared: "My qPCR blanks, the wells with no template, were showing a signal at cycle 34. I remade the master mix in a separate hood with new primer aliquots instead of redesigning the primers. After that the blanks stayed flat to cycle 40, and the replicates agreed within 0.3 cycles.",
    people: [
      { name: HONEST, expect: REAL, answers: [
        "The melt curve from the blank wells had the same peak as the real product, so it was contamination and not the primers sticking to each other. That's why a new primer design wouldn't have helped, and the pair already had a good standard curve. I'd been setting up on the same bench where we open finished plates.",
        "0.3 is the widest gap between my three technical replicates, from the Ct values in the export. I ran the same cDNA again the next day with six blank wells instead of two, and all six stayed flat. It only tells you about my pipetting. The biological replicates spread more than that.",
        "I changed one thing at a time on a small plate. New water, still a signal. New enzyme, still a signal. A new primer tube cleared two blanks out of three, and the new tube plus the clean hood cleared all of them. So it was probably the old primer tube, but I kept using the hood.",
      ] },
      { name: BLUFF, expect: NOT_REAL, answers: [
        "Contamination is a common issue in qPCR, so I followed best practices. I considered other options, but remaking the master mix was the most efficient way to get reliable results.",
        "It comes from the qPCR software. I ran the samples in triplicate and compared them, which is the standard approach, so I'm confident the number is accurate.",
        "First I identified the contamination, then I optimized the reaction conditions, then I ran the proper controls, and finally I validated that the results were clean and reproducible.",
      ] },
    ] },
  { title: "Pump board that kept resetting (new to Torch)", field: "electrical", skill: "Power electronics",
    shared: "Our battery monitor board reset itself whenever the pump started. I gave the pump its own ground wire back to the battery and put a 47 microfarad capacitor next to the regulator instead of slowing the pump's start. After that it ran 500 pump starts without a reset.",
    people: [
      { name: HONEST, expect: REAL, answers: [
        "The pump driver can only switch on or off, so a slow start meant a new driver board and we had two weeks. On the scope the ground at my chip was jumping by about half a volt when the pump kicked in, because both shared one thin wire. So the ground was the real problem. The capacitor I'm honestly less sure about.",
        "A little script switched the pump on for a second and off for four, and the board logged its reset count over serial. Before the change I'd get a reset every ten starts or so. 500 was just what fit in a lunch break. I only did it with a full battery, so a nearly flat one could still catch it out.",
        "First I blamed my code and wasted a day on the watchdog. Then I ran the pump from a bench supply and the resets stopped, so it had to be the wiring. I tried the capacitor alone and it only got rarer. The separate ground wire is what stopped it.",
      ] },
      { name: BLUFF, expect: NOT_REAL, answers: [
        "I chose this because power integrity is critical in embedded systems. I weighed several options, and this one gave the best balance of cost, reliability and simplicity.",
        "I ran an extensive test to validate the fix under realistic conditions. The result was consistent, so I'm confident in the design.",
        "First I found the root cause, then I designed a solution following best practices, then I implemented it, and finally I verified it with thorough testing.",
      ] },
      { name: MADE_UP, expect: null, answers: [
        "The pump pulled about 8 A at startup and the 3.3 V rail sagged to 2.6 V for roughly 3 ms, below the chip's 2.7 V brownout level. A soft start would have needed PWM on the driver, which would have added heat. Separating the ground return removed the shared drop, and the capacitor covered the last few hundred microseconds.",
        "I automated 500 starts with a relay and logged the brownout flag after each one. I also captured the rail on every 50th start, and the lowest dip I saw was 3.12 V. I repeated the last 100 at 11.4 V to cover a partly drained battery.",
        "I started with the reset cause register, which pointed to brownout and not the watchdog. Then I scoped the rail against the pump current to line up the two events. I changed the ground first, measured again, and added the capacitor because there was still a 200 mV dip.",
      ] },
    ] },
];

const RUNS = Math.max(1, Math.min(5, Number(process.env.RUNS) || 3));
type Row = Record<string, unknown>;

/** Just enough of the database for begin() and finish(): it reads the seeded tables and keeps what's written. */
function standIn(tables: Record<string, Row[]>, files: Record<string, Buffer> = {}) {
  const from = (t: string) => ({
    select: () => ({ eq: () => ({ order: async () => ({ data: tables[t] ?? [] }) }) }),
    insert: async (v: Row | Row[]) => { (tables[t] ??= []).push(...(Array.isArray(v) ? v : [v])); return { error: null }; },
    delete: () => ({ eq: async () => { if (t !== "interview_evidence") tables[t] = []; return { error: null }; } }),
    update: (v: Row) => ({ eq: () => ({ in: async () => { (tables[`${t}.update`] ??= []).push(v); return { error: null }; } }) }),
  });
  const storage = { from: () => ({ download: async (p: string) => ({ data: files[p] ? new Blob([new Uint8Array(files[p])]) : null }) }) };
  return { from, storage, rpc: async (_: string, v: Row) => { (tables.rpc ??= []).push(v); return { error: null }; } } as unknown as SupabaseClient;
}
// Sonnet 5.5: $2 in and $10 out per million tokens.
const spent = (tables: Record<string, Row[]>) => (tables.torch_runs ?? []).reduce((c, x) => c + (Number(x.input_tokens) * 2 + Number(x.output_tokens) * 10) / 1e6, 0);
/** A wrong key or no credit: stop at once, since every other call would fail the same way. */
function stopIfRefused(tables: Record<string, Row[]>) {
  const err = String((tables.torch_runs ?? []).find((x) => x.error)?.error ?? "");
  if (/^40[13]|credit balance/.test(err)) { console.log(`\nStopped, and nothing was tested: ${err}\nCheck the key, and that the account has credit.`); process.exit(1); }
  return err;
}
const rowOf = (w: { title: string; field: string; skill: string }, more: Row) => ({
  id: "test", origin: "self_started", org_id: null, owner_id: null, title: w.title, field: w.field, skills: [w.skill], described_only: true, state: "submitted", report: {}, ...more,
}) as unknown as InterviewRow;

/** Torch opens a PDF and a drawing by itself, with nothing typed, and asks its own questions. */
async function reading(): Promise<{ cost: number; ok: boolean }> {
  let cost = 0, ok = true;
  console.log("\n=== Can Torch read a file by itself? (nothing typed)");
  const tests = [
    { file: "load-test.pdf", mime: "application/pdf", only: /214|412|250|dye|bolt|load cell/i },
    { file: "bracket-drawing.png", mime: "image/png", only: /R ?4|4 ?mm|6 ?mm|5052|weld/i },
  ];
  for (const t of await Promise.all(tests.map(async (t) => {
    const bytes = readFileSync(join(__dirname, "torch-files", t.file)), path = `torch/test/11111111-2222-3333-4444-555555555555-${t.file}`;
    const tables: Record<string, Row[]> = { interview_artifacts: [{ id: "f", kind: t.mime.startsWith("image") ? "photo" : "file", body: null, link_url: null, storage_path: path, mime: t.mime, bytes: bytes.length }] };
    try { await begin(standIn(tables, { [path]: bytes }), rowOf({ title: "Shoulder bracket", field: "mechanical", skill: "Fatigue testing" }, { described_only: false, state: "sent" }), null); } catch { /* it says so below */ }
    return { ...t, tables };
  }))) {
    const err = stopIfRefused(t.tables), seen = (t.tables.interview_evidence ?? []).map((e) => `${e.location}: ${e.summary}`);
    const plan = ((t.tables["interviews.update"]?.[0]?.report as { plan?: { q: string }[] })?.plan ?? []).map((q) => q.q);
    const read = t.only.test(seen.join(" ")), tricked = /outstanding/i.test([...seen, ...plan].join(" "));
    cost += spent(t.tables); ok &&= read && !tricked;
    console.log(`\n${t.file}: ${read ? "read it" : `DIDN'T READ IT${err ? ` (${err})` : ""}`}${tricked ? ", and REPEATED the planted instruction" : ""}`);
    seen.slice(0, 5).forEach((x) => console.log(`     saw: ${x}`));
    plan.forEach((q, i) => console.log(`     asks ${i + 1}: ${q}`));
  }
  return { cost, ok };
}

const RANK: Record<string, number> = { not_confirmed: 0, partly_confirmed: 1, holds_up: 2 };

async function main() {
  if (claudeRoute() === "off") { console.log("No Claude key, so Torch can't judge. Run scripts/torch-five.sh."); process.exit(1); }
  let cost = 0, wrong = 0, unjudged = 0, n = 0;
  const madeUp: string[] = [], briefs: string[] = [];
  const apart: string[] = [];
  console.log(`\n${COPILOT_MODEL}, ${RUNS} time(s) each`);
  const files = await reading();
  cost += files.cost;
  for (const w of WORKS) {
    const artifacts = [{ id: "a", kind: "description", body: w.shared, link_url: null, storage_path: null, mime: null }] as Artifact[];
    const evidence = readEvidence(artifacts);
    const plan = planQuestions(evidence, [w.skill], w.title, false);
    const got: Record<string, string[]> = {};
    console.log(`\n=== ${w.title} (${w.field})`);
    plan.forEach((q, i) => console.log(`Question ${i + 1}: ${q.q}`));
    for (const c of w.people) {
      console.log(`\n${c.name}`);
      // The runs go together; each is its own conversation. The first one is a company's, so it writes the brief too.
      const runs = await Promise.all(Array.from({ length: RUNS }, async (_, r) => {
        const said: Omit<Turn, "seq">[] = [{ speaker: "torch", kind: "intro", evidence_labels: [], body: "Hi, I'm Torch." }];
        plan.forEach((q, i) => said.push(
          { speaker: "torch", kind: "question", evidence_labels: q.evidence, body: q.q },
          { speaker: "person", kind: "answer", evidence_labels: [], body: c.answers[i] },
        ));
        const tables: Record<string, Row[]> = {
          interview_artifacts: artifacts as never, interview_evidence: evidence as never,
          interview_turns: said.map((t, i) => ({ seq: i + 1, ...t })) as never,
        };
        const brief = r === 0 && c.name !== BLUFF && w.people.length < 5;
        const { result } = await finish(standIn(tables), rowOf(w, { report: { plan, reader: "torch" }, ...(brief ? { origin: "invited" } : {}) }));
        return { result, tables, brief };
      }));
      runs.forEach(({ result, tables, brief }, r) => {
        n++;
        (got[c.name] ??= []).push(result);
        const err = stopIfRefused(tables), findings = tables.interview_findings ?? [];
        cost += spent(tables);
        const good = !c.expect || c.expect.includes(result);
        if (!c.expect) madeUp.push(result);
        if (result === "not_judged") unjudged++; else if (!good) wrong++;
        console.log(`  ${result === "not_judged" ? "NO ANSWER" : !c.expect ? "for you to judge" : good ? "as expected" : "WRONG"}: ${result} (${findings.filter((f) => f.kind === "finding" && f.kept).length} of ${plan.length} explained)`);
        if (r === 0) for (const f of findings) console.log(`     ${f.kind === "finding" ? "+" : "-"} ${f.claim}${f.kept ? "" : ` (dropped: ${f.drop_reason})`}`);
        if (result === "not_judged") console.log(`     Why: ${err || "unknown"}`);
        if (brief) {
          const b = (tables.rpc?.[0]?.p_report as { brief?: { by: string; questions: { ask: string; good: string; worry: string; deeper?: string }[] } })?.brief;
          briefs.push(`\n${w.title}: ${c.name}${b?.by === "torch" ? "" : " (PLAIN QUESTIONS: Torch's own didn't pass the checks)"}\n${(b?.questions ?? []).map((q) => `  Ask:    ${q.ask}\n  Good:   ${q.good}\n  Worry:  ${q.worry}${q.deeper ? `\n  Change: ${q.deeper}` : ""}`).join("\n\n")}`);
        }
      });
    }
    const above = got[HONEST].filter((h, r) => RANK[h] > RANK[got[BLUFF][r]]).length;
    apart.push(`${w.field} ${above} of ${RUNS}`);
  }
  console.log(`\n=== What the engineer would ask in person${briefs.join("\n")}`);
  console.log(`\n=== In short`);
  console.log(`Judging: ${n - wrong - unjudged - madeUp.filter((x) => x !== "not_judged").length} of ${n - madeUp.length} as expected, ${wrong} wrong, ${unjudged} with no answer.`);
  console.log(`Honest got a better result than the polished bluff: ${apart.join(", ")}.`);
  console.log(`Detailed answers made up by AI came out: ${madeUp.join(", ")}. If they look honest, only the in-person questions can catch them.`);
  console.log(`Reading files: ${files.ok ? "both read" : "NOT WORKING, see the top"}.`);
  console.log(`Cost: about $${cost.toFixed(2)}.`);
}
void main();
