# NoxFabric UI SDK

Install with `npm install @noxfabric/ui-sdk`. The SDK ships an offline copy of the nf-ui component catalog and requires Node.js 22 or later.

```ts
import { getComponent, listComponents } from "@noxfabric/ui-sdk";

const wizard = getComponent("ResourceWizard");
const editors = listComponents({ query: "editor" });
```

Each entry includes props, rendering boundaries, and a typed usage example. Install `@noxfabric/ui` to render the components.

Import the complete catalog when you need tokens, stable styling parts, or
localization metadata in addition to the component entries.

```ts
import catalog from "@noxfabric/ui-sdk/components.json" with { type: "json" };

const themeTokens = catalog.theming.groups;
const messageImport = catalog.localization.import;
```

[Component reference](https://noxfabricai.github.io/nf-ui/) · [Source](https://github.com/noxfabricai/nf-ui)
