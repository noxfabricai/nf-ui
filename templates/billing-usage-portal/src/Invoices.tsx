"use client";
import { useCallback, useRef } from "react";
import { EmptyState, InvoiceExplorer, Panel, Skeleton } from "@noxfabric/ui";
import type { BillingAdapter } from "./adapter";
import { saveFile } from "./download";
import { LoadError, useLoad } from "./shell/load";
import type { Account } from "./types";
import styles from "./Billing.module.css";

/** Each invoice keeps its own currency, also when the account has another. */
export function InvoicesView({
  adapter,
  account,
}: {
  adapter: BillingAdapter;
  account: Account;
}) {
  const root = useRef<HTMLDivElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.listInvoices({ account }, { signal }),
      [adapter, account],
    ),
  );
  const { data, error } = loaded;
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label="Invoices"
      className={styles.stack}
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load invoices"
          loaded={loaded}
          focusRef={root}
        />
      ) : !data ? (
        <Skeleton label="Loading invoices" className={styles.block} />
      ) : !data.invoices.length ? (
        <Panel title="Invoices">
          <EmptyState
            title="No invoices yet"
            description="The first invoice appears here at the start of next month."
          />
        </Panel>
      ) : (
        <InvoiceExplorer
          invoices={data.invoices}
          periods={data.periods}
          messages={{ title: "Invoices" }}
          onDownload={async (id) => {
            const { name, content } = await adapter.downloadInvoice(id);
            saveFile(name, content);
          }}
        />
      )}
    </div>
  );
}
