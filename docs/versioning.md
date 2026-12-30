# Versioning policy

`@noxfabric/ui`, `@noxfabric/ui-sdk` and `@noxfabric/cli` are released together with the same [SemVer](https://semver.org/) version. The [changelog](../CHANGELOG.md) lists what each version changes.

| Release              | Can contain                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------- |
| Patch, such as 1.0.1 | Fixes and accessibility corrections                                                               |
| Minor, such as 1.1.0 | New features, deprecations, refined appearance and changed [message keys](#message-keys)          |
| Major, such as 2.0.0 | Breaking changes. They have their own heading in the changelog, with the steps to upgrade          |

[Upgrade to 1.0](upgrade-1.0.md) has the steps from 0.10. The [changelog](../CHANGELOG.md) has those of earlier versions.

## What is public

| Part                  | Public                                                                                                         | A breaking change                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Exports and props** | Everything exported from `@noxfabric/ui`, `/models`, `/messages`, `/yaml` and the SDK, with its types, and the commands and options of the CLI | Removing or renaming one, making a prop required, accepting fewer values, or calling a callback with something else |
| **CSS variables**     | The tokens listed under `theming` in `components.json`, and their `--nf-brand-*` inputs                        | Removing or renaming one, or using it for another purpose                                                           |
| **Styling hooks**     | `data-nf-part` attributes that the [package README](../packages/ui/README.md#parts) documents                 | Removing or renaming one, or moving it to an element with another role                                              |
| **Message keys**      | The components, keys and placeholders in `@noxfabric/ui/messages`                                              | Using a key for another purpose, or removing one of its placeholders. See [message keys](#message-keys)             |
| **Requirements**      | The versions of React, Node.js and [browsers](../README.md#browsers) that nf-ui supports                        | Dropping one                                                                                                        |
| **Catalog**           | The fields of `components.json`, which the SDK also returns                                                    | Removing or renaming a field, or changing its type. This also raises `schemaVersion`                                |

These parts are internal and can change in any release:

- Class names such as `nf-button`, and the elements inside a component. No class name is documented as public. Style with tokens, `className` and `style`. Use LinkButton for a link that looks like a button.
- `--nf-when-*`, `--nf-derived-*` and variables that a component declares for itself.
- Data attributes that are not documented, such as `data-tone`. The exception is `data-theme` with `light`, `dark` or `system`, which Theme reads from your own elements.
- Files inside `dist` that `exports` does not list, and names that only those files export.

## Additions

New components, optional props, tokens, message keys and catalog fields are not breaking. Ignore catalog fields that you do not know.

## Message keys

Message keys follow what a component shows, so a minor release can change them together with the component. A patch does not.

- **Added.** A new key shows its English text until you translate it.
- **Removed or renamed.** A key goes away when its text no longer shows or when another key replaces it. Your text for the old key is ignored, and nothing fails while the app runs. TypeScript reports the old key where you name it, so remove or rename it then.
- **Kept.** A key that stays keeps its purpose and its placeholders. Text with another purpose or fewer placeholders gets a new key.

The changelog of each release lists the keys to add, rename and remove. Check it when your console is not in English.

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

It is removed only in a major release, after at least one minor release that marks it as deprecated.

Message keys change without a deprecation, as described [above](#message-keys). 1.0.0 is the other exception. It removes and renames parts of 0.10 without a deprecation first, and [Upgrade to 1.0](upgrade-1.0.md) lists each of them.

Security fixes can skip these steps. The changelog says so when that happens.
