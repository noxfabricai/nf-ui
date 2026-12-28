import type { CostEntry, QuotaAlert } from "@noxfabric/ui";

const day = 86_400_000;
export const zone = "UTC";
const months = {
  december: {
    label: "December 2026",
    start: Date.UTC(2026, 11, 1),
    end: Date.UTC(2027, 0, 1),
  },
  november: {
    label: "November 2026",
    start: Date.UTC(2026, 10, 1),
    end: Date.UTC(2026, 11, 1),
  },
};
export type Period = keyof typeof months;
export const isPeriod = (value: unknown): value is Period =>
  typeof value === "string" && Object.keys(months).includes(value);
export const periods = Object.entries(months).map(([id, { label }]) => ({
  id,
  label,
}));
/** Costs arrive a day later, so December ends early. */
export const completeThrough = Date.UTC(2026, 11, 27);
const lastFinal = Date.UTC(2026, 11, 25);
const previous = {
  december: months.november,
  november: { start: Date.UTC(2026, 9, 1), end: months.november.start },
};
export const rangeOf = (period: Period) => {
  const { start, end } = months[period];
  const comparison = {
    start: previous[period].start,
    end: previous[period].end,
  };
  return { start, end, zone, comparison };
};

const services = [
  ["Compute", 182.4],
  ["Database", 96.15],
  ["Object storage", 41.72],
  ["Bandwidth", 28.36],
  ["Queues", 12.08],
  ["Logs", 9.64],
  ["Secrets", 1.12],
] as const;
const regions = ["eu-west", "us-east"];
const projects = ["checkout", "analytics"];
/** Deterministic sample costs for one period and the one before it. */
export function costsFor(period: Period): CostEntry[] {
  const { start, end, comparison } = rangeOf(period);
  const entries: CostEntry[] = [];
  for (
    let time = comparison.start;
    time < Math.min(end, completeThrough);
    time += day
  ) {
    const date = Math.round(time / day);
    services.forEach(([service, base], i) => {
      const grown = service === "Compute" && time >= start + 9 * day ? 1.45 : 1;
      const wave = 1 + 0.16 * Math.sin((date % 7) * 0.9 + i);
      entries.push({
        time,
        amount: Math.round(base * grown * wave * 100) / 100,
        dimensions: {
          service,
          region: regions[(date + i) % 2],
          project: projects[i % 3 ? 0 : 1],
        },
        estimated: time >= lastFinal,
      });
    });
    if (new Date(time).getUTCDate() === 15)
      entries.push({
        time,
        amount: -120,
        credit: true,
        dimensions: {
          service: "Compute",
          region: "eu-west",
          project: "analytics",
        },
      });
  }
  return entries;
}

const resetsAt = "2027-01-01T00:00:00Z";
export const quotas: QuotaAlert[] = [
  {
    id: "requests",
    label: "API requests",
    used: 8_420_000,
    limit: 10_000_000,
    unit: "requests",
    resetPeriod: "month",
    resetsAt,
    thresholds: [{ at: 0.8 }, { at: 0.95, status: "danger" }],
  },
  {
    id: "bandwidth",
    label: "Bandwidth",
    used: 1240,
    limit: 1000,
    format: { type: "number", unit: "gigabyte" },
    resetPeriod: "month",
    resetsAt,
    note: "Usage above the limit is billed at $0.08 per GB.",
  },
  {
    id: "seats",
    label: "Team seats",
    used: 25,
    limit: 25,
    unit: "seats",
    resetPeriod: "never",
  },
  {
    id: "spend",
    label: "Monthly spend",
    used: 1284.6,
    limit: 5000,
    format: { type: "currency", currency: "USD" },
    resetPeriod: "month",
    resetsAt,
  },
  {
    id: "events",
    label: "Webhook events",
    used: 48210,
    limit: "unlimited",
    unit: "events",
  },
  {
    id: "storage",
    label: "Object storage",
    used: null,
    limit: 500,
    format: { type: "number", unit: "gigabyte" },
  },
];
