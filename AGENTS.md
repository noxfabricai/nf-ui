# Working on nf-ui

- Read [CONVENTIONS.md](CONVENTIONS.md) before you change code. It has the rules for names, for code and for when to add something.
- Use Node 24 and npm workspaces. Install from the root with `npm ci`.
- Read `packages/ui/components.json` for component intent, examples and rendering boundaries. Check exported types in `packages/ui/src` for the definitive prop contracts.
- Consume only the package exports. Import `@noxfabric/ui/styles.css` once and mount Theme. Keep application styles and sample data in apps.
- Keep universal components deterministic. Isolate browser APIs and hooks in client modules. Keep the package entry server-compatible.
- Preserve native attributes, visible focus and text labels. Use scoped CSS variables for both themes and densities.
- Put text that people read or hear in `packages/ui/src/catalog.ts` and show it with `useCopy`, or with `CopyText` in universal components. This includes `aria-label` and error text. A test rejects fixed text in components. Keep format names, identifiers and errors for developers out of the catalog.
- Format displayed numbers and times through `locale.tsx`. Keep filters, URLs, exports and callback values in UTC and independent of the locale.
- Add changes that users will notice to Unreleased in `CHANGELOG.md`. Follow the [versioning policy](docs/versioning.md) for breaking changes, deprecations and accessibility corrections.
- Update the catalog and tests when changing public exports. Examples must type-check. Test both Next.js routers and the Vite consumer.
- Run `npm run check` and `npm pack --dry-run -w @noxfabric/ui` before handing off. Never commit build outputs or credentials.

## Picking release work

1. Read `release-plan.json` on `main`. Its milestone number identifies the active release and its version is the target for all three packages.
2. List the open issues in that milestone with `gh issue list --repo noxfabricai/nf-ui --milestone <milestone-title> --state open --limit 100`. Check open PRs and assignees before starting to avoid duplicate work.
3. Resolve dependencies first. Among unblocked issues, prefer `priority: P0`, then P1, with issue number as the tiebreaker. Keep related prerequisites together when splitting them would leave the feature unusable.
4. Link each PR to the issues it fully implements. Use closing keywords only when every acceptance criterion is covered. Leave partial issues open. Keep scope and milestone changes explicit in a PR or issue discussion.
5. Before release, align the UI, SDK and CLI versions, their workspace dependencies and the lockfile with the plan, and turn Unreleased in `CHANGELOG.md` into the entry of that version. Once this release ships, select the next open milestone in roadmap order and propose the next plan in a PR. Leave issues in their assigned milestones unless the release owner changes the scope.

[Release automation and recovery](docs/releasing.md)
