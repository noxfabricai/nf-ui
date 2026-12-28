import type { Granularity, MetricSeries, TimeRange } from "@noxfabric/ui/models";

const hour = 3_600_000;
const end = Date.UTC(2026, 11, 28, 12);
export const regions = { eu: "EU West", us: "US East" } as const;
type Region = keyof typeof regions;
export type DashboardFilters = {
  region: "all" | Region;
  period: "day" | "week";
};
export const periods: Record<
  DashboardFilters["period"],
  { label: string; range: TimeRange; granularity: Granularity }
> = {
  day: {
    label: "Last 24 hours",
    range: { start: end - 24 * hour, end, zone: "UTC" },
    granularity: "hour",
  },
  week: {
    label: "Last 7 days",
    range: { start: end - 168 * hour, end, zone: "UTC" },
    granularity: "day",
  },
};
const chosen = ({ region }: DashboardFilters) =>
  (Object.keys(regions) as Region[]).filter(
    (id) => region === "all" || region === id,
  );
/** Deterministic samples, one per hour. */
function sample(metric: "requests" | "latency", region: Region, time: number) {
  const at = time / hour;
  const wave = Math.sin(((at % 24) / 24) * 2 * Math.PI) + Math.sin(at * 1.7) / 4;
  return metric === "requests"
    ? Math.round((region === "eu" ? 48000 : 71000) * (1 + wave / 3))
    : Math.round((region === "eu" ? 118 : 164) * (1 + wave / 6));
}
export const seriesFor = (
  metric: "requests" | "latency",
  filters: DashboardFilters,
): MetricSeries[] => {
  const { start } = periods[filters.period].range;
  return chosen(filters).map((region) => ({
    id: region,
    label: regions[region],
    unit: metric === "requests" ? "requests" : "ms",
    slot: region === "eu" ? 0 : 2,
    points: Array.from({ length: (end - start) / hour }, (_, i) => ({
      time: start + i * hour,
      value: sample(metric, region, start + i * hour),
    })),
  }));
};
export function requestTotals(filters: DashboardFilters) {
  const requests = seriesFor("requests", filters)
    .flatMap(({ points }) => points)
    .reduce((sum, { value }) => sum + (value ?? 0), 0);
  return { requests, failedPercent: filters.region === "us" ? 0.42 : 0.31 };
}
export const storageUsed = (filters: DashboardFilters) =>
  chosen(filters).reduce((sum, id) => sum + (id === "eu" ? 162 : 254), 0);

const history = [
  ["dep_9f2", "checkout-api", "eu", "Healthy", "success"],
  ["dep_9f1", "checkout-api", "us", "Rolling out", "info"],
  ["dep_9ec", "payments-worker", "us", "Healthy", "success"],
  ["dep_9e7", "catalog-search", "eu", "Rolled back", "warning"],
] as const;
export const deployments = (filters: DashboardFilters) =>
  history
    .filter(([, , region]) => chosen(filters).includes(region))
    .map(([id, service, region, state, tone]) => ({
      id,
      service,
      region: regions[region],
      state,
      tone,
    }));
