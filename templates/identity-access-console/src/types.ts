import type {
  AccessAssignment,
  ApiKeyDraft,
  ApiKeyRecord,
  AuditRecord,
  EffectiveAccessInspectorProps,
  PermissionAction,
  PermissionEdit,
  PermissionResource,
} from "@noxfabric/ui";
import type { AuditFilters } from "@noxfabric/ui/models";

export type {
  ApiKeyDraft,
  ApiKeyRecord,
  AuditFilters,
  AuditRecord,
  PermissionAction,
  PermissionEdit,
  PermissionResource,
};

export type Choice = { id: string; label: string };

/** One row of the role list. */
export type RoleSummary = {
  id: string;
  name: string;
  description: string;
  members: number;
  /** Your product owns it, so nobody can change it here. */
  isManaged: boolean;
  /** ISO instant. Keep instants in UTC and format them for people. */
  updatedAt: string;
};

export type Member = {
  id: string;
  name: string;
  /** Such as "Direct" or the group that brings the role. */
  assignedBy: string;
};

export type RoleDetail = {
  role: RoleSummary;
  /** Changes with every save. A save of an older one is a conflict. */
  revision: string;
  resources: PermissionResource[];
  actions: PermissionAction[];
  members: Member[];
};

/** What people can ask about, and what an API key can have. */
export type Directory = {
  principals: Choice[];
  resources: Choice[];
  actions: Choice[];
};
export type KeyOptions = { environments: Choice[]; scopes: Choice[] };

export type AccessQuestion = {
  principal: string;
  resource: string;
  action: string;
};
export type AccessAnswer = {
  decision: EffectiveAccessInspectorProps["decision"];
  /** The roles that decide it. The page links each one to its role. */
  assignments: (Omit<AccessAssignment, "href"> & { roleId?: string })[];
};
