import { fileURLToPath } from "node:url";
import { themeScript } from "./theme.js";

const page = (name) => fileURLToPath(new URL(name, import.meta.url));
/** What the head of both pages has in common, after the character set. */
const head = {
  name: "site-head",
  transformIndexHtml: {
    order: "post",
    handler(html, { bundle }) {
      const font = Object.keys(bundle ?? {}).find((name) =>
        /instrument-sans-latin-wght-normal.*\.woff2$/.test(name),
      );
      if (bundle && !font) throw Error("The font to preload is not in the build");
      const tags = [
        `<script>${themeScript}</script>`,
        // The text is drawn with this font at once and does not move later.
        font &&
          `<link rel="preload" href="./${font}" as="font" type="font/woff2" crossorigin />`,
        '<link rel="icon" href="./favicon.ico" sizes="32x32" />',
        '<link rel="icon" href="./favicon.svg" type="image/svg+xml" />',
        '<link rel="apple-touch-icon" href="./apple-touch-icon.png" />',
      ].filter(Boolean);
      return html.replace("<title>", () => tags.join("\n    ") + "\n    <title>");
    },
  },
};
export default {
  plugins: [head],
  build: {
    rollupOptions: {
      input: { index: page("index.html"), reference: page("reference.html") },
    },
  },
};
