import "server-only";
import { errorFixtureMessage, generateResources } from "./fixtures";
import type { Source } from "./query";
import type { Resource, ResourceKind } from "./types";

export type ListResourcesParams = {
  search: string;
  region: string;
  page: number;
  pageSize: number;
};

export type ListResourcesResult = {
  rows: Resource[];
  /** Every matching record, not only the page in `rows`. */
  total: number;
  /** The page in `rows`. It is the last page when the request was past it. */
  page: number;
};

export type CreateResourceInput = {
  name: string;
  kind: ResourceKind;
};

/**
 * The boundary between this console and your backend. It runs only on the
 * server, so credentials and authorization stay there. Replace
 * `createInMemoryAdapter` with one that calls your API:
 *
 * - `listResources` returns one page of rows and the total.
 * - `getResource` returns one record, or null for the not found page.
 * - `createResource` stores a record and returns it. The server decides the
 *   ID, region, cost and status.
 *
 * Throw a ResourceServiceError for failures that people can retry. Its message
 * is shown to them. Any other error goes to `app/error.tsx` without details.
 */
export type ResourceAdapter = {
  listResources(params: ListResourcesParams): Promise<ListResourcesResult>;
  getResource(id: string): Promise<Resource | null>;
  createResource(input: CreateResourceInput): Promise<Resource>;
};

export class ResourceServiceError extends Error {
  override name = "ResourceServiceError";
}

/**
 * Pages and server actions can load this module separately, so the sample data
 * is kept on globalThis. Everyone who uses the server shares it, and a restart
 * clears it.
 */
const store = globalThis as typeof globalThis & {
  sampleResources?: Resource[];
};
const resources = (store.sampleResources ??= generateResources());

/** Sample data with the latency of a real request. */
function createInMemoryAdapter(source: Source): ResourceAdapter {
  const request = async () => {
    await new Promise((resolve) => setTimeout(resolve, 220));
    if (source === "error") throw new ResourceServiceError(errorFixtureMessage);
  };
  return {
    async listResources({ search, region, page, pageSize }) {
      await request();
      const text = search.toLowerCase();
      const matches = (source === "empty" ? [] : resources).filter(
        (row) =>
          (!region || row.region === region) &&
          [row.name, row.id, row.owner].some((value) =>
            value.toLowerCase().includes(text),
          ),
      );
      const lastPage = Math.max(1, Math.ceil(matches.length / pageSize));
      const shown = Math.min(page, lastPage);
      return {
        rows: matches.slice((shown - 1) * pageSize, shown * pageSize),
        total: matches.length,
        page: shown,
      };
    },
    async getResource(id) {
      await request();
      return resources.find((row) => row.id === id) ?? null;
    },
    async createResource({ name, kind }) {
      await request();
      const now = new Date().toISOString();
      const created: Resource = {
        id: `new-${1000 + resources.length}`,
        name,
        kind,
        region: "us-east-1",
        status: "provisioning",
        owner: "platform",
        replicas: 1,
        monthlyCost: 0,
        createdAt: now,
        updatedAt: now,
      };
      resources.unshift(created);
      return created;
    },
  };
}

/** The one place that chooses the backend. Pages and actions call this. */
export function getAdapter(source: Source = "synthetic"): ResourceAdapter {
  return createInMemoryAdapter(source);
}
