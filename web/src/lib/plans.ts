// Which features are free and which belong to Plus. Moving a feature is one word here, nothing else.
// Billing is built and held back (lib/billing.ts plusOnSale), so:
//   "free"          everyone, unlabelled. Free features stay free ("Nothing in Free moves to Plus").
//   "plus-preview"  everyone for now, labelled "Plus preview", so moving it to "plus" later breaks no promise.
//   "plus"          only members with Plus (pass `plus` from has_plus()); everyone else sees what it is.
// Tested in tests/review-packet.test.ts.
export type Access = "free" | "plus-preview" | "plus";
export type Feature = "reviewPacket";

export const FEATURE_ACCESS: Record<Feature, Access> = {
  // The review packet (a printable record of your signed work over a date range, for performance reviews).
  reviewPacket: "plus-preview",
};

/** Whether this member has Plus: what has_plus() in the database said, read by the page. Not asked means no. */
export const hasPlus = (viewer: { id: string; plus?: boolean }): boolean => viewer.plus === true;

export function canUse(feature: Feature, viewer: { id: string; plus?: boolean }, access: Record<Feature, Access> = FEATURE_ACCESS): boolean {
  const a = access[feature];
  return a !== "plus" || hasPlus(viewer);
}

export const accessLabel = (feature: Feature, access: Record<Feature, Access> = FEATURE_ACCESS): string | null =>
  access[feature] === "plus-preview" ? "Plus preview: free while Plus is coming" : access[feature] === "plus" ? "Plus" : null;
