# Working on nf-ui

- Use Node 24 and npm workspaces. Install from the root with `npm ci`.
- Read `packages/ui/components.json` for component intent, examples and rendering boundaries. Check exported types in `packages/ui/src` for the definitive prop contracts.
- Consume only the package exports. Import `@noxfabric/ui/styles.css` once and mount Theme. Keep application styles and sample data in apps.
- Keep universal components deterministic. Isolate browser APIs and hooks in client modules. Keep the package entry server-compatible.
- Preserve native attributes, visible focus and text labels. Use scoped CSS variables for both themes and densities.
- Update the catalog and tests when changing public exports. Examples must type-check. Test both Next.js routers and the Vite consumer.
- Run `npm run check` and `npm pack --dry-run -w @noxfabric/ui` before handing off. Never commit build outputs or credentials.
