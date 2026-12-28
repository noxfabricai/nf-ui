export const kinds = [
  "compute",
  "database",
  "cache",
  "queue",
  "storage",
] as const;
export type ResourceKind = (typeof kinds)[number];

/** Regions the sample list can filter by. The host owns this list. */
export const regions = [
  "us-east-1",
  "us-west-2",
  "eu-central-1",
  "ap-southeast-1",
] as const;

export type ResourceStatus =
  | "running"
  | "degraded"
  | "stopped"
  | "provisioning";

/** A record shown in the sample list. Replace the fields with your own shape. */
export type Resource = {
  id: string;
  name: string;
  kind: ResourceKind;
  region: string;
  status: ResourceStatus;
  owner: string;
  replicas: number;
  /** In major currency units, so 1234.5 is $1,234.50. */
  monthlyCost: number;
  /** ISO instant. Keep instants in UTC and format them for people. */
  createdAt: string;
  updatedAt: string;
};
