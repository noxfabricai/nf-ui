# Upgrade to 1.0

This page lists every breaking change from 0.10 to 1.0. Most of them are names, which now follow [one set of rules](../CONVENTIONS.md). The old names are gone, without aliases. What the components do has not changed.

Install the new version and run your type check. TypeScript reports each old name that is left, except in JavaScript files and in saved links.

```sh
npm install @noxfabric/ui@1
npx tsc --noEmit
```

Update `@noxfabric/ui-sdk` and `@noxfabric/cli` to the same version if you use them.

## 1. Rename the props

| Component | Old name | New name |
| --- | --- | --- |
| AlertRuleEditor, BudgetManager, ConfigurationEditor, ResourceWizard | `initial` | `defaultValue` |
| AuditLogExplorer | `paging.onQuery` | `paging.onQueryChange` |
| BulkActionBar | `selected` | `selection` |
| ChangePreview | `apply` | `onApply` |
| DataTable | `loading` | `isLoading` |
| DataTable | `onPage` | `onPageChange` |
| DataTable | `onSort` | `onSortChange` |
| DataTable | `onSelection` | `onSelectionChange` |
| DataTable | `activeKey` | `selected` |
| DeploymentManager | `rollback` | `onRollback` |
| Inbox | `openId` | `selected` |
| Inbox | `onOpenChange` | `onSelect` |
| Inbox | `onThreadRetry` | `onRetryThread` |
| KeyValueEditor | `rows` | `value` |
| KeyValueEditor | `newRow` | `createRow` |
| MessageInspector | `onSuppression` | `onManageSuppression` |
| Navigation | `active` | `current` |
| OperationsCenter | `cancel`, `retry` | `onCancel`, `onRetry` |
| Pagination | `getHref` | `pageHref` |
| Pagination | `onPage` | `onPageChange` |
| PricingCalculator | `onQuote` | `loadQuote` |
| RulesEditor | `newRule` | `createRule` |
| ScopePicker | `selected` | `value` |
| ShortcutKeys | `activeScope` | `currentScope` |
| ShortcutKeys | `onShortcut` | `onPress` |

## 2. Rename the fields and options in your data

| Where | Old | New |
| --- | --- | --- |
| Result of `search` in ResourcePicker | `more` | `hasNext` |
| `versions` of SecretManager | `active` | `current` |
| `format.type` of a DataTable column, and `timeFormat` of ChartPanel and MetricsExplorer | `"dateTime"` | `"date-time"` |
| `tab`, `tabs`, `tabFooter` and `onNavigate` of MessageInspector | `"Overview"`, `"Payload"`, `"Headers"`, `"Webhooks"` | `"overview"`, `"payload"`, `"headers"`, `"webhooks"` |

## 3. Accept old links to a MessageInspector tab

This applies when your app keeps the tab in its URLs. An old ID such as `Payload` opens the first tab, so convert it when you read the URL: `searchParams.get("tab")?.toLowerCase()`. The names on the tabs stay the same.

## 4. Remove message keys that no longer show

This applies when you translate or replace text of nf-ui. No component has shown these texts since 0.10. Text for them is ignored.

| Component | Key |
| --- | --- |
| AlertRuleEditor | `invalid`. Each field has its own message: `invalidThreshold`, `invalidWindow` and `invalidDestination` |
| ApiKeyManager | `incomplete`. Each field has its own message, such as `nameMissing` |
| ChartPanel | `hideTable`. The button keeps the text of `showTable` |
| SavedViews | `newView`, `apply` |
| ServiceTopology | `services` |

## 5. Replace helpers of the components

`@noxfabric/ui/models` now has only the functions that apps call, and the [package README](../packages/ui/README.md#functions-without-react) lists them. These 21 were helpers inside components and are no longer exported:

| Used by | No longer exported |
| --- | --- |
| AlertRuleEditor | `evaluateAlert` |
| AuditLogExplorer | `writeAuditFilters`. In a link, write the parameters yourself, such as `?audit.actor=avery`. `readAuditFilters` stays |
| ChangePreview | `summarizePlan` |
| CostExplorer | `costValue`, `matchCost`. `summarizeCosts` stays |
| DependencyGraph | `affectedResources`, `dependencyLevels` |
| DiffViewer | `configurationDiff`, `maskedConfig` and the type `DiffRow` |
| FilterBuilder | `formatFilter`. `parseFilter` and `matchFilter` stay |
| NetworkAllowlistEditor | `normalizeNetwork`, `reviewNetworks` |
| Pagination, DataTable | `pageHref`. Pass the `pageHref` prop |
| ResourceWizard | `draftValues`, `isSensitiveField`, `validateFields` |
| RulesEditor | `ruleConflicts` |
| ServiceAnnouncements | `announcementStates` |
| TimeRangePicker | `localTime`, `resolveTime` |
| UsageMeter | `defaultThresholds`. Pass `thresholds` |

If your app calls one of them, copy it from the [source of 0.10](https://github.com/noxfabricai/nf-ui/tree/v0.10.0/packages/ui/src), or [open an issue](https://github.com/noxfabricai/nf-ui/issues/new/choose) that says what for. It can come back in a minor release.

## 6. Check your browsers

1.0 states the [supported browsers](../README.md#browsers) for the first time: Chrome and Edge 120, Firefox 121, Safari 16.4, and later versions. The styles of 0.10 already needed browsers of this age, so an app that works for people today keeps working.
