import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import * as ui from "@noxfabric/ui";
import { formatMessage, messages } from "@noxfabric/ui/messages";
import * as messageExports from "@noxfabric/ui/messages";
import { parseFilter } from "@noxfabric/ui/models";
import manifest from "@noxfabric/ui/components.json" with { type: "json" };
import { findFixedCopy } from "./fixed-copy.mjs";
import { reviewNetworks } from "../packages/ui/dist/governance-models.js";
import { validateFields } from "../packages/ui/dist/lifecycle-models.js";

const localized = (props, ...children) =>
  render(h(ui.LocaleProvider, props, ...children));
const mapMessages = (change) =>
  Object.fromEntries(
    Object.entries(messages).map(([component, group]) => [
      component,
      Object.fromEntries(
        Object.entries(group).map(([key, message]) => [
          key,
          typeof message === "string"
            ? change(message)
            : Object.fromEntries(
                Object.entries(message).map(([k, text]) => [k, change(text)]),
              ),
        ]),
      ),
    ]),
  );
const marked = mapMessages((text) => `⟦${text}⟧`);

test("the English catalog is plain data and matches the component catalog", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(messages)), messages);
  assert.deepEqual(manifest.localization.components, Object.keys(messages));
  assert.deepEqual(
    [...manifest.localization.exports].sort(),
    Object.keys(messageExports).sort(),
  );
  const shared = ["Checkbox", "Switch", "RadioGroup"];
  for (const { name, props } of manifest.components)
    assert.equal(
      props.messages,
      name in messages
        ? `MessageOverrides<"${name}">`
        : shared.includes(name)
          ? 'MessageOverrides<"Field">'
          : name === "LocaleProvider"
            ? "Messages"
            : undefined,
      name,
    );
  for (const group of Object.values(messages))
    for (const message of Object.values(group))
      if (typeof message !== "string")
        assert.ok(message.other.includes("{count}"));
});

test("messages fill placeholders and follow the plural rules of the locale", () => {
  assert.equal(formatMessage("{a} of {b}", { a: 1500, b: "x" }), "1500 of x");
  assert.equal(formatMessage("{a}", { a: 1500 }, "de-DE"), "1.500");
  assert.equal(formatMessage("{a} {b}", { a: "{b}" }), "{b} {b}");
  assert.equal(formatMessage("{constructor}"), "{constructor}");
  const files = {
    one: "{count} plik",
    few: "{count} pliki",
    other: "{count} plików",
  };
  assert.deepEqual(
    [1, 3, 5].map((count) => formatMessage(files, { count }, "pl")),
    ["1 plik", "3 pliki", "5 plików"],
  );
  assert.equal(formatMessage({ other: "{count} x" }, { count: 1 }), "1 x");
});

test("a messages prop wins over the provider, and missing text stays English", () => {
  const table = (props) =>
    h(ui.DataTable, {
      label: "T",
      rows: [],
      columns: [],
      rowKey: "id",
      ...props,
    });
  const outer = { DataTable: { empty: "Outer", loading: "Outer load" } };
  const inner = { DataTable: { empty: "Inner" } };
  assert.match(render(table()), /No records/);
  assert.match(localized({ messages: outer }, table()), /Outer</);
  const nested = (props) =>
    localized(
      { messages: outer },
      h(ui.LocaleProvider, { messages: inner }, table(props)),
    );
  assert.match(nested(), /Inner</);
  assert.match(nested({ isLoading: true }), /Outer load</);
  assert.match(nested({ messages: { empty: "Prop" } }), /Prop</);
  assert.match(nested({ messages: { empty: undefined } }), /Inner</);
  assert.match(nested({ empty: "Host" }), /Host</);
  assert.match(
    localized(
      { messages: { CopyButton: { copy: "Kopieren" } } },
      h(ui.CopyButton, { text: "a" }),
    ),
    /Kopieren/,
  );
  // An English fallback keeps English plural forms in other locales.
  const bar = h(ui.BulkActionBar, {
    selection: ["a"],
    matching: [],
    actions: [],
    onClear() {},
  });
  assert.match(localized({ locale: "ar" }, bar), /selected/);
  // A state that the types do not know is shown as it was sent.
  assert.match(
    render(
      h(ui.ChartPanel, {
        title: "a",
        series: [{ id: "a", label: "a", unit: "u", points: [] }],
        range: { start: 0, end: 1000, zone: "UTC" },
        buckets: 1,
        aggregation: "p95",
      }),
    ),
    /p95/,
  );
});

// Text from the host is wrapped in « », so anything else must be translated.
const host = (text) => `«${text}»`;
const time = Date.UTC(2026, 0, 31, 23, 30);
const iso = new Date(time).toISOString();
const async = () => new Promise(() => {});
const noop = () => {};
const range = {
  start: 0,
  end: 3600000,
  zone: "UTC",
  comparison: { start: 0, end: 3600000 },
};
const series = [
  {
    id: "a",
    label: host("a"),
    unit: host("u"),
    points: [{ time: 0, value: 2 }],
    dimensions: { [host("d")]: host("v") },
  },
];
const plan = {
  storage: { getItem: () => null, setItem: noop },
  key: "k",
  version: 1,
};
const permission = [
  {
    id: "r",
    label: host("r"),
    permissions: {
      a: { state: "inherited", source: host("s") },
      b: { state: "unavailable" },
      c: { state: "granted" },
    },
  },
];
const permissionActions = ["a", "b", "c"].map((id) => ({
  id,
  label: host(id),
}));
const span = {
  id: "1",
  label: host("s"),
  start: 0,
  durationMs: 5,
  failed: true,
  parentId: "0",
  logsHref: "/",
};
const fields = { [host("f")]: "text" };
const rule = {
  id: "1",
  name: "",
  action: host("x"),
  when: { field: "", operator: ":", value: "" },
};
const fixtures = {
  Metric: [{ label: host("m") }, { label: host("m"), isLoading: true }],
  CopyButton: [{ text: "x" }, { text: "x", iconOnly: true }],
  Breadcrumbs: [{ items: [{ id: "a", label: host("a") }] }],
  Pagination: [
    { page: 2, pageCount: 4, pageHref: String },
    { page: 1, hasNext: true, onPageChange: noop },
  ],
  Field: [{ label: host("l"), optional: true, children: h(ui.TextInput) }],
  ConfirmDialog: [
    {
      title: host("t"),
      confirmLabel: host("c"),
      onConfirm: noop,
      onCancel: noop,
    },
  ],
  Toast: [{ message: host("m"), onDismiss: noop }],
  DataTable: [
    { label: host("t"), rows: [], columns: [], rowKey: "id", isLoading: true },
    {
      label: host("t"),
      mode: "server",
      total: 1200,
      pageHref: { href: "/" },
      rowKey: "id",
      rows: [{ id: host("1"), on: true, blank: null }],
      rowHref: "id",
      onSelectionChange: noop,
      onPreview: noop,
      columnFeatures: ["pin", "resize"],
      columns: [
        { field: "on", label: host("o") },
        { field: "blank", label: host("b") },
      ],
    },
    {
      label: host("t"),
      mode: "server",
      hasNext: true,
      onPageChange: noop,
      rowKey: "id",
      rows: [{ id: host("1") }],
      columns: [],
      onOpen: noop,
    },
    { label: host("t"), rows: [], columns: [], rowKey: "id", virtual: true },
  ],
  SplitPanel: [{ detail: host("d"), children: host("c"), onClose: noop }],
  ComparisonTable: [
    {
      fields: { a: host("a"), b: host("b") },
      items: [{ id: "1", label: host("i"), values: { a: null } }],
    },
  ],
  FilterBuilder: [{ fields, query: "", onApply: noop }],
  SavedViews: [
    {
      storage: plan.storage,
      storageKey: "k",
      current: {},
      available: [],
      onApply: noop,
    },
  ],
  ResourcePicker: [
    {
      scope: host("s"),
      value: [{ id: "1", label: host("l"), scope: host("o") }],
      onChange: noop,
      search: async,
    },
  ],
  ResourceTree: [
    {
      roots: [{ id: "1", label: host("l"), branch: true }],
      load: async,
      value: [],
      onChange: noop,
    },
  ],
  CommandPalette: [{ search: async }],
  BulkActionBar: [
    { selection: ["1"], matching: ["1", "2"], actions: [], onClear: noop },
  ],
  ScopeSwitcher: [
    {
      options: [],
      value: {
        organization: host("o"),
        project: host("p"),
        environment: host("e"),
        region: host("r"),
      },
      onChange: noop,
    },
  ],
  Navigation: [
    {
      items: [{ id: "a", label: host("a") }],
      current: "a",
      workspace: "w",
      mobile: true,
      onNavigate: noop,
    },
  ],
  OperationsCenter: [
    { ids: [], subscribe: noop },
    { ids: [host("1")], subscribe: noop },
  ],
  PageOutline: [{ items: [] }],
  TimeRangePicker: [
    { value: { ...range, zone: "Asia/Tokyo" }, onChange: noop, zones: [] },
  ],
  ChartPanel: [
    { title: host("t"), range, series, buckets: 2 },
    { title: host("t"), range, series: [] },
    {
      title: host("t"),
      range: { ...range, comparison: { start: 0, end: 1800000 } },
      series,
      granularity: "minute",
      completeThrough: 60000,
      spans: [{ start: 0, end: 1, label: host("s") }],
    },
    { title: host("t"), range, series: [{ ...series[0], points: [] }] },
  ],
  UsageMeter: [
    ...[
      [5, 10],
      [9, 10],
      [10, 10],
      [12, 10],
      [null, 10],
      [5, null],
      [null, null],
      [5, "unlimited"],
    ].map(([used, limit]) => ({
      label: host("l"),
      used,
      limit,
      unit: host("u"),
      resetPeriod: "month",
      resetsAt: "2026-01-31",
      error: host("e"),
      onRetry: noop,
    })),
    { label: host("l"), used: 1, limit: 2, isLoading: true },
  ],
  QuotaAlerts: [
    {
      onDismiss: noop,
      quotas: [9, 10, 12].map((used) => ({
        id: String(used),
        label: host("l"),
        used,
        limit: 10,
        unit: host("u"),
        resetsAt: "2026-01-31",
      })),
    },
  ],
  PricingCalculator: [
    { configurations: [], loadQuote: async },
    {
      configurations: [{ id: "base", label: host("configuration") }],
      loadQuote: async,
    },
  ],
  InvoiceExplorer: [
    { invoices: [], periods: [] },
    {
      invoices: [{ id: "1", period: "jan", currency: "USD", total: 6, lines: [] }],
      periods: [{ id: "jan", label: host("period") }],
    },
  ],
  QuotaManager: [{ scopes: [], requests: [] }, { scopes: [{ id: "a", label: host("scope"), used: 7, limit: 10, unit: host("unit"), adjustable: true }], requests: [], onRequest: async }],
  BudgetManager: [{ currency: "USD", limit: 1000, actual: 510, projected: 930, period: { start: 0, end: 86400000 }, onSave: async }],
  ServiceAnnouncements: [
    {
      onDismiss: noop,
      error: host("e"),
      onRetry: noop,
      announcements: [
        ...["investigating", "resolved"].map((state) => ({
          kind: "incident",
          state,
          severity: "critical",
          startsAt: time,
          endsAt: time,
        })),
        ...["scheduled", "active", "completed"].map((state, i) => ({
          kind: "maintenance",
          state,
          severity: i ? "major" : "minor",
          startsAt: i ? time : null,
          endsAt: null,
        })),
      ].map((item) => ({
        ...item,
        id: item.state,
        title: host("t"),
        message: host("m"),
        services: [host("s")],
        regions: [host("r")],
        updatedAt: item.startsAt ?? "",
        href: "/status",
      })),
    },
  ],
  SessionGuard: [
    { session: { status: "expired" }, onSignIn: async, dirty: true },
    {
      session: { status: "signed-out" },
      signInHref: "/login",
      account: host("a"),
    },
    ...[undefined, host("r")].map((reason) => ({
      session: { status: "reauthentication", reason },
      onSignIn: async,
    })),
  ],
  DashboardBuilder: [
    { title: host("t"), widgets: [], filters: {}, onSave: async },
    {
      title: host("t"),
      filters: {},
      widgets: [
        { id: "1", title: host("a"), isLoading: true, render: noop },
        { id: "2", title: host("b"), error: true, onRetry: noop, render: noop },
        { id: "3", title: host("c"), render: () => host("d") },
      ],
    },
    {
      title: host("t"),
      filters: {},
      widgets: [
        { id: "1", title: host("a"), hiddenByDefault: true, render: noop },
      ],
    },
  ],
  NotificationCenter: [
    { notifications: [] },
    { notifications: [], isLoading: true },
    ...["severity", "source", "time"].map((defaultGroupBy) => ({
      defaultGroupBy,
      onReadChange: async,
      error: host("e"),
      onRetry: noop,
      notifications: ["critical", "warning", "info"].map((severity, i) => ({
        id: severity,
        title: host("t"),
        message: host("m"),
        severity,
        source: host("s"),
        occurredAt: i ? time : "",
        read: i === 1,
        resources: [{ id: "1", label: host("r"), href: "/r" }],
      })),
    })),
  ],
  Inbox: (() => {
    const from = { name: host("n"), address: host("a") };
    const message = {
      id: "1",
      from,
      to: [from, from],
      cc: [from],
      sentAt: time,
      text: host("x"),
      attachments: [{ id: "1", name: host("f"), bytes: 2000 }],
    };
    const state = {
      folders: [
        { id: "in", label: host("i"), role: "inbox", unread: 2 },
        { id: "x", label: host("o") },
        { id: "sent", label: host("b"), role: "sent" },
        { id: "tag", label: host("g"), kind: "label" },
      ],
      mail: [
        {
          id: "1",
          from,
          subject: host("s"),
          snippet: host("p"),
          sentAt: time,
          starred: true,
          labels: ["tag"],
          attachmentCount: 1,
          threadCount: 2,
        },
        { id: "2", from, subject: "", sentAt: "" },
      ],
      query: { folder: "in", search: "", filters: [], sort: "newest", page: 1 },
      onQueryChange: noop,
      total: 60,
    };
    const actions = Object.fromEntries(
      "onReadChange onStarChange onArchive onMove onDelete onCompose onReply onReplyAll onForward onEditDraft onDownload"
        .split(" ")
        .map((name) => [name, async]),
    );
    const thread = (...messages) => ({
      selected: "1",
      thread: { id: "1", subject: host("s"), messages },
    });
    return [
      { ...state, ...actions, selection: ["1", "9"] },
      { ...state, ...actions, selection: ["1", "2"], hasNext: true },
      { ...state, ...actions, ...thread({ ...message, id: "0" }, message) },
      { ...state, ...actions, ...thread({ ...message, draft: true }) },
      { ...state, ...thread({ ...message, text: "", sentAt: "" }) },
      {
        ...state,
        remoteImages: "ask",
        ...thread({
          ...message,
          text: undefined,
          sanitizedHtml: '<img src="https://example.com/a.png">',
        }),
      },
      { ...state, selected: "1", isThreadLoading: true },
      { ...state, selected: "1", threadError: host("e"), onRetryThread: noop },
      { ...state, selected: "9" },
      { ...state, mail: [], isLoading: true },
      { ...state, mail: [], error: host("e"), onRetry: noop },
      { ...state, mail: [] },
      { ...state, mail: [], query: { ...state.query, search: "x" } },
      { ...state, query: { ...state.query, folder: "sent" }, layout: "compact" },
    ];
  })(),
  HelpPanel: [
    {},
    { isLoading: true },
    { error: host("e"), onRetry: noop },
    { target: { topic: "x" }, route: "/a" },
    { target: { topic: "2", section: "x" }, route: "/a" },
    { route: "/a" },
  ].map((state) => ({
    open: true,
    onClose: noop,
    route: "/",
    fallbackHref: "/docs",
    children: host("p"),
    topics: [
      {
        id: "1",
        title: host("t"),
        routes: ["/a"],
        content: host("c"),
        examples: [{ id: "1", label: host("l"), code: host("x") }],
        sections: [{ id: "1", title: host("s"), href: "/docs/s" }],
        related: ["2"],
      },
      { id: "2", title: host("o") },
    ],
    ...state,
  })),
  ShortcutManager: [
    { shortcuts: [], scopes: [] },
    { shortcuts: [], scopes: [], isLoading: true },
    ...["apple", "other"].flatMap((platform) =>
      [{ onSave: async }, { error: host("e"), onRetry: noop }].map((state) => ({
        platform,
        scopes: [{ id: "1", label: host("s"), description: host("d") }],
        shortcuts: ["mod+alt+shift+enter", "arrowup", "f2", "f2"].map(
          (keys, i) => ({
            id: String(i),
            label: host("l"),
            description: host("d"),
            scope: "1",
            keys,
            fixed: i === 0,
          }),
        ),
        preferences: {
          version: 1,
          enabled: false,
          keys: { 1: "alt+pageup" },
          disabled: ["1"],
        },
        ...state,
      })),
    ),
  ],
  CostExplorer: [
    {
      entries: [
        {
          time: 0,
          amount: 2,
          estimated: true,
          dimensions: { service: host("a") },
        },
        { time: 0, amount: 1, dimensions: {} },
      ],
      range: { ...range, end: 3 * 86400000 },
      completeThrough: 86400000,
      currency: "USD",
      onExport: noop,
      error: host("e"),
      onRetry: noop,
    },
    {
      entries: [],
      range,
      currency: "USD",
      defaultView: { filters: { region: host("r") } },
    },
    { entries: [], range, currency: "USD", isLoading: true },
  ],
  MetricsExplorer: [{ title: host("t"), range, series, buckets: 2 }],
  AlertRuleEditor: ["ignore", "breach", "recover"].map((missing, i) => ({
    query: host("q"),
    samples: [1, null, 9, 9],
    onSave: async,
    defaultValue: {
      threshold: 5,
      direction: i ? "above" : "below",
      window: 2,
      missing,
      destination: host("d"),
    },
  })),
  JSONInspector: [
    { value: { [host("k")]: [1] } },
    { value: "x", parseText: true },
    { value: "x".repeat(99), maxBytes: 9 },
  ],
  LiveLogViewer: [{ subscribe: noop }],
  EventTimeline: [
    { events: [] },
    {
      events: [
        {
          id: "1",
          correlationId: host("c"),
          time,
          label: host("l"),
          payload: {},
        },
      ],
    },
  ],
  MessageInspector: [undefined, "payload", "headers", "webhooks"].map(
    (tab) => ({
      tab,
      events: [],
      onReplay: async,
      onManageSuppression: noop,
      attempts: [
        {
          id: "1",
          requestId: host("r"),
          time,
          code: 200,
          durationMs: 3,
          response: {},
          payload: {},
        },
      ],
      message: {
        id: "1",
        subject: host("s"),
        from: host("f"),
        to: host("t"),
        status: host("d"),
        tone: "info",
        headers: host("h"),
        reason: host("r"),
        requestId: host("q"),
      },
    }),
  ),
  TraceWaterfall: [{ spans: [] }, { spans: [span] }],
  ServiceTopology: [
    { services: [], edges: [] },
    {
      services: [
        {
          id: "1",
          label: host("l"),
          latencyMs: 1,
          requestsPerSecond: 2,
          failurePercent: 3,
          tracesHref: "/",
        },
      ],
      edges: [],
    },
  ],
  ResourceWizard: [
    { steps: [], estimate: noop, onCreate: async },
    {
      draft: plan,
      steps: [
        {
          id: "1",
          title: host("t"),
          fields: [{ key: "k", label: host("k"), choices: [host("c")] }],
        },
      ],
      estimate: noop,
      onCreate: async,
    },
  ],
  KeyValueEditor: [
    {
      value: [
        { id: "1", key: "k", value: "v", masked: true },
        { id: "2", key: "k", value: "v" },
      ],
      onChange: noop,
      createRow: noop,
    },
  ],
  ConfigurationEditor: [
    {
      defaultValue: {},
      fields: [{ key: "k", label: host("k"), required: true }],
      onChange: noop,
    },
  ],
  DiffViewer: [
    { before: {}, after: { 1: 2 } },
    { before: {}, after: {} },
    {
      before: {},
      after: (() => {
        const loop = {};
        loop.loop = loop;
        return loop;
      })(),
    },
  ],
  ChangePreview: [{ revision: host("r"), preview: async, onApply: async }],
  DeploymentManager: [
    {
      current: { id: host("r"), config: {} },
      versions: [],
      stages: [],
      preview: async,
      onRollback: async,
    },
  ],
  DeleteDialog: [
    {
      resource: host("r"),
      dependencies: [host("d")],
      onDelete: async,
      onCancel: noop,
    },
  ],
  UnsavedChangesGuard: [
    {
      dirty: true,
      pending: true,
      onSave: async,
      onLeave: noop,
      onCancel: noop,
    },
  ],
  DependencyGraph: [
    { resources: [] },
    {
      resources: [
        { id: "1", label: host("a"), dependsOn: [] },
        { id: "2", label: host("b"), dependsOn: ["1"] },
      ],
      proposed: ["1"],
    },
  ],
  RulesEditor: [
    {
      fields,
      actions: [host("x")],
      value: {
        rules: [rule, { ...rule, id: "2", action: host("y") }],
        defaultAction: host("x"),
      },
      onChange: noop,
      createRule: noop,
      evaluate: noop,
    },
  ],
  PermissionsMatrix: [
    { resources: [], actions: [] },
    { resources: permission, actions: permissionActions, onEdit: noop },
  ],
  RoleEditor: [
    {
      roleName: host("r"),
      revision: host("1"),
      resources: permission,
      actions: permissionActions,
      onSave: async,
    },
  ],
  EffectiveAccessInspector: ["allowed", "denied", "unknown"].map(
    (decision) => ({
      principal: host("p"),
      resource: host("r"),
      action: host("a"),
      decision,
      assignments:
        decision === "unknown"
          ? []
          : [
              {
                id: "1",
                name: host("n"),
                scope: host("s"),
                effect: "grant",
                inheritedVia: [host("v")],
              },
              { id: "2", name: host("n"), scope: host("s"), effect: "deny" },
            ],
    }),
  ),
  PolicyEditor: [
    {
      value: {
        statements: [{ effect: "allow", actions: ["*"], resources: ["*"] }],
      },
      onChange: noop,
    },
    {
      value: {
        statements: [
          { effect: "deny", actions: ["1"], resources: ["1"], when: 1 },
        ],
      },
      onChange: noop,
    },
  ],
  NetworkAllowlistEditor: [{ networks: [], onConfirm: noop }],
  AuditLogExplorer: [
    {
      canExport: true,
      onExport: async,
      records: [
        {
          id: "1",
          time: host("t"),
          actor: host("a"),
          operation: host("o"),
          resource: host("r"),
          requestId: host("q"),
          outcome: "denied",
        },
      ],
    },
  ],
  ScopePicker: [{ scopes: [], value: [], onChange: noop }],
  ApiKeyManager: [
    {
      keys: [
        {
          id: "1",
          name: host("k"),
          prefix: host("p"),
          environment: host("e"),
          scopes: [host("s")],
          rotationState: "due",
        },
      ],
      scopes: [],
      environments: [],
      onCreate: async,
      onRotate: async,
      onRevoke: async,
    },
  ],
  SecretManager: [
    {
      name: host("n"),
      onReveal: async,
      versions: [
        {
          id: host("v"),
          createdAt: host("c"),
          current: false,
          rotationHealth: "expired",
        },
      ],
    },
  ],
  ApprovalPanel: [
    {
      canDecide: true,
      onDecide: async,
      request: {
        id: "1",
        title: host("t"),
        revision: host("r"),
        status: "pending",
        reviewers: [],
        requiredApprovals: 1,
        history: [
          { reviewer: host("r"), decision: "approved", time: host("t") },
        ],
      },
    },
  ],
};
const formatNames = /\b(JSON|YAML|UTC|HTTP|USD|Asia\/Tokyo)\b/g;
/** Visible text and accessible attributes that no catalog or host supplied. */
function untranslated(html) {
  const texts = [
    // A name in monospace is part of its sentence.
    ...html
      .replace(/<\/?code>/g, "")
      .replace(/<[^>]+>/g, "\n")
      .split("\n"),
    ...[
      ...html.matchAll(
        / (?:aria-label|aria-valuetext|title|placeholder|alt)="([^"]*)"/g,
      ),
    ].map((m) => m[1]),
  ];
  return texts.filter((text) => {
    let rest = text.replace(/«[^»]*»/g, "").replace(/&[#\w]+;/g, "");
    for (let last; last !== rest;) {
      last = rest;
      rest = rest.replace(/⟦[^⟦⟧]*⟧/g, "");
    }
    // Exact ISO times are machine-readable values.
    rest = rest
      .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z?/g, "")
      // Formatted dates and sizes follow the locale, not the messages.
      .replace(/\b[A-Z][a-z]{2} \d{1,2}(?=, \d)/g, "")
      .replace(/\b\d+ kB\b/g, "")
      .replace(formatNames, "");
    return /\p{L}{2,}/u.test(rest);
  });
}

test("every component shows its text and ARIA labels from the catalog", () => {
  assert.deepEqual(Object.keys(fixtures).sort(), Object.keys(messages).sort());
  assert.deepEqual(untranslated("<p>⟦a ⟦b⟧⟧ «c»</p>"), []);
  assert.deepEqual(untranslated('<p aria-label="Left">⟦a⟧ over</p>'), [
    "⟦a⟧ over",
    "Left",
  ]);
  for (const [name, states] of Object.entries(fixtures))
    for (const props of states) {
      const html = localized({ messages: marked }, h(ui[name], props));
      assert.deepEqual(untranslated(html), [], name);
      assert.match(html, /⟦/, name);
      // The same text without the marks is what an app without a provider gets.
      const plain = (text) => text.replace(/[⟦⟧]/g, "");
      assert.equal(plain(html), render(h(ui[name], props)), name);
    }
});

test("timestamps stay in UTC until a time zone is set", () => {
  const timeline = h(ui.EventTimeline, {
    hidePayload: true,
    events: [{ id: "1", correlationId: "c", time, label: "Sent", payload: {} }],
  });
  assert.match(
    render(timeline),
    /· UTC.*title="2026-01-31T23:30:00.000Z">23:30:00</s,
  );
  assert.match(localized({ locale: "de-DE" }, timeline), /UTC.*>23:30:00</s);
  assert.match(
    localized({ timeZone: "Asia/Kolkata" }, timeline),
    /· Asia\/Kolkata.*title="2026-01-31T23:30:00.000Z">05:00:00</s,
  );
  const audit = h(ui.AuditLogExplorer, {
    records: [
      {
        id: "1",
        time: iso,
        actor: "a",
        operation: "o",
        resource: "r",
        requestId: "q",
        outcome: "failed",
      },
    ],
  });
  assert.match(
    render(audit),
    new RegExp(`title="${iso}">Jan 31, 2026, 23:30 UTC</time>`),
  );
  assert.match(
    localized({ locale: "de-DE" }, audit),
    new RegExp(`title="${iso}">31\\. Jan\\. 2026, 23:30 UTC</time>`),
  );
  const berlin = localized(
    { locale: "de-DE", timeZone: "Europe/Berlin" },
    audit,
  );
  assert.match(
    berlin,
    new RegExp(
      `<time dateTime="${iso}" title="${iso}">1\\. Feb\\. 2026, 00:30 MEZ</time>`,
    ),
  );
  // The filters compare UTC days in every zone, and their labels say so.
  assert.match(berlin, /From \(UTC\)/);
  // A date without a time is a day, not an instant.
  const secret = (createdAt) =>
    localized(
      { timeZone: "America/New_York" },
      h(ui.SecretManager, {
        name: "n",
        versions: [{ id: "v", createdAt, current: true, rotationHealth: "due" }],
      }),
    );
  assert.match(
    secret("2026-01-31"),
    /<td><time dateTime="2026-01-31" title="2026-01-31">Jan 31, 2026<\/time><\/td>/,
  );
  assert.match(secret("last week"), /<td>last week<\/td>/);
});

test("tables take locale and zone from the provider, and columns can override it", () => {
  const table = (props) =>
    h(ui.DataTable, {
      label: "T",
      rowKey: "id",
      mode: "server",
      total: 1200,
      page: 1,
      rows: [{ id: "a", at: iso, day: "2026-01-31", n: 1234.5 }],
      columns: [
        { field: "at", label: "At", format: { type: "date" } },
        {
          field: "at",
          id: "utc",
          label: "UTC",
          format: { type: "date", timeZone: "UTC" },
        },
        { field: "day", label: "Day", format: { type: "date" } },
        { field: "n", label: "N", format: { type: "number" } },
      ],
      ...props,
    });
  const cells = (html) =>
    [...html.matchAll(/<div class="nf-cell"[^>]*>(.*?)<\/div>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, ""),
    );
  assert.deepEqual(cells(render(table())), [
    "Jan 31, 2026",
    "Jan 31, 2026",
    "Jan 31, 2026",
    "1,234.5",
  ]);
  const german = localized(
    { locale: "de-DE", timeZone: "Asia/Tokyo" },
    table(),
  );
  assert.deepEqual(cells(german), [
    "1. Feb. 2026",
    "31. Jan. 2026",
    "31. Jan. 2026",
    "1.234,5",
  ]);
  assert.match(german, /of 1\.200/);
  assert.match(
    localized({ locale: "de-DE" }, table({ locale: "en-GB" })),
    /of 1,200/,
  );
});

test("model errors keep their English text and add a key to translate", () => {
  assert.throws(
    () => parseFilter("missing:x", {}),
    (error) => {
      assert.ok(error instanceof SyntaxError);
      assert.equal(error.message, "Unknown field missing at character 1");
      assert.equal(error.messageKey, "unknownField");
      assert.deepEqual(error.messageParams, { field: "missing", position: 1 });
      assert.equal(
        formatMessage(
          messages.FilterBuilder[error.messageKey],
          error.messageParams,
        ),
        error.message,
      );
      return true;
    },
  );
  const required = [{ key: "a", label: "A", required: true }];
  assert.deepEqual({ ...validateFields(required, {}) }, { a: "Required" });
  assert.deepEqual(
    { ...validateFields(required, {}, (key) => "~" + key) },
    { a: "~required" },
  );
  assert.deepEqual(reviewNetworks(["10.0.0.0/8", "10.0.0.0/8"]).issues, [
    "Duplicate range · 10.0.0.0/8",
  ]);
});

test("components have no fixed text outside the catalog", () => {
  const directory = new URL("../packages/ui/src/", import.meta.url);
  const found = readdirSync(directory)
    .filter(
      (name) => /\.tsx?$/.test(name) && !/(catalog|-messages)\.ts$/.test(name),
    )
    .flatMap((name) =>
      findFixedCopy(name, readFileSync(new URL(name, directory), "utf8")),
    );
  assert.deepEqual(found, [], "Move this text to packages/ui/src/catalog.ts");
  // The rule has to notice each way of adding text.
  for (const sample of [
    "<p>New text</p>",
    '<p>{ok ? t("a") : "failed"}</p>',
    "<p>{`${n} items`}</p>",
    '<button aria-label="Close" />',
    '<Field label={"Key " + n} />',
    'setError("Could not save.")',
    'const headings = ["Time"]',
  ])
    assert.equal(
      findFixedCopy(
        "sample.tsx",
        `const x = () => ${sample.startsWith("const") ? `{ ${sample} }` : sample}`,
      ).length,
      1,
      sample,
    );
  assert.deepEqual(
    findFixedCopy(
      "sample.tsx",
      'const x = <p className="nf-wide" data-kind="add">{t("add")} · {e.key === "Enter" && "JSON"}</p>',
    ),
    [],
  );
});
