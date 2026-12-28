"use client";
import { App as CloudConsoleDashboard } from "../../templates/cloud-console-dashboard/src/App";
import { App as CollectionExplorer } from "../../templates/collection-explorer/src/App";
import { App as MessageInspector } from "../../templates/message-inspector/src/App";
import { App as ObservabilityWorkspace } from "../../templates/observability-workspace/src/App";
import { App as DeploymentConsole } from "../../templates/deployment-console/src/App";
import { App as TopologyExplorer } from "../../templates/topology-explorer/src/App";
import { App as ProvisioningWizard } from "../../templates/provisioning-wizard/src/App";
import { App as IdentityAccessConsole } from "../../templates/identity-access-console/src/App";
import { App as BillingUsagePortal } from "../../templates/billing-usage-portal/src/App";

const templates = {
  "cloud-console-dashboard": CloudConsoleDashboard,
  "collection-explorer": CollectionExplorer,
  "message-inspector": MessageInspector,
  "observability-workspace": ObservabilityWorkspace,
  "deployment-console": DeploymentConsole,
  "topology-explorer": TopologyExplorer,
  "provisioning-wizard": ProvisioningWizard,
  "identity-access-console": IdentityAccessConsole,
  "billing-usage-portal": BillingUsagePortal,
};
/** The source of a template, with the components in this checkout. */
export function Template({ name }: { name: string }) {
  const App = templates[name as keyof typeof templates];
  return <App />;
}
