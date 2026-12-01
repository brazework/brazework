import { redirect } from "next/navigation";

// Drafts now wait on Torch's page (BRA-22, docs/product-audit-2026-12.md): the same drafts showed in
// three places (here, Torch's page and Home's triage). Old links, emails and AI tools land there.
export default function DraftsPage() {
  redirect("/copilot#drafts");
}
