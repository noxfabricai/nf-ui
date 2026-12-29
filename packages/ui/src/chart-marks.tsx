import type { ComponentProps } from "react";

export type ChartMode = "bar" | "line" | "area";
/** One line, or one set of bars. Prior series come from the comparison period. */
export type Mark = {
  color: string;
  /** Pattern, dash and marker, so that color is never the only difference. */
  variant: number;
  prior: boolean;
  values: (number | null)[];
};

const colors = 6;
export const variants = 6;
/** Slots after the sixth repeat the colors with another pattern. */
export const slotStyle = (slot: number) => ({
  color: "var(--nf-chart-" + ((slot % colors) + 1) + ")",
  variant: (slot + Math.floor(slot / colors)) % variants,
});

/** Cut out of the bar color, so the first series stays solid. */
const patterns: (ComponentProps<"path"> | null)[] = [
  null,
  { d: "M-1 1l2-2M0 6l6-6M5 7l2-2" },
  { d: "M1.5 1.5h.01M4.5 4.5h.01", strokeWidth: "2.4", strokeLinecap: "round" },
  { d: "M-1 5l2 2M0 0l6 6M5-1l2 2" },
  { d: "M0 3h6" },
  { d: "M0 3h6M3 0v6" },
];
const dashes = [undefined, "7 4", "2 3", "11 3 2 3", "4 3", "11 3 2 3 2 3"];
/** The comparison period has thin dots, next to the marker of its series. */
const strokeOf = ({ prior, variant }: Mark) =>
  prior
    ? {
        strokeWidth: 1.5,
        strokeDasharray: "0 4",
        strokeLinecap: "round" as const,
      }
    : { strokeWidth: 2, strokeDasharray: dashes[variant] };
const markers = [
  "M-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0Z",
  "M-3-3h6v6h-6Z",
  "M0-4.2 4 3h-8Z",
  "M0-4.4 4.4 0 0 4.4-4.4 0Z",
  "M0 4.2 4-3h-8Z",
  "M-1.4-4.2h2.8v2.8h2.8v2.8h-2.8v2.8h-2.8v-2.8h-2.8v-2.8h2.8Z",
];

export const Patterns = ({ id }: { id: string }) => (
  <defs>
    {patterns.map(
      (shape, i) =>
        shape && (
          <pattern
            key={i}
            id={id + i}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <g fill="none" stroke="var(--nf-surface)" strokeWidth="1.5">
              <path {...shape} />
            </g>
          </pattern>
        ),
    )}
  </defs>
);

const percent = (share: number) => share * 100 + "%";

function Bar({
  id,
  mark: { color, variant, prior },
  ...box
}: {
  id: string;
  mark: Mark;
  x: string;
  y: number;
  width: string;
  height: number;
}) {
  return (
    <>
      <rect {...box} fill={color} opacity={prior ? 0.15 : 1} />
      {variant > 0 && !prior && (
        <rect {...box} fill={`url(#${id}${variant})`} />
      )}
      {prior && <rect {...box} fill="none" stroke={color} />}
    </>
  );
}
type PlotProps = {
  id: string;
  marks: Mark[];
  count: number;
  y: (value: number) => number;
};
export function Bars({
  id,
  marks,
  count,
  y,
  stacked,
}: PlotProps & { stacked: boolean }) {
  // Stacks keep the comparison period in a column of its own. Other bars have
  // it behind them, wider than the bar of the current period.
  const current = marks.filter((mark) => !mark.prior),
    prior = marks.filter((mark) => mark.prior);
  const columns = stacked
    ? [current, prior].filter((column) => column.length)
    : current.map((mark, i) => (prior[i] ? [prior[i], mark] : [mark]));
  const width = 1 / count / (columns.length + 0.25);
  return columns.map((column, j) =>
    Array.from({ length: count }, (_, i) => {
      let above = 0,
        below = 0;
      return column.map((mark, k) => {
        const value = mark.values[i];
        if (value === null) return null;
        const from = !stacked ? 0 : value < 0 ? below : above;
        if (value < 0) below += value;
        else above += value;
        const top = Math.min(y(from), y(from + value));
        const size = Math.abs(y(from) - y(from + value));
        // A stacked zero adds nothing, but a single zero keeps its mark.
        if (stacked && size < 0.5) return null;
        const inset = !stacked && prior.length && !mark.prior ? 0.22 : 0;
        return (
          <Bar
            key={j + "-" + i + "-" + k}
            id={id}
            mark={mark}
            x={percent(i / count + width * (j + 0.16 + inset))}
            y={top}
            width={percent(width * (0.92 - 2 * inset))}
            height={Math.max(stacked ? 1 : 2, size - (stacked ? 1 : 0))}
          />
        );
      });
    }),
  );
}

/** Runs of neighboring values. A missing value ends a run. */
function runs(values: (number | null)[]) {
  const found: { i: number; value: number }[][] = [];
  values.forEach((value, i) => {
    if (value === null) return;
    if (i && values[i - 1] !== null) found[found.length - 1].push({ i, value });
    else found.push([{ i, value }]);
  });
  return found;
}
export function Lines({
  marks,
  count,
  y,
  height,
  filled,
  marked,
  selected,
}: PlotProps & {
  height: number;
  filled: boolean;
  /** Draws a marker on regular values, and not only on single ones. */
  marked: boolean;
  selected: number;
}) {
  const x = (i: number) => (i + 0.5) / count;
  const step = Math.max(1, Math.ceil(count / 12));
  return (
    <>
      <svg
        viewBox={"0 0 100 " + height}
        preserveAspectRatio="none"
        width="100%"
        height="100%"
      >
        {marks.map((mark, j) =>
          runs(mark.values).map((run) => {
            const line = run
              .map((p) => x(p.i) * 100 + " " + y(p.value))
              .join("L");
            return (
              <g key={j + "-" + run[0].i}>
                {filled && !mark.prior && (
                  <path
                    d={`M${x(run[0].i) * 100} ${y(0)}L${line}L${x(run[run.length - 1].i) * 100} ${y(0)}Z`}
                    fill={mark.color}
                    opacity="0.18"
                  />
                )}
                <path
                  d={"M" + line}
                  fill="none"
                  stroke={mark.color}
                  {...strokeOf(mark)}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            );
          }),
        )}
      </svg>
      {marks.map((mark, j) =>
        mark.values.map((value, i) => {
          const single =
            (mark.values[i - 1] ?? null) === null &&
            (mark.values[i + 1] ?? null) === null;
          return (
            value !== null &&
            (single || i === selected || (marked && (i + j) % step === 0)) && (
              <svg
                key={j + "-" + i}
                x={percent(x(i))}
                y={y(value)}
                className="nf-marker"
              >
                <Marker mark={mark} />
              </svg>
            )
          );
        }),
      )}
    </>
  );
}
const Marker = ({ mark: { color, variant, prior } }: { mark: Mark }) => (
  <path
    d={markers[variant]}
    fill={prior ? "var(--nf-surface)" : color}
    stroke={prior ? color : "var(--nf-surface)"}
  />
);

/** Legend sample with the same pattern, dash and marker as the plot. */
export function Swatch({
  id,
  mark,
  mode,
}: {
  id: string;
  mark: Mark;
  mode: ChartMode;
}) {
  if (mode === "bar")
    return (
      <i
        style={{
          background: mark.prior
            ? `color-mix(in srgb, ${mark.color} 15%, transparent)`
            : mark.color,
          outline: mark.prior ? "1px solid " + mark.color : undefined,
        }}
      >
        {mark.variant > 0 && !mark.prior && (
          <svg aria-hidden="true">
            <rect
              width="100%"
              height="100%"
              fill={`url(#${id}${mark.variant})`}
            />
          </svg>
        )}
      </i>
    );
  return (
    <svg aria-hidden="true" className="nf-line-key" viewBox="-13 -6 26 12">
      <path d="M-13 0h26" stroke={mark.color} {...strokeOf(mark)} />
      <Marker mark={mark} />
    </svg>
  );
}
