export const themes = ["system", "light", "dark"] as const;
export const densities = ["comfortable", "compact"] as const;

export type Appearance = {
  theme: (typeof themes)[number];
  density: (typeof densities)[number];
};

/** Reads the cookies, so the first response already has the saved theme. */
export function readAppearance(theme?: string, density?: string): Appearance {
  return {
    theme: themes.find((value) => value === theme) ?? "system",
    density: densities.find((value) => value === density) ?? "comfortable",
  };
}
