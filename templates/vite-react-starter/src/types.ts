/** A record shown in the sample list. Replace the fields with your own shape. */
export type ResourceKind =
  | "compute"
  | "database"
  | "cache"
  | "queue"
  | "storage";

export type ResourceStatus =
  | "running"
  | "degraded"
  | "stopped"
  | "provisioning";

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
