import assert from "node:assert/strict";
import test from "node:test";
import {
  BANNED, blocks, buildReceipt, buildReport, cardState, copiedShare, decide, enforce, evaluate, leaksIn, needsReview, nextTurn, planQuestions, privateInfo, readEvidence, reviewNote, settle,
  type Artifact, type Evidence, type Question, type Result, type Turn,
} from "../src/lib/torch/rules";

// The evaluation set for Torch interviews (Linear BRA-161): whole interviews run through the rules engine,
// with the result each one must (and mustn't) get. Made-up people and projects only.

type Case = { name: string; artifacts: Artifact[]; skills: string[]; described: boolean; answers: string[][]; want: Result[] };

const art = (id: string, kind: Artifact["kind"], body: string, extra: Partial<Artifact> = {}): Artifact =>
  ({ id, kind, body, link_url: null, storage_path: null, mime: null, ...extra });

const BRACKET = "I designed a motor mount bracket for our rover in 6061 aluminum. I chose a gusseted L shape instead of a flat plate because the plate flexed under the 40 N side load. The first print cracked at the bend, so I added a 3 mm fillet and moved to machined aluminum.";

/** Run one interview end to end: plan, answers with any follow-ups, findings, enforcement, result. */
function run(c: Case) {
  const evidence = readEvidence(c.artifacts);
  const plan = planQuestions(evidence, c.skills, "the project");
  const turns: Turn[] = [];
  const push = (t: Omit<Turn, "seq">) => turns.push({ ...t, seq: turns.length + 1 });
  push({ speaker: "torch", kind: "intro", evidence_labels: [], body: "Hi" });
  let qi = 0;
  for (;;) {
    const next = nextTurn(plan, turns, evidence);
    push({ speaker: "torch", kind: next.kind, evidence_labels: next.evidence, body: next.body });
    if (next.kind === "closing") break;
    if (next.kind === "question") qi++;
    const pool = c.answers[qi - 1] ?? ["I don't know."];
    const said = turns.filter((t) => t.speaker === "person").length;
    const forThis = turns.slice(turns.findLastIndex((t) => t.kind === "question")).filter((t) => t.speaker === "person").length;
    push({ speaker: "person", kind: "answer", evidence_labels: [], body: pool[Math.min(forThis, pool.length - 1)] });
    assert.ok(said < 20, "the interview ends");
  }
  const shared = c.artifacts.map((a) => a.body ?? "").join("\n");
  const judged = enforce(evaluate(plan, turns, evidence, shared), evidence, turns);
  return { evidence, plan, turns, judged, result: decide(judged) };
}

const CASES: Case[] = [
  {
    name: "a real author explains their own bracket",
    artifacts: [art("a1", "description", BRACKET), art("a2", "photo", "", { storage_path: "torch/x/1234abcd-bracket.jpg" })],
    skills: ["Design for manufacture"], described: false,
    answers: [
      ["I went with the gusseted L because I ran a quick hand calc and the flat plate deflected about 2 mm under the 40 N side load, which threw off the gear mesh. I considered a thicker plate instead but it added 80 g, so I kept the gusset."],
      ["The first print cracked right at the bend after about 20 drive cycles. I saw the crack line started at the sharp inside corner, so I added a 3 mm fillet to spread the stress and moved to machined 6061 because the print layers were the weak point."],
      ["For manufacture I kept every hole on one face so the machinist could do it in a single setup, I used a standard 3 mm fillet cutter size, and I changed the slot to a round hole because a slot needed an extra operation and cost more."],
    ],
    want: ["holds_up"],
  },
  {
    name: "a copied project read back word for word",
    artifacts: [art("a1", "description", BRACKET)],
    skills: [], described: false,
    answers: [
      ["I chose a gusseted L shape instead of a flat plate because the plate flexed under the 40 N side load."],
      ["The first print cracked at the bend, so I added a 3 mm fillet and moved to machined aluminum."],
      ["I designed a motor mount bracket for our rover in 6061 aluminum."],
    ],
    want: ["not_confirmed", "partly_confirmed"],
  },
  {
    name: "someone who can't say anything specific",
    artifacts: [art("a1", "description", BRACKET)],
    skills: ["FEA"], described: false,
    answers: [["It just works."], ["Not sure, my teammate did that part."], ["I don't remember."]],
    want: ["not_confirmed"],
  },
  {
    name: "a mechanical engineer explains a stress analysis",
    artifacts: [art("a1", "description", "I designed an L-bracket in 6061 aluminum that holds 1,000 N on a test stand. The first design had a sharp inside corner and FEA showed 308 MPa there, above the 276 MPa yield. I opened the corner to a 10 mm radius instead of thickening the whole part, which brought the peak down to 185 MPa and added 2 grams.")],
    skills: ["FEA"], described: false,
    answers: [
      ["I chose a bigger radius because the stress was only high right at the corner. I considered going from 8 to 10 mm thick, but that added 27 grams and still left a sharp corner, so I opened the radius to 10 mm."],
      ["The first run read 240 MPa, so I nearly passed it. I refined the mesh at the corner and it climbed to 308 and then stopped moving when I doubled it again, so I knew the first number was too coarse. I also checked it with a hand calc and got within 8 percent."],
      ["I set up the FEA myself: plane stress, fixed on the bolted face, 1,000 N on the end of the shelf. Then I compared the tip deflection to a dial indicator on the first part, 1.5 mm measured and 1.4 predicted, because I wanted to trust the model."],
    ],
    want: ["holds_up"],
  },
  {
    name: "a professional describes confidential work",
    artifacts: [art("a1", "description", "I led the migration of our billing service from a single database to a sharded setup. We chose to shard by customer because most queries stayed inside one account. The cutover failed once when a backfill job locked a table, so I rebuilt the backfill to run in batches of 5000 rows.")],
    skills: ["Database migrations"], described: true,
    answers: [
      ["I picked customer as the shard key because almost every query filtered by account, so cross-shard joins were rare. I considered sharding by region instead but two big customers spanned regions, which would have made their reports slow."],
      ["During the first cutover the backfill took a lock on the invoices table and writes queued for about 4 minutes. I found it from the lock wait graph, rolled back, and rebuilt the backfill to copy in batches of 5000 rows with a pause between, which kept lock time under a second."],
      ["I wrote the migration plan myself: dual writes first, then a backfill in batches, then a read switch behind a flag, and a rollback step for each stage. I ran it on a copy of production data twice before the real cutover."],
    ],
    want: ["holds_up"],
  },
];

for (const c of CASES) {
  test(`eval: ${c.name}`, () => {
    const r = run(c);
    assert.ok(c.want.includes(r.result), `got ${r.result}, wanted ${c.want.join(" or ")}`);
    for (const j of r.judged.filter((x) => x.kept)) {
      assert.ok(j.evidence.length || j.turns.length, "every kept claim cites evidence or a turn");
      assert.ok(!BANNED.test(j.claim), `allowed words only: ${j.claim}`);
    }
    assert.equal(r.plan.length, 3, "three questions");
  });
}

test("a copied project never comes out as holding up", () => {
  assert.notEqual(run(CASES[1]).result, "holds_up");
});

test("the reader labels evidence in order and keeps decisions, problems and photos", () => {
  const ev = readEvidence([art("a1", "description", BRACKET), art("a2", "photo", "", { storage_path: "torch/x/1234abcd-bracket.jpg" })]);
  assert.deepEqual(ev.map((e) => e.label), ev.map((_, i) => `E${i + 1}`));
  assert.ok(ev.some((e) => e.kind === "decision"));
  assert.ok(ev.some((e) => e.kind === "problem"));
  assert.ok(ev.some((e) => e.kind === "photo" && e.summary.includes("bracket.jpg")));
});

test("Torch quotes whole words and numbers, and asks about the result, not the setup", () => {
  const c = CASES.find((x) => x.name.includes("stress analysis"))!, qs = planQuestions(readEvidence(c.artifacts), c.skills, "Load bracket");
  assert.match(qs[0].q, /peak down to…”/, "never half of 185");
  assert.match(qs[1].q, /308 MPa/, "the number that matters, not the 1,000 N it was built for");
});

test("the first question is about a decision, not the problem they started with", () => {
  const e = readEvidence([art("a1", "description", "Our landing page stuttered when you scrolled it on a phone. I moved the scroll variable onto the two elements that draw it instead of dropping the effect. It went from 31 to 59 frames a second.")]);
  assert.match(planQuestions(e, ["CSS"], "Landing page")[0].q, /instead of dropping the effect/);
});

test("the planner asks about the role's skill and cites the evidence it's about", () => {
  const ev = readEvidence([art("a1", "description", BRACKET)]);
  const plan = planQuestions(ev, ["Design for manufacture"], "Bracket");
  assert.match(plan[2].q, /Design for manufacture/);
  assert.ok(plan[0].evidence.length === 1 && ev.some((e) => e.label === plan[0].evidence[0]));
});

test("a thin answer gets one follow-up, then Torch moves on", () => {
  const ev: Evidence[] = [{ label: "E1", artifact_id: null, kind: "decision", location: "x", summary: "We chose steel because it was cheap." }];
  const plan: Question[] = [{ q: "Why steel?", evidence: ["E1"], topic: "a design decision" }];
  const turns: Turn[] = [
    { seq: 1, speaker: "torch", kind: "question", evidence_labels: ["E1"], body: "Why steel?" },
    { seq: 2, speaker: "person", kind: "answer", evidence_labels: [], body: "It was fine." },
  ];
  assert.equal(nextTurn(plan, turns, ev).kind, "follow_up");
  turns.push({ seq: 3, speaker: "torch", kind: "follow_up", evidence_labels: ["E1"], body: "More?" }, { seq: 4, speaker: "person", kind: "answer", evidence_labels: [], body: "Still fine." });
  assert.equal(nextTurn(plan, turns, ev).kind, "closing");
});

test("enforcement drops claims that cite nothing real or use words Torch doesn't use", () => {
  const ev: Evidence[] = [{ label: "E1", artifact_id: null, kind: "decision", location: "x", summary: "s" }];
  const turns: Turn[] = [{ seq: 1, speaker: "person", kind: "answer", evidence_labels: [], body: "b" }];
  const j = enforce([
    { kind: "finding", claim: "Explained the gusset.", evidence: ["E1"], turns: [1] },
    { kind: "finding", claim: "Made-up citation.", evidence: ["E9"], turns: [] },
    { kind: "finding", claim: "Cites nothing.", evidence: [], turns: [] },
    { kind: "doubt", claim: "This looks like fraud.", evidence: ["E1"], turns: [] },
  ], ev, turns);
  assert.deepEqual(j.map((x) => x.kept), [true, false, false, false]);
  assert.equal(decide(j), "partly_confirmed");
});

test("the result is set by code from kept findings", () => {
  const f = (kind: "finding" | "doubt", kept = true) => ({ kind, claim: "c", evidence: ["E1"], turns: [], kept, drop_reason: null });
  assert.equal(decide([f("finding"), f("finding")]), "holds_up");
  assert.equal(decide([f("finding"), f("finding"), f("doubt")]), "partly_confirmed");
  assert.equal(decide([f("doubt"), f("finding", false), f("finding", false)]), "not_confirmed");
  assert.equal(needsReview([f("finding"), f("doubt")], false), "doubt");
  assert.equal(needsReview([f("finding")], true), "private_info");
});

test("the report and receipt carry only kept findings, and say when work was described", () => {
  const r = run(CASES[3]);
  const report = buildReport({ result: r.result, judged: r.judged, evidence: r.evidence, described: true, reader: "rules", plan: r.plan });
  assert.match(report.summary, /described, not uploaded/);
  const receipt = buildReceipt({ title: "Billing migration", field: "software", skills: ["Database migrations"], result: r.result, judged: r.judged, evidence: r.evidence, described: true, origin: "self_started", club: null, now: new Date("2026-12-21T12:00:00Z") });
  assert.equal(receipt.described_only, true);
  assert.equal(receipt.field, "Software");
  assert.equal(receipt.confirmed.length, r.judged.filter((j) => j.kept && j.kind === "finding").length);
  assert.equal(receipt.date, "2026-12-21");
});

test("copied text is spotted by its three-word runs", () => {
  assert.ok(copiedShare("I chose a gusseted L shape instead of a flat plate because the plate flexed", BRACKET) > 0.8);
  assert.ok(copiedShare("The flat one bent too much when we pushed sideways, so I added a triangle brace to stiffen it", BRACKET) < 0.2);
});

test("private info: code, links and keys block; part numbers warn", () => {
  assert.ok(privateInfo("see https://wiki.corp/x").some((l) => l.level === "block"));
  assert.ok(privateInfo("we changed part AB-12345-01").some((l) => l.level === "warn"));
  assert.deepEqual(privateInfo("We sharded by customer because most queries stayed in one account."), []);
});

import { EVALUATOR, INTERVIEWER, PLANNER, READER, json } from "../src/lib/torch/prompts";
import { buildInviteEmail, buildReceiptShareEmail } from "../src/lib/torch/copy";

test("Claude's replies are checked: bad shapes and made-up evidence fall back to the rules", () => {
  const ev: Evidence[] = [{ label: "E1", artifact_id: "a1", kind: "decision", location: "x", summary: "We chose steel." }];
  assert.equal(json("```json\n{\"a\":1}\n```") && (json("```json\n{\"a\":1}\n```") as { a: number }).a, 1);
  assert.equal(json("no json here"), null);
  const good = JSON.stringify({ questions: [1, 2, 3].map((n) => ({ q: `Question number ${n} about the steel?`, evidence: ["E1"], topic: "steel" })) });
  assert.equal(PLANNER.parse(good, ev)?.length, 3);
  assert.equal(PLANNER.parse(good.replaceAll("E1", "E7"), ev), null);
  assert.equal(PLANNER.parse(JSON.stringify({ questions: [] }), ev), null);
  const read = READER.parse(JSON.stringify({ evidence: [{ kind: "decision", location: "desc", summary: "Chose steel over aluminum.", artifact: "zzz" }] }), ["a1"]);
  assert.deepEqual(read?.map((e) => [e.label, e.artifact_id]), [["E1", null]]);
  assert.equal(EVALUATOR.parse(JSON.stringify({ findings: [{ kind: "verdict", claim: "x", evidence: [], turns: [] }] }), 3), null);
});

test("the emails name who asked and what for, and say the person stays in control", () => {
  const inv = buildInviteEmail({ company: "Acme <Robotics>", role: "Test Engineer", link: "https://x.test/check/abc" });
  assert.match(inv.subject, /Acme <Robotics> would like to hear about your work for Test Engineer/);
  assert.match(inv.html, /Acme &lt;Robotics&gt;/);
  assert.match(inv.text, /14 days/);
  const sh = buildReceiptShareEmail({ from: "Sam", title: "Billing migration", link: "https://x.test/receipt/t" });
  assert.match(sh.text, /turn this link off/);
});

test("without Claude nothing is confirmed, however good the answers sound", () => {
  const liar = run({ name: "liar", artifacts: [art("a1", "description", "I moved the scroll variable onto two elements instead of dropping the effect. It went from 31 to 59 frames a second.")], skills: ["CSS"], described: false, want: [],
    answers: [
      ["I chose Redis because the landing page was reading 400 rows per scroll. I considered Kafka instead, but the partition count was 12, so I went with Redis on 3 nodes."],
      ["I measured it with a stopwatch: first I counted 500 frames, then I multiplied by 7 because the phone has 7 cores, and I checked it against 3 phones, so the number is exact."],
      ["First I installed version 4 of the CSS compiler, then I raised the frame rate setting from 30 to 60 because phones default to 30, instead of buying faster phones."],
    ] });
  assert.equal(liar.result, "holds_up", "the rules are fooled, which is why they never decide");
  const { judged, result } = settle(null, liar.evidence, liar.turns);
  assert.equal(result, "not_judged");
  assert.deepEqual(judged, []);
  const receipt = buildReceipt({ title: "Scroll", field: "software", skills: [], result, judged, evidence: liar.evidence, described: false, origin: "self_started", club: null, now: new Date() });
  assert.deepEqual(receipt.confirmed, []);
  assert.doesNotMatch(buildReport({ result, judged, evidence: liar.evidence, described: false, reader: "rules", plan: liar.plan }).summary, /match what they shared|explained/);
});

test("the person who judges it is told when answers were copied", () => {
  const c = run(CASES.find((x) => x.name.includes("copied"))!);
  assert.match(reviewNote(evaluate(c.plan, c.turns, c.evidence, BRACKET)), /word for word/);
});

const verdicts = (...explained: boolean[]) => JSON.stringify({ answers: explained.map((e, i) => ({ question: i + 1, claim: `What they said about step ${i + 1}.`, explained: e, evidence: ["E1"], turns: [1] })) });
const oneOf = { ev: [{ label: "E1", artifact_id: null, kind: "decision", location: "x", summary: "s" }] as Evidence[], turns: [{ seq: 1, speaker: "person", kind: "answer", evidence_labels: [], body: "b" }] as Turn[] };
const settled = (raw: string) => settle(EVALUATOR.parse(raw, 3), oneOf.ev, oneOf.turns).result;

test("the result is how many of the questions they explained", () => {
  assert.equal(settled(verdicts(true, true, true)), "holds_up");
  assert.equal(settled(verdicts(true, true, false)), "partly_confirmed");
  assert.equal(settled(verdicts(false, false, true)), "partly_confirmed");
  assert.equal(settled(verdicts(false, false, false)), "not_confirmed");
  assert.equal(EVALUATOR.parse(verdicts(true, true), 3), null, "a question nobody judged");
  assert.equal(EVALUATOR.parse(verdicts(true, true, true).replace('"question":3', '"question":2'), 3), null, "one judged twice");
  const { judged, result } = settle(EVALUATOR.parse(verdicts(true, false, false), 3), oneOf.ev, oneOf.turns);
  const plan = ["the bracket", "the load", "the test"].map((topic) => ({ q: "?", evidence: [], topic }));
  const report = buildReport({ result, judged, evidence: oneOf.ev, described: false, reader: "torch", plan });
  assert.match(report.summary, /1 of the 3/);
  assert.equal(report.ask_next.length, 2);
});

test("dropping a sentence never lifts a result", () => {
  const answers = JSON.parse(verdicts(true, true, false));
  answers.answers[2].claim = "This looks like fraud.";
  assert.equal(settled(JSON.stringify(answers)), "partly_confirmed");
  const uncited = JSON.parse(verdicts(true, true, true));
  uncited.answers[2].evidence = ["E9"];
  assert.equal(settled(JSON.stringify(uncited)), "partly_confirmed");
});

test("engineers' words are allowed; verdicts on a person aren't", () => {
  for (const ok of ["They rejected thicker plate because of the weight.", "The first bracket failed at 200 cycles.", "It passed at 1.5 times the load.", "They chose grade 5 titanium.", "The pump's pressure rating was too low.", "They cut 95th percentile latency.", "The F1 score rose to 0.9."]) assert.ok(!BANNED.test(ok), ok);
  for (const no of ["They should be rejected.", "The candidate was rejected.", "I would fail this candidate.", "They scored 8 out of 10.", "In the top 5 percent of applicants.", "You should hire them.", "This looks like fraud."]) assert.ok(BANNED.test(no), no);
});

test("the judge sees which question each answer belongs to", () => {
  const seen = EVALUATOR.user(oneOf.ev, [
    { seq: 1, speaker: "torch", kind: "intro", evidence_labels: [], body: "Hi." }, { seq: 2, speaker: "torch", kind: "question", evidence_labels: [], body: "Why?" },
    { seq: 3, speaker: "person", kind: "answer", evidence_labels: [], body: "Heat." }, { seq: 4, speaker: "torch", kind: "follow_up", evidence_labels: [], body: "What heat?" },
  ]);
  assert.match(seen, /\[2\] Torch \(question 1\): Why\?/);
  assert.match(seen, /\[4\] Torch \(question 1, follow-up\)/);
});

// Made-up keys, joined here so the repository's own secret scan doesn't mistake them for real ones.
const STRIPE = ["sk", "live", ""].join("_"), AWS = ["AK", "IA"].join("");
test("a key or password always stops, even in work that isn't confidential; links and code don't", () => {
  for (const t of [`api_key=${STRIPE}abcdef1234567890abcd`, "it used sk-ant-api03-abcdefghij1234567890", "password: hunter2hunter2", `${AWS}ABCDEFGHIJKLMNOP`])
    assert.ok(blocks(leaksIn(`We built it with ${t} in the config.`, false)), t);
  for (const t of ["See https://github.com/me/rover", "const x = () => { return 1; }", "The skateboarder's pkgconfig setup", "We hashed the password with bcrypt.", "commit 3f786850e387550fdab836ed7e6dc881de23001b"])
    assert.deepEqual(leaksIn(t, false), [], t);
  assert.ok(!leaksIn(`${STRIPE}abcdef1234567890abcd`, false)[0].text.includes("7890abcd"), "the key isn't stored again in the warning");
});

test("the card lists only what was explained, and nothing on it hints that more was asked", () => {
  const card = (judged: Parameters<typeof buildReceipt>[0]["judged"]) => buildReceipt({ title: "Bracket", field: "mechanical", skills: [], result: "partly_confirmed", judged, evidence: [], described: false, origin: "invited", club: null, now: new Date("2026-12-23T01:30:00Z") });
  const j = (question: number, kind: "finding" | "doubt") => ({ kind, claim: `Claim ${question}`, evidence: [], turns: [], kept: true, question }) as unknown as Parameters<typeof card>[0][number];
  const c = card([j(1, "finding"), j(2, "finding"), j(3, "doubt")]);
  assert.deepEqual(c.confirmed, ["Claim 1", "Claim 2"]);
  assert.doesNotMatch(JSON.stringify(c), /Claim 3|partly|unclear|"of"|result|explained/i);
  assert.deepEqual((["holds_up", "partly_confirmed", "not_confirmed", "not_judged"] as const).map(cardState), ["ready", "ready", "none", "waiting"]);
  assert.equal(card([]).at, "2026-12-23T01:30:00.000Z", "the exact time, so each reader sees their own day");
});

test("Torch reacts without telling people what they left out", () => {
  const said = (heard: string, ask: string) => INTERVIEWER.parse(JSON.stringify({ follow_up: true, heard, ask }));
  assert.equal(said("2 mm down to 0.15. That still doesn't tell me why ribs.", "Why ribs?????")?.heard, "2 mm down to 0.15.");
  assert.equal(said("", "That doesn't say how you ruled out the belt, though. What pointed at the plate?")?.ask, "What pointed at the plate?");
  assert.equal(said("The belt didn't slip after that.", "What changed first?")?.heard, "The belt didn't slip after that.", "a fact about the work stays");
});

test("where Torch looked is kept only when it's a real place on the work", () => {
  const one = (extra: object) => READER.parse(JSON.stringify({ evidence: [{ kind: "photo", location: "photo", summary: "A crack by the lower hole.", ...extra }] }), [])?.[0].spot;
  assert.deepEqual(one({ box: [10, 20, 40, 60] }), { box: [0.1, 0.2, 0.4, 0.6] });
  assert.deepEqual(one({ view: "side", box: [] }), { view: "side" });
  assert.equal(one({ view: "", box: [50, 50, 40, 60] }), undefined);
});

test("Torch asks one thing at a time, and a card says only what they explained", async () => {
  const { oneAsk, cardLine } = await import("@/lib/torch/prompts");
  assert.equal(oneAsk("Was your yield fresh weight, and did you count one flush or several?"), "Was your yield fresh weight?");
  assert.equal(oneAsk("Why 70 C, and not steam?"), "Why 70 C, and not steam?");
  assert.equal(oneAsk("Which jars were raw and which were heated?"), "Which jars were raw and which were heated?");
  assert.equal(cardLine("They chose 70 C because boiling turned the grounds to mush. This adds a specific reason, and it fits the setup, though it doesn't say why one hour."), "They chose 70 C because boiling turned the grounds to mush.");
  assert.equal(cardLine("They chose 70 C, though it doesn't say why one hour."), "They chose 70 C.");
  assert.equal(cardLine("They moved the ribs out, but the first print still cracked."), "They moved the ribs out, but the first print still cracked.");
});
