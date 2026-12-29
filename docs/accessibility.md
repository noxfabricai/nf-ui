# Accessibility

This page says what was tested, how, and what was not. nf-ui does not claim a WCAG conformance level. Automated rules find only some problems, and the check with a screen reader has not been done yet.

## What CI checks

`tests/accessibility.spec.mjs` runs on every pull request, in Chromium, on the examples of the component reference.

| Check | Covers |
| --- | --- |
| Automated rules | Every component in the light and dark themes, each in comfortable and compact density. It uses the WCAG 2.0, 2.1 and 2.2 rules for levels A and AA of [axe-core](https://github.com/dequelabs/axe-core) |
| States after a click | The same rules after using up to eight buttons in each component. An open dialog is checked in all four combinations, and has to close with Escape |
| Keyboard reach | Tab reaches every visible control of every component, shows a focus ring on it, and leaves the component |

Other tests check behavior: focus that returns after a dialog closes, arrow keys in tabs and trees, announcements in live regions, and the contrast of text, focus rings and input borders in both themes.

Run the audit on your computer:

```sh
npm run check
npm run docs
npm run build:template:next
npx playwright install chromium --only-shell
npm run test:browser -- accessibility
```

## What the audit found

| Component | Finding | Result |
| --- | --- | --- |
| DataTable | The pin and resize controls in the header were 15 and 8 pixels wide. WCAG 2.2 asks for 24 | Fixed |
| DependencyGraph | The button that shows the zoom level was named "Reset zoom", without the level that people see | Fixed |
| Navigation | The count in a badge is not part of the name of its link. The rule reports it | Kept. The description of the link reads the count in words, so that a new count does not rename the link |

## Check with a screen reader

**Not done yet.** A person has to do this part. The table lists what to check and what to expect. Use the [component reference](https://noxfabricai.github.io/nf-ui/), without a mouse. Test at least one pair, such as NVDA with Firefox or VoiceOver with Safari, and record the versions and the date.

| Component | Steps | Expected | Result |
| --- | --- | --- | --- |
| Dialog, ConfirmDialog | Open it, press Tab until the focus returns to the start, then press Escape | The title and description are read on opening. The page behind is not reachable. The focus returns to the button that opened it | Pending |
| CommandPalette | Press its button, type, move with the arrow keys, press Enter | The results are read. The focus returns after closing | Pending |
| ResourceTree | Move with the arrow keys, open and close a branch, select with Space | The level, position, and open and selected states are read | Pending |
| DataTable | Move by cell with the table keys of the screen reader, sort a column, select a row | Headers are read with each cell. The sort order and the selection are read | Pending |
| PermissionsMatrix | Move by cell and change a permission | The resource and the action are read with each control | Pending |
| DependencyGraph, ServiceTopology | Move through the graph, then read the text view | Each item is read with its relations. The text view has the same content | Pending |
| ChartPanel, MetricsExplorer | Focus the chart and use the arrow keys, then open the table | Each step reads the time and the values. The table has the same values | Pending |
| TraceWaterfall | Move through the spans and select one | The name, start and duration are read | Pending |
| LiveLogViewer | Let records arrive, pause, then expand one | New records do not interrupt reading. The paused state is read | Pending |
| Tabs, NavTabs | Move with the arrow keys in Tabs, and with Tab in NavTabs | Tabs are read as tabs, and NavTabs as links with the current page | Pending |
| Toast, NotificationCenter | Cause a message, then mark a notification as read | The message is read once and does not move the focus | Pending |
| Field, RadioGroup, Checkbox, Switch | Submit a form with an error | The label, hint, error and required state are read with the control | Pending |

## Known gaps

- **Automated rules** cannot judge whether a name makes sense or whether an announcement comes at the right time. They also leave some color contrast undecided, for example where elements overlap.
- **Examples** use the sample data and props of the component reference. Other props can lead to markup that was not checked.
- **DataTable with virtual rows** adds rows while Tab moves through them. Leaving a long table with Tab can take many steps. The "Use paged table" button before the table avoids that.
- **Browsers.** The audit runs only in Chromium.
- **Not tested for every component:** forced colors, 400% zoom, changed text spacing, touch with a screen reader, and speech input.

## Report a barrier

[Open an issue](https://github.com/noxfabricai/nf-ui/issues/new/choose) with the component, the browser, and the assistive technology. Corrections can ship in any release, as the [versioning policy](versioning.md#accessibility-corrections) explains.
