import {
  PolicyEditor,
  NetworkAllowlistEditor,
  AuditLogExplorer,
  ScopePicker,
  SecretManager,
  ApiKeyManager,
  ApprovalPanel,
  PageOutline,
} from "@noxfabric/ui";
import { useState } from "react";
import {
  EffectiveAccessInspector,
  PermissionsMatrix,
  RoleEditor,
  Switch,
} from "@noxfabric/ui";

const actions = [
  { id: "read", label: "Read" },
  { id: "write", label: "Write" },
];
const initial = [
  {
    id: "logs",
    label: "Delivery logs",
    permissions: {
      read: { state: "inherited", source: "Operations role" },
      write: { state: "unavailable" },
    },
  },
  {
    id: "webhooks",
    label: "Webhooks",
    permissions: {
      read: { state: "granted" },
      write: { state: "denied" },
    },
  },
  { id: "domains", label: "Domains", permissions: {} },
];

/** The resources with the edited cells. */
function withEdits(resources, edits) {
  return resources.map((row) => ({
    ...row,
    permissions: {
      ...row.permissions,
      ...Object.fromEntries(
        edits
          .filter((edit) => edit.resourceId === row.id)
          .map((edit) => [edit.actionId, { state: edit.state }]),
      ),
    },
  }));
}

function MatrixDemo() {
  const [resources, setResources] = useState(initial);
  const [readOnly, setReadOnly] = useState(false);
  return (
    <div className="nf-stack">
      <Switch
        label="Read only"
        checked={readOnly}
        onChange={(event) => setReadOnly(event.target.checked)}
      />
      <PermissionsMatrix
        actions={actions}
        resources={resources}
        onEdit={
          readOnly
            ? undefined
            : (edit) => setResources((rows) => withEdits(rows, [edit]))
        }
      />
    </div>
  );
}

function RoleDemo() {
  const [resources, setResources] = useState(initial);
  const [revision, setRevision] = useState(1);
  return (
    <RoleEditor
      roleName="Email operator"
      revision={"r" + revision}
      resources={resources}
      actions={actions}
      onSave={async (edits) => {
        setResources((previous) => withEdits(previous, edits));
        setRevision((value) => value + 1);
      }}
    />
  );
}

function InspectorDemo() {
  const [decision, setDecision] = useState("denied");
  return (
    <div className="nf-stack wide">
      <label>
        Sample decision{" "}
        <select
          value={decision}
          onChange={(event) => setDecision(event.target.value)}
        >
          <option value="denied">Denied</option>
          <option value="unknown">Unknown</option>
        </select>
      </label>
      <EffectiveAccessInspector
        principal="Operations team"
        resource="Production webhooks"
        action="Write"
        decision={decision}
        assignments={
          decision === "unknown"
            ? []
            : [
                {
                  id: "parent",
                  name: "Operator grant",
                  scope: "Acme organization",
                  effect: "grant",
                  inheritedVia: ["Operations", "Email operator"],
                },
                {
                  id: "production",
                  name: "Production change freeze",
                  scope: "Production",
                  effect: "deny",
                  href: "#PermissionsMatrix",
                },
              ]
        }
      />
    </div>
  );
}

export function IdentityPreview({ name }) {
  return (
    <div className="wide">
      {name === "RoleEditor" ? (
        <RoleDemo />
      ) : name === "EffectiveAccessInspector" ? (
        <InspectorDemo />
      ) : name === "PermissionsMatrix" ? (
        <MatrixDemo />
      ) : (
        <GovernancePreview name={name} />
      )}
    </div>
  );
}

const sampleKeys = [
  {
    id: "mail",
    name: "Mail worker",
    prefix: "nf_sample",
    environment: "Production",
    scopes: ["events:read"],
    lastUsedAt: "2026-12-27",
    rotationState: "due",
  },
];
const scopes = [
  {
    id: "events:read",
    label: "Read delivery events",
    description: "See messages, attempts and their responses.",
    group: "Events",
  },
  {
    id: "events:write",
    label: "Write delivery events",
    description: "Replay messages and change suppressions.",
    group: "Events",
  },
  {
    id: "endpoints:read",
    label: "Read endpoints",
    description: "List endpoints and their health.",
    group: "Endpoints",
  },
  {
    id: "endpoints:write",
    label: "Manage endpoints",
    description: "Create, pause and delete endpoints.",
    group: "Endpoints",
  },
];
const environments = [
  { id: "production", label: "Production" },
  { id: "sandbox", label: "Sandbox" },
];
const versions = [
  {
    id: "v3",
    createdAt: "2026-12-20",
    expiresAt: "2027-01-20",
    active: true,
    rotationHealth: "healthy",
  },
  {
    id: "v2",
    createdAt: "2026-11-20",
    expiresAt: "2026-12-20",
    active: false,
    rotationHealth: "expired",
  },
];
const audits = [
  {
    id: "1",
    time: "2026-12-27T08:00:00Z",
    actor: "Avery",
    operation: "Update role",
    resource: "Email operator",
    requestId: "req_role",
    sourceAddress: "192.0.2.10",
    outcome: "succeeded",
    before: { canWrite: false },
    after: { canWrite: true },
  },
  {
    id: "2",
    time: "2026-12-27T09:00:00Z",
    actor: "Jordan",
    operation: "Rotate key",
    resource: "Mail worker",
    requestId: "req_key",
    sourceAddress: "198.51.100.5",
    outcome: "denied",
  },
];
const approval = {
  id: "req_42",
  title: "Production allowlist change",
  revision: "r1",
  status: "pending",
  reviewers: ["Avery", "Jordan"],
  requiredApprovals: 2,
  history: [
    {
      reviewer: "Avery",
      decision: "rejected",
      time: "2026-12-26T15:20:00Z",
      reason: "The office range is too wide. Limit it to one /24.",
    },
    { reviewer: "Avery", decision: "approved", time: "2026-12-27T08:00:00Z" },
  ],
  before: { ranges: 1 },
  after: { ranges: 2 },
};
const outlineItems = [
  { id: "outline-demo", label: "PageOutline", depth: 0 },
  { id: "PageOutline-usage", label: "Usage", depth: 1 },
  { id: "PageOutline-props", label: "Props", depth: 1 },
];

export function GovernancePreview({ name }) {
  const [policy, setPolicy] = useState({
    statements: [
      {
        effect: "allow",
        actions: ["events:read", "events:replay"],
        resources: ["production", "sandbox"],
      },
      { effect: "deny", actions: ["keys:rotate"], resources: ["production"] },
    ],
  });
  const [networks, setNetworks] = useState(["192.0.2.0/24", "2001:db8::/48"]);
  const [keys, setKeys] = useState(sampleKeys);
  const [chosen, setChosen] = useState(["events:read"]);
  const [stale, setStale] = useState(false);
  switch (name) {
    case "PolicyEditor":
      return <PolicyEditor value={policy} onChange={setPolicy} />;
    case "NetworkAllowlistEditor":
      return (
        <NetworkAllowlistEditor networks={networks} onConfirm={setNetworks} />
      );
    case "AuditLogExplorer":
      return <AuditLogExplorer records={audits} />;
    case "ScopePicker":
      return (
        <ScopePicker scopes={scopes} selected={chosen} onChange={setChosen} />
      );
    case "SecretManager":
      return (
        <SecretManager
          name="Delivery token"
          versions={versions}
          onReveal={async (version) => "nf_demo_secret_" + version}
        />
      );
    case "ApiKeyManager":
      return (
        <ApiKeyManager
          keys={keys}
          scopes={scopes}
          environments={environments}
          onCreate={async (input) => {
            setKeys((old) => [
              ...old,
              {
                id: "demo_" + old.length,
                name: input.name,
                prefix: "nf_demo",
                environment: input.environment,
                scopes: input.scopes,
                expiresAt: input.expiresAt,
                rotationState: "current",
              },
            ]);
            return { secret: "nf_demo_created_value" };
          }}
          onRotate={async (id) => {
            setKeys((old) =>
              old.map((k) =>
                k.id === id ? { ...k, rotationState: "current" } : k,
              ),
            );
            return { secret: "nf_demo_rotated_value" };
          }}
          onRevoke={async (id) =>
            setKeys((old) =>
              old.map((k) =>
                k.id === id ? { ...k, rotationState: "revoked" } : k,
              ),
            )
          }
        />
      );
    case "ApprovalPanel":
      return (
        <ApprovalPanel
          request={approval}
          canDecide
          requireReason
          onRefresh={async () => ({ ...approval, revision: "r2" })}
          onDecide={async ({ revision, decision, reason }) => {
            if (!stale) {
              setStale(true);
              throw Error();
            }
            return {
              ...approval,
              revision: revision + "-done",
              status: decision === "approve" ? "approved" : "rejected",
              history: [
                ...approval.history,
                {
                  reviewer: "Jordan",
                  decision: decision === "approve" ? "approved" : "rejected",
                  reason,
                  time: "2026-12-27T09:00:00Z",
                },
              ],
            };
          }}
        />
      );
    case "PageOutline":
      return (
        <div id="outline-demo">
          <PageOutline items={outlineItems} />
        </div>
      );
    default:
      return null;
  }
}
