// Matching people with companies, and charging for a hire, stay off in production until INTRODUCTIONS=1, which is the
// founders' call (2027-01-01). The hiring rules they follow are held in supabase/hiring-loop.sql. Locally and in tests it's on.
// next.config.ts bakes the value into the build, so a page says the same on the server and in the browser.
export const introductionsOn = () => process.env.NODE_ENV !== "production" || process.env.INTRODUCTIONS === "1";
/** While they're off, every public page that describes them says so. */
export const NOT_YET = {
  companies: "Introductions aren’t open yet. Tell us what you need, and we’ll write to you when they are.",
  builders: "Introductions aren’t open yet. Build your record now, and turn on being found when they are.",
} as const;
