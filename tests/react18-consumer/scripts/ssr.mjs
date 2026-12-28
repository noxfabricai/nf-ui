import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const server = await createServer({
  root,
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
try {
  const { App } = await server.ssrLoadModule("/src/App.tsx");
  const html = renderToString(React.createElement(App));
  if (!html.includes("React 18 resources") || !html.includes("Request rate"))
    throw new Error("Server render omitted the representative components");
  writeFileSync(
    join(root, "index.html"),
    readFileSync(join(root, "index.template.html"), "utf8").replace(
      "<!-- SSR_MARKUP -->",
      html,
    ),
  );
  console.log("React 18 server render passed");
} finally {
  await server.close();
}
