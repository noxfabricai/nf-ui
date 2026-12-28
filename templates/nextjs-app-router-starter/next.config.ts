import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Stops next dev from adding files to the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Keeps the project root here when a parent folder has its own lockfile.
  turbopack: { root: import.meta.dirname },
};

export default config;
