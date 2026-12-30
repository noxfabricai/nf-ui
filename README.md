<h1>
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="docs/assets/nf-ui-motion.svg">
    <img src="docs/assets/nf-ui-static.svg" alt="nf-ui — NoxFabric design system">
  </picture>
</h1>

<p>
  <a href="https://github.com/noxfabricai/nf-ui/releases/tag/v1.0.0"><img src="docs/assets/chip-release.svg" alt="Release v1.0.0"></a>
  <a href="https://www.npmjs.com/package/@noxfabric/ui"><img src="docs/assets/chip-npm.svg" alt="npm package @noxfabric/ui"></a>
  <a href="https://github.com/noxfabricai/nf-ui/actions/workflows/check.yml"><img src="https://github.com/noxfabricai/nf-ui/actions/workflows/check.yml/badge.svg?branch=main" alt="Foundation workflow"></a>
  <a href="https://github.com/noxfabricai/nf-ui/actions/workflows/pages.yml"><img src="https://github.com/noxfabricai/nf-ui/actions/workflows/pages.yml/badge.svg?branch=main" alt="Documentation workflow"></a>
  <a href="LICENSE"><img src="docs/assets/chip-license.svg" alt="MIT license"></a>
</p>

Engineered by [NoxFabric](https://noxfabric.com/?ref=github)

nf-ui is NoxFabric’s React design system for cloud consoles and developer tools. It pairs typed components with scoped CSS variables so a dense log table and a resource detail view can share the same typography, colors and spacing.

[Website](https://ui.noxfabric.com/) · [Documentation](https://ui.noxfabric.com/reference.html) · [Playgrounds](#playgrounds) · [Console demo](https://ui.noxfabric.com/console/) · [Roadmap](https://github.com/noxfabricai/nf-ui/milestones) · [Changelog](CHANGELOG.md)

## Playgrounds

Change the data, theme and density of these components in your browser, then copy the code.

- [Log playground](https://ui.noxfabric.com/reference.html#Log-playground): follow a stream, search it and open a record.
- [Trace playground](https://ui.noxfabric.com/reference.html#Trace-playground): see nested and failed spans on one time scale.
- [Diff playground](https://ui.noxfabric.com/reference.html#Diff-playground): compare two configurations with secrets masked.

## Compatibility

<p>
  <a href="https://react.dev/"><img src="docs/assets/react.svg" height="26" alt="React logo"></a>&nbsp; React
  &nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://nextjs.org/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/next-dark.svg"><img src="docs/assets/next-light.svg" height="26" alt="Next.js logo"></picture></a>&nbsp; Next.js
  &nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://vite.dev/"><img src="docs/assets/vite.svg" height="26" alt="Vite logo"></a>&nbsp; Vite
</p>

The [package](packages/ui/package.json) accepts React `^18.2.0 || ^19.0.0`. CI tests React 18.2 with the packed UI package, including types, server rendering, hydration, refs and browser interactions. The examples and main build use React 19 with Next.js 16 (App Router and Pages Router) and Vite 8.

### Browsers

| Browser | Lowest version | Released |
| --- | --- | --- |
| Chrome and Edge | 120 | December 2023 |
| Firefox | 121 | December 2023 |
| Safari, also on iOS | 16.4 | March 2023 |

Later versions work too. The styles need `:has()`, `:dir()`, container queries, subgrid and `color-mix()`, and nf-ui adds no replacements for older browsers. CI runs the browser tests in current versions of Chromium and Firefox. Chrome 120 was tested once, for 1.0, and Firefox 121 only in part. Safari is not tested, and its version comes from the features that nf-ui uses. Raising a version is a breaking change.

### Templates

The standalone [Vite React starter](templates/vite-react-starter) and [Next.js App Router starter](templates/nextjs-app-router-starter) install the published package and keep their data host-controlled. The Next.js one renders on the server, with client islands for the theme, the filters and a create dialog. The [cloud console dashboard](templates/cloud-console-dashboard), [Collection Explorer](templates/collection-explorer), [Message Inspector](templates/message-inspector), [observability workspace](templates/observability-workspace), [deployment and rollback console](templates/deployment-console), [topology explorer](templates/topology-explorer), [provisioning wizard](templates/provisioning-wizard), [identity and access console](templates/identity-access-console) and [billing and usage portal](templates/billing-usage-portal) are complete Vite screens with steps for Next.js.

## Install

In an existing React project, run the setup command. It installs `@noxfabric/ui` with the package manager of the project and prints the next steps.

```sh
npx @noxfabric/cli init
```

`npm install @noxfabric/ui` installs the same package without them.

See the [customization guide](docs/customization.md) for theme setup and CSS export.

Install `@noxfabric/ui-sdk` for offline component metadata and typed examples. Use the CLI to inspect the same catalog from your terminal.

```sh
npx --package=@noxfabric/cli noxfabric show ResourceWizard --json
```

For YAML editing, install `yaml` and pass `yamlCodec` from `@noxfabric/ui/yaml` to ConfigurationEditor.

Import the stylesheet once in your Vite entry, App Router root layout or Pages Router custom App. Wrap the components in `Theme` to scope colors and comfortable or compact density. The theme can be light, dark, the device setting (`system`) or the one around it (`inherit`). Set [brand inputs](packages/ui/README.md#brand-inputs) to use your own colors and fonts.

```tsx
import '@noxfabric/ui/styles.css'
import { Theme, Metric, StatusIndicator, CopyButton } from '@noxfabric/ui'

export default function Delivery() {
  return (
    <Theme theme="light" density="comfortable">
      <StatusIndicator status="success">Delivered</StatusIndicator>
      <Metric label="Delivered" value="10,511" detail="90.8%" />
      <CopyButton text="msg_123" label="Copy message ID" />
    </Theme>
  )
}
```

The clipboard control owns its client boundary and needs a secure browser context. In the App Router, pass event handlers to `Button` from a client component.

### Copy one component with shadcn

To add the source of a component without installing the package, add the registry to the `components.json` of your app.

```json
{
  "registries": {
    "@nf-ui": "https://ui.noxfabric.com/r/{name}.json"
  }
}
```

```sh
npx shadcn@latest add @nf-ui/data-table
```

The files go to `components/nf-ui`. Import `styles.css` from there once and wrap your console in `Theme`. The copies are yours to change, and later releases do not update them. The shadcn MCP server reads the same configuration, so a coding agent can find and add components. See the [registry guide](https://ui.noxfabric.com/reference.html#shadcn-registry).

## Forms and console primitives

Native [form controls](https://ui.noxfabric.com/reference.html#Field) work with HTML forms, server actions and form libraries. [Dialogs, notices, tabs, pagination and page structure](https://ui.noxfabric.com/reference.html#Dialog) are shared by the workflow components and available on their own. See the [package guide](packages/ui/README.md#forms).

## Links and server tables

Navigation, breadcrumbs, route tabs, pagination and table rows render native links and accept the link component of your router. DataTable can show one page of records from a server component without a client module. See the [package guide](packages/ui/README.md#links-and-routing).

## Localization

Translate library text, including accessible names, and show numbers and timestamps for a locale and time zone. Text stays English and times stay in UTC until you set them. See the [package guide](packages/ui/README.md#localization).

## Cost and usage

Explain consumption with [UsageMeter and QuotaAlerts](https://ui.noxfabric.com/reference.html#UsageMeter), and investigate spend by service, region and project with [CostExplorer](https://ui.noxfabric.com/reference.html#CostExplorer). The host supplies the entries, enforces the limits and creates the exports. See the [package guide](packages/ui/README.md#cost-and-usage).

## Identity and governance

Review privilege changes, inspect host authorization decisions, and manage policy, credentials, approval requests, and audit events. The host authorizes all writes, validates revisions, and supplies sanitized metadata.

- [Permissions and roles](https://ui.noxfabric.com/reference.html#RoleEditor)
- [Policy editing](https://ui.noxfabric.com/reference.html#PolicyEditor)
- [Network allowlists](https://ui.noxfabric.com/reference.html#NetworkAllowlistEditor)
- [API keys and secret history](https://ui.noxfabric.com/reference.html#ApiKeyManager)
- [Audit and approval review](https://ui.noxfabric.com/reference.html#AuditLogExplorer)

## Observability and debugging

| Workflow | Components |
| --- | --- |
| [Compare metric windows](https://ui.noxfabric.com/reference.html#TimeRangePicker) | TimeRangePicker, ChartPanel, MetricsExplorer |
| [Investigate a service](https://ui.noxfabric.com/reference.html#ServiceTopology) | ServiceTopology, TraceWaterfall, LiveLogViewer |
| [Inspect a delivery](https://ui.noxfabric.com/reference.html#MessageInspector) | EventTimeline, JSONInspector, MessageInspector |
| [Evaluate notifications](https://ui.noxfabric.com/reference.html#AlertRuleEditor) | AlertRuleEditor |

The same window can drive a chart, a log subscription and a trace query. Use epoch milliseconds with an inclusive start and exclusive end. Persist resolved boundaries so a shared link opens the original window.

```ts
import { encodeTimeRange, decodeTimeRange } from '@noxfabric/ui/models'

const end = Date.now()
const search = encodeTimeRange({ start: end - 3_600_000, end, zone: 'UTC' })
const windowForQuery = decodeTimeRange(search)
```

Use stable IDs for events, spans and log entries. Keep authorization and sensitive data filtering on the server. Redact JSON before displaying or exporting it, and supply sanitized plaintext logs and headers. Replay callbacks must resolve only after the host confirms an attempt.

## Collections and workspaces

The [interactive reference](https://ui.noxfabric.com/reference.html#DataTable) includes prop contracts, working controls and typed examples for all 85 components.

| Workflow | Components |
| --- | --- |
| Explore and compare | DataTable, FilterBuilder, SavedViews, ComparisonTable |
| Navigate resources | ResourceTree, ResourcePicker, SplitPanel, Navigation |
| Operate a workspace | CommandPalette, ScopeSwitcher, BulkActionBar, OperationsCenter |
| Read and answer mail | Inbox. See the [mailbox guide](docs/inbox.md) |

The application owns data, permissions, routing and side effects. Use a client module for interactive controls in Next.js. For filtering and shareable view state, import the browser-independent helpers from `@noxfabric/ui/models`.

```ts
import { parseFilter, matchFilter } from '@noxfabric/ui/models'

const fields = { region: 'text', workers: 'number' } as const
const query = parseFilter('region:"East" AND workers>=2', fields)
const matches = matchFilter(query, { region: 'East', workers: 4 }, fields)
```

## Run locally

Use Node.js 24 and npm 11. Run these commands in the repository root.

```sh
npm ci
npm run dev:vite
```

Run `npm run dev:next` in another terminal for the Next.js examples. Both commands build the package first. After editing library source, run `npm run build:ui` again.

| Workspace | What to try |
| --- | --- |
| [UI package](packages/ui) | Inspect the public types and scoped styles |
| [Vite console](apps/vite) | Filter email logs, preview a row and inspect its timeline |
| [Next.js](apps/next) | Open `/`, `/theme`, `/forms`, `/tables/invoices`, `/locale/de` and `/templates/cloud-console-dashboard` for App Router, `/classic`, `/theme-classic`, `/forms-classic`, `/tables-classic/invoices`, `/locale-classic/de` and `/templates-classic/cloud-console-dashboard` for Pages Router |

The console uses synthetic data. Actions and preferences are stored in the browser. The explorer and inspector are reference screens, outside the package API.

To test local changes in another project, run `npm run build:ui` and `npm pack -w @noxfabric/ui`, then install the resulting tarball in that project.

## Agent reference

Use the [agent index](https://ui.noxfabric.com/llms.txt) for discovery or the [full reference](https://ui.noxfabric.com/llms-full.txt) for type declarations and examples. The [component catalog](packages/ui/components.json) lists required props and rendering boundaries. [Theme tokens](https://ui.noxfabric.com/tokens.json) provide values for each theme and density.

## Development

Read [AGENTS.md](AGENTS.md) before contributing. Run `npm run check` for tests and both production builds. Then run `npm run docs`, `npx playwright install chromium --only-shell` and `npm run test:browser` to exercise the production console, docs and Next.js examples in Chromium. For Firefox, install `firefox` and set `TEST_BROWSER=firefox`. `npm run test:registry` installs the shadcn registry into a clean Vite app and a clean Next.js app.

Run `npm run docs` to build the landing page, the static reference (`reference.html`) and the console in `apps/vite/dist/docs`. GitHub Actions deploys that directory to Pages on pushes to main.

Run `npm run bench` to measure the data components at documented sizes. It saves the medians for the [performance page](https://ui.noxfabric.com/reference.html#Performance), so commit the result only when you mean to publish it.

Run `npm run sizes` to see the [bundle size](https://ui.noxfabric.com/reference.html#Bundle-size) of every export. `npm run check` fails when one is over its budget in `packages/bundle-budgets.json`. Import less first. If the growth is worth it, run `npm run sizes -- --write` and explain the new budget in the pull request.

## Upgrades

The [changelog](CHANGELOG.md) covers every release. The [versioning policy](docs/versioning.md) says which parts are public API, what a release can change and how deprecations work.

## Accessibility

[Accessibility](docs/accessibility.md) says what was tested, how, and the known gaps.

## License

[MIT](LICENSE) · [Framework marks and attribution](docs/assets/README.md)
