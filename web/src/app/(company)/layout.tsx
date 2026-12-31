import "@/components/app/ground.css";
import { Suspense } from "react";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { dbFeatures } from "@/lib/db-features";
import { AskBar } from "@/components/ember/ask-bar";
import { TorchProvider } from "@/components/torch/chat/provider";
import { CompanyShell } from "./company-nav";
import { torchCompany } from "./employers/roles/company";

// The company's side: interviews, the cards people send them, finding builders and the company page. The people's app
// (app/(app)) is one tap away under "Your own side". Each page checks who may see it.
export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-type app-backdrop min-h-dvh overflow-x-clip">
      <TorchProvider><div className="flex flex-col md:flex-row">
        <Suspense fallback={<div className="hidden md:block md:h-dvh md:w-[17rem] md:shrink-0" aria-hidden="true" />}><Shell /></Suspense>
        <main className="app-main min-w-0 flex-1 px-4 pt-5 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-16 xl:px-12"><div className="app-page mx-auto w-full max-w-[100rem]">{children}</div><Suspense fallback={null}><AskBar /></Suspense></main>
      </div></TorchProvider>
      <ConfirmDialog />
    </div>
  );
}

async function Shell() {
  const [{ viewer: { user }, company, on }, { workChecks, matches }] = await Promise.all([torchCompany(), dbFeatures()]);
  return <CompanyShell company={company?.name ?? null} interviews={on} matches={matches && company?.verification_status === "verified"} checks={workChecks && company?.verification_status === "verified"} verified={company?.verification_status === "verified"} email={user?.email ?? ""} />;
}
