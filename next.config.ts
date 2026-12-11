import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Saved demo data read at run time by the stock and screener routes (CALCULATIONS §1.2):
  // include it in the serverless bundles
  outputFileTracingIncludes: {
    "/api/stock/[ticker]": ["./data/demo/**/*"],
    "/api/screener": ["./data/demo/**/*"],
  },
};

export default nextConfig;
