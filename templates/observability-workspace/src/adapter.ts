import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
import type {
  LogSink,
  Metrics,
  RequestSummary,
  TimeRange,
  TimeWindow,
  Trace,
} from "./types";

type Options = { signal?: AbortSignal };

/** What every panel shows. Each read gets the same one. */
export type Query = {
  /** Every service when it is not set. */
  service?: string;
  /** Epoch milliseconds in UTC. The end is exclusive. */
  range: TimeWindow;
};

/**
 * The boundary between the workspace and your backend. Each panel calls one
 * method, so a service that fails leaves the others working.
 *
 * - Check on the server that the session can read the service.
 * - Forward `signal` to fetch, so a new range cancels the reads of the old one.
 * - Throw an Error to show its message with a Retry button.
 */
export type ObservabilityAdapter = {
  /** Null while there is nothing to measure. */
  getMetrics(
    params: { service?: string; range: TimeRange },
    options?: Options,
  ): Promise<Metrics | null>;
  /** Newest first. */
  listRequests(
    params: Query & { limit: number },
    options?: Options,
  ): Promise<RequestSummary[]>;
  /** Null when there is no trace for the ID. The time range does not apply. */
  getTrace(correlationId: string, options?: Options): Promise<Trace | null>;
  /**
   * Sends the records of the range, oldest first, and returns the cleanup. With
   * `isLive`, new records follow until the cleanup runs.
   */
  subscribeToLogs(
    params: Query & { correlationId?: string; isLive: boolean },
    sink: LogSink,
  ): () => void;
};

/** Sample data in the memory of the page. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): ObservabilityAdapter {
  const request = async (service: string, signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error(`The ${service} service could not be reached.`);
  };
  return {
    async getMetrics(params, options) {
      await request("metrics", options?.signal);
      return source === "empty" ? null : fixtures.metrics(params);
    },
    async listRequests(params, options) {
      await request("trace", options?.signal);
      return source === "empty" ? [] : fixtures.requests(params);
    },
    async getTrace(correlationId, options) {
      await request("trace", options?.signal);
      return source === "empty" ? null : fixtures.trace(correlationId);
    },
    subscribeToLogs({ isLive, ...query }, sink) {
      const controller = new AbortController();
      let timer: ReturnType<typeof setInterval> | undefined;
      request("log", controller.signal).then(
        () => {
          if (controller.signal.aborted || source === "empty") return;
          let end = isLive ? Date.now() : query.range.end;
          const { start } = query.range;
          sink.append(fixtures.logs({ ...query, range: { start, end } }));
          if (!isLive) return;
          timer = setInterval(() => {
            const next = Date.now();
            const range = { start: end, end: next };
            const batch = fixtures.logs({ ...query, range });
            end = next;
            if (batch.length) sink.append(batch);
          }, 1000);
        },
        () => {
          if (!controller.signal.aborted) sink.disconnected();
        },
      );
      return () => {
        controller.abort();
        clearInterval(timer);
      };
    },
  };
}
