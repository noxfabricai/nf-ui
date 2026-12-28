"use client";
import { useCallback, useRef } from "react";
import type { ProvisioningAdapter } from "./adapter";
import { formatNumber } from "./shell/format";
import { LoadError, useLoad } from "./shell/load";
import type { CostEstimate } from "./types";
import styles from "./Provisioning.module.css";

/** The price of the reviewed values. It loads again when they change. */
export function Estimate({
  values,
  adapter,
  onLoad,
}: {
  /** JSON, so that the same values do not load twice. */
  values: string;
  adapter: ProvisioningAdapter;
  onLoad: (estimate: CostEstimate) => void;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const report = useRef(onLoad);
  const loaded = useLoad(
    useCallback(
      async (signal) => {
        const estimate = await adapter.estimateCost(JSON.parse(values), {
          signal,
        });
        if (!signal.aborted) report.current(estimate);
        return estimate;
      },
      [adapter, values],
    ),
  );
  const { data, error } = loaded;
  if (error !== undefined)
    return (
      <LoadError
        title="Could not load the estimate"
        loaded={loaded}
        focusRef={root}
      />
    );
  const money = (value: number) =>
    formatNumber(value, { style: "currency", currency: data?.currency });
  return (
    <span ref={root} tabIndex={-1} role="status">
      {!data ? (
        "Calculating…"
      ) : (
        <>
          {money(data.monthly)} per month
          {data.items.map((item) => (
            <span key={item.label} className={styles.item}>
              {item.label}: {money(item.monthly)}
            </span>
          ))}
        </>
      )}
    </span>
  );
}
