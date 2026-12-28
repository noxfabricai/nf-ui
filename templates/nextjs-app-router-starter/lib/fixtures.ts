import {
  kinds,
  regions,
  type Resource,
  type ResourceKind,
  type ResourceStatus,
} from "./types";

const prefixes: Record<ResourceKind, string> = {
  compute: "vm",
  database: "db",
  cache: "redis",
  queue: "stream",
  storage: "bucket",
};

const names: Record<ResourceKind, readonly string[]> = {
  compute: ["edge-proxy", "billing-api", "media-transform", "notify-worker"],
  database: ["orders-db", "ledger-db", "accounts-db"],
  cache: ["session-cache", "catalog-cache"],
  queue: ["events-queue", "email-queue"],
  storage: ["assets-bucket", "audit-archive", "exports-bucket"],
};

const owners = [
  "platform",
  "payments",
  "search",
  "growth",
  "observability",
  "identity",
];

const hour = 3_600_000;
const day = 24 * hour;
/** A fixed date, so every run and every screenshot looks the same. */
const latest = Date.UTC(2026, 10, 30, 16, 20);

/** A fixed-seed generator. */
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

/** The "synthetic" fixture, most recently updated first. */
export function generateResources(count = 42): Resource[] {
  const next = random(97);
  const pick = <T>(values: readonly T[]) =>
    values[Math.floor(next() * values.length)];
  return Array.from({ length: count }, (_, index) => {
    const kind = pick(kinds);
    const updated = latest - index * 7 * hour - Math.floor(next() * 5 * hour);
    return {
      id: `${prefixes[kind]}-${1000 + index}`,
      name: `${pick(names[kind])}-${index + 1}`,
      kind,
      region: pick(regions),
      status: statusFor(next()),
      owner: pick(owners),
      replicas: 1 + Math.floor(next() * 8),
      monthlyCost: Math.round((40 + next() * 1960) * 100) / 100,
      createdAt: new Date(
        updated - Math.ceil(next() * 120) * day,
      ).toISOString(),
      updatedAt: new Date(updated).toISOString(),
    };
  });
}

/** The "error" fixture message: a service that could not be reached. */
export const errorFixtureMessage = "The resource service could not be reached.";
