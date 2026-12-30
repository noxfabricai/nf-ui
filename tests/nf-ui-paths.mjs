import { fileURLToPath } from "node:url";

const paths = (name) => ({
  paths: Object.fromEntries(
    ["", "/models"].map((entry) => [
      "@noxfabric/ui" + entry,
      [
        fileURLToPath(import.meta.resolve(name + entry)).replace(
          /\.js$/,
          ".d.ts",
        ),
      ],
    ]),
  ),
});
/** Compiler options for the nf-ui of this checkout. */
export const checkout = paths("@noxfabric/ui");
/**
 * Compiler options for the published nf-ui that the templates are written for.
 * 1.0 renames props, so they can use this checkout again once they install 1.0.
 */
export const published = paths("@noxfabric/ui-published");
