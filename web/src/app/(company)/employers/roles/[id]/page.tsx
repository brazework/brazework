import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/app/page-ui";
import { dbFeatures } from "@/lib/db-features";
import { fieldLabel } from "@/lib/torch/rules";
import { ListRole, Proofs, type Listing, type Sent } from "./proofs";
import { torchCompany } from "../company";
import { CloseRoleButton } from "../roles-client";

// One role a company listed, and the signed work people sent to it (supabase/opportunities.sql).
export const metadata: Metadata = { title: "Role", robots: { index: false, follow: false } };

export default function RolePage({ params }: PageProps<"/employers/roles/[id]">) {
  return <div className="w-full"><Suspense fallback={<Skeleton className="h-96" />}><Role params={params} /></Suspense></div>;
}

type RoleRow = { id: string; title: string; field: string; skills: string[]; state: string };

async function Role({ params }: { params: PageProps<"/employers/roles/[id]">["params"] }) {
  const { id } = await params;
  const { viewer, company, on } = await torchCompany();
  if (!viewer.user) redirect("/login");
  if (!company || !on || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { opportunities, matches } = await dbFeatures();
  const [{ data: roles, error }, { data: listing }, { data: sent }] = await Promise.all([
    viewer.supabase.rpc("org_roles", { p_org: company.id }),
    opportunities ? viewer.supabase.rpc("role_listing", { p_role: id }) : Promise.resolve({ data: null }),
    opportunities ? viewer.supabase.rpc("role_proofs_for", { p_role: id }) : Promise.resolve({ data: null }),
  ]);
  const role = ((roles ?? []) as RoleRow[]).find((r) => r.id === id);
  if (!role || error) notFound();
  const proofs = (sent ?? []) as Sent[], now = listing as Listing | null;
  return (
    <>
      <PageHeader title={role.title} subtitle={`${fieldLabel(role.field)}${role.skills.length ? `: ${role.skills.join(", ")}` : ""}`} back={{ href: "/org", label: company.name }}
        actions={role.state === "open" ? <CloseRoleButton id={role.id} /> : <span className="text-sm text-faint">Closed</span>} />
      {now && role.state === "open" && (!matches || now.listed) && <ListRole role={role.id} title={role.title} now={now} />}
      <section aria-label="Proof from builders" className="mt-7">
        <h2 className="text-[1.125rem] font-medium tracking-[-0.015em]">{proofs.length ? `${proofs.length} ${proofs.length === 1 ? "person has" : "people have"} sent you signed work` : "Nobody has sent signed work to this role yet"}</h2>
        {proofs.length > 0 && <Proofs role={role.id} skills={role.skills} rows={proofs} />}
      </section>
    </>
  );
}
