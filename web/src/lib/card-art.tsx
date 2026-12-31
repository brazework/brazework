import { ImageResponse } from "next/og";
import { GET as cardFile } from "@/app/api/card-files/[id]/route";
import { BrandMark } from "@/components/brand-mark";
import { isMediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import { qrSvgPath } from "@/lib/verify-public";
import { factsOf, type SentCard } from "@/lib/work-card";

/** The photo as a JPEG the picture maker can read. Only ever one of our own stored photos. */
async function jpeg(src: string | null, w: number, h: number, card: string): Promise<string | null> {
  if (!src || (!isMediaUrl(src) && src !== `/api/card-files/${card}`)) return null;
  try {
    const r = src.startsWith("/") ? await cardFile(new Request("https://card.local"), { params: Promise.resolve({ id: card }) }) : await fetch(src, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const { default: sharp } = await import("sharp");
    return `data:image/jpeg;base64,${(await sharp(Buffer.from(await r.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize(w, h, { fit: "cover" }).jpeg({ quality: 84 }).toBuffer()).toString("base64")}`;
  } catch { return null; }
}

/** A card as a picture: wide for a link's preview, tall with a code to scan for saving and printing. */
export async function cardArt(id: string, tall: boolean, url = "") {
  const c = /^[a-f0-9]{32}$/.test(id) ? ((await (await createClient()).rpc("work_card", { p_id: id })).data as SentCard | null) : null;
  const size = tall ? { width: 1080, height: 1350 } : { width: 1200, height: 630 }, dark = c?.look === "dark";
  const ink = dark ? "#f7f1ea" : "#1f1f1d", soft = dark ? "#bcaea2" : "#5c5a55", paper = dark ? "#1b1512" : "#ffffff", ok = dark ? "#6ed79a" : "#15803d", joint = dark ? "linear-gradient(90deg, #a44f1c, #ffbe73, #d9732f)" : "linear-gradient(90deg, #7d4429, #c98a5a, #9b5b3b)";
  if (!c) return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 24, fontSize: 56, fontWeight: 700, background: "#f4f2ee", color: "#1f1f1d" }}><BrandMark size={72} color="#1f1f1d" seam /> Brazework</div>, size);
  const f = factsOf(c), pw = tall ? 1080 : 620, ph = tall ? 830 : 630, pic = await jpeg(f.photo, pw, ph, id), cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s), qr = tall && url ? qrSvgPath(url) : null, title = cut(f.title, 70);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: tall ? "column" : "row", background: paper, color: ink, fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", width: pw, height: ph, alignItems: "center", justifyContent: "center", background: dark ? "#2b1f18" : "#ddd8cf", fontSize: 60, fontWeight: 700, padding: pic ? 0 : 60 }}>{pic ? <img src={pic} width={pw} height={ph} alt="" /> /* eslint-disable-line @next/next/no-img-element */ : title}</div>
      <div style={{ display: "flex", width: tall ? 1080 : 8, height: tall ? 10 : 630, background: f.by ? (tall ? joint : joint.replace("90deg", "180deg")) : soft, opacity: f.by ? 1 : 0.3 }} />
      <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-between", padding: tall ? "44px 60px 48px" : "52px 52px 46px" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: tall ? (title.length > 34 ? 54 : 66) : title.length > 34 ? 46 : 56, fontWeight: 700, letterSpacing: -2, lineHeight: 1.06 }}>{title}</div>
          {f.result && <div style={{ display: "flex", marginTop: 16, fontSize: tall ? 34 : 28, lineHeight: 1.3, color: soft }}>{cut(f.result, 90)}</div>}
          <div style={{ display: "flex", marginTop: 18, fontSize: tall ? 34 : 28, fontWeight: 600, color: f.by ? ok : soft }}>{f.by ? `${cut(f.by, 40)} saw it and signed` : "Not signed yet"}</div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: tall ? 32 : 26 }}><div style={{ display: "flex", fontWeight: 600 }}>{cut(f.who, 40)}</div>{f.headline && <div style={{ display: "flex", color: soft, fontSize: tall ? 27 : 22 }}>{cut(f.headline, 44)}</div>}<div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16, fontSize: tall ? 26 : 22, color: soft }}><BrandMark size={tall ? 32 : 28} color={ink} seam /> Brazework</div></div>
          {qr && <svg width={170} height={170} viewBox={`0 0 ${qr.size} ${qr.size}`}><rect width={qr.size} height={qr.size} fill="#fff" /><path d={qr.d} fill="#111" /></svg>}
        </div>
      </div>
    </div>, size);
}
