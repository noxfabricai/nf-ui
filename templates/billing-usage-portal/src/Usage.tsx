"use client";
import { useCallback, useRef, useState } from "react";
import {
  EmptyState,
  Notice,
  Panel,
  QuotaAlerts,
  QuotaManager,
  Skeleton,
  UsageMeter,
} from "@noxfabric/ui";
import type { BillingAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import type { Account } from "./types";
import styles from "./Billing.module.css";

/** What the account uses of each allowance, and requests for more. */
export function UsageView({
  adapter,
  account,
}: {
  adapter: BillingAdapter;
  account: Account;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState("");
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getUsage({ account }, { signal }),
      [adapter, account],
    ),
  );
  const { data, error, reload } = loaded;
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label="Usage and quotas"
      className={styles.stack}
    >
      {error !== undefined && (
        <LoadError
          title="Could not load usage"
          loaded={loaded}
          focusRef={root}
        />
      )}
      {!data ? (
        error === undefined && (
          <Skeleton label="Loading usage" className={styles.block} />
        )
      ) : !data.quotas.length ? (
        <Panel title="This month">
          <EmptyState
            title="No usage yet"
            description="Usage appears here after you turn on a service."
          />
        </Panel>
      ) : (
        <>
          <QuotaAlerts quotas={data.quotas} />
          <Panel
            title="This month"
            description="Usage above a limit is billed at the on-demand price."
          >
            <div className={styles.meters}>
              {data.quotas.map(({ id, ...quota }) => (
                <div key={id}>
                  <UsageMeter {...quota} />
                </div>
              ))}
            </div>
          </Panel>
          {failure && (
            <Notice tone="danger" title="The increase was not requested">
              {failure}
            </Notice>
          )}
          <QuotaManager
            messages={{ title: "Higher limits" }}
            scopes={data.scopes}
            requests={data.requests}
            onRequest={async (request) => {
              setFailure("");
              try {
                await adapter.requestIncrease({ account, ...request });
              } catch (cause) {
                setFailure(
                  cause instanceof Error ? cause.message : "Try again.",
                );
                throw cause;
              }
              reload();
            }}
          />
        </>
      )}
    </div>
  );
}
