# Contributing to nf-ui

nf-ui is a React design system for cloud consoles. Contributions should keep its
components usable in Vite and both Next.js routers, with application data and
side effects owned by the host. Read [AGENTS.md](AGENTS.md) for the complete
working rules, [CONVENTIONS.md](CONVENTIONS.md) for how to name things and write
code, and [the versioning policy](docs/versioning.md) before changing a public
API.

## Ask a question or report a problem

Use [GitHub Issues](https://github.com/noxfabricai/nf-ui/issues/new/choose) for
questions, reproducible bugs and feature proposals. Choose the matching issue
template. Report a security problem privately, as described in
[SECURITY.md](SECURITY.md). Search existing issues first, include the package version and
framework, and remove credentials and customer data from reproductions.

Maintainers review issues as time permits; there is no guaranteed response
time. They may ask for a smaller reproduction, clarify the expected behavior,
or link an existing issue before accepting a change. An issue or PR is not a
promise that a feature will ship in a particular release. The active release
and its issue order are recorded in [release-plan.json](release-plan.json) and
[AGENTS.md](AGENTS.md).

## Set up

Use Node.js 24 and npm 11. Fork the repository on GitHub, then clone your fork
and add the original as `upstream`. Maintainers with write access can clone the
repository directly.

```sh
git clone https://github.com/<your-login>/nf-ui.git
cd nf-ui
git remote add upstream https://github.com/noxfabricai/nf-ui.git
```

From the repository root:

```sh
npm ci
npm run check
```

The workspace contains the UI package, SDK, CLI, a Vite demo and a Next.js
demo. `npm run check` runs unit tests and builds the package and both demo apps.
`npm run docs` builds the landing page and the static reference (`reference.html`). For browser checks, install Chromium
with `npx playwright install chromium --only-shell` and run
`npm run test:browser`. CI also runs them in Firefox. To do the same, install
`firefox` and set `TEST_BROWSER=firefox`. Inspect the [Vite](apps/vite) and [Next.js](apps/next)
examples when changing a rendered component.

Before opening a PR, run:

```sh
npm run check
npm pack --dry-run -w @noxfabric/ui
npm run docs
```

Run the browser suite for changes to rendered behavior or docs examples. The
CI workflow runs these checks and builds the standalone templates. Do not
commit generated build output, package tarballs or credentials.

## Component conventions

- Use only documented package exports in apps and templates. Import
  `@noxfabric/ui/styles.css` once and mount `Theme` around the UI.
- Keep universal components deterministic and server compatible. Put browser
  APIs and hooks behind client boundaries.
- Preserve native HTML attributes, text labels, keyboard use and visible
  focus. Check light and dark themes and comfortable and compact densities.
  Style with scoped `--nf-*` variables rather than fixed application colors.
- Accept `RootProps` in each component that renders a root element, and spread
  `rootAttributes` from `packages/ui/src/root.ts` on it with a part name. List
  the part under `styling` in the catalog. A test rejects components without it.
- Put user-facing text, including accessible names, in
  `packages/ui/src/catalog.ts`. Use `useCopy` or `CopyText` in components.
  Format visible numbers and dates through the locale helpers.
- Update [components.json](packages/ui/components.json) when changing public
  components, props, examples or rendering boundaries. Catalog examples must
  type-check. Add focused tests for behavior that could regress, and update
  the Unreleased section of [CHANGELOG.md](CHANGELOG.md) for visible changes.

## Pull requests

Comment on the issue before you start, so that two people do not work on the
same change. Discuss a new component or a public API change in an issue first.

Create a branch in your fork from current `main`, named after the change:

```sh
git fetch upstream
git switch -c fix-dialog-focus upstream/main
git push -u origin fix-dialog-focus
```

Then open a PR against `main` of `noxfabricai/nf-ui`. Leave "Allow edits by
maintainers" on, and keep the branch current before review. Link
the issue the PR fully implements with a closing keyword such as `Closes #123`.
If the PR covers only part of an issue, link it without a closing keyword and
say what remains. Describe the visible change, public API effect, checks run
and any known limitations. Keep unrelated changes out of the PR.

The checks run on GitHub's own runners. For a PR from a fork, a maintainer
approves each run after reading the change, so checks can wait for a while.
You can also enable Actions in your fork and see the results there first.

The checks and a maintainer's review must pass before merge. A merged PR does
not itself publish a package: [the release gate](docs/releasing.md) checks the
active milestone, main CI and package versions. Do not bump package versions or
publish a release in a component PR.
