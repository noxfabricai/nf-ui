import { random } from "./shell/sample";
import type {
  AccessAnswer,
  AccessQuestion,
  ApiKeyDraft,
  ApiKeyRecord,
  AuditFilters,
  AuditRecord,
  Directory,
  KeyOptions,
  PermissionEdit,
  RoleDetail,
  RoleSummary,
} from "./types";

const minute = 60_000;
const day = 1_440 * minute;
const now = Date.now();
const iso = (time: number) => new Date(time).toISOString();

const resources = [
  { id: "projects", label: "Projects" },
  { id: "deployments", label: "Deployments" },
  { id: "secrets", label: "Secrets" },
  { id: "billing", label: "Billing" },
  { id: "audit-log", label: "Audit log" },
];
const actions = [
  { id: "read", label: "Read" },
  { id: "write", label: "Write" },
  { id: "delete", label: "Delete" },
];
const labelOf = (list: { id: string; label: string }[], id: string) =>
  list.find((item) => item.id === id)?.label ?? id;

/** Nobody can change the audit log, so no role can allow it. */
const isUnavailable = (resource: string, action: string) =>
  resource === "audit-log" && action !== "read";

type Effect = "granted" | "denied";
type Role = {
  id: string;
  name: string;
  description: string;
  /** The role whose grants this one inherits. */
  parent?: string;
  isManaged?: boolean;
  version: number;
  updatedAt: number;
  /** By resource and action, such as "billing.read". */
  permissions: Record<string, Effect | undefined>;
};

export function roles(): Role[] {
  const grant = (...names: string[]) =>
    Object.fromEntries(names.map((name) => [name, "granted" as const]));
  return [
    {
      id: "administrator",
      name: "Administrator",
      description: "Every action in the organization. Managed by Acme.",
      isManaged: true,
      version: 3,
      updatedAt: now - 210 * day,
      permissions: grant(
        ...resources.flatMap(({ id }) =>
          actions
            .filter((action) => !isUnavailable(id, action.id))
            .map((action) => id + "." + action.id),
        ),
      ),
    },
    {
      id: "operator",
      name: "Operator",
      description: "Runs deployments and reads the configuration.",
      parent: "viewer",
      version: 12,
      updatedAt: now - 3 * day,
      permissions: {
        ...grant("deployments.write", "deployments.delete", "secrets.read"),
        "billing.write": "denied",
      },
    },
    {
      id: "billing-manager",
      name: "Billing manager",
      description: "Reads costs and changes budgets.",
      parent: "viewer",
      version: 5,
      updatedAt: now - 41 * day,
      permissions: grant("billing.read", "billing.write"),
    },
    {
      id: "viewer",
      name: "Viewer",
      description: "Reads projects and deployments.",
      version: 2,
      updatedAt: now - 96 * day,
      permissions: grant("projects.read", "deployments.read"),
    },
  ];
}

type Assignment = { role: string; group?: string };
const principals: { id: string; name: string; assignments: Assignment[] }[] = [
  {
    id: "olivia.chen",
    name: "Olivia Chen",
    assignments: [{ role: "administrator" }],
  },
  {
    id: "james.okafor",
    name: "James Okafor",
    assignments: [
      { role: "operator", group: "Platform team" },
      { role: "billing-manager" },
    ],
  },
  {
    id: "sofia.marin",
    name: "Sofia Marin",
    assignments: [{ role: "operator", group: "Platform team" }],
  },
  {
    id: "lucas.weber",
    name: "Lucas Weber",
    assignments: [{ role: "viewer", group: "Everyone" }],
  },
  {
    id: "deploy-bot",
    name: "deploy-bot (service account)",
    assignments: [{ role: "operator" }],
  },
];

export const directory: Directory = {
  principals: principals.map(({ id, name }) => ({ id, label: name })),
  resources,
  actions,
};

const membersOf = (role: Role) =>
  principals.flatMap(({ id, name, assignments }) =>
    assignments
      .filter((assignment) => assignment.role === role.id)
      .map(({ group }) => ({ id, name, assignedBy: group ?? "Direct" })),
  );

export const revisionOf = ({ version }: Role) => "r" + version;
export const permissionsOf = ({ permissions }: Role) => ({ ...permissions });

export const summaryOf = (role: Role): RoleSummary => ({
  id: role.id,
  name: role.name,
  description: role.description,
  members: membersOf(role).length,
  isManaged: !!role.isManaged,
  updatedAt: iso(role.updatedAt),
});

export function detailOf(role: Role, all: Role[]): RoleDetail {
  const parent = all.find(({ id }) => id === role.parent);
  const cell = (name: string) => {
    if (role.permissions[name]) return { state: role.permissions[name] };
    return parent?.permissions[name] === "granted"
      ? { state: "inherited" as const, source: "From " + parent.name }
      : { state: "unset" as const };
  };
  return {
    role: summaryOf(role),
    revision: revisionOf(role),
    actions,
    members: membersOf(role),
    resources: resources.map(({ id, label }) => ({
      id,
      label,
      permissions: Object.fromEntries(
        actions.map((action) => [
          action.id,
          isUnavailable(id, action.id)
            ? { state: "unavailable" as const }
            : cell(id + "." + action.id),
        ]),
      ),
    })),
  };
}

/** A rule that only the server knows, so that saving can fail. */
export const breaksDeployments = (role: Role, edits: PermissionEdit[]) =>
  role.id === "operator" &&
  edits.some(
    ({ resourceId, actionId, state }) =>
      resourceId === "deployments" &&
      actionId === "write" &&
      state !== "granted",
  );

export function applyEdits(role: Role, edits: PermissionEdit[]) {
  for (const { resourceId, actionId, state } of edits)
    if (!isUnavailable(resourceId, actionId)) {
      const name = resourceId + "." + actionId;
      if (state === "unset") delete role.permissions[name];
      else role.permissions[name] = state;
    }
  role.version++;
  role.updatedAt = Date.now();
}

/** A deny wins over every grant, and nothing is allowed without a grant. */
export function answer(
  { principal, resource, action }: AccessQuestion,
  all: Role[],
): AccessAnswer {
  const person = principals.find(({ id }) => id === principal);
  if (!person || isUnavailable(resource, action))
    return { decision: "unknown", assignments: [] };
  const name = resource + "." + action;
  const assignments = person.assignments.flatMap(({ role: id, group }) => {
    const role = all.find((item) => item.id === id);
    const own = role?.permissions[name];
    const parent = all.find((item) => item.id === role?.parent);
    const effect = own ?? parent?.permissions[name];
    if (!role || !effect) return [];
    const source = own ? role : parent!;
    const path = [...(group ? [group] : []), ...(own ? [] : [role.name])];
    return [
      {
        id: [id, group].join(":"),
        name: source.name,
        roleId: source.id,
        scope: labelOf(resources, resource),
        effect: effect === "denied" ? ("deny" as const) : ("grant" as const),
        inheritedVia: path,
      },
    ];
  });
  return {
    decision:
      assignments.length &&
      assignments.every(({ effect }) => effect === "grant")
        ? "allowed"
        : "denied",
    assignments,
  };
}

export const keyOptions: KeyOptions = {
  environments: ["Production", "Staging", "Development"].map((label) => ({
    id: label,
    label,
  })),
  scopes: [
    { id: "deployments:read", label: "Read deployments" },
    { id: "deployments:write", label: "Change deployments" },
    { id: "secrets:read", label: "Read secrets" },
    { id: "billing:read", label: "Read billing" },
  ],
};

/** The rotation of this key fails. */
export const lockedKey = "key_102";

/** Not a real credential. It only looks random. */
export function newSecret() {
  const value = [...crypto.getRandomValues(new Uint8Array(16))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return { secret: "sample_" + value, prefix: "sample_" + value.slice(0, 4) };
}

export function newKey(draft: ApiKeyDraft, count: number) {
  const { secret, prefix } = newSecret();
  const key: ApiKeyRecord = {
    id: "key_" + (101 + count),
    name: draft.name,
    prefix,
    environment: draft.environment,
    scopes: draft.scopes,
    expiresAt: draft.expiresAt,
    rotationState: "current",
  };
  return { key, secret };
}

export function apiKeys(): ApiKeyRecord[] {
  return [
    {
      id: "key_103",
      name: "CI pipeline",
      prefix: "sample_7c1e",
      environment: "Production",
      scopes: ["deployments:read", "deployments:write"],
      expiresAt: iso(now + 64 * day),
      lastUsedAt: iso(now - 12 * minute),
      rotationState: "current",
    },
    {
      id: "key_102",
      name: "Cost report",
      prefix: "sample_b94a",
      environment: "Production",
      scopes: ["billing:read"],
      expiresAt: iso(now + 6 * day),
      lastUsedAt: iso(now - 1 * day),
      rotationState: "due",
    },
    {
      id: "key_101",
      name: "Old importer",
      prefix: "sample_20fd",
      environment: "Staging",
      scopes: ["secrets:read"],
      lastUsedAt: iso(now - 130 * day),
      rotationState: "revoked",
    },
  ];
}

const requestId = (index: number) => "req_" + (5_000 + index);

export const newEvent = (
  count: number,
  event: Pick<AuditRecord, "operation" | "resource"> & Partial<AuditRecord>,
): AuditRecord => ({
  id: "evt_" + count,
  time: iso(Date.now()),
  actor: "Olivia Chen",
  requestId: requestId(count),
  sourceAddress: "203.0.113.24",
  outcome: "succeeded",
  ...event,
});

const samples: (Pick<AuditRecord, "operation" | "resource"> &
  Partial<AuditRecord>)[] = [
  {
    operation: "role.update",
    resource: "roles/operator",
    before: { "secrets.read": "unset" },
    after: { "secrets.read": "granted" },
  },
  {
    operation: "secret.read",
    resource: "secrets/payments",
    outcome: "denied",
  },
  {
    operation: "api_key.rotate",
    resource: "api-keys/key_103",
    before: { prefix: "sample_19e2" },
    after: { prefix: "sample_7c1e" },
  },
  {
    operation: "member.add",
    resource: "groups/platform-team",
    after: { member: "sofia.marin" },
  },
  {
    operation: "deployment.create",
    resource: "projects/storefront",
    outcome: "failed",
    after: { revision: "r47" },
  },
];

/** The "synthetic" fixture. IDs stay the same, and times are relative to now. */
export function auditEvents(count = 34): AuditRecord[] {
  const { next, pick } = random(58);
  let time = now;
  return Array.from({ length: count }, (_, index) => {
    time -= Math.round((20 + next() * 900) * minute);
    // The first rows show every operation.
    const sample = samples[index] ?? pick(samples);
    return newEvent(count - 1 - index, {
      ...sample,
      time: iso(time),
      actor: pick(["Olivia Chen", "James Okafor", "Sofia Marin", "deploy-bot"]),
      sourceAddress: "203.0.113." + Math.floor(10 + next() * 80),
    });
  });
}

const includes = (value: string, part: string) =>
  value.toLowerCase().includes(part.trim().toLowerCase());

/** The dates are whole UTC days, and the last one is included. */
export const matches = (event: AuditRecord, filters: AuditFilters) =>
  (!filters.from || event.time.slice(0, 10) >= filters.from) &&
  (!filters.to || event.time.slice(0, 10) <= filters.to) &&
  includes(event.actor, filters.actor) &&
  includes(event.operation, filters.operation) &&
  includes(event.resource, filters.resource) &&
  includes(event.requestId, filters.requestId);

export const auditFile = (events: AuditRecord[]) =>
  new Blob(
    events.map((event) => JSON.stringify(event) + "\n"),
    { type: "application/x-ndjson" },
  );
