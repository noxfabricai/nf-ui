/** Replaces each var() with the callback's result, innermost fallbacks last. */
export function substituteVars(text, replace) {
  let result = "";
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf("var(", index);
    if (start < 0) break;
    let depth = 1;
    let end = start + 4;
    let comma = -1;
    for (; depth && end < text.length; end++) {
      if (text[end] === "(") depth++;
      else if (text[end] === ")") depth--;
      else if (text[end] === "," && depth === 1 && comma < 0) comma = end;
    }
    const name = text.slice(start + 4, comma < 0 ? end - 1 : comma).trim();
    const fallback =
      comma < 0 ? undefined : text.slice(comma + 1, end - 1).trim();
    result += text.slice(index, start) + replace(name, fallback);
    index = end;
  }
  return result + text.slice(index);
}

const named = { white: [255, 255, 255], black: [0, 0, 0] };

/** Parses the opaque sRGB color forms used by the stylesheet. */
export function parseColor(text) {
  const value = text.trim();
  if (named[value]) return named[value];
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value)?.[1];
  if (hex) {
    const digits = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
    return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
  }
  const hsl = /^hsl\(([\d.]+) ([\d.]+)% ([\d.]+)%\)$/.exec(value);
  if (hsl) {
    const [h, s, l] = hsl.slice(1).map(Number);
    const amplitude = (s / 100) * Math.min(l / 100, 1 - l / 100);
    return [0, 8, 4].map((n) => {
      const k = (n + h / 30) % 12;
      const channel =
        l / 100 - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return 255 * channel;
    });
  }
  const mix = /^color-mix\(\s*in srgb,(.*)\)$/s.exec(value)?.[1];
  if (mix) {
    let depth = 0;
    const comma = [...mix].findIndex((char) => {
      if (char === "(") depth++;
      if (char === ")") depth--;
      return char === "," && !depth;
    });
    const first = /^(.*)\s([\d.]+)%$/s.exec(mix.slice(0, comma).trim());
    if (first)
      return mixColors(
        parseColor(first[1]),
        parseColor(mix.slice(comma + 1)),
        first[2] / 100,
      );
  }
  throw Error("Unsupported color: " + value);
}

export const mixColors = (a, b, share) =>
  a.map((channel, i) => channel * share + b[i] * (1 - share));

function luminance(color) {
  const [r, g, b] = color.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two opaque colors. */
export function contrastRatio(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
