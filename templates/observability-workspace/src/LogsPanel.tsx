"use client";
import { useCallback, type RefObject } from "react";
import { LiveLogViewer, Panel, type LogSink } from "@noxfabric/ui";
import type { ObservabilityAdapter } from "./adapter";
import type { TimeRange } from "./types";

/** The records of the range. New ones follow while the range is live. */
export function LogsPanel({
  ref,
  adapter,
  service,
  range,
  isLive,
  correlationId,
}: {
  ref: RefObject<HTMLElement | null>;
  adapter: ObservabilityAdapter;
  service?: string;
  range: TimeRange;
  isLive: boolean;
  correlationId: string;
}) {
  const { start, end } = range;
  const subscribe = useCallback(
    (sink: LogSink) =>
      adapter.subscribeToLogs(
        {
          service,
          range: { start, end },
          correlationId: correlationId || undefined,
          isLive,
        },
        sink,
      ),
    [adapter, service, start, end, correlationId, isLive],
  );
  return (
    <Panel
      ref={ref}
      tabIndex={-1}
      aria-label="Logs"
      title="Logs"
      description={
        correlationId
          ? `Only the records of ${correlationId}.`
          : "Open a record to see its correlation ID."
      }
    >
      <LiveLogViewer
        // The viewer keeps its records, so other filters need a new one.
        key={[service, start, end, correlationId, isLive].join()}
        subscribe={subscribe}
        messages={{
          waiting: "No logs yet",
          ...(!isLive && { live: "Fixed time range" }),
        }}
      />
    </Panel>
  );
}
