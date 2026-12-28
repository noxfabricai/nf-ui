import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  Button,
  DataTable,
  Dialog,
  EmptyState,
  Field,
  LocaleProvider,
  Notice,
  PageHeader,
  Panel,
  Select,
  Skeleton,
  TextInput,
  Theme,
  type Column,
  type FieldColumn,
} from "@noxfabric/ui";
import {
  createInMemoryAdapter,
  type ResourceAdapter,
  type Scenario,
} from "./adapter";
import { kinds, regions } from "./fixtures";
import type { Resource, ResourceKind } from "./types";

const pageSize = 10;

const scenarioLabels: Record<Scenario, string> = {
  synthetic: "Synthetic data",
  empty: "Empty fixture",
  error: "Error fixture",
};

const kindLabels: Record<ResourceKind, string> = {
  compute: "Compute",
  database: "Database",
  cache: "Cache",
  queue: "Queue",
  storage: "Storage",
};

const columns: (Column<Resource> | FieldColumn<Resource>)[] = [
  { field: "name", label: "Name", width: 220 },
  {
    id: "kind",
    label: "Kind",
    width: 130,
    render: (row) => kindLabels[row.kind],
  },
  { field: "region", label: "Region", width: 140 },
  {
    field: "status",
    label: "Status",
    width: 160,
    format: {
      type: "status",
      values: {
        running: { label: "Running", status: "success" },
        degraded: { label: "Degraded", status: "warning" },
        provisioning: { label: "Provisioning", status: "info" },
        stopped: { label: "Stopped", status: "neutral" },
      },
    },
  },
  { field: "replicas", label: "Replicas", width: 110, format: { type: "number" } },
  {
    field: "monthlyCost",
    label: "Monthly cost",
    width: 150,
    format: { type: "currency", currency: "USD" },
  },
  {
    field: "updatedAt",
    label: "Updated",
    width: 190,
    format: { type: "dateTime" },
  },
];

export type AppProps = {
  /**
   * The host supplies the adapter, so data and side effects stay outside the
   * UI. Point it at your API in `main.tsx`.
   */
  createAdapter?: (scenario: Scenario) => ResourceAdapter;
};

export function App({ createAdapter = createInMemoryAdapter }: AppProps) {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system");
  const [density, setDensity] = useState<"comfortable" | "compact">(
    "comfortable",
  );
  const [scenario, setScenario] = useState<Scenario>("synthetic");
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [rows, setRows] = useState<Resource[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const [creating, setCreating] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftKind, setDraftKind] = useState<ResourceKind>("compute");
  const [formError, setFormError] = useState("");

  const adapter = useMemo(() => createAdapter(scenario), [createAdapter, scenario]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    adapter
      .listResources(
        { search, region, page, pageSize },
        { signal: controller.signal },
      )
      .then((result) => {
        setRows(result.rows);
        setTotal(result.total);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
        setRows([]);
        setTotal(0);
        setError(cause instanceof Error ? cause.message : String(cause));
        setLoading(false);
      });
    return () => controller.abort();
  }, [adapter, search, region, page, version]);

  const reload = () => setVersion((value) => value + 1);

  const onSearch = (event: ChangeEvent<HTMLInputElement>) => {
    setSearch(event.target.value);
    setPage(1);
  };
  const onRegion = (event: ChangeEvent<HTMLSelectElement>) => {
    setRegion(event.target.value);
    setPage(1);
  };
  const onScenario = (event: ChangeEvent<HTMLSelectElement>) => {
    setScenario(event.target.value as Scenario);
    setPage(1);
    setStatus("");
  };
  const clearFilters = () => {
    setSearch("");
    setRegion("");
    setPage(1);
  };

  const submitCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = draftName.trim();
    if (!name) {
      setFormError("Enter a name for the resource.");
      return;
    }
    setCreating(true);
    setFormError("");
    try {
      const created = await adapter.createResource({ name, kind: draftKind });
      setDialogOpen(false);
      setDraftName("");
      setScenario("synthetic");
      clearFilters();
      reload();
      setStatus(`Created ${created.name} in ${created.region}.`);
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : "The resource could not be created.",
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <Theme theme={theme} density={density} className="app">
      <LocaleProvider locale="en-US" timeZone="UTC">
        <div className="page">
          <PageHeader
            title="Resources"
            description="A sample list of compute, database, cache, queue and storage resources."
            actions={
              <Button tone="primary" onClick={() => setDialogOpen(true)}>
                Create resource
              </Button>
            }
          />

          {status && (
            <Notice tone="success" role="status">
              {status}
            </Notice>
          )}

          <div className="controls">
            <Field label="Data source">
              <Select value={scenario} onChange={onScenario}>
                {Object.entries(scenarioLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Search">
              <TextInput
                type="search"
                value={search}
                placeholder="Name, ID or owner"
                onChange={onSearch}
              />
            </Field>
            <Field label="Region">
              <Select value={region} onChange={onRegion}>
                <option value="">All regions</option>
                {regions.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Theme">
              <Select
                value={theme}
                onChange={(event) =>
                  setTheme(event.target.value as typeof theme)
                }
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="system">System</option>
              </Select>
            </Field>
            <Field label="Density">
              <Select
                value={density}
                onChange={(event) =>
                  setDensity(event.target.value as typeof density)
                }
              >
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </Select>
            </Field>
          </div>

          <Panel
            title="Resources"
            description="Rows come from the host adapter, one server page at a time."
          >
            {error ? (
              <Notice
                tone="danger"
                role="alert"
                title="Could not load resources"
                actions={<Button onClick={reload}>Retry</Button>}
              >
                {error}
              </Notice>
            ) : (
              <DataTable
                testId="resource-table"
                rows={rows}
                columns={columns}
                rowKey={(row) => row.id}
                label="Resources"
                mode="server"
                total={total}
                page={page}
                pageSize={pageSize}
                onPage={setPage}
                loading={loading}
                loadingContent={
                  <Skeleton
                    label="Loading resources"
                    style={{ width: "100%", height: 24 }}
                  />
                }
                empty={
                  <EmptyState
                    title="No resources to show"
                    description="This is the empty fixture. Clear the filters or switch back to synthetic data."
                    actions={<Button onClick={clearFilters}>Clear filters</Button>}
                  />
                }
              />
            )}
          </Panel>
        </div>

        {dialogOpen && (
          <Dialog
            title="Create resource"
            description="The adapter validates and stores the resource. The server decides its ID, region and cost."
            isBusy={creating}
            onClose={() => setDialogOpen(false)}
            footer={
              <>
                <Button
                  onClick={() => setDialogOpen(false)}
                  disabled={creating}
                >
                  Cancel
                </Button>
                <Button
                  tone="primary"
                  type="submit"
                  form="create-resource"
                  isLoading={creating}
                >
                  Create resource
                </Button>
              </>
            }
          >
            <form id="create-resource" className="stack" onSubmit={submitCreate}>
              <Field
                label="Name"
                required
                error={formError || undefined}
              >
                <TextInput
                  name="name"
                  value={draftName}
                  onChange={(event) => {
                    setDraftName(event.target.value);
                    if (formError) setFormError("");
                  }}
                />
              </Field>
              <Field label="Kind">
                <Select
                  name="kind"
                  value={draftKind}
                  onChange={(event) =>
                    setDraftKind(event.target.value as ResourceKind)
                  }
                >
                  {kinds.map((value) => (
                    <option key={value} value={value}>
                      {kindLabels[value]}
                    </option>
                  ))}
                </Select>
              </Field>
            </form>
          </Dialog>
        )}
      </LocaleProvider>
    </Theme>
  );
}
