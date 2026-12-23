import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the root to this folder so a stray lockfile higher up is never picked up.
  turbopack: { root: __dirname },
};

export default nextConfig;
