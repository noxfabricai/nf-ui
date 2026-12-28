/** Set by the width of the dashboard, not of the window. */
export type DashboardBreakpoint = "wide" | "medium" | "narrow";
/** Width in columns and height in rows. */
export type DashboardSize = { width: number; height: number };
export type DashboardItem = DashboardSize & { id: string };
/**
 * A saved layout as plain JSON. The widgets of each arrangement are in reading
 * order, and the hidden ones keep their place.
 */
export type DashboardLayout = {
  /** Format of this data. */
  version: 1;
  /** Goes up by one with each save, so your server can reject a stale one. */
  revision: number;
  /** IDs of the widgets that are not shown at any size. */
  hidden: string[];
  arrangements: Record<DashboardBreakpoint, DashboardItem[]>;
};
/** The part of a widget that its layout depends on. */
export type DashboardWidgetLayout = {
  id: string;
  /**
   * Default sizes. Wide has 12 columns, medium 6 and narrow 2. Sizes you leave
   * out follow the wide one, which is 4 columns and 2 rows by default.
   */
  sizes?: Partial<Record<DashboardBreakpoint, DashboardSize>>;
  /** Leaves the widget out of the default layout. People can still add it. */
  hiddenByDefault?: boolean;
};

/** Columns, the narrowest widget and the smallest dashboard, per breakpoint. */
export const dashboardGrid = {
  wide: { columns: 12, minWidth: 3, from: 800 },
  medium: { columns: 6, minWidth: 2, from: 480 },
  narrow: { columns: 2, minWidth: 1, from: 0 },
} as const;
export const maxRows = 6;
export const breakpoints = ["wide", "medium", "narrow"] as const;
export const breakpointAt = (pixels: number) =>
  breakpoints.find((name) => pixels >= dashboardGrid[name].from) ?? "narrow";

const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;
export function fitSize(
  breakpoint: DashboardBreakpoint,
  size: Partial<DashboardSize> | undefined,
  fallback: DashboardSize,
): DashboardSize {
  const { columns, minWidth } = dashboardGrid[breakpoint];
  return {
    width: clamp(size?.width, minWidth, columns, fallback.width),
    height: clamp(size?.height, 1, maxRows, fallback.height),
  };
}
function defaultSize(
  { sizes }: DashboardWidgetLayout,
  breakpoint: DashboardBreakpoint,
) {
  const wide = fitSize("wide", sizes?.wide, { width: 4, height: 2 });
  if (breakpoint === "wide") return wide;
  return fitSize(breakpoint, sizes?.[breakpoint], {
    width:
      breakpoint === "medium" ? Math.ceil(wide.width / 2) : wide.width > 3 ? 2 : 1,
    height: wide.height,
  });
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/**
 * Turns saved data into a layout that fits the widgets of today. Widgets that
 * no longer exist are dropped, new ones go to the end, and sizes are kept
 * within the grid. Data that is missing, broken or in a newer format gives the
 * default layout, in the order of the widgets.
 */
export function readDashboardLayout(
  saved: unknown,
  widgets: readonly DashboardWidgetLayout[],
): DashboardLayout {
  const known = new Map<string, DashboardWidgetLayout>();
  for (const widget of widgets)
    if (!known.has(widget.id)) known.set(widget.id, widget);
  const data = isRecord(saved) ? saved : {};
  const usable =
    data.version === 1 && isRecord(data.arrangements) ? data.arrangements : {};
  const stored = new Set<unknown>();
  const arrange = (breakpoint: DashboardBreakpoint) => {
    const items = new Map<string, DashboardItem>();
    for (const item of list(usable[breakpoint])) {
      if (!isRecord(item)) continue;
      const widget = known.get(item.id as string);
      if (!widget || items.has(widget.id)) continue;
      stored.add(widget.id);
      items.set(widget.id, {
        id: widget.id,
        ...fitSize(breakpoint, item, defaultSize(widget, breakpoint)),
      });
    }
    for (const widget of known.values())
      if (!items.has(widget.id))
        items.set(widget.id, {
          id: widget.id,
          ...defaultSize(widget, breakpoint),
        });
    return [...items.values()];
  };
  const arrangements = {
    wide: arrange("wide"),
    medium: arrange("medium"),
    narrow: arrange("narrow"),
  };
  const hidden = list(data.hidden);
  return {
    version: 1,
    revision:
      Number.isSafeInteger(data.revision) && (data.revision as number) > 0
        ? (data.revision as number)
        : 0,
    hidden: [...known.values()]
      .filter(({ id, hiddenByDefault }) =>
        stored.has(id) ? hidden.includes(id) : hiddenByDefault,
      )
      .map(({ id }) => id),
    arrangements,
  };
}

/** Moves a widget to the place of another one, on the given side of it. */
export function moveItem(
  items: readonly DashboardItem[],
  id: string,
  target: string,
  side: "before" | "after",
): DashboardItem[] {
  const moved = items.find((item) => item.id === id);
  const rest = items.filter((item) => item.id !== id);
  const at = rest.findIndex((item) => item.id === target);
  if (!moved || at < 0) return [...items];
  rest.splice(side === "after" ? at + 1 : at, 0, moved);
  return rest;
}
