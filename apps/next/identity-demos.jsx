import { useState } from "react";
import {
  EffectiveAccessInspector,
  PermissionsMatrix,
  RoleEditor,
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
        setResources((previous) =>
          previous.map((row) => ({
            ...row,
            permissions: {
              ...row.permissions,
              ...Object.fromEntries(
                edits
                  .filter((edit) => edit.resourceId === row.id)
                  .map((edit) => [edit.actionId, { state: edit.state }]),
              ),
            },
          })),
        );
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
      ) : (
        <PermissionsMatrix actions={actions} resources={initial} />
      )}
    </div>
  );
}
