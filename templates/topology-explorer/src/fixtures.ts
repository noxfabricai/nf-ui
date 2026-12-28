import type { Group, Resource } from "./types";

const hour = 60 * 60_000;
const now = Date.now();

/** The environments the sample session can open. The first is the default. */
export const environments = ["Production", "Staging"];

export const groups: Group[] = [
  { id: "networking", label: "Networking" },
  { id: "compute", label: "Compute" },
  { id: "data", label: "Data" },
  { id: "messaging", label: "Messaging" },
];

type SampleResource = Resource & { group: string; dependsOn: string[] };

const container = (image: string, replicas: number) => ({
  image,
  replicas: { min: replicas, max: replicas * 3 },
  resources: { cpu: "500m", memory: "1Gi" },
});

const production: (Omit<SampleResource, "region" | "updatedAt"> & {
  /** Hours since the last change. */
  age: number;
})[] = [
  {
    id: "orders-db",
    label: "Orders database",
    group: "data",
    type: "PostgreSQL database",
    health: "healthy",
    owner: "Data platform",
    age: 312,
    dependsOn: [],
    configuration: {
      version: "17.2",
      storageGb: 500,
      backups: { retentionDays: 14, window: "02:00-03:00 UTC" },
    },
  },
  {
    id: "payments-cache",
    label: "Payments cache",
    group: "data",
    type: "Redis cache",
    health: "healthy",
    owner: "Data platform",
    age: 96,
    dependsOn: [],
    configuration: { version: "8.0", memoryGb: 8, eviction: "allkeys-lru" },
  },
  {
    id: "order-events",
    label: "Order events",
    group: "messaging",
    type: "Message queue",
    health: "healthy",
    owner: "Data platform",
    age: 540,
    dependsOn: [],
    configuration: { partitions: 12, retentionHours: 72 },
  },
  {
    id: "orders-replica",
    label: "Orders read replica",
    group: "data",
    type: "PostgreSQL replica",
    health: "degraded",
    owner: "Data platform",
    age: 2,
    dependsOn: ["orders-db"],
    configuration: { version: "17.2", storageGb: 500, lagSeconds: 41 },
  },
  {
    id: "payments-api",
    label: "Payments API",
    group: "compute",
    type: "Container service",
    health: "healthy",
    owner: "Payments",
    age: 28,
    dependsOn: ["orders-db", "payments-cache", "order-events"],
    configuration: container("payments-api:1.88.0", 3),
  },
  {
    id: "email-worker",
    label: "Email worker",
    group: "compute",
    type: "Container service",
    health: "healthy",
    owner: "Messaging",
    age: 51,
    dependsOn: ["order-events"],
    configuration: container("email-worker:3.4.1", 2),
  },
  {
    id: "inventory-api",
    label: "Inventory API",
    group: "compute",
    type: "Container service",
    health: "healthy",
    owner: "Fulfillment",
    age: 5,
    dependsOn: ["orders-replica"],
    configuration: container("inventory-api:1.31.0", 3),
  },
  {
    id: "checkout-api",
    label: "Checkout API",
    group: "compute",
    type: "Container service",
    health: "healthy",
    owner: "Storefront",
    age: 1,
    dependsOn: ["payments-api", "inventory-api"],
    configuration: container("checkout-api:2.14.0", 6),
  },
  {
    id: "edge-gateway",
    label: "Edge gateway",
    group: "networking",
    type: "Load balancer",
    health: "healthy",
    owner: "Platform",
    age: 720,
    dependsOn: ["checkout-api"],
    configuration: { protocol: "HTTPS", port: 443, idleTimeoutSeconds: 60 },
  },
];

/** Staging has no read replica, and nothing that needs one. */
const productionOnly = ["orders-replica", "inventory-api", "email-worker"];

export function resources(environment: string): SampleResource[] {
  const isStaging = environment === "Staging";
  const isUsed = (id: string) => !isStaging || !productionOnly.includes(id);
  return production
    .filter(({ id }) => isUsed(id))
    .map(({ age, dependsOn, ...resource }) => ({
      ...resource,
      dependsOn: dependsOn.filter(isUsed),
      region: isStaging ? "eu-central-1" : "us-east-1",
      updatedAt: new Date(now - age * hour).toISOString(),
    }));
}
