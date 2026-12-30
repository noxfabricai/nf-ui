import { resolve } from "node:path";
import type { NextConfig } from "next";

const templates = resolve(import.meta.dirname, "../../templates");

const config: NextConfig = {
  // Compiles templates/*/src, which is outside this app.
  experimental: { externalDir: true },
  webpack(options, { webpack }) {
    // One React, also for a template that has its own node_modules.
    options.resolve.modules = [
      resolve(import.meta.dirname, "../../node_modules"),
      "node_modules",
    ];
    // Templates use a published nf-ui, because 1.0 renames props. Point them at
    // this checkout again once they install 1.0.
    options.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        /^@noxfabric\/ui(?=\/|$)/,
        (resource: { context: string; request: string }) => {
          if (resource.context.startsWith(templates))
            resource.request = resource.request.replace(
              "@noxfabric/ui",
              "@noxfabric/ui-published",
            );
        },
      ),
    );
    return options;
  },
};

export default config;
