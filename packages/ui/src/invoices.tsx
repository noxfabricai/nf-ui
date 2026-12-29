"use client";

import { useRef, useState } from "react";
import * as english from "./catalog.js";
import { keepFocus } from "./focus.js";
import { Field, Select } from "./forms.js";
import { DescriptionList, EmptyState, Notice, Panel } from "./layout.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Metric } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { formatValue } from "./value-format.js";

export type InvoiceLine = {
  id: string;
  label: string;
  /** Signed amount in the invoice currency's major units. */
  amount: number;
  kind: "charge" | "credit" | "tax";
};
export type Invoice = {
  id: string;
  period: string;
  currency: string;
  /** Billed total supplied by the host. */
  total: number;
  lines: readonly InvoiceLine[];
  documentAvailable?: boolean;
};
export type InvoiceExplorerProps = RootProps & {
  invoices: readonly Invoice[];
  periods: readonly { id: string; label: string }[];
  /** Authorize again before returning or downloading the document. */
  onDownload?: (invoiceId: string) => Promise<void>;
  messages?: MessageOverrides<"InvoiceExplorer">;
};

export function InvoiceExplorer({
  invoices,
  periods,
  onDownload,
  messages,
  ...host
}: InvoiceExplorerProps) {
  const { t, locale } = useCopy("InvoiceExplorer", english.InvoiceExplorer, messages);
  const [period, setPeriod] = useState("");
  const selected = periods.find(({ id }) => id === period)?.id ?? "";
  const visible = selected ? invoices.filter((invoice) => invoice.period === selected) : invoices;
  return (
    <Panel {...rootAttributes(host, "panel")} title={t("title")}>
      <div className="nf-stack">
        <Field label={t("period")}>
          <Select value={selected} onChange={(event) => setPeriod(event.target.value)}>
            <option value="">{t("allPeriods")}</option>
            {periods.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </Select>
        </Field>
        {!visible.length && <EmptyState title={t("empty")} />}
        {visible.map((invoice) => (
          <InvoiceCard
            key={invoice.id}
            invoice={invoice}
            period={periods.find(({ id }) => id === invoice.period)?.label}
            onDownload={onDownload}
            messages={messages}
            locale={locale ?? "en-US"}
          />
        ))}
      </div>
    </Panel>
  );
}

function InvoiceCard({ invoice, period, onDownload, messages, locale }: {
  invoice: Invoice;
  period?: string;
  onDownload?: InvoiceExplorerProps["onDownload"];
  messages?: InvoiceExplorerProps["messages"];
  locale: string;
}) {
  const { t } = useCopy("InvoiceExplorer", english.InvoiceExplorer, messages);
  const [state, setState] = useState<"pending" | "ready" | "failed">();
  const pending = useRef(false);
  const download = async (button: HTMLElement) => {
    if (!onDownload || !invoice.documentAvailable || pending.current) return;
    pending.current = true;
    setState("pending");
    await keepFocus(
      button,
      async () => {
        try {
          await onDownload(invoice.id);
          setState("ready");
        } catch {
          setState("failed");
        } finally {
          pending.current = false;
        }
      },
      () => button,
    );
  };
  const money = (amount: number) => formatValue(
    amount,
    { type: "currency", currency: invoice.currency },
    locale,
  );
  return (
    <Panel headingLevel={3} title={t("invoice", { id: invoice.id })} description={period}>
      <div className="nf-stack">
        <Metric label={t("total")} value={money(invoice.total)} />
        <details className="nf-disclosure">
          <summary>{t("breakdown")}</summary>
          {(["charge", "credit", "tax"] as const).map((kind) => {
            const lines = invoice.lines.filter((line) => line.kind === kind);
            return lines.length > 0 && (
              <DescriptionList
                key={kind}
                aria-label={t(kind)}
                items={lines.map((line) => ({
                  id: line.id,
                  term: line.label,
                  description: money(line.amount),
                }))}
              />
            );
          })}
          {!invoice.lines.length && <Notice>{t("noLines")}</Notice>}
        </details>
        {invoice.documentAvailable && onDownload ? (
          <>
            <div>
              <Button
                aria-label={t("downloadInvoice", { id: invoice.id })}
                isLoading={state === "pending"}
                onClick={(event) => void download(event.currentTarget)}
              >
                {t("download")}
              </Button>
            </div>
            {state === "ready" && <Notice tone="success" role="status">{t("ready")}</Notice>}
            {state === "failed" && <Notice role="alert" tone="danger">{t("failed")}</Notice>}
          </>
        ) : (
          <Notice>{t("documentUnavailable")}</Notice>
        )}
      </div>
    </Panel>
  );
}
