"use client";
import { useCallback, useRef } from "react";
import { CostExplorer, EmptyState, Panel, Skeleton } from "@noxfabric/ui";
import { costCsv, type CostView } from "@noxfabric/ui/models";
import type { BillingAdapter } from "./adapter";
import { saveFile } from "./download";
import { LoadError, useLoad } from "./shell/load";
import { hrefWith, navigate, useSearch } from "./shell/url";
import type { Account } from "./types";
import styles from "./Billing.module.css";

const dimensions = [
  { id: "service", label: "Service" },
  { id: "region", label: "Region" },
  { id: "project", label: "Project" },
];

const readCostView = (search: string): CostView => {
  const params = new URLSearchParams(search);
  const group = dimensions.find(({ id }) => id === params.get("group"));
  return {
    groupBy: (group ?? dimensions[0]).id,
    compare: params.get("compare") !== "off",
    filters: Object.fromEntries(
      dimensions.map(({ id }) => [id, params.get(id) ?? ""]),
    ),
  };
};

/** The cost breakdown of a month. The URL holds the month and the filters. */
export function CostsView({
  adapter,
  account,
}: {
  adapter: BillingAdapter;
  account: Account;
}) {
  const search = useSearch();
  const period = new URLSearchParams(search).get("period") ?? "";
  const root = useRef<HTMLDivElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getCosts({ account, period }, { signal }),
      [adapter, account, period],
    ),
  );
  const { data, error, isLoading } = loaded;
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label="Costs"
      className={styles.stack}
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load costs"
          loaded={loaded}
          focusRef={root}
        />
      ) : data === undefined ? (
        <Skeleton label="Loading costs" className={styles.block} />
      ) : data === null ? (
        <Panel title="Costs">
          <EmptyState
            title="No costs yet"
            description="Costs appear here a day after you use the first service."
          />
        </Panel>
      ) : (
        <CostExplorer
          title="Costs"
          currency={account.currency}
          entries={data.entries}
          range={data.range}
          completeThrough={data.completeThrough}
          dimensions={dimensions}
          periods={data.periods}
          period={data.period}
          onPeriodChange={(id) => navigate(hrefWith(search, { period: id }))}
          view={readCostView(search)}
          onViewChange={({ groupBy, compare, filters }) =>
            navigate(
              hrefWith(search, {
                ...filters,
                group: groupBy === dimensions[0].id ? "" : groupBy,
                compare: compare ? "" : "off",
              }),
            )
          }
          onExport={({ rows, currency }) =>
            saveFile(
              `costs-${account.id}-${data.period}.csv`,
              new Blob([costCsv(rows, currency)], { type: "text/csv" }),
            )
          }
          isLoading={isLoading}
        />
      )}
    </div>
  );
}
