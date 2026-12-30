# Naming and coding conventions

nf-ui should read as if one person wrote it. These rules decide what to call something, how to write it and whether to add it at all. [AGENTS.md](AGENTS.md) covers setup, checks and releases, and [customization](docs/customization.md) covers the design tokens.

Version 1.0 [renamed the props and options](docs/upgrade-1.0.md) that were older than these rules. From then on, the [versioning policy](docs/versioning.md) decides when a released name can change. Rules marked ✓ are checked by [`tests/conventions.test.mjs`](tests/conventions.test.mjs). It lists the released one-word types, such as `Rule`, which keep their names.

## Before you add something

A small library is easier to use and to keep working. Everything public is a promise until the next major version, so leaving something out is the safe choice.

| To add | It needs |
| --- | --- |
| A component | An agreed issue, a use in more than one kind of console, and behavior that a short composition of existing components cannot give |
| A prop | A real use that existing props, slots, `className` or CSS variables cannot cover. A look that only one app wants stays in that app |
| An export | An application that has to call or type it. "It may be useful" is not enough |
| A helper | A second place that uses it. Search `packages/ui/src` first, and extend what is there |
| A runtime dependency | A reason in the issue why a few lines of our own are not enough. The package has none ✓ |

Remove what your change leaves unused: props, exports, message keys, CSS rules and helpers.

## Props

Use one name for each idea. Before you name a prop, look for the same idea in `components.json` and use that name.

| Idea | Name | Not |
| --- | --- | --- |
| Data or an action is in progress ✓ | `isLoading`, `isBusy` | `loading`, `busy` |
| Something a native element also has | The native name: `disabled`, `required`, `multiple`, `open` | `isDisabled`, `isOpen` |
| Something only the host knows | `hasNext`, `canExport` | `next`, `exportable` |
| Any other option | What it does: `iconOnly`, `submitOnEnter` | `isIconOnly`, `enterFlag` |
| The value that the host controls, also when it is a list | `value` with `onChange` | `data` with `onUpdate` |
| One of several controlled values ✓ | `page` with `onPageChange` | `onPage` |
| The starting value, which the component then keeps ✓ | `defaultValue`, or `defaultView` for one of several | `initial`, `initialView` |
| The one item that is open or highlighted ✓ | `selected`, an ID, with `onSelect` | `selected` with a list |
| The items that people checked in a list of data ✓ | `selection`, a list of IDs, with `onSelectionChange` | `onSelection` |
| The page or version in use now ✓ | `current` | `active` |
| A link target ✓ | `rowHref`, `pageHref` | `getHref`, `rowUrl` |
| A place for content | The place: `footer`, `toolbar`, `actions` | `renderFooter` |

- Leave a boolean out for the usual case, so `<Navigation collapsed />` reads well. Use a string option such as `mode="server"` instead of a second boolean that excludes the first.
- Put the unit in the name when it is not obvious: `maxBytes`, `thresholdPercent`. Durations are in milliseconds and sizes in pixels. New props for a time accept an ISO string or UTC epoch milliseconds.
- Add a comment to a prop when its name does not say the default, the unit or what the host has to do. Do not repeat the name in words.

## Callbacks

- A callback for something people did starts with `on` and a verb, also when it returns a result: `onRetry`, `onRotate`, `onRetryThread`. A function prop that returns nothing always starts with `on` ✓.
- A function that only supplies data or an answer is a plain verb: `load`, `search`, `validate`, `subscribe`.
- Something that happened without a person ends in what happened: `onExpire`, `onWidgetError`.

```tsx
// Right
<OperationsCenter subscribe={watchJob} onCancel={cancelJob} />
// Wrong: cancel reads like data, and onSubscribe like something people did
<OperationsCenter onSubscribe={watchJob} cancel={cancelJob} />
```

## Values, types and messages

- **String options** are in lower case, with a hyphen between words: `"server"`, `"ignore-case"`. They are IDs, so the visible text comes from the message catalog. `"AND"` and `"OR"` are words of the filter language ✓.
- **Types** for props are named `<Component>Props` and exported ✓. Export every other type that a public prop uses ✓. New names have two words or more, so that they are clear in the imports of an app: `BulkAction`, not `Action` ✓.
- **Message keys** are in camelCase ✓, all in use ✓, and name the purpose, not the English words: `emptyHint`, not `checkTheSpelling`. A failed action is `failed`, or `saveFailed` when there are several. Name a placeholder after its value: `{count}`, `{resource}`. Write a whole sentence as one message, and give a count its plural forms.

```ts
// Right
results: { one: "{count} command", other: "{count} commands" },
// Wrong: the order of the words cannot be translated
found: "Found", commandsWord: "commands",
```

## Files, parts and CSS

- **Files** are in kebab-case ✓ and named after their subject: `budgets.tsx`. Logic without React goes in `<subject>-models.ts`, and internal pieces of a large component in `<subject>-parts.tsx`. Split a file before it passes about 800 lines.
- **Tests** are `<subject>.test.mjs` for Node and `<subject>.spec.mjs` for the browser.
- **Parts** use the component name in kebab-case, such as `data-nf-part="scope-picker"`. A component whose root is a shared one, such as Panel, keeps the part of that root.
- **CSS variables** start with `--nf-`, then the group and the step: `--nf-space-sm`. A variable that only one component uses is set on that component and is not documented as a token. Classes start with `nf-` and are internal.

## What is public

- `@noxfabric/ui` has the components, their props types and the types those props use.
- `@noxfabric/ui/models` has functions that an app calls outside a component, for example on a server, and the types of their data. They use no React and no browser API. `models.ts` names each export, and the package README says what each function is for ✓.
- Everything else is internal. `index.ts` exports whole files with `export *`, so an `export` in one of them is public. Put a helper that several files share in a module that `index.ts` does not export, such as `focus.ts`.

## Code

- Write a component as a named `function`, and shapes as `type`. Do not use `interface`, `enum`, `any` or a default export ✓.
- Use what exists before writing your own: `rootAttributes` for the root, `useCopy` for text, `Field` for a labelled control, `EmptyState` and `Notice` for feedback, `IconButton` for an icon with a tooltip, `LiveMessage` for announcements, `keepFocus` when a control goes away, and `format-message.ts` for dates.
- Keep one state for things that exclude each other. Derive what you can instead of storing it.

```tsx
// Right
const [status, setStatus] = useState<"pending" | "saved" | "failed">();
// Wrong: allows saved and failed at the same time
const [saved, setSaved] = useState(false);
const [failed, setFailed] = useState(false);
```

- Pass an `AbortSignal` to a function that loads data, and ignore a result that arrives after a newer request.
- The host fetches, authorizes, stores and sends. A component shows data, collects input and reports it. It never calls a network API.
- Handle loading, empty and failed states, and keep what people typed when a save fails.
- A comment says why, not what. Delete code instead of commenting it out.
