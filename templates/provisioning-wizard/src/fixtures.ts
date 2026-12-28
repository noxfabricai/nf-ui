import {
  kinds,
  type CostEstimate,
  type Job,
  type Kind,
  type ProvisioningOptions,
  type ResourceDetail,
  type ResourceState,
  type ResourceSummary,
  type ResourceValues,
} from "./types";

const hour = 3_600_000;
const day = 24 * hour;
const now = Date.now();

const computePrices: Record<string, number> = {
  "Small · 1 vCPU, 1 GB": 12,
  "Medium · 2 vCPU, 4 GB": 38,
  "Large · 4 vCPU, 8 GB": 76,
};
const databasePrices: Record<string, number> = {
  "Small · 2 vCPU, 4 GB": 45,
  "Medium · 4 vCPU, 16 GB": 140,
  "Large · 8 vCPU, 32 GB": 280,
};

export const options: ProvisioningOptions = {
  regions: ["us-east-1", "eu-central-1", "ap-northeast-1"],
  computeSizes: Object.keys(computePrices),
  databaseSizes: Object.keys(databasePrices),
  databaseVersions: ["PostgreSQL 18", "PostgreSQL 17"],
};

const cents = (value: number) => Math.round(value * 100) / 100;

/** The same values always cost the same, so the ID follows from them. */
export function estimate(values: ResourceValues): CostEstimate {
  const items: CostEstimate["items"] = [];
  const add = (label: string, monthly: number) =>
    items.push({ label, monthly: cents(monthly) });
  if (values.kind === kinds.database) {
    const copies = values.availability === "Three zones" ? 3 : 1;
    const storage = Number(values.storage) || 0;
    add("Database instances", (databasePrices[String(values.size)] ?? 0) * copies);
    add("Storage", storage * 0.115 * copies);
    add("Backups", storage * 0.02 * ((Number(values.retention) || 0) / 7));
  } else {
    const count = Number(values.instances) || 0;
    add("Instances", (computePrices[String(values.size)] ?? 0) * count);
    if (values.access === "Public") add("Load balancer", 18);
  }
  const monthly = cents(items.reduce((sum, item) => sum + item.monthly, 0));
  return { id: `est_${values.region}_${monthly}`, currency: "USD", monthly, items };
}

const labels: Record<string, string> = {
  size: "Size",
  instances: "Instances",
  access: "Access",
  domain: "Domain",
  version: "Version",
  storage: "Storage (GB)",
  availability: "Availability",
  retention: "Backup retention (days)",
};

/** One creation. Its stages follow from the time since it started. */
type Creation = {
  id: string;
  name: string;
  createdAt: number;
  createdBy: string;
  values: ResourceValues;
  startedAt: number;
  /** The stage that fails until people retry it. */
  failsAt?: number;
};

const stageLabels: Record<Kind, string[]> = {
  "Web service": [
    "Check quotas",
    "Start instances",
    "Configure the load balancer",
    "Run health checks",
  ],
  "Background worker": ["Check quotas", "Start instances", "Run health checks"],
  "PostgreSQL database": [
    "Check quotas",
    "Allocate storage",
    "Start the database",
    "Take the first backup",
  ],
};
const stageTime = 1_500;

const kindOf = ({ values }: Creation) => values.kind as Kind;
const stageIdsOf = (creation: Creation) =>
  stageLabels[kindOf(creation)].map((_, index) => `${creation.id}:${index}`);

export function stageOf(creation: Creation, id: string): Job {
  const index = Number(id.slice(creation.id.length + 1));
  const { failsAt, startedAt } = creation;
  const elapsed = Date.now() - startedAt - index * stageTime;
  const stage = { id, label: stageLabels[kindOf(creation)][index] };
  if (elapsed < 0 || (failsAt !== undefined && index > failsAt))
    return { ...stage, state: "queued" };
  if (index === failsAt && elapsed > stageTime / 2)
    return { ...stage, state: "failed", canRetry: true };
  return elapsed < stageTime
    ? {
        ...stage,
        state: "running",
        progress: Math.floor((elapsed / stageTime) * 10) * 10,
      }
    : { ...stage, state: "completed" };
}

/** Starts a failed stage again. The ones before it stay completed. */
export function retry(creation: Creation, id: string) {
  const index = Number(id.slice(creation.id.length + 1));
  if (creation.failsAt !== index) return;
  creation.failsAt = undefined;
  creation.startedAt = Date.now() - index * stageTime;
}

function stateOf(creation: Creation): ResourceState {
  const states = stageIdsOf(creation).map((id) => stageOf(creation, id).state);
  if (states.includes("failed")) return "failed";
  return states.every((state) => state === "completed")
    ? "running"
    : "creating";
}

export function summaryOf(creation: Creation): ResourceSummary {
  const { id, name, values, createdAt } = creation;
  return {
    id,
    name,
    kind: kindOf(creation),
    region: String(values.region),
    state: stateOf(creation),
    monthlyCost: estimate(values).monthly,
    createdAt: new Date(createdAt).toISOString(),
  };
}

export const detailOf = (creation: Creation): ResourceDetail => ({
  summary: summaryOf(creation),
  createdBy: creation.createdBy,
  settings: Object.entries(labels).flatMap(([key, label]) =>
    creation.values[key] === undefined
      ? []
      : [{ label, value: String(creation.values[key]) }],
  ),
  stageIds: stageIdsOf(creation),
});

export function newResource(
  { password: _, ...values }: ResourceValues,
  count: number,
): Creation {
  const time = Date.now();
  return {
    id: "res_" + (4_100 + count),
    name: String(values.name),
    createdAt: time,
    createdBy: "Olivia Chen",
    values,
    startedAt: time,
  };
}

/** The "synthetic" fixture. IDs stay the same, and times are relative to now. */
export function resources(): Creation[] {
  const web = { size: "Medium · 2 vCPU, 4 GB", instances: 3 };
  const database = {
    kind: kinds.database,
    size: "Medium · 4 vCPU, 16 GB",
    version: "PostgreSQL 18",
    availability: "Three zones",
    storage: 200,
    retention: 14,
  };
  const all: [string, string, ResourceValues, number, number?][] = [
    [
      "reports-db",
      "James Okafor",
      { ...database, region: "eu-central-1", availability: "Single zone" },
      2 * hour,
      1,
    ],
    [
      "storefront",
      "Olivia Chen",
      {
        ...web,
        kind: kinds.web,
        region: "us-east-1",
        access: "Public",
        domain: "shop.acme.example",
      },
      6 * day,
    ],
    ["orders-db", "Sofia Marin", { ...database, region: "us-east-1" }, 9 * day],
    [
      "email-sender",
      "Olivia Chen",
      {
        kind: kinds.worker,
        region: "us-east-1",
        size: "Small · 1 vCPU, 1 GB",
        instances: 2,
      },
      21 * day,
    ],
    [
      "payments-api",
      "James Okafor",
      { ...web, kind: kinds.web, region: "eu-central-1", access: "Private" },
      34 * day,
    ],
  ];
  return all.map(([name, createdBy, values, age, failsAt], index) => ({
    id: "res_" + (4_000 + all.length - index),
    name,
    createdBy,
    values,
    createdAt: now - age,
    startedAt: now - age,
    failsAt,
  }));
}
