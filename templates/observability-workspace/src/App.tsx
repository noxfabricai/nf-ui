"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type ObservabilityAdapter } from "./adapter";
import { services as sampleServices } from "./fixtures";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";
import type { Service } from "./types";
import { Workspace } from "./Workspace";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => ObservabilityAdapter;
  /** The services this session can read. */
  services?: Service[];
};

export function App({
  createAdapter = createInMemoryAdapter,
  services = sampleServices,
}: AppProps) {
  const source = readSource(useSearch());
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  return (
    <Frame title="Observability" view="workspace" source={source}>
      <Workspace key={source} adapter={adapter} services={services} />
    </Frame>
  );
}
