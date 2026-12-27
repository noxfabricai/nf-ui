# NoxFabric UI SDK

Install with `npm install @noxfabric/ui-sdk`. The SDK ships an offline copy of the nf-ui component catalog and requires Node.js 22 or later.

```ts
import { getComponent, listComponents } from "@noxfabric/ui-sdk";

const wizard = getComponent("ResourceWizard");
const editors = listComponents({ query: "editor" });
```

Each entry includes props, rendering boundaries, and a typed usage example. Install `@noxfabric/ui` to render the components.

[Component reference](https://noxfabricai.github.io/nf-ui/) · [Source](https://github.com/noxfabricai/nf-ui)
