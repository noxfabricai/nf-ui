"use client";
import { useCallback, useRef } from "react";
import {
  EmptyState,
  PageHeader,
  Panel,
  Skeleton,
  UsageMeter,
} from "@noxfabric/ui";
import type { DashboardAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import type { Quota, Scope } from "./types";
import styles from "./Dashboard.module.css";

type QuotaProps = { adapter: DashboardAdapter; scope: Scope };

const shareOf = ({ used, limit }: Quota) =>
  used !== null && typeof limit === "number" && limit > 0 ? used / limit : 0;

/** With a limit, it shows the quotas that are the closest to theirs. */
export function QuotaList({
  adapter,
  scope,
  limit,
}: QuotaProps & { limit?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.listQuotas({ scope }, { signal }),
      [adapter, scope],
    ),
  );
  const { data, error } = loaded;
  const quotas = limit
    ? [...(data ?? [])].sort((a, b) => shareOf(b) - shareOf(a)).slice(0, limit)
    : data;
  return (
    <div ref={root} tabIndex={-1} role="group" aria-label="Quotas">
      {error !== undefined ? (
        <LoadError
          title="Could not load quotas"
          loaded={loaded}
          focusRef={root}
        />
      ) : !quotas ? (
        <Skeleton label="Loading quotas" className={styles.line} />
      ) : quotas.length ? (
        <div className={styles.quotas}>
          {quotas.map(({ id, ...quota }) => (
            <div key={id}>
              <UsageMeter {...quota} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No quotas yet"
          description="Quotas appear here after you turn on a service in this scope."
        />
      )}
    </div>
  );
}

export function QuotasView(props: QuotaProps) {
  return (
    <>
      <PageHeader
        title="Usage and quotas"
        description="What this scope uses of each allowance."
      />
      <Panel title="All quotas" description="Reset times are in UTC.">
        <QuotaList {...props} />
      </Panel>
    </>
  );
}
