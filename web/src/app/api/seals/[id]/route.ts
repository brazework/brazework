import { NextResponse } from "next/server";
import { loadSeal } from "@/lib/seal-run";

// The seal on a public signature, exactly as it was made, so anyone can check it with our public key and any Ed25519 tool.
export async function GET(_: Request, { params }: RouteContext<"/api/seals/[id]">) {
  const { id } = await params, s = await loadSeal(id);
  if (!s) return NextResponse.json({ error: "No seal at this address." }, { status: 404 });
  return NextResponse.json({ ...s, keys: "/.well-known/brazework-seal-keys.json" }, { headers: { "Content-Disposition": `attachment; filename="brazework-seal-${id}.json"`, "Cache-Control": "no-store" } });
}
