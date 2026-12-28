import type {
  BudgetRule,
  CostEntry,
  Invoice,
  QuotaIncrease,
  QuotaScope,
  UsageQuota,
} from "@noxfabric/ui";
import type { TimeRange } from "@noxfabric/ui/models";

export type {
  BudgetRule,
  CostEntry,
  Invoice,
  QuotaIncrease,
  QuotaScope,
  UsageQuota,
};

/** Every account is billed in one currency. Never add up two of them. */
export type Account = {
  id: string;
  label: string;
  /** ISO 4217 code. */
  currency: string;
};

/** A billing month. */
export type Period = { id: string; label: string };

export type Costs = {
  periods: Period[];
  /** The period in `entries`. */
  period: string;
  /** With the month before it as the comparison. */
  range: TimeRange;
  /** Epoch milliseconds up to which costs have arrived. */
  completeThrough: number;
  /** Costs of both months, in the currency of the account. */
  entries: CostEntry[];
};

export type Usage = {
  quotas: (UsageQuota & { id: string })[];
  /** The limits that people can ask to raise. */
  scopes: QuotaScope[];
  requests: QuotaIncrease[];
};

export type Budget = {
  id: string;
  name: string;
  /** Major units of the currency of the account, such as dollars. */
  limit: number;
  actual: number;
  projected: number;
  /** Epoch milliseconds. */
  period: { start: number; end: number };
  rule: BudgetRule;
};

export type Invoices = { periods: Period[]; invoices: Invoice[] };
