"use client";
import {
  Component,
  Suspense,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import {
  breakpointAt,
  breakpoints,
  dashboardGrid,
  fitSize,
  maxRows,
  moveItem,
  readDashboardLayout,
  type DashboardBreakpoint,
  type DashboardItem,
  type DashboardLayout,
  type DashboardWidgetLayout,
} from "./dashboard-models.js";
import { Select } from "./forms.js";
import { EmptyState, Notice, Panel } from "./layout.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Skeleton } from "./primitives.js";
export type {
  DashboardBreakpoint,
  DashboardItem,
  DashboardLayout,
  DashboardSize,
} from "./dashboard-models.js";

export type DashboardWidget<F = unknown> = DashboardWidgetLayout & {
  title: string;
  description?: ReactNode;
  /**
   * Draws the widget for the shared filters. Return a component when you need
   * hooks. An error thrown here stays inside this widget.
   */
  render: (filters: F) => ReactNode;
  isLoading?: boolean;
  /** Shown in place of the content when the data of this widget fails. */
  error?: ReactNode;
  /** Loads the data of this widget again. */
  onRetry?: () => void;
};
export type DashboardBuilderProps<F = unknown> = Omit<
  ComponentPropsWithoutRef<"div">,
  "title" | "children"
> & {
  title: string;
  description?: ReactNode;
  /** In the order of the default layout, each with its own ID. */
  widgets: readonly DashboardWidget<F>[];
  /** The saved layout. Data that no longer fits is repaired. */
  layout?: DashboardLayout | null;
  /**
   * Adds the layout editor. Store the value and pass it back in layout before
   * the promise resolves. A rejected promise keeps the changes and shows an
   * error.
   */
  onSave?: (layout: DashboardLayout) => void | Promise<void>;
  /** Tells whether there are unsaved changes, for a guard in your app. */
  onDirtyChange?: (dirty: boolean) => void;
  /** Passed to every widget. */
  filters: F;
  /** Your controls for the shared filters. */
  filterControls?: ReactNode;
  /** Called with errors that a widget throws, for your error reports. */
  onWidgetError?: (error: unknown, widgetId: string) => void;
  /** Level of the title. Widgets are one level below it. */
  headingLevel?: 1 | 2 | 3 | 4 | 5;
  testId?: string;
  messages?: MessageOverrides<"DashboardBuilder">;
};

/** Filters are often built during a render, so their entries are compared. */
function sameFilters(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const [x, y] = [a, b] as Record<string, unknown>[];
  const keys = Object.keys(x);
  return (
    keys.length === Object.keys(y).length &&
    keys.every((key) => key in y && Object.is(x[key], y[key]))
  );
}
type BoundaryProps = {
  filters: unknown;
  fallback: (retry: () => void) => ReactNode;
  onError: (error: unknown) => void;
  children: ReactNode;
};
/** Keeps an error inside its widget. New filters try the widget again. */
class WidgetBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  componentDidUpdate(previous: BoundaryProps) {
    if (this.state.failed && !sameFilters(previous.filters, this.props.filters))
      this.setState({ failed: false });
  }
  render() {
    return this.state.failed
      ? this.props.fallback(() => this.setState({ failed: false }))
      : this.props.children;
  }
}
/** Rendered as a component, so that an error reaches the boundary around it. */
const WidgetContent = /* @__PURE__ */ memo(function WidgetContent({
  render,
  filters,
}: {
  render: (filters: never) => ReactNode;
  filters: unknown;
}) {
  return <>{render(filters as never)}</>;
});

type Gesture = {
  id: string;
  kind: "move" | "resize";
  x: number;
  y: number;
  from: DashboardItem;
};
type Drop = { id: string; side: "before" | "after" };

export function DashboardBuilder<F>({
  title,
  description,
  widgets,
  layout: saved,
  onSave,
  onDirtyChange,
  filters,
  filterControls,
  onWidgetError,
  headingLevel = 2,
  testId,
  messages,
  className = "",
  ...rest
}: DashboardBuilderProps<F>) {
  const { t } = useCopy("DashboardBuilder", english.DashboardBuilder, messages);
  const current = useMemo(
    () => readDashboardLayout(saved, widgets),
    [saved, widgets],
  );
  const [draft, setDraft] = useState<DashboardLayout | null>(null),
    [base, setBase] = useState(current),
    [available, setAvailable] = useState<DashboardBreakpoint>("wide"),
    [preview, setPreview] = useState<DashboardBreakpoint | null>(null),
    [saving, setSaving] = useState(false),
    [failed, setFailed] = useState(false),
    [news, setNews] = useState(""),
    [gesture, setGesture] = useState<Gesture | null>(null),
    [drop, setDrop] = useState<Drop | null>(null);
  const root = useRef<HTMLDivElement>(null),
    grid = useRef<HTMLDivElement>(null),
    refocus = useRef<string | null>(null);
  const editing = draft !== null && onSave !== undefined;
  // Widgets can change while the draft is open.
  const shown = useMemo(
    () => (editing ? readDashboardLayout(draft, widgets) : current),
    [editing, draft, widgets, current],
  );
  const breakpoint =
    editing &&
    preview &&
    breakpoints.indexOf(preview) >= breakpoints.indexOf(available)
      ? preview
      : available;
  const { columns, minWidth } = dashboardGrid[breakpoint];
  const byId = new Map(widgets.map((widget) => [widget.id, widget]));
  const nameOf = (id: string) => byId.get(id)?.title ?? id;
  const items = shown.arrangements[breakpoint];
  const visible = items.filter(({ id }) => !shown.hidden.includes(id));
  const content = ({ hidden, arrangements }: DashboardLayout) =>
    JSON.stringify([hidden, arrangements]);
  const dirty = editing && content(shown) !== content(base);

  // The stylesheet sizes the first paint. This picks the order that goes with it.
  useEffect(() => {
    // Without padding, like the width that the stylesheet compares.
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setAvailable(breakpointAt(contentRect.width)),
    );
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => onDirtyChange?.(dirty), [dirty]);
  useEffect(() => {
    if (refocus.current === null) return;
    const wanted = refocus.current;
    const target = Array.from(
      root.current!.querySelectorAll<HTMLElement>("[data-focus-key]"),
    ).find((node) => node.dataset.focusKey === wanted);
    if (target) {
      refocus.current = null;
      target.focus();
    }
  });

  function edit(change: Partial<DashboardLayout>) {
    if (!saving) setDraft({ ...shown, ...change });
  }
  const arrange = (next: DashboardItem[]) =>
    edit({ arrangements: { ...shown.arrangements, [breakpoint]: next } });
  const resize = (id: string, width: number, height: number) =>
    arrange(
      items.map((item) =>
        item.id === id
          ? { id, ...fitSize(breakpoint, { width, height }, item) }
          : item,
      ),
    );
  const announceSize = ({ id, width, height }: DashboardItem) =>
    setNews(
      t("resized", {
        title: nameOf(id),
        columns: t("columns", { count: width }),
        rows: t("rows", { count: height }),
      }),
    );
  function move(id: string, { id: target, side }: Drop) {
    const next = moveItem(items, id, target, side);
    const order = next.filter((item) => !shown.hidden.includes(item.id));
    const position = order.findIndex((item) => item.id === id);
    if (visible[position]?.id === id) return;
    arrange(next);
    setNews(
      t("moved", {
        title: nameOf(id),
        position: position + 1,
        total: order.length,
      }),
    );
  }
  function close(message: string) {
    // Leaves the focus alone when it is outside of the editor by now.
    const active = document.activeElement;
    if (active === document.body || active?.closest(".nf-dashboard-editor"))
      refocus.current = "customize";
    setDraft(null);
    setPreview(null);
    setFailed(false);
    setNews(message);
  }
  async function save() {
    if (!dirty) return close("");
    setSaving(true);
    setFailed(false);
    try {
      await onSave!({ ...shown, revision: current.revision + 1 });
      close(t("saved"));
    } catch {
      setFailed(true);
      if (document.activeElement === document.body) refocus.current = "save";
    } finally {
      setSaving(false);
    }
  }

  function start(
    event: ReactPointerEvent<HTMLElement>,
    kind: Gesture["kind"],
    from: DashboardItem,
  ) {
    if (event.button !== 0 || saving) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setGesture({ id: from.id, kind, from, x: event.clientX, y: event.clientY });
  }
  function drag(event: ReactPointerEvent<HTMLElement>) {
    if (!gesture) return;
    const area = grid.current!;
    const box = area.getBoundingClientRect(),
      style = getComputedStyle(area);
    const forward = style.direction === "rtl" ? -1 : 1;
    if (gesture.kind === "resize") {
      const gap = parseFloat(style.columnGap) || 0;
      const row = parseFloat(style.getPropertyValue("--nf-dashboard-row"));
      const steps = (pixels: number, unit: number) =>
        Math.round(pixels / (unit + gap)) || 0;
      const column = (box.width - gap * (columns - 1)) / columns;
      const { width, height } = gesture.from;
      const next = fitSize(
        breakpoint,
        {
          width: width + steps((event.clientX - gesture.x) * forward, column),
          height: height + steps(event.clientY - gesture.y, row),
        },
        gesture.from,
      );
      const now = items.find(({ id }) => id === gesture.id);
      if (now?.width !== next.width || now.height !== next.height)
        resize(gesture.id, next.width, next.height);
      return;
    }
    const over = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>("[data-widget]");
    const id = over?.dataset.widget;
    if (!over || !id || !area.contains(over) || id === gesture.id)
      return setDrop(null);
    const target = over.getBoundingClientRect();
    // A widget that fills the row is passed from top to bottom.
    const after =
      target.width > box.width * 0.6
        ? event.clientY > target.top + target.height / 2
        : (event.clientX - target.left - target.width / 2) * forward > 0;
    const side = after ? "after" : "before";
    if (drop?.id !== id || drop.side !== side) setDrop({ id, side });
    if (drop?.id !== id) over.scrollIntoView({ block: "nearest" });
  }
  function finish(commit: boolean) {
    if (!gesture) return;
    setGesture(null);
    setDrop(null);
    if (gesture.kind === "move") {
      if (commit && drop) move(gesture.id, drop);
      return;
    }
    const { id, width, height } = gesture.from;
    if (!commit) return resize(id, width, height);
    const now = items.find((item) => item.id === id);
    if (now && (now.width !== width || now.height !== height))
      announceSize(now);
  }
  const stop = useRef(finish);
  stop.current = finish;
  const dragging = gesture !== null;
  useEffect(() => {
    if (!dragging) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      stop.current(false);
    };
    window.addEventListener("keydown", cancel, true);
    return () => window.removeEventListener("keydown", cancel, true);
  }, [dragging]);
  const gestures = (kind: Gesture["kind"], item: DashboardItem) => ({
    "aria-hidden": true,
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) =>
      start(event, kind, item),
    onPointerMove: drag,
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
  });

  const Heading = `h${headingLevel}` as const;
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const sizesOf = (id: string) =>
    Object.fromEntries(
      breakpoints.flatMap((name) => {
        const size = shown.arrangements[name].find((item) => item.id === id)!;
        return [
          [`data-${name}-width`, size.width],
          [`data-${name}-height`, size.height],
        ];
      }),
    );
  function failure(widget: DashboardWidget<F>, retry?: () => void) {
    return (
      <Notice
        role="alert"
        tone="danger"
        actions={
          retry && (
            <Button
              size="small"
              aria-label={t("retryWidget", { title: widget.title })}
              onClick={(event) => {
                // The button goes away, so the focus moves to the widget.
                event.currentTarget
                  .closest<HTMLElement>("[data-widget]")
                  ?.focus();
                retry();
              }}
            >
              {t("retry")}
            </Button>
          )
        }
      >
        {widget.error || t("widgetFailed")}
      </Notice>
    );
  }
  return (
    <div
      data-testid={testId}
      role="region"
      aria-label={title}
      {...rest}
      ref={root}
      data-nf-part="dashboard"
      className={`nf-dashboard ${className}`}
      data-editing={editing || undefined}
      data-gesture={gesture?.kind}
    >
      <LiveMessage className="nf-visually-hidden">{news}</LiveMessage>
      <div className="nf-panel-head">
        <div>
          <Heading className="nf-panel-title">{title}</Heading>
          {description != null && (
            <div className="nf-supporting">{description}</div>
          )}
        </div>
        {onSave && !editing && (
          <Button
            data-focus-key="customize"
            onClick={() => {
              refocus.current = "editor";
              setBase(current);
              setDraft(current);
              setNews("");
            }}
          >
            {t("customize")}
          </Button>
        )}
      </div>
      {filterControls != null && (
        <div className="nf-dashboard-filters">{filterControls}</div>
      )}
      {editing && (
        <div
          role="group"
          tabIndex={-1}
          data-focus-key="editor"
          aria-label={t("editing", { title })}
          className="nf-box nf-dashboard-editor"
        >
          <div className="nf-row">
            <label className="nf-row">
              <span>{t("screen")}</span>
              <Select
                value={breakpoint}
                disabled={saving}
                onChange={(e) =>
                  setPreview(e.target.value as DashboardBreakpoint)
                }
              >
                {breakpoints.map((name, i) => (
                  <option
                    key={name}
                    value={name}
                    disabled={i < breakpoints.indexOf(available)}
                  >
                    {t(name)}
                  </option>
                ))}
              </Select>
            </label>
            <Button
              disabled={saving}
              onClick={() => {
                arrange(
                  readDashboardLayout(null, widgets).arrangements[breakpoint],
                );
                setNews(t("wasReset", { screen: t(breakpoint) }));
              }}
            >
              {t("reset")}
            </Button>
            <Button
              disabled={saving}
              onClick={() => {
                edit(readDashboardLayout(null, widgets));
                setNews(t("wereReset"));
              }}
            >
              {t("resetAll")}
            </Button>
          </div>
          <div className="nf-row">
            <Button disabled={saving} onClick={() => close("")}>
              {t("cancel")}
            </Button>
            <Button
              tone="primary"
              data-focus-key="save"
              isLoading={saving}
              onClick={save}
            >
              {t("save")}
            </Button>
          </div>
          {shown.hidden.length > 0 && (
            <div
              role="group"
              aria-label={t("hiddenWidgets")}
              className="nf-row nf-dashboard-hidden"
            >
              <span className="nf-supporting">{t("hiddenWidgets")}</span>
              {shown.hidden.map((id) => (
                <Button
                  key={id}
                  size="small"
                  icon="+"
                  disabled={saving}
                  data-focus-key={"add " + id}
                  aria-label={t("add", { title: nameOf(id) })}
                  onClick={() => {
                    refocus.current = "widget " + id;
                    edit({ hidden: shown.hidden.filter((h) => h !== id) });
                    setNews(t("widgetAdded", { title: nameOf(id) }));
                  }}
                >
                  {nameOf(id)}
                </Button>
              ))}
            </div>
          )}
          {current.revision !== base.revision && !saving && (
            <Notice role="alert" tone="warning">
              {t("conflict")}
            </Notice>
          )}
          {failed && (
            <div role="alert" className="nf-field-error">
              {t("saveFailed")}
            </div>
          )}
        </div>
      )}
      {visible.length === 0 ? (
        <EmptyState
          title={t(byId.size ? "allHidden" : "noWidgets")}
          description={t(byId.size ? "allHiddenHint" : "noWidgetsHint")}
        />
      ) : (
        <div
          className="nf-dashboard-frame"
          data-preview={breakpoint === available ? undefined : breakpoint}
        >
          <div
            ref={grid}
            className="nf-dashboard-grid"
            data-nf-part="dashboard-grid"
          >
            {visible.map((item, index) => {
              const { id, width, height } = item;
              const widget = byId.get(id)!;
              const name = { title: widget.title };
              const step = (by: -1 | 1) => ({
                size: "small" as const,
                disabled: saving,
                // Stays focusable at the ends, so the focus is never lost.
                "aria-disabled": !visible[index + by] || undefined,
                onClick: () => {
                  const target = visible[index + by];
                  if (target)
                    move(id, {
                      id: target.id,
                      side: by < 0 ? "before" : "after",
                    });
                },
              });
              return (
                <Panel
                  key={id}
                  role="group"
                  aria-label={widget.title}
                  aria-busy={widget.isLoading || undefined}
                  tabIndex={-1}
                  data-focus-key={"widget " + id}
                  data-widget={id}
                  data-moving={gesture?.id === id || undefined}
                  data-drop={drop?.id === id ? drop.side : undefined}
                  {...sizesOf(id)}
                  className="nf-dashboard-widget"
                  title={widget.title}
                  description={widget.description}
                  headingLevel={(headingLevel + 1) as 2}
                  actions={
                    editing && (
                      <span
                        className="nf-dashboard-handle"
                        {...gestures("move", item)}
                      />
                    )
                  }
                >
                  {editing && (
                    <div
                      role="group"
                      aria-label={t("arrange", name)}
                      className="nf-row nf-dashboard-controls"
                    >
                      <Button
                        {...step(-1)}
                        icon={<span className="nf-dashboard-arrow">←</span>}
                        aria-label={t("earlier", name)}
                      />
                      <Button
                        {...step(1)}
                        icon={<span className="nf-dashboard-arrow">→</span>}
                        aria-label={t("later", name)}
                      />
                      <Select
                        aria-label={t("width", name)}
                        value={width}
                        disabled={saving}
                        onChange={(e) => {
                          const next = { ...item, width: +e.target.value };
                          resize(id, next.width, height);
                          announceSize(next);
                        }}
                      >
                        {range(minWidth, columns).map((count) => (
                          <option key={count} value={count}>
                            {t("columns", { count })}
                          </option>
                        ))}
                      </Select>
                      <Select
                        aria-label={t("height", name)}
                        value={height}
                        disabled={saving}
                        onChange={(e) => {
                          const next = { ...item, height: +e.target.value };
                          resize(id, width, next.height);
                          announceSize(next);
                        }}
                      >
                        {range(1, maxRows).map((count) => (
                          <option key={count} value={count}>
                            {t("rows", { count })}
                          </option>
                        ))}
                      </Select>
                      <Button
                        size="small"
                        disabled={saving}
                        aria-label={t("hideWidget", name)}
                        onClick={() => {
                          refocus.current = "add " + id;
                          edit({ hidden: [...shown.hidden, id] });
                          setNews(t("widgetHidden", name));
                        }}
                      >
                        {t("hide")}
                      </Button>
                    </div>
                  )}
                  <div className="nf-dashboard-body">
                    {widget.isLoading ? (
                      <Skeleton
                        className="nf-dashboard-loading"
                        label={t("loading", name)}
                      />
                    ) : widget.error ? (
                      failure(widget, widget.onRetry)
                    ) : (
                      <WidgetBoundary
                        filters={filters}
                        onError={(error) => onWidgetError?.(error, id)}
                        fallback={(reset) =>
                          failure(widget, () => {
                            widget.onRetry?.();
                            reset();
                          })
                        }
                      >
                        <Suspense
                          fallback={
                            <Skeleton
                              className="nf-dashboard-loading"
                              label={t("loading", name)}
                            />
                          }
                        >
                          <WidgetContent
                            render={widget.render}
                            filters={filters}
                          />
                        </Suspense>
                      </WidgetBoundary>
                    )}
                  </div>
                  {editing && (
                    <span
                      className="nf-dashboard-resize"
                      {...gestures("resize", item)}
                    />
                  )}
                </Panel>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
