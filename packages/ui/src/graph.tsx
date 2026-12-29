"use client";
import { useId, useMemo, useState } from "react";
import * as english from "./catalog.js";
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
  const marker = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [own, setOwn] = useState("");
  const [zoom, setZoom] = useState(2);
  const layout = useMemo(() => {
    const nodes = new Map(resources.map((r) => [r.id, r]));
    const usedBy = new Map<string, string[]>(resources.map((r) => [r.id, []]));
    for (const r of resources)
      for (const dep of r.dependsOn) usedBy.get(dep)?.push(r.id);
    const positions = new Map<string, { x: number; y: number }>();
    const columns: number[] = [];
    let rows = 0;
    for (const [id, level] of dependencyLevels(resources)) {
      const row = columns[level] ?? 0;
      columns[level] = row + 1;
      rows = Math.max(rows, row + 1);
      positions.set(id, { x: 16 + level * 225, y: 24 + row * 136 });
    }
    return {
      nodes,
      usedBy,
      positions,
      width: columns.length * 225,
      height: rows * 136 + 32,
    };
  }, [resources]);
  const key = proposed.join("\n");
  const affected = useMemo(() => {
    const ids = new Set<string>();
    for (const id of key ? key.split("\n") : [])
      for (const dependent of affectedResources(resources, id))
        ids.add(dependent);
    return ids;
  }, [resources, key]);
  const changed = new Set(proposed);
  const active = layout.nodes.get(selected ?? own) ?? resources[0];
  if (!active)
    return <div {...rootAttributes(host, "dependency-graph")}>{t("empty")}</div>;
  const label = (id: string) => layout.nodes.get(id)?.label ?? id;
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
  const scale = zooms[zoom];
  return (
    <div
      {...rootAttributes(
        host,
        "dependency-graph",
        "nf-box nf-stack nf-observe nf-graph",
      )}
    >
      <div className="nf-row" role="group" aria-label={t("zoom")}>
        <Button
          aria-label={t("zoomOut")}
          disabled={!zoom}
          onClick={() => setZoom(zoom - 1)}
        >
          −
        </Button>
        {/* The visible text is part of the name, so speech input can use it. */}
        <Button onClick={() => setZoom(2)}>
          {number(scale * 100)}%
          <span className="nf-visually-hidden">{t("resetZoom")}</span>
        </Button>
        <Button
          aria-label={t("zoomIn")}
          disabled={zoom === zooms.length - 1}
          onClick={() => setZoom(zoom + 1)}
        >
          +
        </Button>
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
            <svg width={layout.width} height={layout.height} aria-hidden="true">
              <defs>
                <marker
                  id={marker}
                  markerWidth="6"
                  markerHeight="6"
                  refX="5"
                  refY="3"
                  orient="auto"
                >
                  <path fill="currentColor" d="M0 0L6 3 0 6Z" />
                </marker>
              </defs>
              {resources.flatMap((r) =>
                r.dependsOn.map((dep) => {
                  const a = layout.positions.get(dep),
                    b = layout.positions.get(r.id)!;
                  if (!a) return null;
                  // Arrows run from a resource to the resources that depend on it.
                  const x = a.x + 171,
                    y = a.y + 49;
                  const d =
                    b.x > x
                      ? `M${x} ${y} C${x + 28} ${y} ${b.x - 28} ${b.y + 49} ${b.x - 3} ${b.y + 49}`
                      : `M${x} ${y} h15 V${a.y - 12} H${b.x + 86} V${b.y - 3}`;
                  return (
                    <path
                      key={dep + "\n" + r.id}
                      d={d}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={
                        r.id === active.id || dep === active.id ? 2 : 1
                      }
                      markerEnd={`url(#${marker})`}
                    />
                  );
                }),
              )}
            </svg>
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
                        count: layout.usedBy.get(r.id)!.length,
                      })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div aria-live="polite">
        <strong>{active.label}</strong>
        {active.description && ` · ${active.description}`}
        <br />
        {t("dependsOn", { resources: names(active.dependsOn) })} ·{" "}
        {t("usedBy", { resources: names(layout.usedBy.get(active.id)!) })}
        {!!proposed.length && (
          <>
            <br />
            {t("affectedDependents", { resources: names([...affected]) })}
          </>
        )}
      </div>
      <details>
        <summary>{t("textView", { count: resources.length })}</summary>
        <ul>
          {resources.map((r) => (
            <li key={r.id}>
              <Button
                aria-pressed={active.id === r.id}
                onClick={() => choose(r)}
              >
                {r.label}
              </Button>{" "}
              {t("relations", {
                dependencies: names(r.dependsOn),
                dependents: names(layout.usedBy.get(r.id)!),
              })}
              {state(r.id) && ` · ${stateName(r.id)}`}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
