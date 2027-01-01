// The number in a signed result, so a page can draw it (components/work/result-plate.tsx). It reads only the title somebody
// signed, and only what is plainly there: "from 40 minutes to 6", "30 services", "48 seconds". Anything unsure is no figure.
export type Figure =
  | { kind: "change"; from: string; to: string; unit: string; /** Each side's length beside the larger one, 0 to 1. */ a: number; b: number }
  | { kind: "count"; value: number; unit: string }
  | { kind: "dial"; value: number; unit: string }
  | { kind: "value"; value: string; unit: string };

const TIME: Record<string, number> = { ms: 0.001, millisecond: 0.001, s: 1, sec: 1, second: 1, min: 60, minute: 60, h: 3600, hour: 3600, day: 86400, week: 604800 };
const MEASURE = new Set(["kg", "g", "mg", "kn", "n", "khz", "hz", "mhz", "db", "km", "m", "cm", "mm", "m/s", "km/h", "v", "a", "w", "kw", "nm", "psi", "bar", "%", "degrees", "degree", "gb", "mb", "tb"]);
const NUM = String.raw`(\d[\d,]*(?:\.\d+)?)`, UNIT = String.raw`(%|[a-zA-Z]+(?:\/[a-zA-Z]+)?)`;
const n = (s: string) => Number(s.replaceAll(",", "")), one = (u: string) => (TIME[u.toLowerCase()] ? u.toLowerCase() : u.toLowerCase().replace(/s$/, ""));
const known = (u?: string) => !!u && (one(u) in TIME || MEASURE.has(u.toLowerCase()));

export function figureOf(title: string): Figure | null {
  const c = title.match(new RegExp(String.raw`\bfrom ${NUM}\s?${UNIT}?\s+to\s+${NUM}(?:\s?${UNIT})?`, "i"));
  if (c) {
    const u1 = known(c[2]) ? c[2] : undefined, u2 = known(c[4]) ? c[4] : undefined, from = u1 ?? u2, to = u2 ?? u1;
    // Two different units are drawn only when both are times, which can be put on one scale.
    const same = !from || !to || one(from) === one(to), scale = (u?: string) => (u && !same ? TIME[one(u)] : 1);
    const x = n(c[1]) * (scale(from) ?? NaN), y = n(c[3]) * (scale(to) ?? NaN), top = Math.max(x, y);
    // "From 2019 to 2024" is when, not how much.
    const year = (s: string) => /^(19|20)\d\d$/.test(s);
    if (!(top > 0) || (!from && year(c[1]) && year(c[3]))) return null;
    return { kind: "change", from: same ? c[1] : `${c[1]} ${from}`, to: same ? c[3] : `${c[3]} ${to}`, unit: same ? to ?? "" : "", a: x / top, b: y / top };
  }
  for (const m of title.matchAll(new RegExp(String.raw`(?<![\w.,-])${NUM}\s?${UNIT}?`, "g"))) {
    const v = n(m[1]), u = m[2] ?? "", unit = one(u);
    if (!u || /\bminus $/i.test(title.slice(0, m.index)) || /^(to|of|in|on|and|or|at|by|with|for|from|x)$/i.test(u) || (/^\d{4}$/.test(m[1]) && v >= 1900 && v <= 2100)) continue;
    if (/^(second|minute)$/.test(unit) && Number.isInteger(v) && v > 0 && v < 60) return { kind: "dial", value: v, unit: u };
    if (known(u)) return { kind: "value", value: m[1], unit: u };
    if (Number.isInteger(v) && v >= 4 && v <= 60 && /s$/.test(u)) return { kind: "count", value: v, unit: u };
  }
  return null;
}
