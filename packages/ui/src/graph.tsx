"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as english from "./catalog.js";
import { Links, placeNodes } from "./graph-marks.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button } from "./primitives.js";
import {
  affectedResources,
  dependencyLevels,
  type ResourceNode,
} from "./lifecycle-models.js";
import { rootAttributes, type RootProps } from "./root.js";

export type DependencyGraphProps = RootProps & {
  resources: ResourceNode[];
  selected?: string;
  onSelect?: (resource: ResourceNode) => void;
  /** IDs of resources with a proposed change. Their transitive dependents are marked affected. */
  proposed?: string[];
  messages?: MessageOverrides<"DependencyGraph">;
};
const zooms = [0.5, 0.75, 1, 1.25, 1.5];
/** Levels run down when they would get smaller than this side by side. */
const readable = 0.75;

export function DependencyGraph({
  resources,
  selected,
  onSelect,
  proposed = [],
  messages,
  ...host
}: DependencyGraphProps) {
  const { t, number } = useCopy(
    "DependencyGraph",
    english.DependencyGraph,
    messages,
  );
  const root = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState("");
  // Null fits the graph to the panel.
  const [zoom, setZoom] = useState<number | null>(null);
  const [room, setRoom] = useState(0);
  const isEmpty = !resources.length;
  useEffect(() => {
    if (!root.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      // A hidden graph has no width.
      if (contentRect.width) setRoom(contentRect.width);
    });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [isEmpty]);
  const { nodes, usedBy, links, across, down } = useMemo(() => {
    const nodes = new Map(resources.map((r) => [r.id, r]));
    const usedBy = new Map<string, string[]>(resources.map((r) => [r.id, []]));
    const levels = dependencyLevels(resources);
    const across = placeNodes(levels);
    // Lines run from a resource to the resources that depend on it.
    const links = resources.flatMap((r) =>
      r.dependsOn
        .filter((dep) => nodes.has(dep))
        .map((dep) => {
          usedBy.get(dep)!.push(r.id);
          return {
            from: dep,
            to: r.id,
            cycle:
              levels.get(r.id)! <= levels.get(dep)! &&
              (dep === r.id ||
                affectedResources(resources, r.id).includes(dep)),
          };
        }),
    );
    return { nodes, usedBy, links, across, down: placeNodes(levels, true) };
  }, [resources]);
  const layout =
    room && room / across.width < readable && down.width < across.width
      ? down
      : across;
  const key = proposed.join("\n");
  const affected = useMemo(() => {
    const ids = new Set<string>();
    for (const id of key ? key.split("\n") : [])
      for (const dependent of affectedResources(resources, id))
        ids.add(dependent);
    return ids;
  }, [resources, key]);
  const changed = new Set(proposed);
  const active = nodes.get(selected ?? own) ?? resources[0];
  if (!active)
    return (
      <div {...rootAttributes(host, "dependency-graph")}>{t("empty")}</div>
    );
  const label = (id: string) => nodes.get(id)?.label ?? id;
  const names = (ids: string[]) => ids.map(label).join(", ") || t("nothing");
  const state = (id: string) =>
    changed.has(id) ? "changing" : affected.has(id) ? "affected" : undefined;
  const stateName = (id: string) => {
    const current = state(id);
    return current && t(current);
  };
  function choose(resource: ResourceNode) {
    setOwn(resource.id);
    onSelect?.(resource);
  }
  // Rounded down, so that the fitted graph never needs a scrollbar.
  const fitted = room
    ? Math.max(
        zooms[0],
        Math.min(1, Math.floor((room / layout.width) * 100) / 100),
      )
    : 1;
  const scale = zoom ?? fitted;
  const smaller = zooms.filter((z) => z < scale).pop();
  const larger = zooms.find((z) => z > scale);
  return (
    <div
      {...rootAttributes(
        host,
        "dependency-graph",
        "nf-box nf-stack nf-observe nf-graph",
      )}
      ref={root}
    >
      <div className="nf-graph-tools">
        {proposed.length > 0 && (
          <>
            <span className="nf-key">
              <i data-change="changing" />
              {t("changing")}
            </span>
            <span className="nf-key">
              <i data-change="affected" />
              {t("affected")}
            </span>
          </>
        )}
        {links.some((link) => link.cycle) && (
          <span className="nf-key">
            <svg aria-hidden="true" className="nf-line-key" viewBox="0 0 26 12">
              <path d="M0 6h26" stroke="currentColor" strokeDasharray="5 4" />
            </svg>
            {t("cycle")}
          </span>
        )}
        <div className="nf-row" role="group" aria-label={t("zoom")}>
          <Button
            size="small"
            aria-label={t("zoomOut")}
            disabled={smaller === undefined}
            onClick={() => setZoom(smaller!)}
          >
            −
          </Button>
          {/* The visible text is part of the name, so speech input can use it. */}
          <Button size="small" onClick={() => setZoom(null)}>
            {number(Math.round(scale * 100))}%
            <span className="nf-visually-hidden">{t("resetZoom")}</span>
          </Button>
          <Button
            size="small"
            aria-label={t("zoomIn")}
            disabled={larger === undefined}
            onClick={() => setZoom(larger!)}
          >
            +
          </Button>
        </div>
      </div>
      <div
        className="nf-overflow"
        tabIndex={0}
        role="region"
        aria-label={t("graph")}
      >
        <div
          style={{
            width: layout.width * scale,
            height: layout.height * scale,
          }}
        >
          <div
            className="nf-map"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${scale})`,
              transformOrigin: "0 0",
            }}
          >
            <Links links={links} layout={layout} active={active.id} />
            {resources.map((r) => {
              const at = layout.positions.get(r.id)!;
              return (
                <button
                  type="button"
                  key={r.id}
                  style={{ left: at.x, top: at.y }}
                  aria-pressed={active.id === r.id}
                  data-change={state(r.id)}
                  onClick={() => choose(r)}
                >
                  <strong>{r.label}</strong>
                  <span>
                    {t("dependsOnCount", { count: r.dependsOn.length })}
                  </span>
                  <span>
                    {stateName(r.id) ??
                      t("usedByCount", {
                        count: usedBy.get(r.id)!.length,
                      })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="nf-graph-detail" aria-live="polite">
        <div>
          <strong>{active.label}</strong>
          {active.description && ` · ${active.description}`}
        </div>
        <div className="nf-supporting">
          {t("dependsOn", { resources: names(active.dependsOn) })} ·{" "}
          {t("usedBy", { resources: names(usedBy.get(active.id)!) })}
        </div>
        {!!proposed.length && (
          <div className="nf-supporting">
            {t("affectedDependents", { resources: names([...affected]) })}
          </div>
        )}
      </div>
      <details className="nf-disclosure">
        <summary>{t("textView", { count: resources.length })}</summary>
        <ul className="nf-relations">
          {resources.map((r) => (
            <li key={r.id}>
              <Button
                size="small"
                aria-pressed={active.id === r.id}
                onClick={() => choose(r)}
              >
                {r.label}
              </Button>{" "}
              {t("relations", {
                dependencies: names(r.dependsOn),
                dependents: names(usedBy.get(r.id)!),
              })}
              {state(r.id) && ` · ${stateName(r.id)}`}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
