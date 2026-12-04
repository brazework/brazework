#!/usr/bin/env node
// Review gate (Linear BRA-74): decides whether a pull request has the approvals it needs to merge.
// Run by .github/workflows/review-gate.yml on every pull request change and every review. The rules
// live in .github/review-rules.json; in words, docs/team-playbook.md#roles-and-approvals.
//
//   1. Protected paths (database, auth, pipeline, pricing, shipping rules) need Josh's yes: his
//      approving review, or, on a pull request under his own account, his own authorship (a person's
//      pull request) or the "josh-yes" label added by him (an agent's, since GitHub won't let him
//      approve his own).
//   2. An agent's pull request (label "agent") needs Temper's approval of the exact head commit.
//   3. Anyone who isn't a founder needs Temper's approval too, and until they have
//      graduateAfterMergedPRs merged pull requests, an approving review from a person as well.
//
// Founders' own pull requests on safe paths need nothing here: CI is their gate, as before.
// It reads only. It never approves, merges or changes anything.
import { execFileSync } from "node:child_process";
import { readFileSync, appendFileSync } from "node:fs";

/** Protected files in this change. A rule ending in "/" or with no extension is a prefix. */
export function protectedFiles(files, rules) {
  return files.filter((f) => rules.protected.some((p) => f === p || f.startsWith(p)));
}

/** Latest state per reviewer (a later COMMENTED review doesn't undo an approval, as on GitHub). */
export function latestReviewStates(reviews) {
  const by = new Map();
  for (const r of reviews) {
    if (!r.author) continue;
    if (r.state === "COMMENTED" || r.state === "PENDING") continue;
    by.set(r.author, r.state);
  }
  return by;
}

/** Temper approved this head commit: a review or comment with the marker and the head SHA (7+ chars). */
export function temperApproved(texts, headSha, rules) {
  const sha7 = (headSha || "").slice(0, 7);
  if (!sha7) return false;
  return texts.some((t) => {
    const line = (t || "").split("\n").find((l) => l.includes(rules.temperMarker));
    if (!line) return false;
    const m = line.match(/\b([0-9a-f]{7,40})\b/);
    return !!m && headSha.startsWith(m[1]);
  });
}

/**
 * What this pull request still needs.
 * @param {{ author: string, labels: string[], files: string[], reviews: {author: string, state: string}[],
 *   texts: string[], headSha: string, mergedCount: number, ownerYesBy: string|null }} pr
 * @returns {{ ok: boolean, needs: string[], notes: string[] }}
 */
export function evaluate(pr, rules) {
  const needs = [], notes = [];
  const agent = pr.labels.includes(rules.agentLabel);
  const founder = rules.founders.includes(pr.author);
  const states = latestReviewStates(pr.reviews);
  const approvedBy = [...states].filter(([who, s]) => s === "APPROVED" && who !== pr.author).map(([who]) => who);
  const temper = temperApproved(pr.texts, pr.headSha, rules);

  const prot = protectedFiles(pr.files, rules);
  if (prot.length) {
    const ownerYes =
      approvedBy.includes(rules.owner) ||
      (pr.author === rules.owner && !agent) ||
      (pr.author === rules.owner && pr.ownerYesBy === rules.owner);
    const shown = prot.slice(0, 5).join(", ") + (prot.length > 5 ? ` and ${prot.length - 5} more` : "");
    if (ownerYes) notes.push(`Protected paths (${shown}): Josh said yes.`);
    else needs.push(`Josh's yes: this touches protected paths (${shown}). ${pr.author === rules.owner ? `He adds the "${rules.ownerYesLabel}" label` : "He approves the pull request"}.`);
  }

  if (agent || !founder) {
    if (temper) notes.push(`Temper approved ${pr.headSha.slice(0, 7)}.`);
    else needs.push(`Temper's approval of the head commit ${pr.headSha.slice(0, 7)}: a review whose line reads "${rules.temperMarker} ${pr.headSha.slice(0, 7)}" (a new push needs a new one).`);
  }

  if (!founder) {
    if (pr.mergedCount >= rules.graduateAfterMergedPRs) {
      notes.push(`${pr.author} has ${pr.mergedCount} merged pull requests: Temper's review is enough on safe paths.`);
    } else if (approvedBy.length) {
      notes.push(`Human review: approved by ${approvedBy.join(", ")} (${pr.author} has ${pr.mergedCount} of ${rules.graduateAfterMergedPRs} merged pull requests).`);
    } else {
      needs.push(`A person's approving review: ${pr.author} has ${pr.mergedCount} of ${rules.graduateAfterMergedPRs} merged pull requests, so Temper's review isn't enough yet.`);
    }
  }

  const blocked = [...states].filter(([, s]) => s === "CHANGES_REQUESTED").map(([who]) => who);
  if (blocked.length) needs.push(`Changes requested by ${blocked.join(", ")}: they re-review or dismiss it.`);
  return { ok: needs.length === 0, needs, notes };
}

const gh = (args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const number = process.env.PR_NUMBER;
  const rules = JSON.parse(readFileSync(new URL("../review-rules.json", import.meta.url), "utf8"));
  const pr = JSON.parse(gh(["pr", "view", number, "-R", repo, "--json", "author,labels,files,reviews,comments,headRefOid"]));
  const author = pr.author.login;
  const files = pr.files.map((f) => f.path);
  // `gh pr view --json files` stops at 100 files; the API pages through all of them.
  if (pr.files.length >= 100) files.splice(0, files.length, ...gh(["api", "--paginate", `repos/${repo}/pulls/${number}/files`, "--jq", ".[].filename"]).split("\n"));
  const merged = rules.founders.includes(author) ? 0 : JSON.parse(gh(["pr", "list", "-R", repo, "--author", author, "--state", "merged", "--limit", "200", "--json", "number"])).length;
  const events = JSON.parse(gh(["api", "--paginate", `repos/${repo}/issues/${number}/events`, "--jq", `[.[] | select(.event=="labeled" and .label.name=="${rules.ownerYesLabel}") | .actor.login]`]) || "[]");
  const result = evaluate({
    author,
    labels: pr.labels.map((l) => l.name),
    files,
    reviews: pr.reviews.map((r) => ({ author: r.author?.login, state: r.state })),
    texts: [...pr.reviews.map((r) => r.body), ...pr.comments.map((c) => c.body)],
    headSha: pr.headRefOid,
    mergedCount: merged,
    ownerYesBy: pr.labels.some((l) => l.name === rules.ownerYesLabel) ? events.at(-1) ?? null : null,
  }, rules);

  const out = [`### Review gate: ${result.ok ? "ready to merge" : "waiting"}`, ""];
  for (const n of result.needs) out.push(`- [ ] ${n}`);
  for (const n of result.notes) out.push(`- [x] ${n}`);
  if (!result.needs.length && !result.notes.length) out.push("- [x] A founder's pull request on safe paths: CI is the gate.");
  out.push("", "Rules: docs/team-playbook.md#roles-and-approvals");
  console.log(out.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join("\n") + "\n");
  if (!result.ok) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
