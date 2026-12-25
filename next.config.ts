import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // React Compiler (2026-12-25, owner's re-render review): memoizes components
  // and hooks at build time, so no hand-written React.memo / useMemo is needed.
  // The react-hooks lint rules flag code it can't compile safely.
  reactCompiler: true,
  // Saved demo data read at run time by the stock and screener routes (CALCULATIONS §1.2):
  // include it in the serverless bundles
  outputFileTracingIncludes: {
    "/api/stock/[ticker]": ["./data/demo/**/*"],
    "/api/screener": ["./data/demo/**/*"],
  },
};

export default nextConfig;
