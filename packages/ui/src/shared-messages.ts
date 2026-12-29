/** Text that several components use. Each one can translate it separately. */
import { fieldErrors } from "./model-messages.js";

/** Condition editor inside FilterBuilder and RulesEditor. */
export const conditions = {
  match: "Match",
  groupOperator: "Group operator",
  and: "AND",
  or: "OR",
  removeCondition: "Remove condition {number}",
  addCondition: "Add condition",
  addGroup: "Add group",
  field: "Field",
  anyField: "Any field",
  operator: "Operator",
  value: "Value",
} as const;

/** Search state inside ResourcePicker and CommandPalette. */
export const search = {
  loading: "Loading…",
  searchFailed: "Search failed.",
  retry: "Retry",
} as const;

/** Aggregation names in ChartPanel and MetricsExplorer. */
export const aggregations = {
  average: "average",
  sum: "sum",
  min: "min",
  max: "max",
} as const;

/** Resource fields inside ResourceWizard and ConfigurationEditor. */
export const resourceFields = /* @__PURE__ */ (() =>
  ({ ...fieldErrors, choose: "Choose…" }) as const)();

/** Permission states in PermissionsMatrix and RoleEditor. */
export const permissionStates = {
  granted: "Explicit grant",
  inherited: "Inherited grant",
  denied: "Explicit deny",
  unavailable: "Unavailable",
  unset: "No explicit permission",
} as const;

/** One-time value dialog inside ApiKeyManager and SecretManager. */
export const secretDialog = {
  valueTitle: "Credential value",
  valueDescription: "Store this value securely before dismissing it.",
  dismissValue: "Dismiss value",
} as const;

/** Amounts and reset times in UsageMeter and QuotaAlerts. */
export const usageAmounts = {
  overBy: "{amount} over the limit",
  remaining: "{amount} remaining",
  resets: "Resets {date}",
} as const;
