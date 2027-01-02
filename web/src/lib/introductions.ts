// Matching people with companies is on (2027-01-01: keep it, with the new rules). The rules are held in
// supabase/hiring-loop.sql, and lib/db-features.ts keeps matching shut until that step is there. INTRODUCTIONS=0 turns it all
// off, and every public page that describes it then says so. next.config.ts bakes the value into the build.
export const introductionsOn = () => process.env.INTRODUCTIONS !== "0";
/** While they're off, every public page that describes them says so. */
export const NOT_YET = {
  companies: "Introductions aren’t open yet. Tell us what you need, and we’ll write to you when they are.",
  builders: "Introductions aren’t open yet. Build your record now, and turn on being found when they are.",
} as const;
