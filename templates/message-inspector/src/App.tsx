"use client";
import { useMemo } from "react";
import { createInMemoryAdapter, type MessageAdapter } from "./adapter";
import { Messages, readMessageId } from "./Messages";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => MessageAdapter;
};

export function App({ createAdapter = createInMemoryAdapter }: AppProps) {
  const search = useSearch();
  const source = readSource(search);
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  const id = readMessageId(search);
  return (
    <Frame title={id || "Messages"} view={id} source={source}>
      <Messages key={source} adapter={adapter} />
    </Frame>
  );
}
