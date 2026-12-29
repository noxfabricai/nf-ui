import { useId } from "react";

type Link = {
  from: string;
  to: string;
  /** Drawn with a dashed line. */
  cycle?: boolean;
};
type Point = { x: number; y: number };
const node = { width: 171, height: 98 };
const pitch = { x: 225, y: 136 };
const margin = { x: 16, y: 24 };

/** Positions by level. Levels run to the right, or down when vertical. */
export function placeNodes(
  levels: ReadonlyMap<string, number>,
  vertical = false,
) {
  const positions = new Map<string, Point>();
  const sizes: number[] = [];
  let depth = 0,
    breadth = 0;
  for (const [id, level] of levels) {
    const place = sizes[level] ?? 0;
    sizes[level] = place + 1;
    depth = Math.max(depth, level + 1);
    breadth = Math.max(breadth, place + 1);
    positions.set(id, {
      x: margin.x + (vertical ? place : level) * pitch.x,
      y: margin.y + (vertical ? level : place) * pitch.y,
    });
  }
  return {
    positions,
    vertical,
    width: (vertical ? breadth : depth) * pitch.x,
    height: (vertical ? depth : breadth) * pitch.y + 32,
  };
}
type GraphLayout = ReturnType<typeof placeNodes>;

const pointsBack = (a: Point, b: Point, vertical: boolean) =>
  vertical ? b.y <= a.y : b.x <= a.x;

/** Lanes keep the lines that end at the same node apart. */
function path(a: Point, b: Point, vertical: boolean, lane: number) {
  if (pointsBack(a, b, vertical)) {
    // Runs between the columns and above the target, so it crosses no node.
    const gutter = a.x + node.width + 12 + lane * 6;
    const above = b.y - 10 - lane * 5;
    const end = b.x + 110 - lane * 14;
    return `M${a.x + node.width} ${a.y + node.height / 2}H${gutter}V${above}H${end}V${b.y - 3}`;
  }
  if (vertical) {
    const x = a.x + node.width / 2,
      y = a.y + node.height,
      endX = b.x + node.width / 2;
    return `M${x} ${y}C${x} ${y + 24} ${endX} ${b.y - 24} ${endX} ${b.y - 3}`;
  }
  const x = a.x + node.width,
    y = a.y + node.height / 2,
    endY = b.y + node.height / 2;
  return `M${x} ${y}C${x + 28} ${y} ${b.x - 28} ${endY} ${b.x - 3} ${endY}`;
}

export function Links({
  links,
  layout: { positions, width, height, vertical },
  active,
}: {
  links: Link[];
  layout: GraphLayout;
  /** Lines of this node are thicker. */
  active: string;
}) {
  const marker = useId().replace(/[^a-zA-Z0-9]/g, "");
  const used = new Map<string, number>();
  return (
    <svg width={width} height={height} aria-hidden="true">
      <defs>
        <marker
          id={marker}
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          refX="6"
          refY="4"
          orient="auto"
        >
          <path fill="currentColor" d="M0 0L8 4 0 8Z" />
        </marker>
      </defs>
      {links.map(({ from, to, cycle }, i) => {
        const a = positions.get(from)!,
          b = positions.get(to)!;
        let lane = 0;
        if (pointsBack(a, b, vertical)) {
          lane = used.get(to) ?? 0;
          used.set(to, (lane + 1) % 3);
        }
        return (
          <path
            key={i}
            d={path(a, b, vertical, lane)}
            fill="none"
            stroke="currentColor"
            strokeWidth={from === active || to === active ? 2 : 1}
            strokeLinejoin="round"
            strokeDasharray={cycle ? "5 4" : undefined}
            markerEnd={`url(#${marker})`}
          />
        );
      })}
    </svg>
  );
}
