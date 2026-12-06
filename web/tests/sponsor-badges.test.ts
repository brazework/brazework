// "Sponsored by [Company]" (lib/sponsor-badges.ts, Linear BRA-108). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sponsorBadges, sponsoredBy } from "@/lib/sponsor-badges";

const fake = (answer: { data: unknown; error: unknown }, calls: unknown[] = []) =>
  ({ rpc: async (name: string, args: unknown) => { calls.push({ name, args }); return answer; } }) as unknown as SupabaseClient;

test("the badge's words", () => {
  assert.equal(sponsoredBy("Acme Robotics"), "Sponsored by Acme Robotics");
});

test("asks once, for unique ids, and sorts clubs from projects", async () => {
  const calls: { name: string; args: { p_projects: string[]; p_clubs: string[] } }[] = [];
  const b = await sponsorBadges(fake({ data: [{ kind: "club", id: "c1", company: "Acme" }, { kind: "project", id: "p1", company: "Beta" }], error: null }, calls), { projects: ["p1", "p1"], clubs: ["c1"] });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "sponsor_badges");
  assert.deepEqual(calls[0].args, { p_projects: ["p1"], p_clubs: ["c1"] });
  assert.equal(b.clubs.get("c1"), "Acme");
  assert.equal(b.projects.get("p1"), "Beta");
});

test("no ids, no call; an error (or the step not run yet) means no badges", async () => {
  const calls: unknown[] = [];
  const none = await sponsorBadges(fake({ data: [], error: null }, calls), {});
  assert.equal(calls.length, 0);
  assert.equal(none.clubs.size + none.projects.size, 0);
  const failed = await sponsorBadges(fake({ data: null, error: { code: "PGRST202", message: "missing" } }), { clubs: ["c1"] });
  assert.equal(failed.clubs.size, 0);
});

test("at most 200 of each", async () => {
  const calls: { args: { p_projects: string[] } }[] = [];
  await sponsorBadges(fake({ data: [], error: null }, calls), { projects: Array.from({ length: 250 }, (_, i) => `p${i}`) });
  assert.equal(calls[0].args.p_projects.length, 200);
});
