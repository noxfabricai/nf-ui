"use client";
import { useCallback, type MouseEvent, type RefObject } from "react";
import {
  CopyButton,
  EmptyState,
  LinkButton,
  Notice,
  Panel,
  Skeleton,
  TraceWaterfall,
} from "@noxfabric/ui";
import type { ObservabilityAdapter } from "./adapter";
import { formatInZone, rangeHref } from "./query";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import type { TimeRange, Trace } from "./types";
import styles from "./Workspace.module.css";

const margin = 5 * 60_000;

/** The spans of the request with the correlation ID. */
export function TracePanel({
  ref,
  adapter,
  correlationId,
  range,
  onOpenLogs,
}: {
  ref: RefObject<HTMLElement | null>;
  adapter: ObservabilityAdapter;
  correlationId: string;
  range: TimeRange;
  /** Called after a link changed the filters of the logs. */
  onOpenLogs: () => void;
}) {
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getTrace(correlationId, { signal }),
      [adapter, correlationId],
    ),
  );
  const { data, error, isLoading } = loaded;
  // The trace of the last ID is not the answer for this one.
  const trace = data?.correlationId === correlationId ? data : undefined;
  return (
    <Panel
      ref={ref}
      tabIndex={-1}
      aria-label="Trace"
      aria-busy={isLoading}
      title={trace ? "Trace of " + trace.route : "Trace"}
      description={
        <>
          <code>{correlationId}</code>
          {trace && " · " + formatInZone(trace.start, range.zone)}
        </>
      }
      actions={<CopyButton text={correlationId} label="Copy correlation ID" />}
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load this trace"
          loaded={loaded}
          focusRef={ref}
        />
      ) : trace ? (
        <Spans trace={trace} range={range} onOpenLogs={onOpenLogs} />
      ) : isLoading ? (
        <Skeleton label="Loading the trace" className={styles.block} />
      ) : (
        <EmptyState
          title="No trace for this ID"
          description="Check the correlation ID. The trace may also be past its retention time."
        />
      )}
    </Panel>
  );
}

function Spans({
  trace,
  range,
  onOpenLogs,
}: {
  trace: Trace;
  range: TimeRange;
  onOpenLogs: () => void;
}) {
  const search = useSearch();
  const isOutside = trace.start < range.start || trace.start >= range.end;
  // The waterfall renders plain links. Follow them without loading the page.
  const follow = (event: MouseEvent) => {
    const link = (event.target as Element).closest("a");
    if (!link || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    navigate(link.href);
    onOpenLogs();
  };
  return (
    <div className={styles.stack}>
      {isOutside && (
        <Notice
          tone="warning"
          title="This request is outside the time range"
          actions={
            <LinkButton
              linkComponent={AppLink}
              href={rangeHref(search, {
                start: trace.start - margin,
                end: trace.start + margin,
                zone: range.zone,
              })}
            >
              Show its time
            </LinkButton>
          }
        >
          The metrics, requests and logs are from another time.
        </Notice>
      )}
      <div onClick={follow}>
        <TraceWaterfall
          key={trace.correlationId}
          spans={trace.spans.map(({ service, ...span }) => ({
            ...span,
            logsHref: hrefWith(search, { service }),
          }))}
        />
      </div>
    </div>
  );
}
