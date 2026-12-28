import type { LogEntry, LogSink, TraceSpan } from "@noxfabric/ui";
import type { Sample, TimeRange, TimeWindow } from "@noxfabric/ui/models";

export type { LogEntry, LogSink, Sample, TimeRange, TimeWindow };

export type Service = { id: string; label: string };

/** Samples of the range, and of the comparison period when there is one. */
export type Metrics = {
  /** Successful requests for each sample. */
  succeeded: Sample[];
  /** Failed requests for each sample. */
  failed: Sample[];
  /** Milliseconds. */
  median: Sample[];
  /** Milliseconds. */
  p95: Sample[];
};

/** One request. Its correlation ID is also on its trace and its logs. */
export type RequestSummary = {
  correlationId: string;
  /** ISO instant. Keep instants in UTC and format them for people. */
  time: string;
  route: string;
  outcome: "succeeded" | "failed";
  /** Milliseconds. */
  duration: number;
};

/** The screen adds the link to the logs of each span. */
export type Span = Omit<TraceSpan, "logsHref"> & { service: string };

export type Trace = {
  correlationId: string;
  route: string;
  /** Epoch milliseconds. */
  start: number;
  spans: Span[];
};
