import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

/** Up to this many rows are all on the page, as they cost little. */
const SHORT = 500;
/** Rows ready above and below the visible area. */
const MARGIN = 20;
/** Rows ready around the focus, so that Tab always finds the next one. */
const NEAR = 3;

/** Rows from `from` up to and not including `to`. A gap stands for its rows. */
export type RowSpan = { from: number; to: number; gap?: number };
type Row = { id: string };

/** The position of the row at a distance from the top. */
function rowAt(offsets: Float64Array, distance: number) {
  let low = 0,
    high = offsets.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (offsets[middle] <= distance) low = middle;
    else high = middle - 1;
  }
  return low;
}
const isRow = (node: Element): node is HTMLElement =>
  (node as HTMLElement).dataset.row !== undefined;
function rowOf(list: HTMLElement, target: EventTarget | null) {
  let node = target as HTMLElement | null;
  while (node && node.parentElement !== list) node = node.parentElement;
  return node && isRow(node) ? node : null;
}

/**
 * Keeps the rows of a long list on the page only where they are needed: in and
 * near the visible area, around the focus, in the selected text, and at both
 * ends. Rows can have any height. The host renders the spans in order as
 * children of the list and marks each row with its position in `data-row`.
 */
export function useRowWindow({
  list,
  rows,
  keep,
  live,
  stopped,
  hold,
}: {
  list: RefObject<HTMLElement | null>;
  rows: readonly Row[];
  /** The id of an open row. It keeps its state while it is out of view. */
  keep: string;
  /** Stays at the last row. */
  live: boolean;
  /** Set as soon as following stops, which is before `live` changes. */
  stopped: RefObject<boolean>;
  hold: () => void;
}) {
  const windowed = rows.length > SHORT;
  const [view, setView] = useState({ top: 0, height: 320, version: 0 }),
    [focused, setFocused] = useState(""),
    [selected, setSelected] = useState<[string, string] | null>(null);
  const [heights] = useState(() => new Map<string, number>());
  const estimate = useRef(24),
    width = useRef(0),
    opened = useRef(keep),
    target = useRef(""),
    /** The first visible row and its place, to keep it there. */
    anchor = useRef<{ id: string; y: number; top: number } | null>(null),
    latest = useRef({ rows, windowed, live, hold });

  const offsets = useMemo(() => {
    if (!windowed) return null;
    const sums = new Float64Array(rows.length + 1);
    for (let i = 0; i < rows.length; i++)
      sums[i + 1] = sums[i] + (heights.get(rows[i].id) ?? estimate.current);
    return sums;
  }, [rows, windowed, heights, view.version]);

  function find(id: string) {
    return id ? rows.findIndex((row) => row.id === id) : -1;
  }
  function spans(): RowSpan[] {
    const count = rows.length;
    if (!offsets) return [{ from: 0, to: count }];
    // New heights or fewer rows move the row that people read, so follow it.
    const read = live ? -1 : find(anchor.current?.id ?? "");
    const top = live
      ? offsets[count] - view.height
      : read < 0
        ? view.top
        : offsets[read] - anchor.current!.y;
    const wanted = [
      [0, 1],
      [
        rowAt(offsets, top) - MARGIN,
        rowAt(offsets, top + view.height) + MARGIN + 1,
      ],
      [count - 1, count],
    ];
    const focus = find(focused),
      open = find(keep);
    if (focus >= 0) wanted.push([focus - NEAR, focus + NEAR + 1]);
    if (open >= 0) wanted.push([open, open + 1]);
    if (selected) {
      const last = find(selected[1]);
      // The first selected row can be gone while the last one is still here.
      if (last >= 0) wanted.push([Math.max(0, find(selected[0])), last + 1]);
    }
    wanted.sort((a, b) => a[0] - b[0]);
    const result: RowSpan[] = [{ from: 0, to: 1 }];
    for (const [start, end] of wanted) {
      const from = Math.max(0, start),
        to = Math.min(count, end),
        last = result[result.length - 1];
      if (from <= last.to + NEAR) last.to = Math.max(last.to, to);
      else
        result.push(
          { from: last.to, to: from, gap: offsets[from] - offsets[last.to] },
          { from, to },
        );
    }
    return result;
  }

  function remember(el: HTMLElement) {
    const top = el.getBoundingClientRect().top + el.clientTop;
    anchor.current = null;
    for (const node of el.children) {
      if (!isRow(node)) continue;
      const box = node.getBoundingClientRect();
      if (box.bottom <= top) continue;
      const row = latest.current.rows[Number(node.dataset.row)];
      if (row && box.top < top + el.clientHeight)
        anchor.current = { id: row.id, y: box.top - top, top: el.scrollTop };
      return;
    }
  }
  function readSelection(el: HTMLElement) {
    const selection = el.ownerDocument.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    let next: [string, string] | null = null;
    if (range?.intersectsNode(el)) {
      // Both ends of the list are on the page, so a selection that starts
      // before the list or ends after it finds them.
      const inside = (node: Element | null) =>
        !!node && isRow(node) && range.intersectsNode(node);
      let first = el.firstElementChild,
        last = el.lastElementChild;
      while (first && !inside(first)) first = first.nextElementSibling;
      while (last && !inside(last)) last = last.previousElementSibling;
      const id = (node: Element) =>
        latest.current.rows[Number((node as HTMLElement).dataset.row)]?.id;
      if (first && last) next = [id(first), id(last)];
    }
    setSelected((old) =>
      old?.[0] === next?.[0] && old?.[1] === next?.[1] ? old : next,
    );
  }

  // After every change and before it is painted: keeps the reading position,
  // then learns the real heights. New heights repeat this once.
  useLayoutEffect(() => {
    latest.current = { rows, windowed, live, hold };
    const el = list.current;
    if (!el || !windowed) {
      anchor.current = null;
      return;
    }
    const following = live && !stopped.current;
    const kept = anchor.current;
    if (following) el.scrollTop = el.scrollHeight;
    else if (kept) {
      const end = el.scrollHeight - el.clientHeight;
      // Another place means that people scrolled and the event is on its way,
      // unless the list got too short for the old place.
      if (
        el.scrollTop === kept.top ||
        (el.scrollTop < kept.top && end - el.scrollTop < 1)
      ) {
        const node = el.querySelector(
          `:scope > [data-row="${find(kept.id)}"]`,
        );
        if (node) {
          const y =
            node.getBoundingClientRect().top -
            el.getBoundingClientRect().top -
            el.clientTop;
          if (Math.abs(y - kept.y) > 0.5) el.scrollTop += y - kept.y;
        }
      }
    }
    let changed = false;
    if (opened.current !== keep) {
      // It closed, maybe out of view, and its height was that of an open row.
      changed = heights.delete(opened.current);
      opened.current = keep;
    }
    if (heights.size > 20000) heights.clear();
    const fresh = !heights.size;
    let sum = 0,
      counted = 0;
    for (const node of el.children) {
      const row = isRow(node) && rows[Number(node.dataset.row)];
      if (!row) continue;
      const height = (node as HTMLElement).getBoundingClientRect().height;
      if (Math.abs((heights.get(row.id) ?? -1) - height) > 0.1) {
        heights.set(row.id, height);
        changed = true;
      }
      if (row.id === keep) continue;
      sum += height;
      counted++;
    }
    if (fresh && sum) estimate.current = sum / counted;
    if (target.current) {
      el.querySelector<HTMLElement>(
        `:scope > [data-row="${find(target.current)}"] button`,
      )?.focus();
      target.current = "";
    }
    if (selected) readSelection(el);
    remember(el);
    const top = el.scrollTop,
      height = el.clientHeight;
    if (changed || top !== view.top || height !== view.height)
      setView({ top, height, version: view.version + (changed ? 1 : 0) });
  });

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    function onScroll() {
      if (!latest.current.windowed) return;
      remember(el!);
      const top = el!.scrollTop;
      setView((old) => (old.top === top ? old : { ...old, top }));
    }
    function onFocus(e: FocusEvent) {
      const node = rowOf(el!, e.target);
      if (!node) return;
      const { rows, windowed, live, hold } = latest.current;
      setFocused(rows[Number(node.dataset.row)]?.id ?? "");
      if (!windowed || !live || stopped.current) return;
      const list = el!.getBoundingClientRect(),
        row = node.getBoundingClientRect();
      // The browser scrolls to the row, so following would work against it.
      if (
        row.top < list.top ||
        row.bottom > list.bottom ||
        el!.scrollHeight - el!.clientHeight - el!.scrollTop >= 8
      )
        hold();
    }
    const onSelect = () => readSelection(el);
    const page = el.ownerDocument;
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("focusin", onFocus);
    page.addEventListener("selectionchange", onSelect);
    let resize: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resize = new ResizeObserver(() => {
        const wrapped = width.current !== el.clientWidth;
        width.current = el.clientWidth;
        if (!latest.current.windowed) return heights.clear();
        // Text wraps in other places, so the old heights say nothing.
        if (wrapped) heights.clear();
        setView((old) =>
          wrapped || old.height !== el.clientHeight
            ? {
                ...old,
                height: el.clientHeight,
                version: old.version + (wrapped ? 1 : 0),
              }
            : old,
        );
      });
      resize.observe(el);
    }
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("focusin", onFocus);
      page.removeEventListener("selectionchange", onSelect);
      resize?.disconnect();
    };
  }, [list, stopped, heights]);

  return {
    windowed,
    spans: spans(),
    /** Shows a row that is not on the page and moves the focus to it. */
    goTo(position: number) {
      const id = rows[position].id;
      if (!stopped.current) hold();
      target.current = id;
      setFocused(id);
    },
  };
}
