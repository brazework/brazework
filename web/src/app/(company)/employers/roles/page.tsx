import { redirect } from "next/navigation";

// The calls desk was here until 2027-01-01 (no brief, no suggested questions). Roles people sent signed work to are on
// the company page now.
export default function RolesPage() { redirect("/org"); }
