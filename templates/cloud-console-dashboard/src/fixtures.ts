import { random } from "./shell/sample";
import type {
  Activity,
  ActivityKind,
  Metrics,
  Period,
  Quota,
  Scope,
  ServiceAnnouncement,
} from "./types";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const now = Date.now();
const iso = (time: number) => new Date(time).toISOString();

/** The scopes the sample session can open. The first one is the default. */
export const scopes: Scope[] = [
  ["Acme", "Storefront", "Production", "us-east-1"],
  ["Acme", "Storefront", "Production", "eu-central-1"],
  ["Acme", "Storefront", "Staging", "us-east-1"],
  ["Acme", "Payments", "Production", "us-east-1"],
  ["Acme", "Payments", "Staging", "eu-central-1"],
  ["Acme Labs", "Sandbox", "Development", "us-west-2"],
].map(([organization, project, environment, region]) => ({
  organization,
  project,
  environment,
  region,
}));

/** The same scope always gets the same numbers. */
const seedOf = ({ project, environment, region }: Scope) =>
  [...(project + environment + region)].reduce(
    (seed, letter) => (seed * 31 + letter.charCodeAt(0)) % 1_000_003,
    7,
  );
const sizeOf = ({ environment }: Scope) =>
  environment === "Production" ? 1 : 0.08;

export function metrics(scope: Scope, period: Period): Metrics {
  const { next } = random(seedOf(scope) + period.length);
  const hourly = period === "24h";
  const step = hourly ? hour : day;
  const count = { "24h": 24, "7d": 7, "30d": 30 }[period];
  // Whole hours or days, so the last bucket is never a partial one.
  const end = Math.floor(now / step) * step;
  const start = end - count * step;
  const buckets = Array.from({ length: count }, (_, index) => {
    const time = start + index * step;
    // Busier in the afternoon, and quieter at the weekend.
    const load = hourly
      ? 1 + 0.6 * Math.sin(((time % day) / day) * 2 * Math.PI - 2.4)
      : [0, 6].includes(new Date(time).getUTCDay())
        ? 0.6
        : 1;
    const requests = Math.round(
      sizeOf(scope) * (hourly ? 52_000 : 1_250_000) * load * (0.9 + next() / 5),
    );
    const failed = Math.round(requests * (0.004 + next() * 0.012));
    const p50 = Math.round(38 + load * 14 + next() * 6);
    return { time, requests, failed, p50, p95: Math.round(p50 * 3.1 + next() * 40) };
  });
  const sum = (read: (bucket: (typeof buckets)[number]) => number) =>
    buckets.reduce((total, bucket) => total + read(bucket), 0);
  const points = (read: (bucket: (typeof buckets)[number]) => number) =>
    buckets.map((bucket) => ({ time: bucket.time, value: read(bucket) }));
  const change = (value: number) => ({
    value,
    before: value * (0.88 + next() * 0.2),
  });
  const requests = sum((bucket) => bucket.requests);
  return {
    range: { start, end },
    granularity: hourly ? "hour" : "day",
    requests: change(requests),
    errorRate: change(sum((bucket) => bucket.failed) / requests),
    latency: change(sum((bucket) => bucket.p95) / count),
    egress: change(requests / 11_000),
    requestSeries: [
      {
        id: "succeeded",
        label: "Succeeded",
        unit: "requests",
        tone: "success",
        points: points((bucket) => bucket.requests - bucket.failed),
      },
      {
        id: "failed",
        label: "Failed",
        unit: "requests",
        tone: "danger",
        points: points((bucket) => bucket.failed),
      },
    ],
    latencySeries: [
      { id: "p50", label: "Median", unit: "ms", points: points((b) => b.p50) },
      {
        id: "p95",
        label: "95th percentile",
        unit: "ms",
        points: points((b) => b.p95),
      },
    ],
  };
}

export function quotas(scope: Scope): Quota[] {
  const { next } = random(seedOf(scope) + 11);
  const date = new Date(now);
  const nextMonth = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  const quota = (
    label: string,
    limit: number,
    unit: string,
    share: number,
    monthly = false,
  ): Quota => ({
    id: label,
    label,
    limit,
    unit,
    used: Math.round(limit * share),
    ...(monthly && { resetPeriod: "month", resetsAt: nextMonth }),
  });
  return [
    quota("API requests", 50_000_000, "requests", 0.55 + next() * 0.2, true),
    quota("Data transfer", 5_000, "GB", 0.83 + next() * 0.1, true),
    quota("Compute instances", 40, "instances", 0.4 + next() * 0.3),
    quota("Managed databases", 10, "databases", 0.2 + next() * 0.3),
    quota("Object storage", 20_000, "GB", 0.3 + next() * 0.4),
    quota("Team members", 25, "members", 0.72),
  ];
}

const actions: Record<ActivityKind, readonly string[]> = {
  deployment: ["Deployed a revision", "Rolled back a revision"],
  configuration: ["Changed autoscaling", "Updated a DNS record", "Resized a database"],
  access: ["Added a team member", "Rotated an API key", "Changed a role"],
};
const resources = ["edge-proxy", "checkout-api", "orders-db", "search-index", "assets-bucket"];
const actors = ["Olivia Chen", "James Okafor", "Sofia Marin", "Release pipeline"];

/** Newest first. */
export function activity(scope: Scope): Activity[] {
  const { next, pick } = random(seedOf(scope) + 23);
  let time = now;
  return Array.from({ length: 46 }, (_, index) => {
    time -= Math.round((index ? 25 : 6) * minute + next() * 3 * hour);
    const kind = pick(Object.keys(actions) as ActivityKind[]);
    return {
      id: "evt_" + (4_812 - index),
      time: iso(time),
      kind,
      action: pick(actions[kind]),
      resource: pick(resources),
      actor: pick(actors),
      outcome:
        index === 0 ? "running" : next() < 0.9 ? "succeeded" : "failed",
    };
  });
}

export function announcements({ region }: Scope): ServiceAnnouncement[] {
  const tomorrow = Math.floor(now / day) * day + day;
  const all: ServiceAnnouncement[] = [
    {
      id: "inc-2048",
      kind: "incident",
      state: "identified",
      severity: "major",
      title: "Higher error rates on the API gateway",
      message:
        "Some requests fail with status 503. We found the cause and are rolling out a fix.",
      services: ["API gateway"],
      regions: ["us-east-1"],
      startsAt: now - 48 * minute,
      updatedAt: now - 9 * minute,
      href: "https://status.example.com/incidents/inc-2048",
    },
    {
      id: "mnt-311",
      kind: "maintenance",
      state: "scheduled",
      severity: "minor",
      title: "Database maintenance",
      message: "Connections can drop for up to a minute during the window.",
      services: ["Managed databases"],
      regions: ["eu-central-1"],
      startsAt: tomorrow + 26 * hour,
      endsAt: tomorrow + 28 * hour,
      updatedAt: now - 5 * hour,
      href: "https://status.example.com/maintenance/mnt-311",
    },
  ];
  return all.filter((item) => item.regions?.includes(region));
}
