"use client";
import { useWay } from "@/components/auth/way-panel";
import { BadgeCheck, Building2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { SignupSteps } from "@/components/signup-steps";
import { rememberWayIn } from "@/lib/signup-path";
import { startCompany } from "./actions";

const SIZES = ["1–10", "11–50", "51–200", "201–1,000", "1,001–5,000", "5,000+"];
const FIELDS = ["Software", "AI & data", "Cloud & infrastructure", "Aerospace", "Defense", "Robotics", "Automotive", "Energy", "Semiconductors", "Medical devices", "Manufacturing", "Civil & structures", "Research lab"];

// `inline` is the sign-up's third step (app/onboarding): the same form inside the way-in card, under its
// step bar, instead of a card of its own in the app.
export function StartForm({ domain, personal, next, inline = false }: { domain: string; personal: boolean; /** Where a new company starts. */ next: string; inline?: boolean }) {
  useWay({ wake: 0, say: "hiring" }); // the company's own words beside the form, as at sign-up
  const Card = inline ? Bare : Framed;
  const router = useRouter();
  const [name, setName] = useState("");
  const [site, setSite] = useState(domain);
  const [size, setSize] = useState("51–200");
  const [fields, setFields] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  // Not hiring after all: back to their own side.
  const mine = <Button variant="outline" onClick={() => { rememberWayIn("person"); router.push(inline ? "/onboarding" : "/feed"); router.refresh(); }}>Use Brazework for my own work</Button>;

  if (personal) {
    return (
      <Card step="Work email needed">
        <h1 className="text-[1.75rem] leading-tight font-[440] tracking-[-0.03em] text-text">Use your work email</h1>
        <p className="mt-2 text-muted">Companies are verified by their email domain, so we know you work there. You&apos;re signed in with @{domain}, which anyone can have.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <form action="/auth/signout" method="post"><Button type="submit">Sign out and use your work email</Button></form>
          {mine}
        </div>
      </Card>
    );
  }
  const go = () => start(async () => {
    const r = await startCompany(name, site, size, fields);
    if (!r.ok) { setMsg(r.message); return; }
    router.push(next);
  });
  return (
    <Card step="About two minutes">
      <h1 className="text-[1.75rem] leading-tight font-[440] tracking-[-0.03em] text-text">Set up your company</h1>
      <p className="mt-2 text-muted">Then say what you need, and see who has built something like it.</p>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-ok/10 px-3 py-1.5 text-sm text-ok"><BadgeCheck className="size-4" /> Verified automatically through your @{domain} email</p>
      <div className="mt-6 grid gap-4">
        <Field label="Company name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Northwind Aero" autoFocus /></Field>
        <Field label="Website" hint={`Must match your email: ${domain}`}><input className={inputCls} value={site} onChange={(e) => setSite(e.target.value)} /></Field>
        <Field label="Size">
          <select className={inputCls} value={size} onChange={(e) => setSize(e.target.value)}>{SIZES.map((s) => <option key={s}>{s}</option>)}</select>
        </Field>
        <div>
          <p className="text-sm font-medium text-text">What you build</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FIELDS.map((f) => {
              const on = fields.includes(f);
              return <button key={f} type="button" aria-pressed={on} onClick={() => setFields(on ? fields.filter((x) => x !== f) : [...fields, f])}
                className={cn("rounded-full border px-3 py-1.5 text-sm transition", on ? "border-brand/60 bg-brand-soft text-text" : "border-line text-muted hover:text-text")}>{f}</button>;
            })}
          </div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button onClick={go} disabled={pending || name.trim().length < 2}><Building2 className="size-4" /> {pending ? "Setting up…" : "Set up and continue"}</Button>
        {mine}
      </div>
      {msg && <p role="alert" className="mt-3 text-sm text-danger">{msg}</p>}
    </Card>
  );
}

function Bare({ children }: { step: string; children: React.ReactNode }) {
  return <div className="flex flex-col gap-6"><SignupSteps at="company" path="hiring" /><div>{children}</div></div>;
}

function Framed({ step, children }: { step: string; children: React.ReactNode }) {
  return (
    <div className="panel-raised mt-6 rounded-2xl p-7">
      <p className="text-[max(12px,0.8125rem)] font-medium text-brand">{step}</p>
      <div className="mt-3">{children}</div>
    </div>
  );
}
