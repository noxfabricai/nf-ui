import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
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

type Options = { signal?: AbortSignal };

/**
 * The boundary between the console and your backend.
 *
 * - Check on the server that the session can read and change access. The
 *   screens show decisions and never make them.
 * - Forward `signal` to fetch, so a new page cancels the reads of the old one.
 * - Throw an Error to show its message, with a way to try again.
 */
export type IdentityAdapter = {
  listRoles(options?: Options): Promise<RoleSummary[]>;
  /** Null when there is no such role. */
  getRole(id: string, options?: Options): Promise<RoleDetail | null>;
  /** Reject a revision that is not the current one. */
  saveRole(change: {
    id: string;
    revision: string;
    edits: PermissionEdit[];
  }): Promise<void>;
  getDirectory(options?: Options): Promise<Directory>;
  /** The decision of your policy engine, and the roles behind it. */
  checkAccess(
    question: AccessQuestion,
    options?: Options,
  ): Promise<AccessAnswer>;
  /** Without the secret values. */
  listApiKeys(
    options?: Options,
  ): Promise<{ keys: ApiKeyRecord[]; options: KeyOptions }>;
  /** Returns the secret once. Store only a hash of it. */
  createApiKey(draft: ApiKeyDraft): Promise<{ secret: string }>;
  rotateApiKey(id: string): Promise<{ secret: string }>;
  revokeApiKey(id: string): Promise<void>;
  /** Newest first, without secrets in `before` and `after`. */
  listAuditEvents(
    params: { filters: AuditFilters; page: number; pageSize: number },
    options?: Options,
  ): Promise<{
    rows: AuditRecord[];
    /** Every matching event, not only the page in `rows`. */
    total: number;
    /** The page in `rows`. It is the last one when the request was past it. */
    page: number;
  }>;
  /** Every matching event as a file. Check the permission to export again. */
  exportAuditEvents(filters: AuditFilters): Promise<Blob>;
};

/** Sample data in the memory of the page. A reload undoes the changes. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): IdentityAdapter {
  const isEmpty = source === "empty";
  const roles = isEmpty ? [] : fixtures.roles();
  const keys = isEmpty ? [] : fixtures.apiKeys();
  const events = isEmpty ? [] : fixtures.auditEvents();
  const request = async (service: string, signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error(`The ${service} service could not be reached.`);
  };
  const record = (
    event: Pick<AuditRecord, "operation" | "resource"> & Partial<AuditRecord>,
  ) => events.unshift(fixtures.newEvent(events.length, event));
  const findKey = (id: string) => {
    const key = keys.find((item) => item.id === id);
    if (!key || key.rotationState === "revoked")
      throw new Error("This key was revoked.");
    return key;
  };
  return {
    async listRoles(options) {
      await request("role", options?.signal);
      return roles.map(fixtures.summaryOf);
    },
    async getRole(id, options) {
      await request("role", options?.signal);
      const role = roles.find((item) => item.id === id);
      return role ? fixtures.detailOf(role, roles) : null;
    },
    async saveRole({ id, revision, edits }) {
      await request("role");
      const role = roles.find((item) => item.id === id);
      if (!role) throw new Error("This role was deleted.");
      if (role.isManaged)
        throw new Error(`${role.name} is managed by Acme and cannot change.`);
      if (fixtures.revisionOf(role) !== revision)
        throw new Error("Someone else changed this role. Load it again.");
      if (fixtures.breaksDeployments(role, edits))
        throw new Error("deploy-bot needs Write on Deployments to deploy.");
      const before = fixtures.permissionsOf(role);
      fixtures.applyEdits(role, edits);
      record({
        operation: "role.update",
        resource: "roles/" + id,
        before,
        after: fixtures.permissionsOf(role),
      });
    },
    async getDirectory(options) {
      await request("directory", options?.signal);
      return isEmpty
        ? { principals: [], resources: [], actions: [] }
        : fixtures.directory;
    },
    async checkAccess(question, options) {
      await request("policy", options?.signal);
      return fixtures.answer(question, roles);
    },
    async listApiKeys(options) {
      await request("credential", options?.signal);
      return { keys: keys.map((key) => ({ ...key })), options: fixtures.keyOptions };
    },
    async createApiKey(draft) {
      await request("credential");
      const { key, secret } = fixtures.newKey(draft, keys.length);
      keys.unshift(key);
      record({
        operation: "api_key.create",
        resource: "api-keys/" + key.id,
        after: { name: key.name, scopes: key.scopes, allowlist: draft.allowlist },
      });
      return { secret };
    },
    async rotateApiKey(id) {
      await request("credential");
      const key = findKey(id);
      if (id === fixtures.lockedKey)
        throw new Error("Another rotation of this key is running.");
      const next = fixtures.newSecret();
      const before = { prefix: key.prefix };
      Object.assign(key, { prefix: next.prefix, rotationState: "current" });
      record({
        operation: "api_key.rotate",
        resource: "api-keys/" + id,
        before,
        after: { prefix: next.prefix },
      });
      return { secret: next.secret };
    },
    async revokeApiKey(id) {
      await request("credential");
      const key = findKey(id);
      const before = { state: key.rotationState };
      key.rotationState = "revoked";
      record({
        operation: "api_key.revoke",
        resource: "api-keys/" + id,
        before,
        after: { state: "revoked" },
      });
    },
    async listAuditEvents({ filters, page, pageSize }, options) {
      await request("audit", options?.signal);
      const matches = events.filter((event) => fixtures.matches(event, filters));
      const last = Math.max(1, Math.ceil(matches.length / pageSize));
      const shown = Math.min(page, last);
      return {
        rows: matches.slice((shown - 1) * pageSize, shown * pageSize),
        total: matches.length,
        page: shown,
      };
    },
    async exportAuditEvents(filters) {
      await request("audit");
      return fixtures.auditFile(
        events.filter((event) => fixtures.matches(event, filters)),
      );
    },
  };
}
