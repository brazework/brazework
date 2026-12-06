"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

// Sponsored clubs and projects (supabase/sponsor-listings.sql, Linear BRA-108). A Brazework admin offers
// a club sponsorship once the company has paid; the club's owner or admins accept it; the company sees
// what it sponsors in its portal and, for a private project, gives its half of the yes to go public.
export type SponsorshipState = { ok: boolean; message: string };

const said = (e: { code?: string; message?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));

export async function offerClubSponsor(club: string, org: string, term: string, starts: string, ends: string): Promise<SponsorshipState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("offer_club_sponsor", { p_club: club.trim(), p_org: org.trim(), p_term: term, p_starts: starts || null, p_ends: ends || null });
  if (error) return { ok: false, message: said(error) };
  revalidatePath("/admin");
  revalidatePath(`/c/${club.trim()}/manage`);
  return { ok: true, message: "Offered. The club's owner or admins accept it from Manage." };
}

export async function answerClubSponsor(club: string, id: number, accept: boolean): Promise<SponsorshipState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("answer_club_sponsor", { p_id: id, p_accept: accept });
  if (error) return { ok: false, message: said(error) };
  revalidatePath(`/c/${club}`);
  revalidatePath(`/c/${club}/manage`);
  revalidatePath("/communities");
  revalidatePath("/org");
  return { ok: true, message: accept ? "Accepted. The club now shows its sponsor." : "Declined." };
}

export async function endClubSponsor(club: string, id: number): Promise<SponsorshipState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("end_club_sponsor", { p_id: id });
  if (error) return { ok: false, message: said(error) };
  revalidatePath(`/c/${club}`);
  revalidatePath(`/c/${club}/manage`);
  revalidatePath("/communities");
  revalidatePath("/org");
  revalidatePath("/admin");
  return { ok: true, message: "Ended." };
}

/** The sponsor's half of going public: it never changes the project by itself. */
export async function setSponsorPublicOk(project: string, ok: boolean): Promise<SponsorshipState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("set_sponsor_public_ok", { p_project: project, p_ok: ok });
  if (error) return { ok: false, message: said(error) };
  revalidatePath(`/org/sponsored/project/${project}`);
  revalidatePath(`/projects/${project}`);
  revalidatePath("/org");
  return { ok: true, message: ok ? "Done. The team can make it public whenever they're ready." : "Done. It stays private." };
}
