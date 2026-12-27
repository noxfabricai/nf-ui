"use client";
import {
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type CSSProperties,
} from "react";
import { Button } from "./primitives.js";
export type Column<T> = {
  id: string;
  label: string;
  render: (row: T) => ReactNode;
  width?: number;
};
export type DataTableProps<T> = {
  rows: readonly T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  label: string;
  sort?: string;
  ascending?: boolean;
  onSort?: (id: string, ascending: boolean) => void;
  page?: number;
  pageSize?: number;
  onPage?: (page: number) => void;
  selection?: string[];
  onSelection?: (keys: string[]) => void;
  onPreview?: (row: T) => void;
  onOpen?: (row: T) => void;
  actions?: (row: T) => ReactNode;
  virtual?: boolean;
  loading?: boolean;
  error?: string;
  empty?: ReactNode;
  activeKey?: string;
};
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  label,
  sort,
  ascending,
  onSort,
  page: requestedPage = 1,
  pageSize = 25,
  onPage,
  selection = [],
  onSelection,
  onPreview,
  onOpen,
  actions,
  virtual = false,
  loading,
  error,
  empty,
  activeKey,
}: DataTableProps<T>) {
  const [widths, setWidths] = useState<Record<string, number>>({}),
    [pin, setPin] = useState(""),
    [windowed, setWindowed] = useState(virtual),
    [offset, setOffset] = useState(0);
  const scroll = useRef<HTMLDivElement>(null);
  const [fallbackPage, navigate] = useState(1);
  const count = rows.length,
    size = Math.max(1, Math.floor(pageSize) || 25),
    paged = (!!onPage || virtual) && !windowed;
  const page = Math.max(
    1,
    Math.min(
      Math.floor(onPage ? requestedPage : fallbackPage) || 1,
      Math.ceil(count / size),
    ),
  );
  const changePage = onPage ?? navigate;
  const start = windowed
    ? Math.min(Math.max(0, count - 20), offset)
    : paged
      ? (page - 1) * size
      : 0;
  const visible = rows.slice(
    start,
    start + (windowed ? 20 : paged ? size : count),
  );
  const selected = new Set(selection),
    ids = visible.map(rowKey),
    all = ids.length > 0 && ids.every((id) => selected.has(id));
  const cols = [...columns].sort(
    (a, b) => Number(b.id === pin) - Number(a.id === pin),
  );
  const width = (c: Column<T>) =>
    typeof widths[c.id] === "number" ? widths[c.id] : (c.width ?? 160);
  const resize = (c: Column<T>, n: number) =>
    setWidths((old) => ({ ...old, [c.id]: Math.max(100, Math.min(640, n)) }));
  const sticky = (id: string): CSSProperties =>
    id === pin
      ? {
          position: "sticky",
          left: 0,
          zIndex: 1,
          background: "var(--nf-surface)",
        }
      : {};
  const hasActions = !!(actions || onPreview || onOpen);
  const span = columns.length + Number(!!onSelection) + Number(hasActions);
  const gap = (n: number) =>
    n > 0 && windowed ? (
      <tr aria-hidden="true">
        <td colSpan={span} style={{ height: n * 48, padding: 0 }} />
      </tr>
    ) : null;
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
    setOffset(0);
  }, [page, sort, ascending, windowed]);
  return (
    <div className="nf-box nf-grid" aria-busy={loading}>
      {virtual && (
        <Button onClick={() => setWindowed(!windowed)}>
          {windowed ? "Use paged table" : "Use virtual scrolling"}
        </Button>
      )}
      <div role="status">
        {loading
          ? "Loading records…"
          : error || (!count ? (empty ?? "No records") : null)}
      </div>
      <div
        ref={scroll}
        className="nf-overflow"
        style={{ maxHeight: windowed ? 400 : undefined }}
        onScroll={(e) =>
          windowed &&
          setOffset(Math.max(0, Math.floor(e.currentTarget.scrollTop / 48) - 3))
        }
      >
        <table
          aria-label={label}
          aria-rowcount={count + 1}
          style={{
            tableLayout: "fixed",
            width: "100%",
            minWidth: cols.reduce(
              (n, c) => n + width(c),
              (onSelection ? 44 : 0) + (hasActions ? (actions ? 130 : 52) : 0),
            ),
          }}
        >
          <colgroup>
            {onSelection && <col style={{ width: 44 }} />}
            {cols.map((c) => (
              <col key={c.id} style={{ width: width(c) }} />
            ))}
            {hasActions && <col style={{ width: actions ? 130 : 52 }} />}
          </colgroup>
          <thead>
            <tr>
              {onSelection && (
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label="Select visible rows"
                    checked={all}
                    disabled={!ids.length}
                    ref={(el) => {
                      if (el)
                        el.indeterminate =
                          !all && ids.some((k) => selected.has(k));
                    }}
                    onChange={() => {
                      for (const id of ids)
                        all ? selected.delete(id) : selected.add(id);
                      onSelection([...selected]);
                    }}
                  />
                </th>
              )}
              {cols.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  style={{ ...sticky(c.id), zIndex: pin === c.id ? 3 : 2 }}
                  aria-sort={
                    sort === c.id
                      ? ascending
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  <div className="nf-head">
                    {onSort ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSort(c.id, sort === c.id ? !ascending : true)
                        }
                      >
                        {c.label}
                        {sort === c.id ? (ascending ? " ↑" : " ↓") : ""}
                      </button>
                    ) : (
                      c.label
                    )}
                    <button
                      type="button"
                      aria-pressed={pin === c.id}
                      aria-label={"Pin " + c.label}
                      title="Pin column"
                      onClick={() => setPin(pin === c.id ? "" : c.id)}
                    >
                      ⌖
                    </button>
                    <input
                      className="nf-width"
                      type="range"
                      aria-label={"Resize " + c.label}
                      min={100}
                      max={640}
                      step={1}
                      value={width(c)}
                      onChange={(e) => resize(c, +e.target.value)}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        const el = e.currentTarget,
                          x = e.clientX,
                          w = width(c);
                        el.focus();
                        el.setPointerCapture(e.pointerId);
                        el.onpointermove = (ev) =>
                          resize(c, w + ev.clientX - x);
                        el.onlostpointercapture = () => {
                          el.onpointermove = null;
                        };
                      }}
                    />
                  </div>
                </th>
              ))}
              {hasActions && <th scope="col" aria-label="Row actions" />}
            </tr>
          </thead>
          <tbody>
            {gap(start)}
            {visible.map((r, i) => {
              const k = rowKey(r);
              return (
                <tr
                  key={k}
                  aria-rowindex={start + i + 2}
                  aria-selected={onSelection ? selected.has(k) : undefined}
                  data-current={activeKey === k}
                  style={windowed ? { height: 48 } : undefined}
                  onClick={(e) => {
                    if (
                      !(e.target as Element).closest(
                        "input,button,a,select,textarea",
                      )
                    ) {
                      e.currentTarget
                        .querySelector<HTMLButtonElement>("[data-preview]")
                        ?.focus({ preventScroll: true });
                      onPreview?.(r);
                    }
                  }}
                  onDoubleClick={(e) => {
                    if (
                      !(e.target as Element).closest(
                        "button,a,input,select,textarea",
                      )
                    )
                      onOpen?.(r);
                  }}
                >
                  {onSelection && (
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(k)}
                        aria-label={"Select " + k}
                        onChange={() =>
                          onSelection(
                            selected.has(k)
                              ? selection.filter((id) => id !== k)
                              : [...selection, k],
                          )
                        }
                      />
                    </td>
                  )}
                  {cols.map((c) => (
                    <td key={c.id} style={sticky(c.id)}>
                      <div
                        className="nf-cell"
                        style={windowed ? { maxHeight: 46 } : undefined}
                      >
                        {c.render(r)}
                      </div>
                    </td>
                  ))}
                  {hasActions && (
                    <td>
                      {actions?.(r)}
                      {onPreview && (
                        <button
                          type="button"
                          data-preview
                          aria-label={"Preview " + k}
                          onClick={() => onPreview(r)}
                        >
                          ›
                        </button>
                      )}
                      {onOpen && !onPreview && (
                        <button type="button" onClick={() => onOpen(r)}>
                          Open
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {gap(count - start - visible.length)}
          </tbody>
        </table>
      </div>
      {paged && (
        <div className="nf-row nf-foot">
          <span>
            {count ? start + 1 : 0}–{start + visible.length} of {count}
          </span>
          <Button
            aria-label="Previous page"
            disabled={page <= 1}
            onClick={() => changePage(page - 1)}
          >
            ‹
          </Button>
          <Button
            aria-label="Next page"
            disabled={start + size >= count}
            onClick={() => changePage(page + 1)}
          >
            ›
          </Button>
        </div>
      )}
    </div>
  );
}
export type SplitPanelProps = {
  children: ReactNode;
  detail?: ReactNode;
  storageKey?: string;
  onClose: () => void;
};
export function SplitPanel({
  children,
  detail,
  storageKey,
  onClose,
}: SplitPanelProps) {
  const [width, setWidth] = useState(420);
  const root = useRef<HTMLDivElement>(null),
    opener = useRef<HTMLElement | null>(null),
    close = useRef<HTMLButtonElement>(null);
  const limit = (n: number) => Math.min(720, Math.max(320, n));
  useEffect(() => {
    try {
      setWidth(
        limit(Number(storageKey && localStorage.getItem(storageKey)) || 420),
      );
    } catch {}
  }, [storageKey]);
  const open = !!detail,
    wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (open) {
      opener.current = document.activeElement as HTMLElement;
      close.current?.focus({ preventScroll: true });
      if (root.current && root.current.clientWidth < 760)
        root.current.scrollIntoView({ block: "start" });
    } else {
      opener.current?.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [open]);
  function resize(n: number) {
    setWidth(limit(n));
    try {
      if (storageKey) localStorage.setItem(storageKey, String(limit(n)));
    } catch {}
  }
  return (
    <div className="nf-workspace" ref={root}>
      <div
        className="nf-panes"
        style={{
          gridTemplateColumns: open
            ? "minmax(0,1fr) 12px min(" + width + "px,55%)"
            : "minmax(0,1fr)",
        }}
      >
        <div>{children}</div>
        {open && (
          <>
            <div
              role="separator"
              aria-label="Detail width"
              aria-orientation="vertical"
              aria-valuemin={320}
              aria-valuemax={720}
              aria-valuenow={width}
              tabIndex={0}
              onKeyDown={(e) => {
                if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                  e.preventDefault();
                  resize(width + (e.key === "ArrowLeft" ? 16 : -16));
                }
              }}
              onPointerDown={(e) =>
                e.currentTarget.setPointerCapture(e.pointerId)
              }
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  resize(
                    root.current!.getBoundingClientRect().right - e.clientX,
                  );
              }}
            />
            <div
              className="nf-box nf-detail"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  onClose();
                }
              }}
            >
              <button
                type="button"
                ref={close}
                aria-label="Close preview"
                onClick={onClose}
              >
                ×
              </button>
              {detail}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export type ComparisonTableProps = {
  fields: Record<string, string>;
  items: {
    id: string;
    label: string;
    values: Record<string, string | number | null | undefined>;
  }[];
};
export function ComparisonTable({ fields, items }: ComparisonTableProps) {
  const [diff, setDiff] = useState(false);
  const read = (r: (typeof items)[number], k: string) =>
    Object.prototype.hasOwnProperty.call(r.values, k)
      ? (r.values[k] ?? null)
      : undefined;
  return (
    <div className="nf-box nf-stack">
      <label>
        <input
          type="checkbox"
          checked={diff}
          onChange={(e) => setDiff(e.target.checked)}
        />{" "}
        Differences only
      </label>
      <div className="nf-overflow">
        <table>
          <thead>
            <tr>
              <th scope="col">Field</th>
              {items.map((r) => (
                <th key={r.id} scope="col">
                  {r.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(fields)
              .filter(
                ([k]) =>
                  !diff || new Set(items.map((r) => read(r, k))).size > 1,
              )
              .map(([k, label]) => (
                <tr key={k}>
                  <th scope="row">{label}</th>
                  {items.map((r) => {
                    const v = read(r, k);
                    return (
                      <td key={r.id}>
                        {v === undefined
                          ? "Absent"
                          : v === null
                            ? "Unknown"
                            : v}
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
