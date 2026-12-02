"use client";
import { useEffect } from "react";

// /ai's field cards keep their detail folded away (page.tsx). A field's chip links to its card
// (#medicine); this opens that card's detail when you arrive, by link or from another page, so the
// chip shows you the field, not just its name.
export function OpenOnHash() {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      const d = document.getElementById(id)?.querySelector("details");
      if (d) d.open = true;
    };
    open();
    addEventListener("hashchange", open);
    return () => removeEventListener("hashchange", open);
  }, []);
  return null;
}
