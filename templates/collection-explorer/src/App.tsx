"use client";
import { useMemo } from "react";
import type { StorageAdapter } from "@noxfabric/ui/models";
import { createInMemoryAdapter, type CollectionAdapter } from "./adapter";
import { emailLogCollection } from "./collection";
import { CollectionExplorer } from "./CollectionExplorer";
import { Frame } from "./shell/Frame";
import { readSource, type Source } from "./shell/sample";
import { useSearch } from "./shell/url";
import type { EmailLog } from "./types";
import { browserStorage, defaultView, starterViews } from "./view";

const everything = defaultView(emailLogCollection);
const sampleStorage = browserStorage(
  starterViews({
    "Bounced messages": { ...everything, query: "status:bounced" },
    "Retried more than once": {
      ...everything,
      query: "attempts>2",
      sort: "attempts",
    },
  }),
);

export type AppProps = {
  /** Supplies the data. Return an adapter for your API in its place. */
  createAdapter?: (source: Source) => CollectionAdapter<EmailLog>;
  /** Where saved views are kept. */
  storage?: StorageAdapter;
};

export function App({
  createAdapter = createInMemoryAdapter,
  storage = sampleStorage,
}: AppProps) {
  const source = readSource(useSearch());
  const adapter = useMemo(() => createAdapter(source), [createAdapter, source]);
  return (
    <Frame title={emailLogCollection.label} view="list" source={source}>
      <CollectionExplorer
        key={source}
        collection={emailLogCollection}
        adapter={adapter}
        storage={storage}
      />
    </Frame>
  );
}
