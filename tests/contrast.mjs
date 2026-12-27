// Resolves any CSS color, including color-mix(), and composites backgrounds.
export async function installContrast(page) {
  await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const paint = (colors) => {
      context.clearRect(0, 0, 1, 1);
      for (const color of colors) {
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (rgb) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const layers = (node) => {
      const found = ["white"];
      const chain = [];
      for (let el = node; el; el = el.parentElement) chain.unshift(el);
      for (const el of chain) found.push(getComputedStyle(el).backgroundColor);
      return found;
    };
    window.contrast = (color, node) => {
      const under = layers(node);
      const [a, b] = [
        luminance(paint([...under, color])),
        luminance(paint(under)),
      ];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    };
  });
}
/** Applies a theme and, optionally, token or brand overrides to the docs page. */
export const setTheme = (page, theme, tokens = {}) =>
  page.evaluate(
    ([theme, tokens]) => {
      const site = document.querySelector(".site");
      site.dataset.theme = theme;
      site.removeAttribute("style");
      for (const [name, value] of Object.entries(tokens))
        site.style.setProperty(name, value);
    },
    [theme, tokens],
  );
