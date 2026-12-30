import React, { useState } from "react";
import {
  ResourceWizard,
  KeyValueEditor,
  ConfigurationEditor,
  DiffViewer,
  ChangePreview,
  DeploymentManager,
  DeleteDialog,
  UnsavedChangesGuard,
  DependencyGraph,
  RulesEditor,
  Button,
} from "@noxfabric/ui";
import { parseFilter, matchFilter } from "@noxfabric/ui/models";
import { yamlCodec } from "@noxfabric/ui/yaml";

const fields = [
  { key: "name", label: "Name", required: true, persist: true },
  { key: "replicas", label: "Replicas", type: "number", persist: true },
  { key: "public", label: "Public endpoint", type: "boolean", persist: true },
];
const steps = [
  { id: "basics", title: "Basics", fields },
  {
    id: "access",
    title: "Access",
    when: (values) => values.public === true,
    fields: [
      { key: "domain", label: "Domain", required: true, persist: true },
      { key: "token", label: "Access token", type: "password" },
    ],
  },
];
const memory = new Map();
const storage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
};
const before = {
  name: "api",
  replicas: 2,
  region: "eu-west",
  token: "old-secret",
};
const after = {
  name: "api",
  replicas: 4,
  region: "eu-west",
  token: "new-secret",
  timeout: 30,
};
const plan = (revision) => ({
  id: "plan-" + revision,
  changes: [
    { resource: "api", action: "update" },
    { resource: "worker", action: "replace" },
    { resource: "worker-cache", action: "create" },
  ],
  downtimeMinutes: 1,
  monthlyDelta: 18.5,
  currency: "USD",
});
const stages = [
  { id: "build", label: "Build", progress: 100 },
  {
    id: "rollout",
    label: "Rollout",
    progress: 60,
    failure: "Health check failed",
    operation: { label: "View operation", href: "#OperationsCenter" },
  },
];
const resources = [
  { id: "database", label: "Database", dependsOn: [] },
  { id: "api", label: "API", dependsOn: ["database"] },
  { id: "worker", label: "Worker", dependsOn: ["api", "scheduler"] },
  { id: "scheduler", label: "Scheduler", dependsOn: ["worker"] },
  { id: "archive", label: "Archive", dependsOn: [] },
];
const mailFields = { to: "text", size: "number" };
const block = {
  id: "large",
  name: "Large message",
  when: { field: "size", operator: ">", value: "1000" },
  action: "hold",
};

const partner = {
  id: "partner",
  name: "Partner mail",
  when: {
    join: "AND",
    children: [
      { field: "to", operator: ":", value: "partner.example" },
      {
        join: "OR",
        children: [
          { field: "size", operator: "<", value: "50" },
          { field: "size", operator: ">", value: "5000" },
        ],
      },
    ],
  },
  action: "reject",
};

function Wizard() {
  const [count, setCount] = useState(0);
  return (
    <ResourceWizard
      key={count}
      steps={steps}
      defaultValue={{ replicas: 2 }}
      draft={{ storage, key: "docs:wizard", version: 1 }}
      estimate={(values) => "$" + (values.replicas || 0) * 12 + " / month"}
      onCreate={async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        setTimeout(() => setCount((n) => n + 1), 4000);
      }}
    />
  );
}
function Rows() {
  const [rows, setRows] = useState([
    { id: "1", key: "REGION", value: "eu-west" },
    { id: "2", key: "API_KEY", value: "demo-value", masked: true },
  ]);
  return (
    <KeyValueEditor
      value={rows}
      onChange={setRows}
      createRow={() => ({ id: crypto.randomUUID(), key: "", value: "" })}
    />
  );
}
function Editor() {
  return (
    <ConfigurationEditor
      defaultValue={{ name: "api", replicas: 2, labels: { team: "core" } }}
      fields={fields}
      yaml={yamlCodec}
      onChange={() => {}}
    />
  );
}
function Deployment() {
  return (
    <DeploymentManager
      current={{ id: "r18", config: after }}
      versions={[{ id: "r17", config: before }]}
      stages={stages}
      preview={async () => plan("r17")}
      onRollback={async () => {}}
    />
  );
}
function Deletion() {
  const [open, setOpen] = useState(false);
  return (
    <div className="nf-row">
      <Button tone="danger" onClick={() => setOpen(true)}>
        Delete api
      </Button>
      {open && (
        <DeleteDialog
          resource="api"
          dependencies={["worker", "scheduler"]}
          onDelete={async () => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      )}
    </div>
  );
}
function Guard() {
  const [dirty, setDirty] = useState(true),
    [pending, setPending] = useState(false),
    [left, setLeft] = useState("");
  return (
    <div className="nf-row">
      <Button
        onClick={() => {
          setLeft("");
          setPending(true);
        }}
      >
        Leave page
      </Button>
      <Button onClick={() => setDirty(true)}>Make an edit</Button>
      <span role="status">{left || (dirty ? "Unsaved" : "Saved")}</span>
      <UnsavedChangesGuard
        dirty={dirty}
        pending={pending}
        onSave={async () => setDirty(false)}
        onLeave={(choice) => {
          if (choice === "discard") setDirty(false);
          setPending(false);
          setLeft("Left · " + choice);
        }}
        onCancel={() => setPending(false)}
      />
    </div>
  );
}
function Rules() {
  const [value, setValue] = useState({
    rules: [block, partner],
    defaultAction: "deliver",
  });
  return (
    <RulesEditor
      fields={mailFields}
      actions={["deliver", "hold", "reject"]}
      value={value}
      onChange={setValue}
      createRule={() => ({
        id: crypto.randomUUID(),
        name: "",
        when: parseFilter("to:example.com", mailFields),
        action: "reject",
      })}
      evaluate={(sample, { rules, defaultAction }) => {
        const input = JSON.parse(sample);
        const matched = rules.filter((r) =>
          matchFilter(r.when, input, mailFields),
        );
        return {
          matched: matched.map((r) => r.id),
          action: matched[0]?.action ?? defaultAction,
        };
      }}
    />
  );
}
const demos = {
  ResourceWizard: Wizard,
  KeyValueEditor: Rows,
  ConfigurationEditor: Editor,
  DiffViewer: () => <DiffViewer before={before} after={after} />,
  ChangePreview: () => (
    <ChangePreview
      revision="r18"
      preview={async (revision) => plan(revision)}
      onApply={async () => {}}
    />
  ),
  DeploymentManager: Deployment,
  DeleteDialog: Deletion,
  UnsavedChangesGuard: Guard,
  DependencyGraph: () => (
    <DependencyGraph resources={resources} proposed={["api"]} />
  ),
  RulesEditor: Rules,
};
export function LifecyclePreview({ name }) {
  const Demo = demos[name];
  return (
    <div className="wide nf-stack">
      <Demo />
    </div>
  );
}
