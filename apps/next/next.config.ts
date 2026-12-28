import { resolve } from "node:path";
import type { NextConfig } from "next";

const config: NextConfig = {
  // Compiles templates/*/src, which is outside this app.
  experimental: { externalDir: true },
  webpack(options) {
    // One React and the nf-ui of this checkout, also for a template that has
    // its own node_modules.
    options.resolve.modules = [
      resolve(import.meta.dirname, "../../node_modules"),
      "node_modules",
    ];
    return options;
  },
};

export default config;
