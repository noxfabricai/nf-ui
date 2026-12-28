"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type TopologyAdapter } from "./adapter";
import { Explorer } from "./Explorer";
import { environments as sampleEnvironments } from "./fixtures";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => TopologyAdapter;
  /** The environments this session can open. The first one is the default. */
  environments?: string[];
};

export function App({
  createAdapter = createInMemoryAdapter,
  environments = sampleEnvironments,
}: AppProps) {
  const source = readSource(useSearch());
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  return (
    <Frame title="Topology" view="topology" source={source}>
      <Explorer key={source} adapter={adapter} environments={environments} />
    </Frame>
  );
}
