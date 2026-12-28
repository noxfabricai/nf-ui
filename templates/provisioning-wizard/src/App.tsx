"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type ProvisioningAdapter } from "./adapter";
import { Provisioning, readPage } from "./Provisioning";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => ProvisioningAdapter;
};

export function App({ createAdapter = createInMemoryAdapter }: AppProps) {
  const search = useSearch();
  const source = readSource(search);
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  const { title, view } = readPage(search);
  return (
    <Frame title={title} view={view} source={source}>
      <Provisioning key={source} adapter={adapter} />
    </Frame>
  );
}
