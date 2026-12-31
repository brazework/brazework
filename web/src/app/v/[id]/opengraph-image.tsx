import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/brand-mark";
import { loadVerify } from "@/lib/verify-load";
import { signerLine, stateLine } from "@/lib/verify-public";

export const alt = "Work signed on Brazework by someone who saw it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The verify page as a picture (BRA-10): what LinkedIn shows when a member adds this link under a job,
// school or project, or posts it. The result, whose it is, and who verified it; a revoked one says so.
export default async function VerifyImage({ params }: { params: Promise<{ id: string }> }) {
  const v = await loadVerify((await params).id);
  const ok = v?.state === "valid";
  const tone = ok ? { bg: "#e7f4ea", fg: "#15803d" } : { bg: "#fbeaea", fg: "#b42318" };
  const title = v ? (v.title.length > 80 ? `${v.title.slice(0, 79)}…` : v.title) : "Your work, signed by the people who saw it.";
  const fs = title.length > 50 ? 64 : 78;
  const who = v ? `${v.member.first} ${v.member.last}`.trim() : "";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "#fbfbfa", color: "#1f1f1d", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 600 }}><BrandMark size={44} color="#1f1f1d" seam /> Brazework</div>
          <div style={{ display: "flex", fontSize: 24, color: "#8a8984" }}>Verification record</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: fs, fontWeight: 700, letterSpacing: -2.5, lineHeight: 1.04 }}>{title}</div>
          {v && <div style={{ display: "flex", marginTop: 34, alignSelf: "flex-start", fontSize: 28, fontWeight: 600, color: tone.fg, background: tone.bg, padding: "14px 22px", borderRadius: 16 }}>{ok ? `${v.signer.kind === "vouch" ? "Signed" : "Verified"} by ${signerLine(v)}` : stateLine(v).text}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 28 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontWeight: 600 }}>{who}</div>
            <div style={{ display: "flex", color: "#5f5e5a", fontSize: 24 }}>{v?.member.headline ?? ""}</div>
          </div>
          <div style={{ display: "flex", color: "#8a8984", fontSize: 24 }}>{v?.project ?? ""}</div>
        </div>
      </div>
    ),
    size,
  );
}
