import { NextResponse } from "next/server";
import { publicKeys } from "@/lib/seal";

// Our public keys, at /.well-known/brazework-seal-keys.json: today's, and any earlier one that sealed something.
export async function GET() {
  return NextResponse.json({ algorithm: "Ed25519", keys: publicKeys().map((k) => ({ id: k.id, current: k.current, pem: k.key.export({ type: "spki", format: "pem" }) })) }, { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
