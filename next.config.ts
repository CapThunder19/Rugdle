import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // API routes read the prebuilt dataset and the onchain commitment log from disk.
  outputFileTracingIncludes: {
    "/api/**": ["./data/dataset.json", "./data/commitments.json"],
  },
  images: { unoptimized: true },
  devIndicators: false,
};

export default nextConfig;
