import { jwks } from "@/lib/lti";

// The platform's public keys (LTI 1.3): tools check each launch's signature against these (lib/lti.ts).
export function GET() {
  return Response.json(jwks(), { headers: { "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
}
