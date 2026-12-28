"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type DeploymentAdapter } from "./adapter";
import { Deployments, readService } from "./Deployments";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => DeploymentAdapter;
};

export function App({ createAdapter = createInMemoryAdapter }: AppProps) {
  const search = useSearch();
  const source = readSource(search);
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  const service = readService(search);
  return (
    <Frame title={service || "Deployments"} view={service} source={source}>
      <Deployments key={source} adapter={adapter} />
    </Frame>
  );
}
