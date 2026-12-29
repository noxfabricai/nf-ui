# NoxFabric CLI

Run with Node.js 22 or later.

```sh
npx @noxfabric/cli init
npx --package=@noxfabric/cli noxfabric list
npx --package=@noxfabric/cli noxfabric show ResourceWizard --json
npx --package=@noxfabric/cli noxfabric banner
```

## Set up a project

`init` shows the NF-UI banner, adds `@noxfabric/ui` to the project in the current folder, and prints the stylesheet import and a first component. It uses npm, pnpm, Yarn or Bun, by the `packageManager` field or the lockfile of the project. It writes no files itself. When the package is already in `package.json`, it only prints the steps. It exits with the code of the package manager when the installation fails.

## Brand CSS

Describe your colors per theme with hex values and print the CSS variables that nf-ui reads:

```json
{
  "light": { "accent": "#2563eb", "on-accent": "#ffffff" },
  "dark": { "accent": "#7aa2ff", "on-accent": "#0b1430" }
}
```

```sh
npx --package=@noxfabric/cli noxfabric theme brand.json > brand.css
```

The stylesheet goes to standard output and the contrast findings go to standard error. Add `--json` for both in one object. Findings never fail the command. They cover a fixed list of token pairs, so a clean result is not a guarantee that every screen meets WCAG. Invalid files, color names and values exit with code 1.

The CLI uses the bundled UI catalog through `@noxfabric/ui-sdk`. The list and show commands support JSON output for automation.

[Component reference](https://noxfabricai.github.io/nf-ui/) · [Source](https://github.com/noxfabricai/nf-ui)
