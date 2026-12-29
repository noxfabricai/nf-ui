# Releasing nf-ui

[`release-plan.json`](../release-plan.json) identifies the GitHub milestone and the version of all three packages. Milestone 9 tracks v0.10.0. Align the package manifests, the CLI SDK dependency, the demo app dependencies and the lockfile with the release version before cutting a release.

In the same PR, rename the Unreleased heading in [`CHANGELOG.md`](../CHANGELOG.md) to the version alone, such as `## 0.6.0`, and put the date and links on the line below it. The release links to that heading. Add a new empty Unreleased section above it. The [versioning policy](versioning.md) decides whether the changes need a minor or a patch version.

The Milestone release workflow evaluates readiness after a successful Foundation push run on main, an issue closure, or a manual retry. It packs and publishes only when:

- The configured milestone contains at least one issue, and every issue is closed as completed.
- The exact current main commit has a successful Foundation push run.
- The three package versions match the plan, and its GitHub release is still pending.
- `CHANGELOG.md` has an entry for the planned version.

Pull requests assigned to the milestone do not count as issues. Leave unfinished issues open. If the release owner reschedules or cancels work, update its milestone assignment explicitly so the release milestone reflects the approved scope.

## Enable npm trusted publishing

For each of `@noxfabric/ui`, `@noxfabric/ui-sdk` and `@noxfabric/cli`, add a trusted publisher under the package settings on npmjs.com. Select **GitHub Actions**, owner **noxfabricai**, repository **nf-ui**, workflow **release.yml**, and environment **npm-release**. Enable **npm publish** for this publisher. npm accepts trusted publishing only from GitHub-hosted runners, so the publish job always uses one. The other jobs use the runner named in the `CI_RUNNER` repository variable when it is set. The workflow requests an OIDC token and uses no npm publishing secret.

The equivalent CLI command needs npm 11.15 or newer and account-level 2FA. Run it once per package from outside the workspace.

```sh
for package in @noxfabric/ui @noxfabric/ui-sdk @noxfabric/cli; do
  npm trust github "$package" --repo noxfabricai/nf-ui --file release.yml \
    --env npm-release --allow-publish --yes
done
```

Set up the publisher close to the first release. A new npm trusted publisher configuration expires if it goes two days without its first successful publish. See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).

## Recover or advance the plan

The workflow saves the three tarballs and checksums, publishes the packages, verifies their public downloads, and then creates a GitHub release with the same files. A retry on the same main commit skips versions whose integrity matches. A conflicting version or tag stops the run. If npm has accepted a version and its public download is still propagating, wait for registry visibility before retrying. Once the GitHub release exists, repeat checks skip that version.

Use **Milestone release → Run workflow** on main to retry after fixing a failed check or completing npm setup. Manual dispatch still applies every gate. If some packages have already published, keep main on the release commit for recovery so the checked artifacts and workflow can be retried together.

After shipping, choose the next milestone and update the release plan in a PR. Follow [AGENTS.md](../AGENTS.md) for the issue selection order.
