import type { Resource, ResourceKind, ResourceStatus } from "./types";

/** Regions the sample list can filter by. The host owns this list. */
export const regions = [
  "us-east-1",
  "us-west-2",
  "eu-central-1",
  "ap-southeast-1",
] as const;

export const kinds: ResourceKind[] = [
  "compute",
  "database",
  "cache",
  "queue",
  "storage",
];

const prefixes: Record<ResourceKind, string> = {
  compute: "vm",
  database: "db",
  cache: "redis",
  queue: "stream",
  storage: "bucket",
};

const names = [
  "edge-proxy",
  "orders-db",
  "session-cache",
  "events-queue",
  "assets-bucket",
  "billing-api",
  "search-index",
  "audit-log",
  "media-transform",
  "metrics-store",
  "notify-worker",
  "ledger-db",
];

const owners = [
  "platform",
  "payments",
  "search",
  "growth",
  "observability",
  "identity",
];

const day = 86_400_000;

/** A fixed-seed generator, so every run and every screenshot looks the same. */
function random(seed: number) {
  let state = seed;
  return () => (state = (state * 16_807) % 2_147_483_647) / 2_147_483_647;
}

const statusFor = (roll: number): ResourceStatus =>
  roll < 0.74
    ? "running"
    : roll < 0.86
      ? "degraded"
      : roll < 0.94
        ? "provisioning"
        : "stopped";

/**
 * Synthetic rows for the sample list. This is the "synthetic" fixture. Swap
 * this module for your own data, or fetch it through the adapter instead.
 */
export function generateResources(count = 42): Resource[] {
  const next = random(97);
  const base = Date.now();
  return Array.from({ length: count }, (_, index) => {
    const kind = kinds[Math.floor(next() * kinds.length)];
    const created = base - Math.floor(next() * 120) * day;
    return {
      id: `${prefixes[kind]}-${1000 + index}`,
      name: `${names[index % names.length]}-${index + 1}`,
      kind,
      region: regions[Math.floor(next() * regions.length)],
      status: statusFor(next()),
      owner: owners[Math.floor(next() * owners.length)],
      replicas: 1 + Math.floor(next() * 8),
      monthlyCost: Math.round((40 + next() * 1960) * 100) / 100,
      createdAt: new Date(created).toISOString(),
      updatedAt: new Date(
        created + Math.floor(next() * 14) * day + 3_600_000,
      ).toISOString(),
    };
  });
}

/** The "empty" fixture: a list with nothing to show. */
export const emptyFixture: readonly Resource[] = [];

/** The "error" fixture message: a list that could not be loaded. */
export const errorFixtureMessage = "The resource service could not be reached.";
