"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BudgetManager,
  DataTable,
  EmptyState,
  Notice,
  Panel,
  Skeleton,
  type FieldColumn,
} from "@noxfabric/ui";
import type { BillingAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, useSearch } from "./shell/url";
import type { Account, Budget, BudgetRule } from "./types";
import styles from "./Billing.module.css";

const states = {
  within: { label: "Within budget", status: "success" },
  forecast: { label: "Forecast is over", status: "warning" },
  over: { label: "Over budget", status: "danger" },
} as const;
const stateOf = ({ actual, projected, limit }: Budget): keyof typeof states =>
  actual > limit ? "over" : projected > limit ? "forecast" : "within";

type BudgetRow = Omit<Budget, "period" | "rule"> & {
  state: string;
  href: string;
};
const columnsIn = (currency: string): FieldColumn<BudgetRow>[] => {
  const format = { type: "currency", currency } as const;
  return [
    { field: "name", label: "Budget", width: 160, hrefField: "href" },
    {
      field: "state",
      label: "State",
      width: 160,
      format: { type: "status", values: states },
    },
    { field: "actual", label: "Actual", width: 130, format },
    { field: "projected", label: "Projected", width: 130, format },
    { field: "limit", label: "Limit", width: 130, format },
  ];
};

/** The budgets of this month, and the alert rule of the one in the URL. */
export function BudgetsView({
  adapter,
  account,
}: {
  adapter: BillingAdapter;
  account: Account;
}) {
  const search = useSearch();
  const chosen = new URLSearchParams(search).get("budget");
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.listBudgets({ account }, { signal }),
      [adapter, account],
    ),
  );
  const { data, error, isLoading } = loaded;
  /** The rules saved here, which are newer than the ones that were loaded. */
  const [saved, setSaved] = useState<Record<string, BudgetRule>>({});
  const budget = data?.find(({ id }) => id === chosen);
  return (
    <>
      <Panel
        ref={panel}
        tabIndex={-1}
        aria-label="Budgets"
        title="Budgets"
        description="This month so far, before credits and tax. Open a budget to change its alerts."
      >
        {error !== undefined ? (
          <LoadError
            title="Could not load budgets"
            loaded={loaded}
            focusRef={panel}
          />
        ) : (
          <DataTable
            label="Budgets"
            mode="unpaged"
            columns={columnsIn(account.currency)}
            rows={(data ?? []).map((item) => ({
              ...item,
              state: stateOf(item),
              href: hrefWith(search, { budget: item.id }),
            }))}
            rowKey="id"
            activeKey={budget?.id}
            linkComponent={AppLink}
            loading={!data}
            aria-busy={isLoading}
            loadingContent={
              <Skeleton label="Loading budgets" className={styles.line} />
            }
            empty={
              <EmptyState
                title="No budgets yet"
                description="Budgets appear here after your finance team sets the first one."
              />
            }
          />
        )}
      </Panel>
      {budget && (
        <BudgetAlerts
          key={budget.id}
          budget={{ ...budget, rule: saved[budget.id] ?? budget.rule }}
          currency={account.currency}
          onSave={async (rule) => {
            await adapter.saveBudgetRule({ account, budgetId: budget.id, rule });
            setSaved((rules) => ({ ...rules, [budget.id]: rule }));
          }}
        />
      )}
    </>
  );
}

function BudgetAlerts({
  budget,
  currency,
  onSave,
}: {
  budget: Budget;
  currency: string;
  onSave: (rule: BudgetRule) => Promise<void>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState("");
  // It opens below the link to it, so the focus follows.
  useEffect(() => root.current?.focus(), []);
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label={"Alerts of " + budget.name}
      className={styles.stack}
    >
      {failure && (
        <Notice tone="danger" title="The alert rule was not saved">
          {failure}
        </Notice>
      )}
      <BudgetManager
        currency={currency}
        limit={budget.limit}
        actual={budget.actual}
        projected={budget.projected}
        period={budget.period}
        initial={budget.rule}
        messages={{
          title: "Alerts of " + budget.name,
          immediatePreview: "An email goes out when actual spend reaches it.",
          dailyPreview: "The next daily digest after that includes the alert.",
        }}
        onSave={async (rule) => {
          setFailure("");
          try {
            await onSave(rule);
          } catch (cause) {
            setFailure(cause instanceof Error ? cause.message : "Try again.");
            throw cause;
          }
        }}
      />
    </div>
  );
}
