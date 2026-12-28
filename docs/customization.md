# Customize NoxFabric UI

Import `@noxfabric/ui/styles.css` once and wrap the application in `Theme`. Apply your brand to an ancestor of `Theme` so it can resolve the brand inputs in light and dark mode.

```tsx
import { Button, Theme } from "@noxfabric/ui";
import "@noxfabric/ui/styles.css";
import "./brand.css";

export function BrandPreview() {
  return (
    <Theme theme="system">
      <Button tone="primary">Save changes</Button>
    </Theme>
  );
}
```

Start with this `brand.json` for a blue accent:

```json
{
  "light": { "accent": "#2563eb", "on-accent": "#ffffff" },
  "dark": { "accent": "#7aa2ff", "on-accent": "#0b1430" }
}
```

Generate the stylesheet and review the contrast checks printed to the terminal.

```sh
npx --package=@noxfabric/cli noxfabric theme brand.json > brand.css
```

The exported CSS has this shape:

```css
:root {
  --nf-brand-light-accent: #2563eb;
  --nf-brand-light-on-accent: #ffffff;
  --nf-brand-dark-accent: #7aa2ff;
  --nf-brand-dark-on-accent: #0b1430;
}
```

For a yellow brand, set a dark `on-accent` for button text and an `accent-ink` that remains legible on surrounding surfaces. Preview the same markup in both themes with and without your brand stylesheet. Check contrast, focus and selected states in context. The CLI checks common color pairs, and the [theme browser tests](../tests/theme.spec.mjs) exercise equivalent previews with default, blue and yellow palettes.

Use [the component catalog](../packages/ui/components.json) for props, token names, and message metadata. The same JSON is available offline as `@noxfabric/ui-sdk/components.json`. Import the default English copy and message types from `@noxfabric/ui/messages`. See the [versioning policy](versioning.md) for the supported customization surface.
