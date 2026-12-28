import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
import type {
  CostEstimate,
  Job,
  ProvisioningOptions,
  ResourceDetail,
  ResourceSummary,
  ResourceValues,
} from "./types";

type Options = { signal?: AbortSignal };

/**
 * The boundary between the wizard and your backend.
 *
 * - Check on the server that the session can create the resource, and validate
 *   every value again. The browser can send anything.
 * - Forward `signal` to fetch, so a new page cancels the reads of the old one.
 * - Throw an Error to show its message, with a way to try again.
 */
export type ProvisioningAdapter = {
  /** Newest first. */
  listResources(options?: Options): Promise<ResourceSummary[]>;
  /** The regions, sizes and versions that this session can choose. */
  getOptions(options?: Options): Promise<ProvisioningOptions>;
  /** Only the values of the steps that apply. Changes nothing. */
  estimateCost(
    values: ResourceValues,
    options?: Options,
  ): Promise<CostEstimate>;
  /**
   * Resolves when the creation has started, not when it has ended. Reject an
   * estimate that has expired. The same `requestId` comes again when people
   * retry, so return the first resource instead of creating a second one.
   */
  createResource(request: {
    values: ResourceValues;
    estimateId: string;
    requestId: string;
  }): Promise<{ id: string }>;
  /** Null when there is no such resource. */
  getResource(id: string, options?: Options): Promise<ResourceDetail | null>;
  /**
   * Sends the state of a stage at once and after every change, also after a
   * retry, and returns the cleanup.
   */
  subscribeToStage(id: string, update: (stage: Job) => void): () => void;
  /** Resolves when the failed stage has started again. */
  retryStage(id: string): Promise<void>;
};

/** Sample data in the memory of the page. A reload removes new resources. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): ProvisioningAdapter {
  const records = source === "empty" ? [] : fixtures.resources();
  const requests = new Map<string, string>();
  const request = async (signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error("The provisioning service could not be reached.");
  };
  const recordOf = (stageId: string) => {
    const record = records.find(({ id }) => stageId.startsWith(id + ":"));
    if (!record) throw new Error("There is no such stage.");
    return record;
  };
  return {
    async listResources(options) {
      await request(options?.signal);
      return records.map(fixtures.summaryOf);
    },
    async getOptions(options) {
      await request(options?.signal);
      return fixtures.options;
    },
    async estimateCost(values, options) {
      await request(options?.signal);
      return fixtures.estimate(values);
    },
    async createResource({ values, estimateId, requestId }) {
      await request();
      const known = requests.get(requestId);
      if (known) return { id: known };
      if (estimateId !== fixtures.estimate(values).id)
        throw new Error("The price has changed. Review the new estimate.");
      if (records.some(({ name }) => name === values.name))
        throw new Error(`The name ${values.name} is taken. Choose another one.`);
      const record = fixtures.newResource(values, records.length);
      records.unshift(record);
      requests.set(requestId, record.id);
      return { id: record.id };
    },
    async getResource(id, options) {
      await request(options?.signal);
      const record = records.find((item) => item.id === id);
      return record ? fixtures.detailOf(record) : null;
    },
    subscribeToStage(id, update) {
      const record = recordOf(id);
      let sent = "";
      const send = () => {
        const stage = fixtures.stageOf(record, id);
        const state = JSON.stringify(stage);
        if (state === sent) return;
        sent = state;
        update(stage);
      };
      send();
      const timer = setInterval(send, 300);
      return () => clearInterval(timer);
    },
    async retryStage(id) {
      await request();
      fixtures.retry(recordOf(id), id);
    },
  };
}
