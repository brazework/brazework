import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { devGuard, previewGuard } from "./src/lib/preview-guard";

// A preview build or a dev server pointed at production's database stops here (lib/preview-guard.ts, FIX-83).
const stop = previewGuard(process.env) ?? devGuard(process.env);
if (stop) throw new Error(stop);

// Photos are served from this project's public Storage bucket only (supabase/media.sql).
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL) : null;

// Content-Security-Policy: what a page may load, and from where. This is Next's "without nonces"
// policy: nonces would force every page to render per request and rule out partial prerendering
// (see node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md). It still blocks
// scripts, frames and plugins from other sites, <base> hijacking, and forms posting elsewhere.
// Inline scripts stay allowed for now (Linear FIX-46: hash-based SRI is the next step).
const isLocal = !!supabase && ["localhost", "127.0.0.1"].includes(supabase.hostname);
// Big uploads go to the project's direct storage host (resumable, lib/storage-upload.ts, FIX-10).
const storageHost = supabase?.hostname.endsWith(".supabase.co") ? `${supabase.protocol}//${supabase.hostname.split(".")[0]}.storage.supabase.co` : null;
const supabaseOrigins = supabase ? [supabase.origin, supabase.origin.replace(/^http/, "ws"), ...(storageHost ? [storageHost] : [])] : [];
// Error reports go straight to Sentry's ingest host, named by the DSN (lib/sentry.ts, FIX-55); none without one.
const sentryOrigin = process.env.NEXT_PUBLIC_SENTRY_DSN ? new URL(process.env.NEXT_PUBLIC_SENTRY_DSN).origin : null;
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${supabase?.origin ?? ""}`,
  `media-src 'self' blob: data: ${supabase?.origin ?? ""}`,
  "font-src 'self' data:",
  `connect-src 'self' ${[...supabaseOrigins, ...(sentryOrigin ? [sentryOrigin] : [])].join(" ")}`,
  // The event page embeds a Google map.
  "frame-src https://maps.google.com https://www.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  // Paying for a challenge redirects to Stripe Checkout.
  "form-action 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'",
  ...(isLocal ? [] : ["upgrade-insecure-requests"]),
].join("; ");

// Sent with every response. The CI security scan (OWASP ZAP baseline) checks these are present.
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nobody may frame our pages (clickjacking). We can still embed others, like the event map.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // allow-popups: connecting GitHub can open a sign-in window that must report back.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  // lib/introductions.ts: the same answer on the server and in the browser.
  env: { INTRODUCTIONS: process.env.INTRODUCTIONS ?? "" },
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Schools came out of the product (2026-12-28): links already out there land somewhere useful. Not
  // permanent, so browsers don't hold on to them if a page comes back.
  async redirects() {
    return [
      ...["/schools", "/request-school", "/for/:path*", "/showcase/:path*", "/plan/:path*"].map((source) => ({ source, destination: "/", permanent: false })),
      { source: "/school/:path*", destination: "/feed", permanent: false },
      // What's new is Home now: one feed. Its tab, tag, project and #composer come along.
      { source: "/communities/feed", destination: "/feed", permanent: false },
    ];
  },
  // One-click connect for AI assistants (lib/mcp-oauth.ts): the OAuth discovery documents live at
  // well-known paths, served by route handlers.
  async rewrites() {
    return [
      { source: "/.well-known/brazework-seal-keys.json", destination: "/api/seal-keys" },
      { source: "/.well-known/oauth-protected-resource", destination: "/api/oauth-protected-resource" },
      { source: "/.well-known/oauth-protected-resource/:path*", destination: "/api/oauth-protected-resource" },
      { source: "/.well-known/oauth-authorization-server", destination: "/api/oauth-authorization-server" },
    ];
  },
  images: {
    // Public media, and project files' signed links (private bucket; the token is in the query), so
    // Files thumbnails are small resized copies rather than full originals (Linear FIX-75).
    remotePatterns: supabase
      ? [
          new URL(`${supabase.origin}/storage/v1/object/public/media/**`),
          { protocol: supabase.protocol.replace(":", "") as "http" | "https", hostname: supabase.hostname, port: supabase.port, pathname: "/storage/v1/object/sign/project-files/**" },
        ]
      : [],
    // The local test stack serves photos from localhost, which the optimizer refuses by default (an
    // SSRF guard). Allowed only when Supabase itself is local; remotePatterns still limits it to these.
    dangerouslyAllowLocalIP: isLocal,
    // 1280 added so a 640 px feed photo on a 2x laptop gets exactly 2x, not 1920 (Linear FIX-77).
    // 90 for the homepage's photos (2027-01-01: crisp), 75 for the rest.
    qualities: [75, 90],
    deviceSizes: [640, 750, 828, 1080, 1280, 1920, 2048],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Readable stack traces (FIX-55): with a Sentry auth token, the build uploads its source maps to Sentry
// and deletes them, so they're never served publicly. Without one (local, CI, previews) the build is
// unchanged.
export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      silent: true,
      telemetry: false,
      widenClientFileUpload: true,
      sourcemaps: { deleteSourcemapsAfterUpload: true },
    })
  : nextConfig;
