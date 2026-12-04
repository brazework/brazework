import { redirect } from "next/navigation";

// Chapters are clubs now (BRA-18, docs/product-audit-2026-12.md): a chapter is a club with a national
// parent, and it starts the way any club does. Old links land on starting a club.
export default function NewChapterPage() {
  redirect("/communities?tab=create");
}
