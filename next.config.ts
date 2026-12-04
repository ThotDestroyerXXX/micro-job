import type { NextConfig } from "next";

const securityHeaders = [
  // The site may not be embedded in frames (clickjacking protection)
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  // Stop `next dev` from writing AGENTS.md into the repository
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
