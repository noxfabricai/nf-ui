"use client";
import { App as CloudConsoleDashboard } from "../../templates/cloud-console-dashboard/src/App";
import { App as CollectionExplorer } from "../../templates/collection-explorer/src/App";
import { App as MessageInspector } from "../../templates/message-inspector/src/App";

const templates = {
  "cloud-console-dashboard": CloudConsoleDashboard,
  "collection-explorer": CollectionExplorer,
  "message-inspector": MessageInspector,
};
/** The source of a template, with the components in this checkout. */
export function Template({ name }: { name: string }) {
  const App = templates[name as keyof typeof templates];
  return <App />;
}
