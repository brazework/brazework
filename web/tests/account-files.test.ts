// Deleting an account removes every file the member uploaded (lib/account-files.ts, BRA-42): their media
// folder, every file in a project they own (teammates' too), what they added to others' projects, and
// their post attachments; nobody else's. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { REMOVE_BATCH, countFiles, gatherAccountFiles, removeAccountFiles } from "../src/lib/account-files";

type Row = Record<string, unknown>;
const ME = "11111111-1111-1111-1111-111111111111", TEAMMATE = "22222222-2222-2222-2222-222222222222";

// A stand-in for supabase-js: tables filtered by eq / in / not-null, Storage list and remove.
function fakeDb(tables: Record<string, Row[]>, media: Record<string, string[]>, opts: { failTable?: string; failRemove?: string } = {}) {
  const removed: Record<string, string[][]> = {};
  const query = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let cols: string[] = [];
    const q = {
      select(c: string) { cols = c.split(","); return q; },
      eq(c: string, v: unknown) { filters.push((r) => r[c] === v); return q; },
      in(c: string, vs: unknown[]) { filters.push((r) => vs.includes(r[c])); return q; },
      not(c: string, op: string, v: unknown) { assert.equal(op, "is"); assert.equal(v, null); filters.push((r) => r[c] != null); return q; },
      then(ok: (v: unknown) => void) {
        if (opts.failTable === table) return ok({ data: null, error: { message: `${table} failed` } });
        const rows = (tables[table] ?? []).filter((r) => filters.every((f) => f(r))).map((r) => Object.fromEntries(cols.map((k) => [k, r[k]])));
        ok({ data: rows, error: null });
      },
    };
    return q;
  };
  const db = {
    from: query,
    storage: {
      from: (bucket: string) => ({
        async list(folder: string, { limit, offset }: { limit: number; offset: number }) {
          return { data: (media[folder] ?? []).slice(offset, offset + limit).map((name) => ({ name })), error: null };
        },
        async remove(paths: string[]) {
          if (opts.failRemove === bucket) return { data: null, error: { message: "nope" } };
          (removed[bucket] ??= []).push(paths);
          return { data: paths.map((name) => ({ name })), error: null };
        },
      }),
    },
  };
  return { db: db as unknown as SupabaseClient, removed };
}

const world = () => ({
  projects: [
    { id: "mine", owner_id: ME },
    { id: "theirs", owner_id: TEAMMATE },
  ],
  project_files: [
    { project_id: "mine", added_by: ME, path: "mine/aaaaaaaa.pdf" },
    { project_id: "mine", added_by: TEAMMATE, path: "mine/bbbbbbbb.stl" }, // a teammate's upload in my project
    { project_id: "mine", added_by: ME, path: null }, // a link
    { project_id: "theirs", added_by: ME, path: "theirs/cccccccc.step" }, // mine, in their project
    { project_id: "theirs", added_by: TEAMMATE, path: "theirs/dddddddd.pdf" }, // theirs: stays
  ],
  post_files: [
    { post_id: "p1", added_by: ME, path: "p1/eeeeeeee.pdf" },
    { post_id: "p2", added_by: TEAMMATE, path: "p2/ffffffff.pdf" },
  ],
});

test("gathers the member's files in every bucket, and nobody else's", async () => {
  const { db } = fakeDb(world(), { [ME]: ["avatar.jpg", "clip.mp4"], [TEAMMATE]: ["them.jpg"] });
  const { files, problems } = await gatherAccountFiles(db, ME);
  assert.deepEqual(problems, []);
  assert.deepEqual(files.media, [`${ME}/avatar.jpg`, `${ME}/clip.mp4`]);
  assert.deepEqual([...files["project-files"]].sort(), ["mine/aaaaaaaa.pdf", "mine/bbbbbbbb.stl", "theirs/cccccccc.step"]);
  assert.deepEqual(files["post-files"], ["p1/eeeeeeee.pdf"]);
  assert.equal(countFiles(files), 6);
});

test("a member with no uploads gathers nothing", async () => {
  const { db } = fakeDb({ projects: [], project_files: [], post_files: [] }, {});
  const { files } = await gatherAccountFiles(db, ME);
  assert.equal(countFiles(files), 0);
});

test("pages through a media folder longer than one listing", async () => {
  const many = Array.from({ length: 2500 }, (_, i) => `f${i}.jpg`);
  const { db } = fakeDb({ projects: [], project_files: [], post_files: [] }, { [ME]: many });
  const { files } = await gatherAccountFiles(db, ME);
  assert.equal(files.media.length, 2500);
});

test("a table it can't read is reported, and the rest is still gathered", async () => {
  const { db } = fakeDb(world(), { [ME]: ["avatar.jpg"] }, { failTable: "post_files" });
  const { files, problems } = await gatherAccountFiles(db, ME);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /post files/);
  assert.equal(files["project-files"].length, 3);
  assert.equal(files.media.length, 1);
});

test("removes in batches Storage accepts, bucket by bucket", async () => {
  const { db, removed } = fakeDb({}, {});
  const big = Array.from({ length: REMOVE_BATCH + 5 }, (_, i) => `mine/${String(i).padStart(8, "0")}.pdf`);
  const failed = await removeAccountFiles(db, { media: [`${ME}/a.jpg`], "project-files": big, "post-files": [] });
  assert.deepEqual(failed, []);
  assert.deepEqual(removed.media, [[`${ME}/a.jpg`]]);
  assert.deepEqual(removed["project-files"].map((b) => b.length), [REMOVE_BATCH, 5]);
  assert.equal(removed["post-files"], undefined, "no call for an empty bucket");
});

test("a bucket that refuses is reported, and the others are still removed", async () => {
  const { db, removed } = fakeDb({}, {}, { failRemove: "post-files" });
  const failed = await removeAccountFiles(db, { media: [`${ME}/a.jpg`], "project-files": ["mine/aaaaaaaa.pdf"], "post-files": ["p1/eeeeeeee.pdf"] });
  assert.equal(failed.length, 1);
  assert.match(failed[0], /^post-files \(1 files\)/);
  assert.deepEqual(removed["project-files"], [["mine/aaaaaaaa.pdf"]]);
});
