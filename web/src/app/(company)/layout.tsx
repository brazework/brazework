import { Suspense } from "react";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { CompanyShell } from "./company-nav";
import { torchCompany } from "./employers/roles/company";

// The company's side: interviews, the cards people send them, and finding builders. The people's app
// (app/(app)) is one tap away under "Your own side". Each page checks who may see it.
export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-backdrop min-h-dvh">
      <div className="flex flex-col md:flex-row">
        <Suspense fallback={<div className="hidden border-r border-line md:block md:h-dvh md:w-60 md:shrink-0" aria-hidden="true" />}><Shell /></Suspense>
        <main className="min-w-0 flex-1 px-4 pt-5 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-16 xl:px-12"><div className="mx-auto w-full max-w-[100rem]">{children}</div></main>
      </div>
      <ConfirmDialog />
    </div>
  );
}

async function Shell() {
  const { viewer: { user }, company } = await torchCompany();
  return <CompanyShell company={company?.name ?? null} verified={company?.verification_status === "verified"} email={user?.email ?? ""} />;
}
