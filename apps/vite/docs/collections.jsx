import React, { useState, useRef, useCallback } from "react";
import {
  DataTable,
  FilterBuilder,
  SavedViews,
  ResourceTree,
  SplitPanel,
  CommandPalette,
  ResourcePicker,
  ComparisonTable,
  BulkActionBar,
  ScopeSwitcher,
  Navigation,
  OperationsCenter,
  Button,
  DescriptionList,
  Metric,
  StatusIndicator,
  TextInput,
} from "@noxfabric/ui";
import { Demo } from "../../next/Demo.tsx";
import { AnnouncementsDemo } from "../../next/AnnouncementsDemo.tsx";
import { SessionDemo } from "../../next/SessionDemo.tsx";
import { DashboardDemo } from "../../next/DashboardDemo.tsx";
import { NotificationsDemo } from "../../next/NotificationsDemo.tsx";
import { MailInboxDemo } from "../../next/MailInboxDemo.tsx";
import { HelpDemo } from "../../next/HelpDemo.tsx";
import { ShortcutListenerDemo, ShortcutsDemo } from "../../next/ShortcutsDemo.tsx";

const workers = Array.from({ length: 100 }, (_, i) => "worker-" + (i + 1));
const scopes = [
  {
    organization: "Acme",
    project: "Mail",
    environment: "Production",
    region: "East",
  },
  {
    organization: "Acme",
    project: "Mail",
    environment: "Production",
    region: "West",
    unavailable: true,
  },
  {
    organization: "Acme",
    project: "Mail",
    environment: "Staging",
    region: "North",
  },
  {
    organization: "Atlas",
    project: "API",
    environment: "Test",
    region: "West",
  },
];
/** The branches of the resource tree, by the ID of their parent. */
const resources = {
  acme: ["us-east-1", "eu-central-1"].map((id) => ({
    id,
    label: id,
    branch: true,
  })),
  "us-east-1": [
    { id: "checkout", label: "checkout", branch: true },
    { id: "billing", label: "billing", branch: true },
    { id: "assets", label: "assets-bucket" },
  ],
  "eu-central-1": [{ id: "search", label: "search-index" }],
  checkout: ["api", "worker", "scheduler"].map((label) => ({
    id: "checkout-" + label,
    label: "checkout-" + label,
  })),
  billing: [],
};
const services = [
  "checkout-api",
  "checkout-worker",
  "billing-api",
  "billing-exports",
  "search-index",
  "notifications",
];
/** Operations beside the one that the buttons of the demo change. */
const otherJobs = {
  import: { label: "Import contacts", state: "queued", canCancel: true },
  restore: { label: "Restore backup of orders", state: "completed" },
  rotate: { label: "Rotate signing keys", state: "failed" },
};
const storage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};
const fields = { region: "text", count: "number", active: "boolean" };
const invoices = Array.from({ length: 13 }, (_, i) => ({
  number: "INV-" + (2048 - i),
  issued: Date.UTC(2026, 11 - i, 1),
  status: i === 0 ? "open" : i === 3 ? "overdue" : "paid",
  amount: 1284.6 + ((i * 377) % 900),
  url: "?invoice=INV-" + (2048 - i) + "#DataTable",
}));
/** Shows one page at a time, the way a server would return it. */
function ServerInvoices() {
  const [page, setPage] = useState(1);
  return (
    <DataTable
      label="Invoices"
      mode="server"
      page={page}
      pageSize={5}
      total={invoices.length}
      pageHref={{ href: "#DataTable", param: "invoices" }}
      onPageChange={setPage}
      rows={invoices.slice((page - 1) * 5, page * 5)}
      rowKey="number"
      toolbar={<strong>Invoices from a server</strong>}
      columns={[
        { field: "number", label: "Invoice", hrefField: "url", width: 120 },
        { field: "issued", label: "Issued", format: { type: "date" } },
        {
          field: "status",
          label: "Status",
          format: {
            type: "status",
            values: {
              paid: { label: "Paid", status: "success" },
              open: { label: "Open", status: "info" },
              overdue: { label: "Overdue", status: "danger" },
            },
          },
        },
        {
          field: "amount",
          label: "Amount",
          format: { type: "currency", currency: "USD" },
          width: 120,
        },
      ]}
    />
  );
}
const regions = [
  { id: "East", workers: 4, state: "Healthy", cpu: 62, p95: 84, queue: 12 },
  { id: "West", workers: 6, state: "Degraded", cpu: 91, p95: 412, queue: 1840 },
  { id: "North", workers: 2, state: "Healthy", cpu: 38, p95: 71, queue: 0 },
  { id: "South", workers: 3, state: "Healthy", cpu: 55, p95: 96, queue: 31 },
];
const health = {
  Healthy: { label: "Healthy", status: "success" },
  Degraded: { label: "Degraded", status: "warning" },
};
/** A list of regions with the selected one beside it. */
function Regions() {
  const [id, setId] = useState("West");
  const region = regions.find((r) => r.id === id);
  return (
    <SplitPanel
      storageKey="nf-docs-width"
      title={region && region.id + " region"}
      onClose={() => setId("")}
      detail={
        region && (
          <div className="nf-stack">
            <div className="metrics">
              <Metric label="p95 latency" value={region.p95 + " ms"} />
              <Metric label="Queued jobs" value={region.queue.toLocaleString("en-US")} />
            </div>
            <DescriptionList
              items={[
                {
                  term: "State",
                  description: (
                    <StatusIndicator status={health[region.state].status}>
                      {region.state}
                    </StatusIndicator>
                  ),
                },
                { term: "Workers", description: region.workers },
                { term: "CPU", description: region.cpu + "%" },
                { term: "Last deploy", description: "Dec 28, 2026, 14:05 UTC" },
              ]}
            />
          </div>
        )
      }
    >
      <DataTable
        label="Regions"
        mode="unpaged"
        rows={regions}
        rowKey="id"
        selected={id}
        onPreview={(r) => setId(r.id)}
        columns={[
          { field: "id", label: "Region", width: 80 },
          {
            field: "state",
            label: "State",
            format: { type: "status", values: health },
            width: 120,
          },
        ]}
      />
    </SplitPanel>
  );
}
export function CollectionPreview({ name }) {
  const [value, setValue] = useState([]),
    [text, setText] = useState(
      name === "FilterBuilder" ? "region:East AND count>=10" : "",
    ),
    [page, setPage] = useState(1),
    [sort, setSort] = useState(null),
    [show, setShow] = useState(true),
    [scope, setScope] = useState(scopes[0]),
    [job, setJob] = useState("running");
  const first = useRef(true);
  const subscribe = useCallback(
    (id, emit) => {
      if (id !== "export") {
        emit({ id, ...otherJobs[id] });
        return () => {};
      }
      emit({
        id,
        label: "Export logs",
        state: job,
        progress: 60,
        canCancel: true,
        canRetry: true,
      });
      return () => {};
    },
    [job],
  );
  switch (name) {
    case "DataTable":
      return (
        <Demo
          controls={["Ready", "Loading", "First load", "Error", "Empty"].map(
            (mode) => (
              <Button
                key={mode}
                size="small"
                aria-pressed={(text || "Ready") === mode}
                onClick={() => setText(mode)}
              >
                {mode}
              </Button>
            ),
          )}
        >
          <DataTable
            virtual
            label="Workers"
            columns={[
              { id: "name", label: "Worker", render: (r) => r, width: 210 },
              {
                id: "region",
                label: "Region",
                render: (r) => (Number(r.split("-")[1]) % 2 ? "East" : "West"),
                width: 120,
              },
              {
                id: "state",
                label: "State",
                sortable: false,
                width: 130,
                render: (r) => {
                  const isBusy = Number(r.slice(7)) % 9 === 4;
                  return (
                    <StatusIndicator status={isBusy ? "warning" : "success"}>
                      {isBusy ? "Draining" : "Running"}
                    </StatusIndicator>
                  );
                },
              },
              {
                id: "cpu",
                label: "CPU",
                align: "end",
                sortable: false,
                width: 110,
                render: (r) => ((Number(r.slice(7)) * 37) % 90) + 5 + "%",
              },
            ]}
            rows={
              text === "Empty" || text === "First load"
                ? []
                : sort === "region"
                  ? [...workers].sort(
                      (a, b) =>
                        ((Number(b.slice(7)) % 2) - (Number(a.slice(7)) % 2)) *
                        (show ? 1 : -1),
                    )
                  : show
                    ? workers
                    : [...workers].reverse()
            }
            rowKey={(r) => r}
            ascending={show}
            sort={sort || ""}
            onSortChange={(id, asc) => {
              setSort(id);
              setShow(asc);
            }}
            page={page}
            onPageChange={setPage}
            pageSize={5}
            selection={value}
            onSelectionChange={setValue}
            isLoading={text === "Loading" || text === "First load"}
            error={
              text === "Error"
                ? "Refresh failed. Showing previous data."
                : undefined
            }
          />
          <ServerInvoices />
        </Demo>
      );
    case "FilterBuilder":
      return (
        <div className="nf-stack wide">
          <FilterBuilder fields={fields} query={text} onApply={setText} />
          <code>{text}</code>
        </div>
      );
    case "SavedViews":
      return (
        <>
          <SavedViews
            storage={storage}
            storageKey="nf-docs-views"
            current={{
              query: "region:East",
              page: 1,
              columns: ["region"],
              sort: "region",
              ascending: true,
            }}
            available={["region"]}
            onApply={(v, label) => setText(label + " · " + v.query)}
          />
          {text}
        </>
      );
    case "ResourceTree":
      return (
        <Demo
          controls={
            <>
              <Button size="small" onClick={() => setPage(page + 1)}>
                Refresh tree
              </Button>
              <Button
                size="small"
                onClick={() => {
                  first.current = false;
                  setPage(page + 1);
                }}
              >
                Simulate failure
              </Button>
            </>
          }
        >
          <ResourceTree
            revision={page}
            roots={[{ id: "acme", label: "Acme", branch: true }]}
            load={async (id, signal) => {
              await new Promise((resolve) => setTimeout(resolve, 180));
              if (signal.aborted) return [];
              if (!first.current) {
                first.current = true;
                throw Error();
              }
              return resources[id];
            }}
            value={value}
            onChange={setValue}
          />
        </Demo>
      );
    case "SplitPanel":
      return (
        <div className="wide">
          <Regions />
        </div>
      );
    case "CommandPalette":
      return (
        <>
          <CommandPalette
            shortcut="j"
            search={async (q) => {
              await new Promise((resolve) =>
                setTimeout(resolve, q.length === 1 ? 350 : 20),
              );
              const matches = (label) =>
                label.toLowerCase().includes(q.toLowerCase());
              const pages = [
                {
                  id: "tables",
                  label: "Go to tables",
                  group: "Pages",
                  href: "#DataTable",
                },
              ].filter((c) => matches(c.label));
              return ["Inspect API", "Restart worker", "Delete sandbox"]
                .filter(matches)
                .map((label) => ({
                  id: label,
                  label,
                  group: "Actions",
                  destructive: label.startsWith("Delete"),
                  run: () => setText("Simulated · " + label),
                }))
                .concat(pages);
            }}
          />
          <code>{text || "Ctrl / ⌘ J"}</code>
        </>
      );
    case "ResourcePicker":
      return (
        <Demo
          controls={
            <Button size="small" onClick={() => setShow(!show)}>
              Switch region
            </Button>
          }
        >
          <ResourcePicker
            multiple
            scope={show ? "East" : "West"}
            value={value}
            onChange={setValue}
            search={async (scope, q, page) => {
              const list = services.filter((v) => v.includes(q));
              return {
                items: list
                  .slice((page - 1) * 3, page * 3)
                  .map((id) => ({ id, label: id, scope })),
                hasNext: page * 3 < list.length,
              };
            }}
          />
        </Demo>
      );
    case "ComparisonTable":
      return (
        <div className="wide">
          <ComparisonTable
            fields={{
              zone: "Region",
              image: "Image",
              cpu: "CPU",
              memory: "Memory",
              disk: "Attached disks",
            }}
            items={[
              {
                id: "a",
                label: "worker-1",
                values: { zone: "East", image: "node:24.2", cpu: 2, memory: "4 GB", disk: 0 },
              },
              {
                id: "b",
                label: "worker-2",
                values: { zone: "East", image: "node:24.2", cpu: 4, memory: "4 GB", disk: null },
              },
              {
                id: "c",
                label: "worker-3",
                values: { zone: "East", image: "node:22.9", cpu: 8, memory: "4 GB" },
              },
            ]}
          />
        </div>
      );
    case "BulkActionBar":
      return show ? (
        <BulkActionBar
          className="wide"
          selection={workers.slice(0, 2)}
          matching={workers.slice(0, 5)}
          actions={[
            {
              label: "Restart",
              run: async (id) => {
                if (id === "worker-2" && first.current) {
                  first.current = false;
                  throw Error();
                }
              },
            },
            { label: "Delete", destructive: true, run: async () => {} },
          ]}
          onClear={() => setShow(false)}
        />
      ) : (
        <Button
          onClick={() => {
            first.current = true;
            setShow(true);
          }}
        >
          Select workers
        </Button>
      );
    case "ScopeSwitcher":
      return (
        <ScopeSwitcher
          options={scopes}
          value={scope}
          onChange={(next) => {
            setScope(next);
            setText("");
          }}
          guard={() => !text || window.confirm("Discard draft changes?")}
        >
          <strong>
            {scope.organization} / {scope.environment}
          </strong>{" "}
          <TextInput
            aria-label="Draft"
            placeholder="Unsaved draft"
            onChange={(e) => setText(e.target.value)}
          />
        </ScopeSwitcher>
      );
    case "Navigation":
      return (
        <Navigation
          storage={storage}
          workspace="docs"
          items={[
            {
              id: "mail",
              label: "Email",
              href: "?nav=mail#Navigation",
              children: [
                {
                  id: "logs",
                  label: "Logs",
                  href: "?nav=logs#Navigation",
                  badge: { value: 3, label: "3 failed deliveries" },
                },
                {
                  id: "domains",
                  label: "Domains",
                  href: "?nav=domains#Navigation",
                },
              ],
            },
            { id: "keys", label: "API keys", href: "?nav=keys#Navigation" },
            { id: "team", label: "Team", href: "?nav=team#Navigation" },
          ]}
          current={text || "logs"}
          onNavigate={setText}
        />
      );
    case "ServiceAnnouncements":
      return (
        <div className="wide">
          <AnnouncementsDemo />
        </div>
      );
    case "SessionGuard":
      return (
        <div className="wide">
          <SessionDemo />
        </div>
      );
    case "DashboardBuilder":
      return (
        <div className="wide">
          <DashboardDemo />
        </div>
      );
    case "NotificationCenter":
      return (
        <div className="wide">
          <NotificationsDemo />
        </div>
      );
    case "Inbox":
      return <MailInboxDemo />;
    case "HelpPanel":
      return (
        <div className="wide">
          <HelpDemo headerOffset={67} />
        </div>
      );
    case "ShortcutKeys":
      return (
        <div className="wide">
          <ShortcutListenerDemo startListening={false} />
        </div>
      );
    case "ShortcutManager":
      return (
        <div className="wide">
          <ShortcutsDemo startListening={false} />
        </div>
      );
    case "OperationsCenter":
      return (
        <OperationsCenter
          className="wide"
          ids={["export", "import", "restore", "rotate"]}
          subscribe={subscribe}
          onCancel={() => setJob("canceled")}
          onRetry={() => setJob("running")}
        />
      );
  }
}
