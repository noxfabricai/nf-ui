# @noxfabric/ui

Typed React primitives for infrastructure software. Import the CSS once and place components inside Theme. No Tailwind configuration is required.

```tsx
import '@noxfabric/ui/styles.css'
import { Theme, Button, StatusIndicator, Metric, CopyButton } from '@noxfabric/ui'

export function Summary() {
  return (
    <Theme theme="dark" density="compact">
      <StatusIndicator status="success">Active</StatusIndicator>
      <Metric label="Requests" value="120" />
      <CopyButton text="req_123" />
      <Button type="submit" tone="primary">Save changes</Button>
    </Theme>
  )
}
```

Use a client module for event handlers in Next.js. CopyButton handles its own client boundary. Supply formatted metric values to keep server and client output consistent. Customize the scoped CSS variables on your Theme element.

The catalog at `@noxfabric/ui/components.json` lists examples and rendering boundaries. The generated TypeScript declarations define the full API.

[Repository and examples](https://github.com/noxfabricai/nf-ui) · MIT

## Collections and workspaces

Version 0.2 adds DataTable, FilterBuilder, SavedViews, ResourceTree, SplitPanel, CommandPalette, ResourcePicker, ComparisonTable, BulkActionBar, ScopeSwitcher, Navigation and OperationsCenter. Use these in a client module when supplying callbacks. Keep authorization, storage, data fetching and mutations in the host application.

Import query and URL helpers from `@noxfabric/ui/models`. Pass stable resource IDs, scope cache keys by workspace and abort obsolete searches using the supplied signal. Use the paged table for variable-height content.

[Explore live examples and prop contracts](https://noxfabricai.github.io/nf-ui/#DataTable)
