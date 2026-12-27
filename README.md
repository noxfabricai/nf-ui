# nf-ui

[Documentation](https://noxfabricai.github.io/nf-ui/) · [Console demo](https://noxfabricai.github.io/nf-ui/console/) · [Templates roadmap](https://github.com/noxfabricai/nf-ui/milestone/7) · [Releases](https://github.com/noxfabricai/nf-ui/releases)

React components for cloud consoles and developer tools. The foundation includes five typed exports, scoped CSS tokens, light and dark themes, and two density settings.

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
| [Next.js](apps/next) | Open `/` for App Router and `/classic` for Pages Router |

The console uses synthetic data. Actions and preferences are stored in the browser. The explorer and inspector are reference screens, outside the package API.

## Integration

The package is available locally through npm workspaces. To try it in a separate React project before publication, run `npm run build:ui` and `npm pack -w @noxfabric/ui`, then install the resulting tarball in that project.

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

Import the stylesheet once in your Vite entry, App Router root layout, or Pages Router custom App. The clipboard control owns its client boundary. Pass event handlers to Button from a client component. Use a secure context for browser clipboard access.

## Development

Run `npm run check` for tests and both production builds. See [AGENTS.md](AGENTS.md) and the [machine-readable catalog](packages/ui/components.json) for integration guidance. The repository uses the [MIT license](LICENSE).

## Documentation site

Run `npm run docs` to build the static reference and console in `apps/vite/dist/docs`. GitHub Actions deploys that directory to Pages on pushes to main. The [agent index](https://noxfabricai.github.io/nf-ui/llms.txt) links to generated component metadata, theme values and type declarations.
