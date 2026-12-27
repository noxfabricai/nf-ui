# @noxfabric/ui

Install in a React project with `npm install @noxfabric/ui`. To see the NF-UI banner during an interactive install, add `--foreground-scripts`.

Use `@noxfabric/ui-sdk` for the offline component catalog or run `npx --package=@noxfabric/cli noxfabric list` to browse from the terminal.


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

## Buttons, status and foundation tokens

Button and CopyButton accept `size="small"` and an `icon` element from any icon set. Icons are decorative, so give an icon-only Button an `aria-label`. CopyButton has an `iconOnly` form that uses `label` as its accessible name. StatusIndicator accepts an `icon`, `marker="none"` and `size="small"`, and always keeps its text label.

Theme defines these tokens for your own layouts:

| Tokens | Use |
| --- | --- |
| `--nf-space-xs` to `--nf-space-xl` | 4, 8, 12, 16 and 24px spacing |
| `--nf-text-xs` to `--nf-text-xl` | 12, 13, 14, 16 and 24px type |
| `--nf-shadow-raised`, `--nf-shadow-overlay` | Elevation |
| `--nf-focus`, `--nf-focus-width`, `--nf-focus-offset` | Focus ring, independent of `--nf-accent` |
| `--nf-control-edge` | Boundary of inputs, selects and resize handles |
| `--nf-control-small` | Height of small buttons |

### Contrast

In the default themes, the focus ring and input boundaries reach at least 3:1 against adjacent surfaces, and button and status text reaches 4.5:1. WCAG 2.2 exempts inactive controls from both minimums. Disabled buttons use neutral colors and keep their text at 4.5:1, but their borders are intentionally below 3:1. Secondary button borders are also below 3:1, because the text label identifies the control. Check contrast again when you override colors.

## Collections and workspaces

Version 0.2 adds DataTable, FilterBuilder, SavedViews, ResourceTree, SplitPanel, CommandPalette, ResourcePicker, ComparisonTable, BulkActionBar, ScopeSwitcher, Navigation and OperationsCenter. Use these in a client module when supplying callbacks. Keep authorization, storage, data fetching and mutations in the host application.

Import query and URL helpers from `@noxfabric/ui/models`. Pass stable resource IDs, scope cache keys by workspace and abort obsolete searches using the supplied signal. Use the paged table for variable-height content.

[Explore live examples and prop contracts](https://noxfabricai.github.io/nf-ui/#DataTable)

## Observability and debugging

Version 0.3 includes TimeRangePicker, ChartPanel, MetricsExplorer, LiveLogViewer, TraceWaterfall, ServiceTopology, JSONInspector, EventTimeline, MessageInspector and AlertRuleEditor. These components share the existing Theme wrapper and stylesheet.

- Model time ranges as half-open UTC millisecond intervals. Supply IANA time zones for display. Encode and restore ranges through `@noxfabric/ui/models`.
- Use null for missing observations. The chart groups series by unit, and alerts evaluate ordered samples.
- Keep log subscriptions stable and return cleanup. Supply unique IDs, sanitized log messages and safe headers. Use a synchronous JSON redactor for payloads, responses and span metadata. Never deliver secrets to browser clients.
- For replay, return a confirmed attempt with a unique ID, request ID, response, payload, HTTP code, timestamp and duration. Reject failures and persist confirmed results in your host.

[Observability examples](https://noxfabricai.github.io/nf-ui/#TimeRangePicker) · [Trace investigation](https://noxfabricai.github.io/nf-ui/#ServiceTopology)

## Resource lifecycle

Version 0.4 adds ResourceWizard, KeyValueEditor, ConfigurationEditor, DiffViewer, ChangePreview, DeploymentManager, DeleteDialog, UnsavedChangesGuard, DependencyGraph and RulesEditor. Data, evaluation and every mutation stay in your host.

YAML mode is optional. Install `yaml` and pass the codec:

```tsx
import { ConfigurationEditor } from '@noxfabric/ui'
import { yamlCodec } from '@noxfabric/ui/yaml'
```

Masking hides values from the screen and copied diffs. Never send secrets to browser clients, and validate and authorize every change on the server.

[Lifecycle examples](https://noxfabricai.github.io/nf-ui/#ResourceWizard)

## Identity and governance

The role editor submits explicit edits with the source revision. The access inspector shows decisions supplied by your application. Use `PolicyEditor` with your schema validator and authorize every write in the backend.

Pass sanitized records to `AuditLogExplorer` and `ApprovalPanel`. Export requires a host callback and permission. Keep credential values out of metadata, logs, and exports. Supply values only through the API key creation, rotation, and secret reveal callbacks.

Use `PageOutline` with unique target IDs and depth starting at zero. Set scroll margins on the target headings for the sticky header. The outline appears on screens 1200px and wider.
