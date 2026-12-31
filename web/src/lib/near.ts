// Where an opening is, against where a member said they are (Openings, 2026-12-31). Only what they typed on their
// profile: nothing is ever read from the browser or the network address. Pure (tests/stem.test.ts).

/** Does a posting's place sit where the member said they are, or is it remote? Word by word, so "Boston, MA" meets "Boston". */
export function nearOf(place: string, where: string): boolean {
  if (!where.trim()) return false;
  const p = place.toLowerCase();
  if (/\bremote\b|anywhere/.test(p)) return true;
  return where.toLowerCase().split(/[\s,]+/).filter((w) => w.length > 2).some((w) => p.includes(w));
}
