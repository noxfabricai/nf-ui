"use client";

import { useEffect, useState } from "react";
import * as english from "./catalog.js";
import { Field, Select } from "./forms.js";
import { formatDate } from "./format-message.js";
import { DescriptionList, Notice, Panel } from "./layout.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Metric } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { DataTable, type Column } from "./table.js";
import { formatValue } from "./value-format.js";

export type PricingConfiguration = {
  id: string;
  label: string;
  assumptions?: readonly { label: string; value: string }[];
};
export type PricingRate = {
  id: string;
  label: string;
  unit: string;
  amount: number;
};
export type PricingQuote =
  | { status: "unsupported"; reason?: string }
  | {
      status: "estimated";
      currency: string;
      recurring: number;
      oneTime: number;
      /** Human-readable billing interval, supplied by the host. */
      interval: string;
      /** UTC timestamp in epoch milliseconds. */
      pricedAt: number;
      /** UTC timestamp after which the source price expires. */
      validUntil?: number;
      rates: readonly PricingRate[];
    };

export type PricingCalculatorProps = RootProps & {
  configurations: readonly PricingConfiguration[];
  /** The host validates configuration IDs and owns the price source. */
  onQuote: (id: string, signal: AbortSignal) => Promise<PricingQuote>;
  defaultConfiguration?: string;
  messages?: MessageOverrides<"PricingCalculator">;
};

type QuoteState =
  | { request: string; quote: PricingQuote }
  | { request: string; failed: true };

export function PricingCalculator({
  configurations,
  onQuote,
  defaultConfiguration,
  messages,
  ...host
}: PricingCalculatorProps) {
  const { t, locale } = useCopy("PricingCalculator", english.PricingCalculator, messages);
  const { timeZone } = useLocale();
  const [selected, setSelected] = useState(defaultConfiguration);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<QuoteState>();
  const config = configurations.find(({ id }) => id === selected) ?? configurations[0];
  const id = config?.id;
  const request = JSON.stringify([id, attempt]);

  useEffect(() => {
    if (id === undefined) return;
    const controller = new AbortController();
    async function load(configId: string) {
      try {
        const quote = await onQuote(configId, controller.signal);
        if (!controller.signal.aborted) setResult({ request, quote });
      } catch {
        if (!controller.signal.aborted) setResult({ request, failed: true });
      }
    }
    void load(id);
    return () => controller.abort();
  }, [id, request, onQuote]);

  const current = result?.request === request ? result : undefined;
  const quote = current && "quote" in current ? current.quote : undefined;
  const currency = quote?.status === "estimated" ? quote.currency : undefined;
  const money = (amount: number) =>
    formatValue(amount, currency ? { type: "currency", currency } : undefined, locale ?? "en-US");
  const date = (epoch: number) =>
    formatDate(epoch, locale ?? "en-US", { timeZone: timeZone ?? "UTC", dateStyle: "medium", timeStyle: "short" });
  const rateColumns: Column<PricingRate>[] = [
    { id: "item", label: t("item"), render: (rate) => rate.label },
    { id: "unit", label: t("unit"), render: (rate) => rate.unit },
    { id: "amount", label: t("rate"), align: "end", render: (rate) => money(rate.amount) },
  ];

  return (
    <Panel {...rootAttributes(host, "panel")} title={t("title")}>
      {config ? (
        <div className="nf-stack">
          <Field label={t("configuration")}>
            <Select
              value={config.id}
              onChange={(event) => {
                setSelected(event.target.value);
                setAttempt((number) => number + 1);
              }}
            >
              {configurations.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </Select>
          </Field>
          {!!config.assumptions?.length && (
            <DescriptionList
              aria-label={t("assumptions")}
              items={config.assumptions.map(({ label, value }) => ({ term: label, description: value }))}
            />
          )}
          {!current && <Notice role="status">{t("loading")}</Notice>}
          {current && "failed" in current && (
            <Notice tone="danger" role="alert" actions={
              <Button onClick={() => setAttempt((number) => number + 1)}>{t("retry")}</Button>
            }>
              {t("failed")}
            </Notice>
          )}
          {quote?.status === "unsupported" && (
            <Notice tone="warning" role="status" title={t("unsupported")}>{quote.reason}</Notice>
          )}
          {quote?.status === "estimated" && (
            <>
              <div className="nf-row">
                <Metric label={t("recurring")} value={money(quote.recurring)} detail={quote.interval} />
                <Metric label={t("oneTime")} value={money(quote.oneTime)} />
              </div>
              <Notice role="status">
                {t("pricedAt", { date: date(quote.pricedAt) })}
                {quote.validUntil !== undefined && <>{" "}{t("validUntil", { date: date(quote.validUntil) })}</>}
              </Notice>
              <DataTable rows={quote.rates} columns={rateColumns} rowKey="id" label={t("rates")} mode="unpaged" />
            </>
          )}
        </div>
      ) : (
        <Notice>{t("empty")}</Notice>
      )}
    </Panel>
  );
}
