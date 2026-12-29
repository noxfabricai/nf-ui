"use client";

import { useEffect, useRef } from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { rootAttributes, type RootProps } from "./root.js";

export type PageOutlineItem = { id: string; label: string; depth: number };
export type PageOutlineProps = RootProps & {
  items: PageOutlineItem[];
  label?: string;
  headerOffset?: number;
  messages?: MessageOverrides<"PageOutline">;
};

/** Lets a long name wrap between its words, such as Service|Announcements. */
const wrapped = (label: string) =>
  label
    .split(/(?<=[\p{Ll}\d])(?=\p{Lu})|(?<=[./_:])(?=[^\s./_:])/u)
    .flatMap((part, i) => (i ? [<wbr key={i} />, part] : part));

export function PageOutline({
  items,
  label: givenLabel,
  headerOffset = 72,
  messages,
  ...host
}: PageOutlineProps) {
  const { t } = useCopy("PageOutline", english.PageOutline, messages);
  const label = givenLabel ?? t("label");
  const nav = useRef<HTMLElement>(null);
  const guide = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);
  const highlight = useRef<SVGPathElement>(null);
  const depth = (value: number) =>
    Math.max(0, Math.min(4, Math.floor(value) || 0));
  useEffect(() => {
    const root = nav.current!,
      svg = guide.current!,
      line = path.current!,
      activeLine = highlight.current!;
    const anchors = Array.from(
      root.querySelectorAll<HTMLAnchorElement>("a[data-outline]"),
    );
    if (!anchors.length) return;
    const list = root.querySelector("ol")!;
    const sections = items.map((item) => document.getElementById(item.id));
    const visible = new Set<number>();
    const indices = new Map<Element, number>(
      sections.flatMap((section, i) =>
        section ? [[section, i] as const] : [],
      ),
    );
    let geometry: { top: number; bottom: number; x: number }[] = [];
    let lastPrimary = -1;
    function hashIndex() {
      try {
        return items.findIndex(
          (item) => item.id === decodeURIComponent(location.hash.slice(1)),
        );
      } catch {
        return -1;
      }
    }
    let preferred = hashIndex();
    function paint() {
      const active = [...visible].sort((a, b) => a - b);
      const primary =
        visible.has(preferred) || (!active.length && preferred >= 0)
          ? preferred
          : (active[0] ?? -1);
      const first = active[0] ?? primary,
        last = active[active.length - 1] ?? primary;
      anchors.forEach((anchor, i) => {
        anchor.toggleAttribute("data-visible", visible.has(i) || primary === i);
        if (i === primary) anchor.setAttribute("aria-current", "location");
        else anchor.removeAttribute("aria-current");
      });
      const height = geometry[geometry.length - 1]?.bottom ?? 0;
      if (first >= 0 && geometry[first] && geometry[last]) {
        activeLine.style.setProperty(
          "--nf-outline-start",
          geometry[first].top + "px",
        );
        activeLine.style.setProperty(
          "--nf-outline-end",
          Math.max(0, height - geometry[last].bottom) + "px",
        );
        activeLine.style.opacity = "1";
      } else activeLine.style.opacity = "0";
      if (primary >= 0 && primary !== lastPrimary && root.clientHeight) {
        const link = anchors[primary];
        const top = link.offsetTop,
          bottom = top + link.offsetHeight;
        if (top < root.scrollTop) root.scrollTop = top;
        else if (bottom > root.scrollTop + root.clientHeight)
          root.scrollTop = bottom - root.clientHeight;
      }
      lastPrimary = primary;
    }
    function measure() {
      // New items replace the links before this observer is disconnected.
      if (anchors.some((anchor) => !anchor.isConnected)) return;
      const box = list.getBoundingClientRect();
      geometry = anchors.map((anchor, i) => {
        const row = anchor.getBoundingClientRect();
        return {
          top: row.top - box.top,
          bottom: row.bottom - box.top,
          // Half a pixel keeps the vertical lines sharp.
          x: 2.5 + depth(items[i].depth) * 9,
        };
      });
      let d = "";
      geometry.forEach((segment, i) => {
        const previous = geometry[i - 1];
        if (!previous) d = "M" + segment.x + " " + segment.top;
        else if (previous.x !== segment.x) {
          const start = segment.top,
            end = Math.min(segment.top + 10, segment.bottom);
          const middle = (start + end) / 2;
          d +=
            " C" +
            previous.x +
            " " +
            middle +
            " " +
            segment.x +
            " " +
            middle +
            " " +
            segment.x +
            " " +
            end;
        }
        d += " L" + segment.x + " " + segment.bottom;
      });
      const height = geometry[geometry.length - 1]?.bottom ?? 0;
      svg.setAttribute("height", String(height));
      line.setAttribute("d", d);
      activeLine.setAttribute("d", d);
      paint();
    }
    function restore() {
      preferred = hashIndex();
      paint();
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const i = indices.get(entry.target);
          if (i === undefined) continue;
          if (entry.isIntersecting && entry.intersectionRect.height > 0)
            visible.add(i);
          else visible.delete(i);
        }
        paint();
      },
      { rootMargin: "-" + headerOffset + "px 0px 0px 0px" },
    );
    for (const section of indices.keys()) observer.observe(section);
    const resize = new ResizeObserver(measure);
    resize.observe(list);
    anchors.forEach((anchor) => resize.observe(anchor));
    window.addEventListener("hashchange", restore);
    measure();
    return () => {
      resize.disconnect();
      observer.disconnect();
      window.removeEventListener("hashchange", restore);
    };
  }, [items, headerOffset]);
  return (
    <nav
      ref={nav}
      aria-label={label}
      {...rootAttributes(host, "page-outline", "nf-page-outline")}
      style={{
        top: headerOffset,
        maxHeight: "calc(100dvh - " + headerOffset + "px - 16px)",
        ...host.style,
      }}
    >
      <strong>{label}</strong>
      <div className="nf-outline-list">
        <svg
          width="40"
          height="0"
          ref={guide}
          aria-hidden="true"
          className="nf-outline-guide"
        >
          <path
            ref={path}
            fill="none"
            stroke="var(--nf-edge)"
            strokeLinecap="round"
          />
          <path
            ref={highlight}
            fill="none"
            stroke="var(--nf-accent-ink)"
            strokeLinecap="round"
            className="nf-outline-active"
          />
        </svg>
        <ol>
          {items.map((item) => (
            <li key={item.id}>
              <a
                data-outline
                href={"#" + encodeURIComponent(item.id)}
                style={{ paddingInlineStart: 14 + depth(item.depth) * 9 }}
              >
                {wrapped(item.label)}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
