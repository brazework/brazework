"use client";
import { Copy, Eye, Link2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { createShareLink, revokeShareLink } from "../../actions";

export type LinkRow = { id: string; label: string; expires_at: string | null; revoked: boolean; active: boolean; view_count: number; last_viewed_at: string | null; domains: string[] };

const day = (s: string) => new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function ShareLinks({ links }: { links: LinkRow[] }) {
  const [label, setLabel] = useState("");
  const [days, setDays] = useState("30");
  const [made, setMade] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const make = () => start(async () => {
    const r = await createShareLink(label, days === "none" ? null : Number(days));
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok && r.data) { setMade(r.data.url); setLabel(""); }
  });
  const revoke = (id: string) => start(async () => {
    if (!confirm("Revoke this link? Anyone who has it will see nothing.")) return;
    const r = await revokeShareLink(id);
    setMsg({ ok: r.ok, text: r.message });
  });

  return (
    <div className="mt-6 flex flex-col gap-6">
      <section className="panel-raised rounded-xl p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <Field label="Who is it for?" hint="Only you see this name.">
            <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Hiring manager at a robotics startup" maxLength={80} />
          </Field>
          <Field label="Open for">
            <select className={inputCls} value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="none">No end</option>
            </select>
          </Field>
        </div>
        <Button className="mt-4" onClick={make} disabled={pending || !label.trim()}><Link2 className="size-4" /> Make a link</Button>
        {made && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2">
            <code className="min-w-0 flex-1 truncate text-sm">{made}</code>
            <Button variant="outline" size="md" onClick={() => navigator.clipboard.writeText(made)}><Copy className="size-3.5" /> Copy</Button>
          </div>
        )}
        {msg && <p role="status" className={cn("mt-3 text-sm", msg.ok ? "text-muted" : "text-danger")}>{msg.text}</p>}
      </section>

      {links.length > 0 && (
        <section aria-label="Your links" className="flex flex-col gap-2">
          {links.map((l) => (
            <div key={l.id} className={cn("flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3", !l.active && "opacity-60")}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text">{l.label}</p>
                <p className="text-xs text-muted">
                  {l.revoked ? "Revoked" : !l.active ? "Expired" : l.expires_at ? `Open until ${day(l.expires_at)}` : "Open, no end"}
                  {" · "}<Eye className="inline size-3" /> {l.view_count} {l.view_count === 1 ? "view" : "views"}
                  {l.last_viewed_at ? `, last ${day(l.last_viewed_at)}` : ""}
                  {l.domains.length > 0 ? ` · opened by @${l.domains.join(", @")}` : ""}
                </p>
              </div>
              {l.active && <Button variant="ghost" size="md" onClick={() => revoke(l.id)} disabled={pending}>Revoke</Button>}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
