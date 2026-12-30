"use client";
import {
  useState,
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type CSSProperties,
  type ComponentPropsWithoutRef,
} from "react";
import * as english from "./catalog.js";
import {
  cellAlign,
  cellFormatter,
  type CellDefaults,
  type CellFormat,
  type CellValue,
  type FieldKey,
} from "./cells.js";
import { formatNumber } from "./format-message.js";
import { Icon, IconButton } from "./icon-button.js";
import { EmptyState, Pagination } from "./layout.js";
import { intercept, type LinkComponent } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { pageHref as pageUrl, safeHref, type PageLink } from "./collection-models.js";
import { Button, Skeleton } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
export type Column<T> = {
  id: string;
  label: string;
  render: (row: T) => ReactNode;
  width?: number;
  align?: "start" | "end";
  /** Set it to false to leave one column out of onSortChange. */
  sortable?: boolean;
};
/** A column described with plain data, for use from server components. */
export type FieldColumn<T> = {
  /** Defaults to field. */
  id?: string;
  label: string;
  field: FieldKey<T>;
  format?: CellFormat;
  /**
   * Field with the URL that the value links to. Other schemes than http,
   * https, mailto and tel show the value without a link.
   */
  hrefField?: FieldKey<T>;
  width?: number;
  /** Numbers and currency default to "end". */
  align?: "start" | "end";
  sortable?: boolean;
};
export type ColumnFeature = "pin" | "resize";
export type DataTableProps<T> = Omit<ComponentPropsWithoutRef<"div">, "children" | "onError"> & {
  testId?: string;
  rows: readonly T[];
  columns: readonly (Column<T> | FieldColumn<T>)[];
  /** A field with a unique value, or a function in a client module. */
  rowKey: FieldKey<T> | ((row: T) => string);
  label: string;
  /**
   * "client" takes every row and pages in the browser. "server" takes the rows
   * of one page. "unpaged" shows the rows it gets without a pager.
   */
  mode?: "client" | "server" | "unpaged";
  /** All matching records, for server and unpaged. Omit it when unknown. */
  total?: number;
  /** Whether more records follow, for server and unpaged without a total. */
  hasNext?: boolean;
  /** Makes the pager use links. A function needs a client module. */
  pageHref?: PageLink | ((page: number) => string);
  /** Field or function with the URL of a row. Adds an Open link to each row. */
  rowHref?: FieldKey<T> | ((row: T) => string | undefined);
  linkComponent?: LinkComponent;
  /** Header controls. Defaults to both in client mode and none elsewhere. */
  columnFeatures?: readonly ColumnFeature[];
  /** Controls above the table, outside the scrolling area. */
  toolbar?: ReactNode;
  /** Replaces the loading rows and message, for example with a Skeleton. */
  loadingContent?: ReactNode;
  /**
   * Formats values of field columns and record counts. Defaults to the locale
   * of LocaleProvider, or en-US.
   */
  locale?: string;
  sort?: string;
  ascending?: boolean;
  onSortChange?: (id: string, ascending: boolean) => void;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  selection?: string[];
  onSelectionChange?: (keys: string[]) => void;
  onPreview?: (row: T) => void;
  onOpen?: (row: T) => void;
  actions?: (row: T) => ReactNode;
  virtual?: boolean;
  isLoading?: boolean;
  error?: string;
  empty?: ReactNode;
  /** Key of the row that is open, for example in a SplitPanel. */
  selected?: string;
  messages?: MessageOverrides<"DataTable">;
};
const read = <T,>(row: T, field: FieldKey<T>) =>
  (row as Record<string, CellValue>)[field];
const resolve = <T, R>(
  row: T,
  source: FieldKey<T> | ((row: T) => R) | undefined,
) =>
  typeof source === "function"
    ? source(row)
    : source === undefined
      ? undefined
      : read(row, source);
/** Turns a field column into the same shape as a column with a renderer. */
function toColumn<T>(
  column: Column<T> | FieldColumn<T>,
  defaults: CellDefaults,
  noValue: string,
  Link: LinkComponent | "a",
): Column<T> {
  if ("render" in column) return column;
  const { field, format, hrefField, ...rest } = column;
  const show = cellFormatter(format, defaults);
  return {
    ...rest,
    id: column.id ?? field,
    align: cellAlign(format, column.align),
    render: (row) => {
      const content = show(read(row, field));
      if (content === null)
        return (
          <>
            <span aria-hidden="true">—</span>
            <span className="nf-visually-hidden">{noValue}</span>
          </>
        );
      const href = hrefField && safeHref(read(row, hrefField));
      return href ? (
        <Link className="nf-cell-link" href={href}>
          {content}
        </Link>
      ) : (
        content
      );
    },
  };
}
export function DataTable<T>({
  rows,
  columns,
  rowKey: keySource,
  label,
  mode = "client",
  total: givenTotal,
  hasNext: givenNext,
  pageHref,
  rowHref,
  linkComponent,
  columnFeatures = mode === "client" ? ["pin", "resize"] : [],
  toolbar,
  loadingContent,
  locale: ownLocale,
  sort,
  ascending,
  onSortChange,
  page: requestedPage = 1,
  pageSize = 25,
  onPageChange,
  selection = [],
  onSelectionChange,
  onPreview,
  onOpen,
  actions,
  virtual = false,
  isLoading,
  error,
  empty,
  selected: openKey,
  messages,
  testId,
  className = "",
  "aria-busy": ariaBusy,
  ...rootProps
}: DataTableProps<T>) {
  const { t } = useCopy("DataTable", english.DataTable, messages);
  const provided = useLocale();
  const locale = ownLocale ?? provided.locale ?? "en-US";
  const [widths, setWidths] = useState<Record<string, number>>({}),
    [pin, setPin] = useState(""),
    [virtualized, setWindowed] = useState(virtual),
    [offset, setOffset] = useState(0);
  const scroll = useRef<HTMLDivElement>(null);
  const [fallbackPage, navigate] = useState(1);
  const Link = linkComponent ?? "a";
  const isClient = mode === "client",
    windowed = isClient && virtual && virtualized,
    linked = !!(onPageChange || pageHref);
  const count = rows.length,
    size = Math.max(1, Math.floor(pageSize) || 25),
    paged = mode === "server" || (isClient && (linked || virtual) && !windowed);
  const wantedPage = Math.max(
    1,
    Math.floor(linked || !isClient ? requestedPage : fallbackPage) || 1,
  );
  const page = isClient
    ? Math.max(1, Math.min(wantedPage, Math.ceil(count / size)))
    : wantedPage;
  const changePage = onPageChange ?? navigate;
  const start = windowed
    ? Math.min(Math.max(0, count - 20), offset)
    : paged
      ? (page - 1) * size
      : 0;
  const visible = isClient
    ? rows.slice(start, start + (windowed ? 20 : paged ? size : count))
    : rows;
  const end = start + visible.length;
  // Without a next page, the last record in view is the last one there is.
  const total = isClient
    ? count
    : (givenTotal ?? (givenNext === false && count ? end : undefined));
  const hasNext =
    total === undefined ? !!givenNext : (paged ? start + size : end) < total;
  const formatCount = (n: number) =>
    isClient && !provided.locale ? String(n) : formatNumber(n, locale);
  // The records in view and how many there are, as far as the host knows.
  const range = visible.length
    ? t("range", { start: formatCount(start + 1), end: formatCount(end) })
    : formatCount(0);
  const summary =
    total !== undefined
      ? t("rangeOf", { range, total: formatCount(total), count: total })
      : hasNext
        ? t("rangeOfMore", { range, seen: formatCount(end), count: end })
        : range;
  const rowKey = (row: T) => String(resolve(row, keySource));
  const selected = new Set(selection),
    ids = visible.map(rowKey),
    all = ids.length > 0 && ids.every((id) => selected.has(id));
  const canPin = columnFeatures.includes("pin"),
    canResize = columnFeatures.includes("resize");
  const defaults: CellDefaults = {
    locale,
    timeZone: provided.timeZone,
    yes: t("yes"),
    no: t("no"),
  };
  const cols = columns
    .map((c) => toColumn(c, defaults, t("noValue"), Link))
    .sort((a, b) => Number(b.id === pin) - Number(a.id === pin));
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
  // Without rows, the state takes their place. With rows, they stay in view.
  const failure = error && (
    <div className="nf-grid-error">
      <span aria-hidden="true">!</span>
      {error}
    </div>
  );
  const isBare = isLoading && !count && loadingContent == null;
  const hasActions = !!(actions || onPreview || onOpen || rowHref);
  const actionsWidth =
    (actions ? 130 : onPreview || !rowHref ? 52 : 0) + (rowHref ? 64 : 0);
  const span = columns.length + Number(!!onSelectionChange) + Number(hasActions);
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
  // The order at first is read with the header. Later changes are announced.
  const order = sort + (ascending ? " up" : " down"),
    announced = useRef(order);
  const [sorted, setSorted] = useState("");
  useEffect(() => {
    if (announced.current === order) return;
    announced.current = order;
    const column = columns.find((c) => c.id === sort)?.label;
    setSorted(
      column
        ? t(ascending ? "sortedAscending" : "sortedDescending", { column })
        : "",
    );
  }, [order]);
  return (
    <div
      data-testid={testId}
      {...rootProps}
      className={`nf-box nf-grid ${className}`}
      data-nf-part="data-table"
      aria-busy={isLoading || ariaBusy}
    >
      {(toolbar != null || (isClient && virtual)) && (
        <div className="nf-toolbar">
          {toolbar}
          {isClient && virtual && (
            <Button
              className="nf-toolbar-end"
              onClick={() => setWindowed(!windowed)}
            >
              {windowed ? t("usePaged") : t("useVirtual")}
            </Button>
          )}
        </div>
      )}
      <LiveMessage>
        {isLoading
          ? (loadingContent ?? (
              <span className="nf-visually-hidden">{t("loading")}</span>
            ))
          : count > 0 && failure}
      </LiveMessage>
      <LiveMessage className="nf-visually-hidden">{sorted}</LiveMessage>
      <div
        ref={scroll}
        className="nf-overflow"
        data-nf-part="data-table-scroll"
        style={{ maxHeight: windowed ? 400 : undefined }}
        onScroll={(e) =>
          windowed &&
          setOffset(Math.max(0, Math.floor(e.currentTarget.scrollTop / 48) - 3))
        }
      >
        <table
          aria-label={label}
          aria-rowcount={total === undefined ? -1 : total + 1}
          style={{
            tableLayout: "fixed",
            width: "100%",
            minWidth: cols.reduce(
              (n, c) => n + width(c),
              (onSelectionChange ? 44 : 0) + (hasActions ? actionsWidth : 0),
            ),
          }}
        >
          <colgroup>
            {onSelectionChange && <col style={{ width: 44 }} />}
            {cols.map((c) => (
              <col key={c.id} style={{ width: width(c) }} />
            ))}
            {hasActions && <col style={{ width: actionsWidth }} />}
          </colgroup>
          <thead>
            <tr>
              {onSelectionChange && (
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label={t("selectVisible")}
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
                      onSelectionChange([...selected]);
                    }}
                  />
                </th>
              )}
              {cols.map((c) => (
                <th
                  key={c.id}
                  scope="col"
                  style={{
                    ...sticky(c.id),
                    background: undefined,
                    zIndex: pin === c.id ? 3 : 2,
                  }}
                  aria-sort={
                    sort === c.id
                      ? ascending
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  <div className="nf-head" data-align={c.align}>
                    {onSortChange && c.sortable !== false ? (
                      <button
                        type="button"
                        className="nf-sort"
                        data-sorted={sort === c.id || undefined}
                        onClick={() =>
                          onSortChange(c.id, sort === c.id ? !ascending : true)
                        }
                      >
                        <span>{c.label}</span>
                        <Icon
                          name={
                            sort !== c.id ? "sort" : ascending ? "up" : "down"
                          }
                        />
                      </button>
                    ) : (
                      <span className="nf-head-label">{c.label}</span>
                    )}
                    {canPin && (
                      <button
                        type="button"
                        className="nf-pin"
                        aria-pressed={pin === c.id}
                        aria-label={t("pin", { column: c.label })}
                        title={t("pinColumn")}
                        onClick={() => setPin(pin === c.id ? "" : c.id)}
                      >
                        <Icon name="pin" />
                      </button>
                    )}
                    {canResize && (
                      <input
                        className="nf-width"
                        type="range"
                        aria-label={t("resize", { column: c.label })}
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
                    )}
                  </div>
                </th>
              ))}
              {hasActions && <th scope="col" aria-label={t("rowActions")} />}
            </tr>
          </thead>
          <tbody>
            {isBare &&
              Array.from({ length: Math.min(size, 5) }, (_, i) => (
                <tr key={i} aria-hidden="true">
                  {Array.from({ length: span }, (_, j) => (
                    <td key={j}>
                      <Skeleton className="nf-grid-skeleton" />
                    </td>
                  ))}
                </tr>
              ))}
            {gap(start)}
            {visible.map((r, i) => {
              const k = rowKey(r),
                link = safeHref(resolve(r, rowHref));
              return (
                <tr
                  key={k}
                  aria-rowindex={start + i + 2}
                  aria-selected={onSelectionChange ? selected.has(k) : undefined}
                  data-current={openKey === k}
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
                  {onSelectionChange && (
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(k)}
                        aria-label={t("selectRow", { row: k })}
                        onChange={() =>
                          onSelectionChange(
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
                        data-align={c.align}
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
                          aria-label={t("previewRow", { row: k })}
                          onClick={() => onPreview(r)}
                        >
                          ›
                        </button>
                      )}
                      {link && (
                        <Link
                          className="nf-cell-link"
                          href={link}
                          aria-label={t("openRow", { row: k })}
                          onClick={intercept(onOpen && (() => onOpen(r)))}
                        >
                          {t("open")}
                        </Link>
                      )}
                      {onOpen && !onPreview && !link && (
                        <button type="button" onClick={() => onOpen(r)}>
                          {t("open")}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {gap(count - end)}
          </tbody>
        </table>
      </div>
      <LiveMessage className="nf-grid-blank">
        {!isLoading &&
          !count &&
          (failure || (empty ?? <EmptyState title={t("empty")} />))}
      </LiveMessage>
      {paged && (linked || isClient) ? (
        <Pagination
          className="nf-foot"
          label={t("pages", { label })}
          page={
            total === undefined
              ? page
              : Math.min(page, Math.ceil(total / size) + 1)
          }
          hasNext={hasNext}
          linkComponent={linkComponent}
          {...(pageHref
            ? {
                onPageChange,
                pageHref:
                  typeof pageHref === "function"
                    ? pageHref
                    : (n: number) => pageUrl(pageHref, n),
              }
            : { onPageChange: changePage })}
          showPages={false}
          summary={summary}
        />
      ) : (
        !isClient &&
        (paged || hasNext) && (
          <div className="nf-foot" aria-live="polite">
            {summary}
          </div>
        )
      )}
    </div>
  );
}
export type SplitPanelProps = RootProps & {
  children: ReactNode;
  detail?: ReactNode;
  /** Names the detail pane in its header. Defaults to "Details". */
  title?: ReactNode;
  storageKey?: string;
  onClose: () => void;
  messages?: MessageOverrides<"SplitPanel">;
};
export function SplitPanel({
  children,
  detail,
  title,
  storageKey,
  onClose,
  messages,
  ...host
}: SplitPanelProps) {
  const { t } = useCopy("SplitPanel", english.SplitPanel, messages);
  const id = useId();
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
      if (root.current && root.current.clientWidth < 640)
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
    <div {...rootAttributes(host, "split-panel", "nf-workspace")} ref={root}>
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
              aria-label={t("width")}
              aria-orientation="vertical"
              aria-valuemin={320}
              aria-valuemax={720}
              aria-valuenow={width}
              tabIndex={0}
              onKeyDown={(e) => {
                const next = {
                  ArrowLeft: width + 16,
                  ArrowRight: width - 16,
                  Home: 320,
                  End: 720,
                }[e.key];
                if (next === undefined) return;
                e.preventDefault();
                resize(next);
              }}
              onPointerDown={(e) => {
                // Dragging would select the text of both panes.
                e.preventDefault();
                e.currentTarget.focus();
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  resize(
                    root.current!.getBoundingClientRect().right - e.clientX,
                  );
              }}
            />
            <section
              className="nf-box nf-detail"
              aria-labelledby={id}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  onClose();
                }
              }}
            >
              <div className="nf-detail-head">
                <strong id={id}>{title ?? t("title")}</strong>
                <IconButton
                  ref={close}
                  icon="remove"
                  tip={t("close")}
                  label={t("close")}
                  onClick={onClose}
                />
              </div>
              <div className="nf-detail-body">{detail}</div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
export type ComparisonTableProps = RootProps & {
  fields: Record<string, string>;
  items: {
    id: string;
    label: string;
    values: Record<string, string | number | null | undefined>;
  }[];
  messages?: MessageOverrides<"ComparisonTable">;
};
export function ComparisonTable({
  fields,
  items,
  messages,
  ...host
}: ComparisonTableProps) {
  const { t } = useCopy("ComparisonTable", english.ComparisonTable, messages);
  const [diff, setDiff] = useState(false);
  const read = (r: (typeof items)[number], k: string) =>
    Object.prototype.hasOwnProperty.call(r.values, k)
      ? (r.values[k] ?? null)
      : undefined;
  const rows = Object.entries(fields)
    .map(([key, label]) => {
      const values = items.map((r) => read(r, key));
      return { key, label, values, isDifferent: new Set(values).size > 1 };
    })
    .filter((row) => !diff || row.isDifferent);
  return (
    <div {...rootAttributes(host, "comparison-table", "nf-box nf-grid")}>
      <div className="nf-toolbar">
        <label className="nf-toolbar-check">
          <input
            type="checkbox"
            className="nf-checkbox"
            checked={diff}
            onChange={(e) => setDiff(e.target.checked)}
          />
          {t("differencesOnly")}
        </label>
      </div>
      <div className="nf-overflow">
        <table className="nf-compare">
          <thead>
            <tr>
              <th scope="col">{t("field")}</th>
              {items.map((r) => (
                <th key={r.id} scope="col">
                  {r.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, label, values, isDifferent }) => {
              // The value that more than half of the items share, if any.
              const common = values.findIndex(
                (value) =>
                  values.filter((v) => v === value).length * 2 > values.length,
              );
              return (
                <tr key={key}>
                  <th scope="row">
                    {label}
                    {isDifferent && (
                      <span className="nf-visually-hidden">
                        {" "}
                        {t("different")}
                      </span>
                    )}
                  </th>
                  {values.map((value, i) => (
                    <td
                      key={items[i].id}
                      data-different={
                        (isDifferent && values[common] !== value) ||
                        common < 0 ||
                        undefined
                      }
                    >
                      {value == null ? (
                        <span className="nf-muted">
                          {t(value === null ? "unknown" : "absent")}
                        </span>
                      ) : (
                        value
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <LiveMessage className="nf-grid-blank">
        {diff && !rows.length && <EmptyState title={t("noDifferences")} />}
      </LiveMessage>
    </div>
  );
}
