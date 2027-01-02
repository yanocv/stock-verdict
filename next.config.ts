import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  // React Compiler (2026-12-25, owner's re-render review): memoizes components
  // and hooks at build time, so no hand-written React.memo / useMemo is needed.
  // The react-hooks lint rules flag code it can't compile safely.
  reactCompiler: true,
  // No "X-Powered-By: Next.js" on responses
  poweredByHeader: false,
  // No AGENTS.md (2026-12-31): `next dev` would write one with notes for AI coding tools
  // and a request to follow its upgrade reminders. Our instructions live in CLAUDE.md and
  // Next.js is upgraded on purpose; with both off, `next dev` deletes the file. This also
  // drops Next's advisory check at `next dev`: `npm audit` in CI and Dependabot cover that.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Saved demo data read at run time by the stock and screener routes (CALCULATIONS §1.2):
  // include it in the serverless bundles
  outputFileTracingIncludes: {
    "/api/stock/[ticker]": ["./data/demo/**/*"],
    "/api/screener": ["./data/demo/**/*"],
  },
  // CSP, nosniff, referrer and permissions policies on every response (CALCULATIONS §1.4)
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(process.env.NODE_ENV !== "production") }];
  },
};

export default nextConfig;
