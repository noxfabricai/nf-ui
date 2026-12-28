import { emptyFixture, errorFixtureMessage, generateResources } from "./fixtures";
import type { Resource, ResourceKind } from "./types";

/**
 * The data sources this starter can show. "empty" and "error" exist so the two
 * states a real list must design for are one click away.
 */
export type Scenario = "synthetic" | "empty" | "error";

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
};

export type CreateResourceInput = {
  name: string;
  kind: ResourceKind;
};

/**
 * The boundary between this screen and your backend. The host owns every read
 * and write, so authorization, validation and persistence stay behind it. The
 * list is server-paged: it returns one page of rows and the total.
 *
 * Replace `createInMemoryAdapter` with one that calls your API:
 * - `listResources` maps a list endpoint to `{ rows, total }`. Forward the
 *   `signal` to `fetch` so a new query cancels the one still in flight, and
 *   throw to raise the error state the screen already handles.
 * - `createResource` posts the new record and returns what the server stored.
 *   The server decides the ID, region, cost and status; never trust the
 *   browser for those.
 */
export type ResourceAdapter = {
  listResources(
    params: ListResourcesParams,
    options?: { signal?: AbortSignal },
  ): Promise<ListResourcesResult>;
  createResource(input: CreateResourceInput): Promise<Resource>;
};

/**
 * The synthetic dataset lives outside the adapter, so a resource you create
 * stays in the list after the view switches back to synthetic data.
 */
const syntheticStore: Resource[] = generateResources();
let createdCount = 0;

/**
 * A host-owned adapter over synthetic data. It is the default in `main.tsx`
 * and is safe to keep for demos and tests.
 */
export function createInMemoryAdapter(
  scenario: Scenario = "synthetic",
): ResourceAdapter {
  // Give the demo the latency of a real request so loading states are visible.
  const settle = (signal?: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      const timer = setTimeout(resolve, 220);
      signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      });
    });

  return {
    async listResources({ search, region, page, pageSize }, options) {
      await settle(options?.signal);
      if (scenario === "error") throw new Error(errorFixtureMessage);
      if (scenario === "empty") return { rows: [...emptyFixture], total: 0 };
      const query = search.trim().toLowerCase();
      const matches = syntheticStore.filter(
        (row) =>
          (!region || row.region === region) &&
          (!query ||
            row.name.toLowerCase().includes(query) ||
            row.id.toLowerCase().includes(query) ||
            row.owner.toLowerCase().includes(query)),
      );
      const start = (page - 1) * pageSize;
      return {
        rows: matches.slice(start, start + pageSize),
        total: matches.length,
      };
    },
    async createResource({ name, kind }) {
      await settle();
      createdCount += 1;
      const now = new Date().toISOString();
      const row: Resource = {
        id: `${kind.slice(0, 2)}-${9000 + createdCount}`,
        name: name.trim(),
        kind,
        region: "us-east-1",
        status: "provisioning",
        owner: "platform",
        replicas: 1,
        monthlyCost: 0,
        createdAt: now,
        updatedAt: now,
      };
      syntheticStore.unshift(row);
      return row;
    },
  };
}
