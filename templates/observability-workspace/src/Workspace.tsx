"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  LinkButton,
  LocaleProvider,
  PageHeader,
  Panel,
  Skeleton,
  StatusIndicator,
  TimeRangePicker,
} from "@noxfabric/ui";
import { decodeTimeRange } from "@noxfabric/ui/models";
import type { ObservabilityAdapter } from "./adapter";
import { Filters } from "./Filters";
import { LogsPanel } from "./LogsPanel";
import { MetricsPanel } from "./MetricsPanel";
import { hour, rangeHref, rangeText } from "./query";
import { RequestsPanel } from "./RequestsPanel";
import { locale, timeZone } from "./shell/format";
import { AppLink, navigate, useSearch } from "./shell/url";
import { TracePanel } from "./TracePanel";
import type { Service } from "./types";
import styles from "./Workspace.module.css";

export type WorkspaceProps = {
  adapter: ObservabilityAdapter;
  /** The list comes from your session, not from the URL. */
  services: Service[];
};

/**
 * Metrics, requests, one trace and logs. They share the time range, the service
 * and the correlation ID in the URL.
 */
export function Workspace({ adapter, services }: WorkspaceProps) {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const service = services.find(({ id }) => id === params.get("service"))?.id;
  const correlationId = params.get("correlation") ?? "";

  // The clock of the browser. The server renders the loading state.
  const [now, setNow] = useState<number>();
  useEffect(() => setNow(Date.now()), []);
  // Compared as text, so other changes of the URL do not read the data again.
  const fixed = rangeText(search);
  const isLive = !fixed;
  const range = useMemo(
    () =>
      now === undefined
        ? undefined
        : fixed
          ? decodeTimeRange(fixed)
          : { start: now - hour, end: now, zone: timeZone },
    [fixed, now],
  );

  // The trace opens below the link to it, so the focus follows.
  const trace = useRef<HTMLElement>(null);
  const logs = useRef<HTMLElement>(null);
  const shown = useRef(correlationId);
  useEffect(() => {
    if (shown.current === correlationId) return;
    shown.current = correlationId;
    if (correlationId) trace.current?.focus();
  }, [correlationId]);

  return (
    <LocaleProvider locale={locale} timeZone={range?.zone ?? timeZone}>
      <PageHeader
        title="Observability"
        description="Metrics, traces and logs for the same time and the same request."
        meta={
          <StatusIndicator status={isLive ? "success" : "neutral"}>
            {isLive ? "Following the last hour" : "Fixed time range"}
          </StatusIndicator>
        }
        actions={
          <>
            {!isLive && (
              <LinkButton linkComponent={AppLink} href={rangeHref(search)}>
                Follow the last hour
              </LinkButton>
            )}
            <Button onClick={() => setNow(Date.now())}>Refresh</Button>
          </>
        }
      />
      {!range || now === undefined ? (
        <Skeleton label="Loading the workspace" className={styles.block} />
      ) : (
        <>
          <Panel
            title="Time and scope"
            description="Every panel below follows these filters."
          >
            <div className={styles.stack}>
              <TimeRangePicker
                value={range}
                onChange={(next) => navigate(rangeHref(search, next))}
              />
              <Filters
                services={services}
                service={service}
                correlationId={correlationId}
              />
            </div>
          </Panel>
          <MetricsPanel
            adapter={adapter}
            service={service}
            range={range}
            version={now}
          />
          <RequestsPanel
            adapter={adapter}
            service={service}
            range={range}
            version={now}
            correlationId={correlationId}
          />
          {correlationId && (
            <TracePanel
              ref={trace}
              adapter={adapter}
              correlationId={correlationId}
              range={range}
              onOpenLogs={() => logs.current?.focus()}
            />
          )}
          <LogsPanel
            ref={logs}
            adapter={adapter}
            service={service}
            range={range}
            isLive={isLive}
            correlationId={correlationId}
          />
        </>
      )}
    </LocaleProvider>
  );
}
