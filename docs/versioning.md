# Versioning policy

`@noxfabric/ui`, `@noxfabric/ui-sdk` and `@noxfabric/cli` are released together with the same [SemVer](https://semver.org/) version. The [changelog](../CHANGELOG.md) lists what each version changes.

| Release              | Before 1.0                                     | From 1.0                                       |
| -------------------- | ---------------------------------------------- | ---------------------------------------------- |
| Patch, such as 0.6.1 | Fixes and accessibility corrections            | The same                                       |
| Minor, such as 0.7.0 | New features. It can also break the public API | New features and deprecations                  |
| Major, such as 2.0.0 | Not used                                       | The only release that can break the public API |

Before 1.0, `^0.6.0` in package.json accepts patches but not 0.7.0, so npm never installs a breaking release on its own. Breaking changes have their own heading in the changelog, with the steps to upgrade.

## What is public

| Part                  | Public                                                                                                         | A breaking change                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Exports and props** | Everything exported from `@noxfabric/ui`, `/models`, `/messages`, `/yaml`, the SDK and the CLI, with its types | Removing or renaming one, making a prop required, accepting fewer values, or calling a callback with something else |
| **CSS variables**     | The tokens listed under `theming` in `components.json`, and their `--nf-brand-*` inputs                        | Removing or renaming one, or using it for another purpose                                                           |
| **Styling hooks**     | `data-nf-part` attributes that the [package README](../packages/ui/README.md#parts) documents                 | Removing or renaming one, or moving it to an element with another role                                              |
| **Message keys**      | The components, keys and placeholders in `@noxfabric/ui/messages`                                              | Removing or renaming a key, or removing a placeholder                                                               |
| **Catalog**           | The fields of `components.json`, which the SDK also returns                                                    | Removing or renaming a field, or changing its type. This also raises `schemaVersion`                                |

These parts are internal and can change in any release:

- Class names such as `nf-button`, and the elements inside a component. No class name is documented as public. Style with tokens, `className` and `style`. Use LinkButton for a link that looks like a button.
- `--nf-when-*`, `--nf-derived-*` and variables that a component declares for itself.
- Data attributes that are not documented, such as `data-tone`. The exception is `data-theme` with `light`, `dark` or `system`, which Theme reads from your own elements.
- Files inside `dist` that `exports` does not list.

## Additions

New components, optional props, tokens, message keys and catalog fields are not breaking. A new message key shows its English text until you translate it, so check the changelog for new keys when your console is not in English. Ignore catalog fields that you do not know.

## Defaults and appearance

- **Default values.** Changing what a component does when you leave out a prop is a breaking change.
- **Appearance.** Colors, spacing and layout can be refined in a minor release, and the changelog lists what you will notice. Patches change them only to fix a defect. Set the tokens you rely on to keep them fixed.
- **English text.** Wording can change in a minor release. Find elements in your tests by role, or pass your own text for the ones you match on.

## Accessibility corrections

A default that fails [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA, or that gives assistive technology a wrong name, role or state, is a defect. It can be corrected in any release, including a patch, even when that changes a color, an accessible name or the markup. Each correction is listed under "Accessibility corrections" in the changelog. Props and callbacks keep working.

## Your styles and cascade layers

`styles.css` is not in a cascade layer. Styles in a layer, such as Tailwind CSS 4 utilities, therefore lose to it. To let your styles win, import it into a layer that comes before yours:

```css
@layer nf-ui, app;
@import "@noxfabric/ui/styles.css" layer(nf-ui);
```

Moving the stylesheet into a layer by default would change which styles win, so it counts as a breaking change. The specificity and order of the rules inside the stylesheet are internal.

## Deprecations

A deprecated part of the public API keeps working. Its type has a `@deprecated` note that names the replacement, its catalog description says so, and the changelog lists it under "Deprecated".

- **Before 1.0,** it stays for at least one more minor release. Something deprecated in 0.7.0 can be removed in 0.8.0 at the earliest. When keeping both forms is not possible, the change ships as a breaking change with upgrade steps.
- **From 1.0,** it is removed only in a major release, after at least one minor release that marks it as deprecated.

1.0.0 itself is the exception. It renames props, options and types without a deprecation first, and its changelog entry lists every old and new name.

Security fixes can skip these steps. The changelog says so when that happens.
