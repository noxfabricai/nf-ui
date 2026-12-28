/** The sample data to show. "empty" and "error" make those states reachable. */
export const sources = ["synthetic", "empty", "error"] as const;
export type Source = (typeof sources)[number];

export const readSource = (search: string): Source => {
  const value = new URLSearchParams(search).get("source");
  return sources.find((source) => source === value) ?? "synthetic";
};

/** The latency of a real request, which ends early when it is canceled. */
export const wait = (signal?: AbortSignal, ms = 220) =>
  new Promise<void>((resolve, reject) => {
    const cancel = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal?.aborted) return cancel();
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      cancel();
    });
  });

/** A fixed-seed generator, so every run shows the same records. */
export function random(seed: number) {
  let state = seed;
  const next = () =>
    (state = (state * 16_807) % 2_147_483_647) / 2_147_483_647;
  return {
    next,
    pick: <T>(values: readonly T[]) => values[Math.floor(next() * values.length)],
  };
}
