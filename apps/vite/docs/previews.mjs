/**
 * The last step of npm run docs. The console and the templates are apps of
 * their own, so their pages get the description, icons and address of this
 * site here and not in their source. Then it lists every page in the sitemap.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { site } from "../../../packages/registry.mjs";

const file = (path) => new URL(path, import.meta.url);
const out = "../dist/docs/";
const templates = readdirSync(file("../../../templates"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) =>
    JSON.parse(readFileSync(file(`../../../templates/${name}/template.json`))),
  )
  // The Next.js starter has its preview on another site.
  .filter(({ preview }) => preview.startsWith(site));
const words = (path) => path.split("/").at(-2).replaceAll("-", " ");
const previews = [
  {
    path: "console/",
    title: "Live console demo · NF-UI",
    description:
      "A cloud console with email logs, webhooks, mail and message details, built with the NF-UI React components. Runs in the browser with sample data.",
  },
  ...templates.map(({ preview, summary }) => {
    const path = preview.slice(site.length);
    return {
      path,
      title:
        path === "starter/"
          ? "Vite and React starter · NF-UI"
          : `Template: ${words(path)} · NF-UI`,
      description: summary,
    };
  }),
];
const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

for (const { path, title, description } of previews) {
  const page = file(out + path + "index.html");
  const root = "../".repeat(path.split("/").length - 1);
  const url = site + path;
  const tags = [
    `<meta name="description" content="${escape(description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<link rel="icon" href="${root}favicon.ico" sizes="32x32" />`,
    `<link rel="icon" href="${root}favicon.svg" type="image/svg+xml" />`,
    `<link rel="apple-touch-icon" href="${root}apple-touch-icon.png" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="NF-UI" />`,
    `<meta property="og:title" content="${escape(title)}" />`,
    `<meta property="og:description" content="${escape(description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${site}social.png" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ].join("\n    ");
  const html = readFileSync(page, "utf8");
  if (!html.includes("</title>") || html.includes('rel="canonical"'))
    throw Error("Unexpected head in " + page.pathname);
  writeFileSync(
    page,
    html.replace("</title>", () => "</title>\n    " + tags),
  );
}
writeFileSync(
  file(out + "sitemap.xml"),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...["", "reference.html", ...previews.map(({ path }) => path)].map(
      (path) => `  <url><loc>${site}${path}</loc></url>`,
    ),
    "</urlset>",
    "",
  ].join("\n"),
);
