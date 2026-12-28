// Which way in a newcomer chose: a person starts a record; someone hiring (/signup?as=hiring) sets up
// their company. Kept in a cookie between the form, the confirmation email and the next step, which may
// open on another tab. Not a secret, not a gate: the company step still checks the work email.
export type WayIn = "person" | "hiring";
export const WAY_IN_COOKIE = "bw_way_in";
export const isWayIn = (v: unknown): v is WayIn => v === "person" || v === "hiring";

export function rememberWayIn(way: WayIn) {
  document.cookie = `${WAY_IN_COOKIE}=${way}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
}
export function readWayIn(): WayIn {
  const m = document.cookie.match(new RegExp(`(?:^|; )${WAY_IN_COOKIE}=(person|hiring)`));
  return (m?.[1] as WayIn) ?? "person";
}

// Which side someone who runs a company opens on. Someone here only to hire opens on their interviews
// (app/(app)/feed); once they pick "Your own side" in the company menu, Home stays theirs.
export const SIDE_COOKIE = "bw_side";
export function rememberSide(side: "company" | "person") {
  document.cookie = `${SIDE_COOKIE}=${side}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

// Addresses anyone can have, so they can't verify a company (the company step asks for a work email).
export const PERSONAL_DOMAINS = ["gmail.com", "googlemail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "mail.com"];
