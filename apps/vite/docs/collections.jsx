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
} from "@noxfabric/ui";
import { AnnouncementsDemo } from "../../next/AnnouncementsDemo.tsx";
import { SessionDemo } from "../../next/SessionDemo.tsx";
import { DashboardDemo } from "../../next/DashboardDemo.tsx";
import { NotificationsDemo } from "../../next/NotificationsDemo.tsx";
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
      onPage={setPage}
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
        <div className="nf-stack wide">
          <div className="nf-row">
            {["Ready", "Loading", "Error", "Empty"].map((mode) => (
              <Button key={mode} onClick={() => setText(mode)}>
                {mode}
              </Button>
            ))}
          </div>
          <DataTable
            virtual
            label="Workers"
            columns={[
              { id: "name", label: "Worker", render: (r) => r, width: 210 },
              {
                id: "region",
                label: "Region",
                render: (r) => (Number(r.split("-")[1]) % 2 ? "East" : "West"),
              },
            ]}
            rows={
              text === "Empty"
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
            onSort={(id, asc) => {
              setSort(id);
              setShow(asc);
            }}
            page={page}
            onPage={setPage}
            pageSize={5}
            selection={value}
            onSelection={setValue}
            loading={text === "Loading"}
            error={
              text === "Error"
                ? "Refresh failed. Showing previous data."
                : undefined
            }
          />
          <ServerInvoices />
        </div>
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
        <div className="nf-stack wide">
          <div className="nf-row">
            <Button onClick={() => setPage(page + 1)}>Refresh tree</Button>
            <Button
              onClick={() => {
                first.current = false;
                setPage(page + 1);
              }}
            >
              Simulate failure
            </Button>
          </div>
          <ResourceTree
            revision={page}
            roots={[{ id: "team", label: "Acme", branch: true }]}
            load={async (_, signal) => {
              await new Promise((resolve) => setTimeout(resolve, 180));
              if (signal.aborted) return [];
              if (!first.current) {
                first.current = true;
                throw Error();
              }
              return workers.slice(0, 4).map((id) => ({ id, label: id }));
            }}
            value={value}
            onChange={setValue}
          />
        </div>
      );
    case "SplitPanel":
      return (
        <div className="wide">
          <SplitPanel
            detail={show && <strong>East · 4 workers</strong>}
            onClose={() => setShow(false)}
            storageKey="nf-docs-width"
          >
            <Button onClick={() => setShow(true)}>Inspect East</Button>
          </SplitPanel>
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
              return ["Inspect API", "Delete sandbox"]
                .filter(matches)
                .map((label) => ({
                  id: label,
                  label,
                  group: "Demo",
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
        <>
          <Button onClick={() => setShow(!show)}>Switch region</Button>
          <ResourcePicker
            multiple
            scope={show ? "East" : "West"}
            value={value}
            onChange={setValue}
            search={async (scope, q, page) => {
              const list = workers.slice(0, 6).filter((v) => v.includes(q));
              return {
                items: list
                  .slice((page - 1) * 3, page * 3)
                  .map((id) => ({ id, label: id, scope })),
                more: page * 3 < list.length,
              };
            }}
          />
        </>
      );
    case "ComparisonTable":
      return (
        <ComparisonTable
          fields={{ zone: "Region", cpu: "CPU", disk: "Disk" }}
          items={[
            {
              id: "a",
              label: "Basic",
              values: { zone: "East", cpu: 1, disk: 0 },
            },
            {
              id: "b",
              label: "Pro",
              values: { zone: "East", cpu: 4, disk: null },
            },
            { id: "c", label: "Custom", values: { zone: "East", cpu: 8 } },
          ]}
        />
      );
    case "BulkActionBar":
      return show ? (
        <BulkActionBar
          selected={workers.slice(0, 2)}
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
          <input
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
          ]}
          active={text || "logs"}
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
          ids={["export"]}
          subscribe={subscribe}
          cancel={() => setJob("canceled")}
          retry={() => setJob("running")}
        />
      );
  }
}
