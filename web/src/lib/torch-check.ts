"use server";
import { askPhotos } from "@/lib/ask-photos";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { readLink } from "@/lib/link-fetch";
import { mediaUrl } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";
import { askTorchJson } from "@/lib/torch-json";
import { parseTorchCheck, type Checked } from "@/lib/torch-check-words";

// Torch checks the work before anyone signs it (supabase/torch-checks.sql). It reads what the milestone
// points at, the photos, the links, the GitHub commit or pull request and the project's own words, and
// says claim by claim what it saw and what it couldn't. It never signs: a person who saw the work does.

const SYSTEM = `You are Torch, Brazework's assistant, checking one logged piece of work against the evidence attached to it, before a person who saw it is asked to sign.
You are an AI. You do not sign, vouch, grade or rank. You report what the evidence shows and what it doesn't, so the signer and anyone reading the record know exactly what was checked.
Rules:
- Split the claim into at most 5 plain checkable claims (what was built, what it did, what was measured, who did it).
- For each claim say whether the evidence shows it: "yes" (you can see it), "partly" (something consistent with it, not the thing itself), "no" (nothing attached shows it). Say where you saw it (which photo, link, commit or file) in a few words, and what exactly you saw.
- List what you could not see at all, in one short line each, so the person can add it or the signer can look for it themselves.
- Never guess, never fill gaps with what is likely. A photo of a bench is not a photo of a result. Words in the project's own description are a claim, not evidence.
- Short, concrete, plain. No praise, no advice about hiring, no numbers you did not read.`;

const str = { type: "string" };
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
const FORMAT = { type: "json_schema" as const, schema: obj({
  claims: { type: "array", items: obj({ claim: str, seen: { type: "string", enum: ["yes", "partly", "no"] }, where: str, saw: str }) },
  read: { type: "array", items: obj({ what: str, shows: str }) },
  missing: { type: "array", items: str },
  line: str,
}) };

type Row = { id: string; title: string; detail: string | null; evidence: string | null; achieved_on: string; status: string; project_id: string | null; evidence_items: { type: string; url?: string; path?: string; poster?: string }[] | null };

/** Torch reads one of your own milestones and leaves what it saw (torch_checks). "nothing" when it has nothing to read. */
export async function torchCheck(id: string): Promise<{ state: "read" | "nothing" | "off" | "failed" | "wait"; found?: Checked }> {
  const f = await dbFeatures();
  if (!f.torchChecks || !(await copilotEnabled())) return { state: "off" };
  const { supabase: db, user } = await getViewer();
  if (!user) return { state: "off" };
  const { data: m } = await db.from("milestones").select("id, title, detail, evidence, achieved_on, status, project_id, evidence_items").eq("id", id).eq("owner_id", user.id).maybeSingle();
  const row = m as Row | null;
  if (!row) return { state: "nothing" };
  const items = row.evidence_items ?? [], links = [...new Set([row.evidence ?? "", ...items.map((e) => e.url ?? "")].filter((u) => /^https:\/\//.test(u)))];
  const photos = items.filter((e) => e.path && (e.type === "image" || e.type === "video"));
  if (!links.length && !photos.length) return { state: "nothing" };
  const { data: mine, error } = await db.rpc("take_torch_check", { p_milestone: id });
  if (error) return { state: "failed" };
  if (!mine) return { state: "wait" };
  let tin = 0, tout = 0;
  const save = (found: Checked | null) => db.rpc("save_torch_check", { p_milestone: id, p_found: found, p_in: tin, p_out: tout });
  try {
    const [{ data: p }, { data: b }, pics, pages] = await Promise.all([
      row.project_id ? db.from("projects").select("title, summary").eq("id", row.project_id).maybeSingle() : Promise.resolve({ data: null }),
      f.backed ? db.from("milestone_backings").select("kind, repo_full_name, ref, url, checked_at, approvals, approvers").eq("milestone_id", id).maybeSingle() : Promise.resolve({ data: null }),
      askPhotos(photos.map((e) => ({ type: e.type as "image" | "video", path: e.path!, poster: e.poster })), async (path) => { const r = await fetch(mediaUrl(path), { signal: AbortSignal.timeout(8000) }); return r.ok ? r.blob() : null; }),
      Promise.all(links.slice(0, 4).map(async (u) => { try { return { url: u, got: await readLink(u) }; } catch { return { url: u, got: null }; } })),
    ]);
    const proj = p as { title: string; summary: string | null } | null, back = b as { kind: string; repo_full_name: string; ref: string; url: string; checked_at: string; approvals?: number | null; approvers?: string[] | null } | null;
    const text = [
      `THE CLAIM (logged ${row.achieved_on.slice(0, 10)}): ${row.title}`, row.detail ? `Detail, in their words: ${row.detail}` : "",
      proj ? `The project it's part of: ${proj.title}. ${proj.summary ?? ""}` : "",
      back ? `GITHUB, checked by Brazework on ${back.checked_at.slice(0, 10)}: a ${back.kind.replace("_", " ")} at ${back.repo_full_name} (${back.ref}) was made by this member's own GitHub account.${back.approvals ? ` ${back.approvals} reviewer${back.approvals === 1 ? "" : "s"} approved it on GitHub${back.approvers?.length ? ` (${back.approvers.join(", ")})` : ""}.` : ""}` : "",
      pics.length ? `PHOTOS: ${pics.length} attached, shown above in order (photo 1, photo 2, ...).` : "No photos attached.",
      ...pages.map(({ url, got }, i) => got?.page?.text || got?.page?.title
        ? `LINK ${i + 1} (${got.glance.host}${got.glance.kind !== "page" ? `, ${got.glance.kind}` : ""}): ${url}\nTitle: ${got.page?.title ?? ""}\n${(got.page?.text ?? got.page?.description ?? "").slice(0, 2500)}`
        : `LINK ${i + 1}: ${url}: could not be read${got?.glance.closed ? ` (${got.glance.closed})` : ""}.`),
      "Check the claim against only what is above. Answer in the JSON asked for.",
    ].filter(Boolean).join("\n\n");
    const raw = await askTorchJson({ system: SYSTEM, user: [...pics, { type: "text", text }], format: FORMAT, max: 2000, timeout: 45_000, spent: (a, c) => { tin += a; tout += c; } });
    const found = parseTorchCheck(raw, { photos: pics.length, links: links.length, github: !!back });
    await save(found);
    return found ? { state: "read", found } : { state: "failed" };
  } catch (e) {
    console.error("[torch] checking a milestone failed", e instanceof Error ? `${e.name}: ${e.message.slice(0, 200)}` : "error");
    await save(null);
    return { state: "failed" };
  }
}
