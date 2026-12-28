import type { RollbackParams } from "./adapter";
import type {
  ChangePlan,
  Job,
  ResourceNode,
  Revision,
  ServiceSummary,
} from "./types";

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;
const now = Date.now();
const iso = (time: number) => new Date(time).toISOString();

type Deployed = {
  id: string;
  service: string;
  label: string;
  current: string;
  /** When the first stage began. */
  startedAt: number;
  deployedBy: string;
  hasFailed?: boolean;
  revisions: Revision[];
};

/** Short, so that the progress can be watched. */
const stages = [
  { id: "prepare", label: "Prepare image", duration: 2 * second },
  { id: "canary", label: "Canary, 10% of traffic", duration: 5 * second },
  { id: "rollout", label: "All traffic", duration: 6 * second },
  { id: "verify", label: "Health checks", duration: 3 * second },
];
const totalDuration = stages.reduce((sum, stage) => sum + stage.duration, 0);

/** A rollback to this one is rejected. */
export const expiredRevision = "r41";

const checkoutRevisions: Revision[] = [
  {
    id: "r47",
    summary: "Retry payments that time out",
    commit: "9f3c1ab",
    author: "Olivia Chen",
    createdAt: iso(now - 38 * minute),
    config: {
      image: "checkout-api:2.14.0",
      replicas: 6,
      resources: { cpu: "1000m", memory: "1Gi" },
      variables: {
        PAYMENT_TIMEOUT_MS: 8000,
        PAYMENT_RETRIES: 3,
        LOG_LEVEL: "info",
      },
      healthCheck: { path: "/healthz", intervalSeconds: 10 },
    },
  },
  {
    id: "r46",
    summary: "Raise the memory limit",
    commit: "41d7e02",
    author: "James Okafor",
    createdAt: iso(now - 2 * day - 3 * hour),
    config: {
      image: "checkout-api:2.13.2",
      replicas: 6,
      resources: { cpu: "500m", memory: "1Gi" },
      variables: { PAYMENT_TIMEOUT_MS: 3000, LOG_LEVEL: "info" },
      healthCheck: { path: "/healthz", intervalSeconds: 10 },
    },
  },
  {
    id: "r45",
    summary: "Add the discount service",
    commit: "c08b5f7",
    author: "Sofia Marin",
    createdAt: iso(now - 6 * day),
    config: {
      image: "checkout-api:2.13.0",
      replicas: 4,
      resources: { cpu: "500m", memory: "512Mi" },
      variables: { PAYMENT_TIMEOUT_MS: 3000, LOG_LEVEL: "info" },
      healthCheck: { path: "/healthz", intervalSeconds: 10 },
    },
  },
  {
    id: "r41",
    summary: "Move to the new base image",
    commit: "77ae914",
    author: "Release pipeline",
    createdAt: iso(now - 96 * day),
    config: {
      image: "checkout-api:2.9.4",
      replicas: 4,
      resources: { cpu: "500m", memory: "512Mi" },
      variables: { PAYMENT_TIMEOUT_MS: 3000, LOG_LEVEL: "debug" },
      healthCheck: { path: "/health", intervalSeconds: 30 },
    },
  },
];

/** The latest two revisions of the other services. */
const revisionsOf = (service: string, latest: number, age: number) =>
  [0, 1].map((back): Revision => {
    const number = latest - back;
    return {
      id: "r" + number,
      summary: back ? "Update dependencies" : "Tune the connection pool",
      commit: (number * 7_654_321).toString(16).padStart(7, "0").slice(0, 7),
      author: back ? "Release pipeline" : "James Okafor",
      createdAt: iso(now - age - back * 5 * day),
      config: {
        image: `${service}:1.${number}.0`,
        replicas: 3,
        variables: { POOL_SIZE: back ? 20 : 40, LOG_LEVEL: "info" },
      },
    };
  });

/** New records for each adapter, because rollbacks change them. */
export const deployments = (): Deployed[] => [
  {
    id: "dep_1204",
    service: "checkout-api",
    label: "Checkout API",
    current: "r47",
    startedAt: now - 38 * minute,
    deployedBy: "Olivia Chen",
    revisions: checkoutRevisions,
  },
  {
    id: "dep_1207",
    service: "payments-api",
    label: "Payments API",
    current: "r88",
    startedAt: Date.now(),
    deployedBy: "James Okafor",
    revisions: revisionsOf("payments-api", 88, 4 * minute),
  },
  {
    id: "dep_1198",
    service: "inventory-api",
    label: "Inventory API",
    current: "r31",
    startedAt: now - 5 * hour,
    deployedBy: "Release pipeline",
    hasFailed: true,
    revisions: revisionsOf("inventory-api", 31, 5 * hour),
  },
  {
    id: "dep_1176",
    service: "web-storefront",
    label: "Web storefront",
    current: "r120",
    startedAt: now - 3 * day,
    deployedBy: "Sofia Marin",
    revisions: revisionsOf("web-storefront", 120, 3 * day),
  },
];

export const stageIdsOf = (record: Deployed) =>
  stages.map((stage) => record.id + ":" + stage.id);

/** The stages run one after the other. */
export function stageOf(record: Deployed, id: string): Job {
  const index = stageIdsOf(record).indexOf(id);
  const { label, duration } = stages[index];
  const job = { id, label };
  if (record.hasFailed && index >= 2)
    return { ...job, state: index === 2 ? "failed" : "canceled" };
  const before = stages
    .slice(0, index)
    .reduce((sum, stage) => sum + stage.duration, 0);
  const elapsed = Date.now() - record.startedAt - before;
  if (elapsed < 0) return { ...job, state: "queued" };
  if (elapsed >= duration) return { ...job, state: "completed" };
  return { ...job, state: "running", progress: (100 * elapsed) / duration };
}

export const summaryOf = (record: Deployed): ServiceSummary => ({
  id: record.service,
  label: record.label,
  state: record.hasFailed
    ? "failed"
    : Date.now() - record.startedAt < totalDuration
      ? "deploying"
      : "live",
  revision: record.current,
  deployedAt: iso(record.startedAt),
  deployedBy: record.deployedBy,
});

let lastId = 1207;
export function startRollback(record: Deployed, revision: string) {
  lastId += 1;
  record.id = "dep_" + lastId;
  record.current = revision;
  record.startedAt = Date.now();
  record.deployedBy = "You";
  record.hasFailed = false;
}

/** The same rollback always gets the same plan. */
export const plan = ({ service, from, to }: RollbackParams): ChangePlan => ({
  id: ["plan", service, from, to].join("_"),
  changes: [
    { resource: service + "/deployment", action: "update" },
    { resource: service + "/config", action: "replace" },
  ],
  downtimeMinutes: 0,
  monthlyDelta: service === "checkout-api" ? -42 : 0,
  currency: "USD",
});

export const dependencies: ResourceNode[] = [
  { id: "orders-db", label: "Orders database", dependsOn: [] },
  { id: "payments-api", label: "Payments API", dependsOn: ["orders-db"] },
  { id: "inventory-api", label: "Inventory API", dependsOn: ["orders-db"] },
  {
    id: "checkout-api",
    label: "Checkout API",
    dependsOn: ["payments-api", "inventory-api"],
  },
  {
    id: "web-storefront",
    label: "Web storefront",
    dependsOn: ["checkout-api"],
  },
  {
    id: "mobile-gateway",
    label: "Mobile gateway",
    dependsOn: ["checkout-api"],
  },
];
