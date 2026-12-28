import type {
  AnnouncementDismissal,
  Scope,
  ServiceAnnouncement,
  UsageMeterProps,
} from "@noxfabric/ui";
import type { MetricSeries } from "@noxfabric/ui/models";

export type { AnnouncementDismissal, Scope, ServiceAnnouncement };

export const periods = {
  "24h": { label: "Last 24 hours", before: "previous 24 hours" },
  "7d": { label: "Last 7 days", before: "previous 7 days" },
  "30d": { label: "Last 30 days", before: "previous 30 days" },
} as const;
export type Period = keyof typeof periods;

/** A value of this period and of the one before it. */
export type Change = { value: number; before: number };

export type Metrics = {
  /** Epoch milliseconds. */
  range: { start: number; end: number };
  granularity: "hour" | "day";
  requests: Change;
  /** From 0 to 1. */
  errorRate: Change;
  /** Milliseconds. */
  latency: Change;
  /** Gigabytes. */
  egress: Change;
  requestSeries: MetricSeries[];
  latencySeries: MetricSeries[];
};

export type Quota = { id: string } & Pick<
  UsageMeterProps,
  "label" | "used" | "limit" | "unit" | "format" | "resetsAt" | "resetPeriod"
>;

export const activityKinds = {
  deployment: "Deployments",
  configuration: "Configuration",
  access: "Access",
} as const;
export type ActivityKind = keyof typeof activityKinds;

export type Activity = {
  id: string;
  /** ISO instant. Keep instants in UTC and format them for people. */
  time: string;
  kind: ActivityKind;
  action: string;
  resource: string;
  actor: string;
  outcome: "succeeded" | "running" | "failed";
};
