import { filterErrors, modelError } from "./model-messages.js";

export type Fields = Record<string, "text" | "number" | "boolean">;
export type Condition = {
  field: string;
  operator: ":" | "=" | "!=" | "<" | ">" | "<=" | ">=";
  value: string;
};
export type Group = { join: "AND" | "OR"; children: Filter[] };
export type Filter = Condition | Group;

export function parseFilter(source: string, fields: Fields): Filter {
  const tokens = Array.from(
    source.matchAll(
      /"(?:\\.|[^"\\])*"|!=|<=|>=|[():=<>]|[^\s"():=<>!]+|[^\s]/gu,
    ),
  );
  let i = 0;
  const peek = () => tokens[i]?.[0] || "";
  const position = () => (tokens[i]?.index ?? source.length) + 1;
  function fail(
    reason: Exclude<keyof typeof filterErrors, "unknownField">,
  ): never {
    throw modelError(SyntaxError, filterErrors, reason, {
      position: position(),
    });
  }
  const read = () => {
    const t = peek();
    if (!t || /^[():=<>!]/.test(t)) fail("expectedValue");
    let value = t;
    if (t.startsWith('"')) {
      try {
        value = JSON.parse(t);
      } catch {
        fail("checkQuotes");
      }
    }
    i++;
    return value;
  };
  function term(depth: number): Filter {
    if (depth > 32) fail("tooManyGroups");
    if (peek() === "(") {
      i++;
      const inner = expression(depth + 1);
      if (peek() !== ")") fail("expectedClose");
      i++;
      return inner;
    }
    if (/^(AND|OR)$/i.test(peek())) fail("expectedCondition");
    const first = read();
    if (!/^(?:!=|[<>]=?|:|=)$/.test(peek()))
      return { field: "", operator: ":", value: first };
    if (!Object.prototype.hasOwnProperty.call(fields, first)) {
      i--;
      throw modelError(SyntaxError, filterErrors, "unknownField", {
        field: first,
        position: position(),
      });
    }
    const operator = peek() as Condition["operator"],
      type = fields[first];
    i++;
    if (
      type !== "number" &&
      operator !== ":" &&
      operator !== "=" &&
      operator !== "!="
    ) {
      i--;
      fail("needsNumberField");
    }
    const value = read();
    if (
      type === "number" &&
      (!value.trim() || !Number.isFinite(Number(value)))
    ) {
      i--;
      fail("expectedNumber");
    }
    if (type === "boolean" && !/^(true|false)$/i.test(value)) {
      i--;
      fail("expectedBoolean");
    }
    return { field: first, operator, value };
  }
  function expression(depth: number): Filter {
    const groups: Filter[] = [];
    do {
      if (groups.length) i++;
      const children = [term(depth)];
      while (peek() && peek() !== ")" && peek().toUpperCase() !== "OR") {
        if (peek().toUpperCase() === "AND") i++;
        children.push(term(depth));
      }
      groups.push(
        children.length === 1 ? children[0] : { join: "AND", children },
      );
    } while (peek().toUpperCase() === "OR");
    return groups.length === 1 ? groups[0] : { join: "OR", children: groups };
  }
  if (!tokens.length) return { join: "AND", children: [] };
  const tree = expression(0);
  if (peek()) fail("unexpectedToken");
  return tree;
}
export function formatFilter(node: Filter): string {
  if ("children" in node)
    return node.children
      .map((c) =>
        "children" in c ? "(" + formatFilter(c) + ")" : formatFilter(c),
      )
      .join(" " + node.join + " ");
  return (
    (node.field
      ? (/^[a-z_][\w.-]*$/i.test(node.field) && !/^(AND|OR)$/i.test(node.field)
          ? node.field
          : JSON.stringify(node.field)) + node.operator
      : "") + JSON.stringify(node.value)
  );
}
export function matchFilter(
  node: Filter,
  row: Record<string, unknown>,
  fields: Fields,
): boolean {
  if ("children" in node) {
    const test = (c: Filter) => matchFilter(c, row, fields);
    return node.join === "AND"
      ? node.children.every(test)
      : node.children.some(test);
  }
  const { field, operator, value } = node;
  const lower = value.toLowerCase();
  if (!field)
    return Object.keys(fields).some((k) =>
      String(row[k] ?? "")
        .toLowerCase()
        .includes(lower),
    );
  if (row[field] == null) return false;
  const num = fields[field] === "number";
  const a = num ? Number(row[field]) : String(row[field]).toLowerCase(),
    b = num ? Number(value) : lower;
  switch (operator) {
    case ":":
      return fields[field] === "text" ? String(a).includes(lower) : a === b;
    case "=":
      return a === b;
    case "!=":
      return a !== b;
    case "<":
      return a < b;
    case ">":
      return a > b;
    case "<=":
      return a <= b;
    case ">=":
      return a >= b;
  }
}
export type CollectionView = {
  query: string;
  sort: string;
  ascending: boolean;
  page: number;
  columns: string[];
  range?: string;
};
export function encodeView(view: CollectionView): string {
  return new URLSearchParams({
    v: "1",
    q: view.query,
    sort: view.sort,
    asc: view.ascending ? "1" : "",
    page: String(view.page),
    columns: JSON.stringify(view.columns),
    hours: view.range || "",
  }).toString();
}
export function decodeView(
  search: string,
  defaults: CollectionView,
  available = defaults.columns,
): CollectionView {
  const p = new URLSearchParams(search);
  if (p.has("v") && p.get("v") !== "1") return defaults;
  let cols: unknown;
  try {
    cols = JSON.parse(p.get("columns") || "null");
  } catch {
    cols = null;
  }
  const valid = Array.isArray(cols)
    ? Array.from(new Set<string>(cols.filter((c) => available.includes(c))))
    : [];
  const page = Number(p.get("page")),
    sort = p.get("sort") || "";
  return {
    query: p.get("q") ?? defaults.query,
    sort: available.includes(sort) ? sort : defaults.sort,
    ascending: p.has("asc") ? p.get("asc") === "1" : defaults.ascending,
    page: Number.isSafeInteger(page) && page > 0 ? page : defaults.page,
    columns: valid.length ? valid : defaults.columns,
    range: p.get("hours") ?? defaults.range,
  };
}
/**
 * Returns the URL when it is relative or uses http, https, mailto or tel, and
 * undefined otherwise. Use it for URLs that come from records or user input.
 * It does not restrict the destination host.
 */
export function safeHref(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  try {
    const { protocol } = new URL(value, "https://relative.invalid");
    return /^(https?|mailto|tel):$/.test(protocol) ? value : undefined;
  } catch {
    return undefined;
  }
}
/** A page link as plain data. The page number is set as a query parameter. */
export type PageLink = {
  /** URL of the collection, with any filters to keep. */
  href: string;
  /** Defaults to "page". */
  param?: string;
};
export function pageHref(
  { href, param = "page" }: PageLink,
  page: number,
): string {
  const [, path, query = "", hash = ""] = href.match(
    /^([^?#]*)(?:\?([^#]*))?(#.*)?$/s,
  )!;
  const params = new URLSearchParams(query);
  params.set(param, String(page));
  return path + "?" + params + hash;
}
export type StorageAdapter = Pick<Storage, "getItem" | "setItem">;

export * from "./observability.js";
export * from "./lifecycle-models.js";
export * from "./governance-models.js";
export * from "./usage-models.js";
export * from "./cost-models.js";
export {
  announcementStates,
  mergeAnnouncements,
  applyDismissals,
  type AnnouncementDismissal,
  type AnnouncementSeverity,
  type ServiceAnnouncement,
} from "./announcement-models.js";
export {
  sessionPhase,
  type SessionPhase,
  type SessionState,
} from "./session-models.js";
export {
  readDashboardLayout,
  type DashboardBreakpoint,
  type DashboardItem,
  type DashboardLayout,
  type DashboardSize,
  type DashboardWidgetLayout,
} from "./dashboard-models.js";
export {
  mergeNotifications,
  type NotificationGrouping,
  type NotificationItem,
  type NotificationResource,
  type NotificationSeverity,
} from "./notification-models.js";
export {
  findHelpTopic,
  type HelpExample,
  type HelpSection,
  type HelpTarget,
  type HelpTopic,
} from "./help-models.js";
export {
  resolveShortcuts,
  type ResolvedShortcut,
  type Shortcut,
  type ShortcutPreferences,
  type ShortcutScope,
} from "./shortcut-models.js";
