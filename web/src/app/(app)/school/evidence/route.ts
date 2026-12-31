import { getViewer } from "@/lib/supabase/server";
import { evidenceCsv } from "@/lib/school-roster";
import { signoffLabel } from "@/lib/class-signoff-board";
import { classRole } from "@/lib/signed-result";

// GET /school/evidence: the school's accreditation evidence as a CSV (supabase/school-portal.sql
// school_evidence): every verified milestone in its classes and verified clubs, with the student, the
// class or club, the term, who verified it and the evidence, and which class sign-off it is (a plan signed at
// the start, a result signed at the end). A milestone its student keeps private comes
// as "Private milestone", with no project, details, evidence or id (school-showcase.sql). The database
// lets only the school's admins read it; anyone else gets 403.
const COLUMNS: [string, string][] = [
  ["student", "Student"], ["project", "Project"], ["milestone", "Milestone"], ["detail", "Detail"],
  ["setting", "Class or club"], ["term", "Term"], ["verified_by", "Verified by"], ["verifier_role", "Verifier's role"],
  ["verified_on", "Verified on"], ["evidence", "Evidence"], ["milestone_id", "Brazework milestone"],
  // A class project's professor signs its plan at the start and its result at the end (class-signoffs.sql,
  // BRA-9): a signed plan is its own row ("Project plan", the plan as signed in Detail).
  ["signoff", "Class sign-off"],
];

export async function GET() {
  const { supabase, user } = await getViewer();
  if (!user) return new Response("Log in first.", { status: 401 });
  const school = (await supabase.rpc("my_school")).data as { domain?: string } | null;
  if (!school?.domain) return new Response("Sign in with your school email.", { status: 403 });
  const { data, error } = await supabase.rpc("school_evidence", { p_domain: school.domain });
  if (error) return new Response(error.code === "42501" ? "Only your school's admins can export evidence." : "The export didn't work. Try again.", { status: error.code === "42501" ? 403 : 500 });
  // A signature made in a class carries the signer's class role ("owner" for its professor): written as
  // the role it is, "faculty" or "teaching assistant" (BRA-146). Only classes have a term.
  const rows = ((data ?? []) as Record<string, string | null>[]).map((r) => {
    const asClass = r.term ? classRole(r.verifier_role)?.toLowerCase() : undefined;
    return { ...r, verifier_role: asClass ?? r.verifier_role, signoff: signoffLabel(r.signoff) };
  });
  const csv = evidenceCsv(rows, COLUMNS);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="brazework-evidence-${school.domain}-${day}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
