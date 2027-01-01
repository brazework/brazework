import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/app/page-ui";
import { cn } from "@/lib/forge";
import "@/components/torch/brief.css";
import { fieldLabel } from "@/lib/torch/rules";
import { dbFeatures } from "@/lib/db-features";
import { ListRole, Proofs, type Listing, type Sent } from "./proofs";
import { STATUS, shortDay, torchCompany } from "../company";
import { CloseRoleButton, InviteForm, WithdrawInvite } from "../roles-client";

// One role (Linear BRA-162): invite a candidate, see where each stands, open a report once it's ready.
export const metadata: Metadata = { title: "Role", robots: { index: false, follow: false } };

export default function RolePage({ params }: PageProps<"/employers/roles/[id]">) {
  return <div className="w-full"><Suspense fallback={<Skeleton className="h-96" />}><Role params={params} /></Suspense></div>;
}

type Cand = { id: string; email: string; status: string; created_at: string; submitted_at: string | null; reported_at: string | null; outcome: string | null };
type RoleRow = { id: string; title: string; field: string; skills: string[]; state: string };

async function Role({ params }: { params: PageProps<"/employers/roles/[id]">["params"] }) {
  const { id } = await params;
  const { viewer, company, on, briefs } = await torchCompany();
  if (!viewer.user) redirect("/login");
  if (!company || !on || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data: roles }, { data, error }] = await Promise.all([
    viewer.supabase.rpc("org_roles", { p_org: company.id }),
    viewer.supabase.rpc("role_interviews", { p_role: id }),
  ]);
  const role = ((roles ?? []) as RoleRow[]).find((r) => r.id === id);
  if (!role || error) notFound();
  const rows = (data ?? []) as Cand[];
  const { opportunities: open, matches } = await dbFeatures();
  const [{ data: listing }, { data: sent }] = open ? await Promise.all([viewer.supabase.rpc("role_listing", { p_role: id }), viewer.supabase.rpc("role_proofs_for", { p_role: id })]) : [{ data: null }, { data: null }];
  const proofs = (sent ?? []) as Sent[];
  return (
    <>
      <PageHeader title={role.title} subtitle={`${fieldLabel(role.field)} · Torch asks about: ${role.skills.join(", ")}`} back={{ href: "/employers/roles", label: "Briefs" }}
        actions={role.state === "open" ? <CloseRoleButton id={role.id} /> : <span className="text-sm text-faint">Closed</span>} />
      {listing && role.state === "open" && (!matches || (listing as Listing).listed) && <ListRole role={role.id} title={role.title} now={listing as Listing} />}
      {listing && ((listing as Listing).listed || proofs.length > 0) && (
        <section aria-label="Proof from builders" className="mt-7">
          <h2 className="text-[1.125rem] font-medium tracking-[-0.015em]">{proofs.length ? `${proofs.length} ${proofs.length === 1 ? "person has" : "people have"} sent you signed work` : "Signed work from builders"}</h2>
          <Proofs role={role.id} skills={role.skills} rows={proofs} />
        </section>
      )}
      {open && !matches && role.state === "open" && <h2 className="mt-8 text-[1.125rem] font-medium tracking-[-0.015em]">Invite someone you already have in mind</h2>}
      {role.state === "open" && <div className="mt-5"><InviteForm roleId={role.id} times={briefs} /></div>}
      <section aria-label="Candidates" className="lift mt-6 overflow-hidden">
        {!rows.length && <p className="px-5 py-6 text-sm text-muted">No candidates yet. Invite one above: Brazework emails them a private link.</p>}
        <ul>
          {rows.map((r) => {
            // What Torch made of the answers stays inside the brief: a list of people never carries it (docs/product.md).
            const s = STATUS[r.status] ?? STATUS.sent;
            return (
              <li key={r.id} aria-label={`Candidate: ${r.email}`} data-status={r.status} className="grid grid-cols-2 items-center gap-x-3 gap-y-1.5 border-b border-line/70 px-5 py-3.5 text-sm last:border-b-0 md:grid-cols-[2.2fr_1.1fr_1.8fr_0.8fr]">
                <div className="col-span-2 min-w-0 truncate font-medium md:col-span-1">{r.email}</div>
                <div><span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[max(12px,0.8125rem)] font-medium", s.tone)}>{s.chip}</span></div>
                <div className="min-w-0">
                  {r.status === "reported" ? (
                    <Link href={`/employers/interviews/${r.id}`} className="inline-flex items-center gap-2 hover:underline underline-offset-2">Read brief <ArrowRight className="size-3.5" aria-hidden="true" /></Link>
                  ) : ["sent", "opened", "started"].includes(r.status) ? <WithdrawInvite id={r.id} roleId={role.id} email={r.email} /> : r.status === "submitted" ? <span className="text-faint">Torch is writing the brief</span> : null}
                </div>
                <div className="col-span-2 font-mono text-[max(12px,0.8125rem)] text-muted md:col-span-1 md:text-right">{shortDay(r.created_at)}</div>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
