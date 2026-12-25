import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  // React Compiler (2026-12-25, owner's re-render review): memoizes components
  // and hooks at build time, so no hand-written React.memo / useMemo is needed.
  // The react-hooks lint rules flag code it can't compile safely.
  reactCompiler: true,
  // No "X-Powered-By: Next.js" on responses
  poweredByHeader: false,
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
