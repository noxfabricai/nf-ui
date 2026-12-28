"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type IdentityAdapter } from "./adapter";
import { Identity, readPage, viewLabels } from "./Identity";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => IdentityAdapter;
};

export function App({ createAdapter = createInMemoryAdapter }: AppProps) {
  const search = useSearch();
  const source = readSource(search);
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  const { view, role } = readPage(search);
  return (
    <Frame
      title={role || viewLabels[view]}
      view={view + " " + role}
      source={source}
    >
      <Identity key={source} adapter={adapter} />
    </Frame>
  );
}
