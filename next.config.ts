import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Stop `next dev` from writing AGENTS.md into the repository
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
