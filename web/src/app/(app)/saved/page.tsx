import { redirect } from "next/navigation";

// Saved posts were cut (BRA-16, docs/product-audit-2026-12.md): bookmarks for feed posts, off the
// navigation since 2026-11-26. Old links land on Home. The saved table stays, and Settings' data
// export still includes it.
export default function SavedPage() {
  redirect("/feed");
}
