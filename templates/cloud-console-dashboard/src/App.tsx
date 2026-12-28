"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type DashboardAdapter } from "./adapter";
import { Dashboard, readView, viewLabels } from "./Dashboard";
import { scopes as sampleScopes } from "./fixtures";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";
import type { Scope } from "./types";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => DashboardAdapter;
  /** The scopes this session can open. The first one is the default. */
  scopes?: Scope[];
};

export function App({
  createAdapter = createInMemoryAdapter,
  scopes = sampleScopes,
}: AppProps) {
  const search = useSearch();
  const source = readSource(search);
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  const view = readView(search);
  return (
    <Frame title={viewLabels[view]} view={view} source={source}>
      <Dashboard key={source} adapter={adapter} scopes={scopes} />
    </Frame>
  );
}
