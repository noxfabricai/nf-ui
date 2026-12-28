"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type BillingAdapter } from "./adapter";
import { Billing, readView, viewLabels } from "./Billing";
import { accounts as sampleAccounts } from "./fixtures";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";
import type { Account } from "./types";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => BillingAdapter;
  /** The accounts this session can open. The first one is the default. */
  accounts?: Account[];
};

export function App({
  createAdapter = createInMemoryAdapter,
  accounts = sampleAccounts,
}: AppProps) {
  const search = useSearch();
  const source = readSource(search);
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  const view = readView(search);
  return (
    <Frame title={viewLabels[view]} view={view} source={source}>
      <Billing key={source} adapter={adapter} accounts={accounts} />
    </Frame>
  );
}
