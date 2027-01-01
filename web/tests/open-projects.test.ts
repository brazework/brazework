import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { OPEN_PROJECTS, openMade } from "@/lib/open-projects";
test("every open project is credited, licensed and has its photos on disk", () => {
  for (const p of OPEN_PROJECTS) {
    assert.ok(p.maker && p.licence.name && /^https:/.test(p.source.href), p.slug);
    for (const f of [...p.photos.map((x) => x.src), ...(p.part ? [p.part.src] : []), ...(p.licence.href.startsWith("/") ? [p.licence.href] : [])]) assert.ok(existsSync(`public${f}`), f);
    if (p.licence.href.startsWith("/")) assert.match(readFileSync(`public${p.licence.href}`, "utf8"), /MIT License|Apache License|BSD 3-Clause|CERN Open Hardware Licen[cs]e/);
    for (const s of p.story) assert.ok(s.photo === undefined || p.photos[s.photo], `${p.slug} ${s.label}`);
    assert.ok(openMade(p).some((g) => g.items.some((i) => i.href === p.source.href)), p.slug);
  }
  assert.equal(new Set(OPEN_PROJECTS.map((p) => p.slug)).size, OPEN_PROJECTS.length);
});
