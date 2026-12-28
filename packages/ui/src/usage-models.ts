import type { Measure } from "./value-format.js";

export type UsageThreshold = {
  /** Share of the limit, so 0.8 is 80%. */
  at: number;
  /** Defaults to "warning". */
  status?: "info" | "warning" | "danger";
};
/** One metered allowance. Plain data, so a server component can pass it. */
export type UsageQuota = Measure & {
  label: string;
  /** Consumption in this period. Null when it is not known. */
  used: number | null;
  /** The allowance, "unlimited", or null when it is not known. */
  limit: number | "unlimited" | null;
  /** Defaults to a warning at 0.8. Use an empty array for none. */
  thresholds?: readonly UsageThreshold[];
  /** Epoch milliseconds, an ISO time with a zone, or a date without a time. */
  resetsAt?: number | string;
  resetPeriod?: "hour" | "day" | "week" | "month" | "year" | "never";
};
export type UsageState =
  "unknown" | "unlimited" | "normal" | "threshold" | "exhausted" | "over";
export type UsageSummary = {
  state: UsageState;
  status: "neutral" | "success" | "info" | "warning" | "danger";
  /** Share of the limit in use. Null without a known limit above zero. */
  ratio: number | null;
  remaining: number | null;
  /** Consumption above the limit. */
  overage: number;
  /** The highest threshold that has been reached. */
  reached: UsageThreshold | null;
};
export const defaultThresholds: readonly UsageThreshold[] = [{ at: 0.8 }];

const known = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
/** Values that are missing, negative or not finite count as unknown. */
export function summarizeUsage({
  used,
  limit,
  thresholds = defaultThresholds,
}: Pick<UsageQuota, "used" | "limit" | "thresholds">): UsageSummary {
  const summary = {
    ratio: null,
    remaining: null,
    overage: 0,
    reached: null,
  };
  if (limit === "unlimited")
    return { ...summary, state: "unlimited", status: "neutral" };
  if (!known(used) || !known(limit))
    return { ...summary, state: "unknown", status: "neutral" };
  const ratio = limit > 0 ? used / limit : null;
  const reached = thresholds.reduce<UsageThreshold | null>(
    (top, next) =>
      (ratio ?? 1) >= next.at && (!top || next.at > top.at) ? next : top,
    null,
  );
  const measured = {
    ratio,
    reached,
    remaining: Math.max(0, limit - used),
    overage: Math.max(0, used - limit),
  };
  if (used > limit) return { ...measured, state: "over", status: "danger" };
  if (used === limit)
    return { ...measured, state: "exhausted", status: "danger" };
  return reached
    ? { ...measured, state: "threshold", status: reached.status ?? "warning" }
    : { ...measured, state: "normal", status: "success" };
}
