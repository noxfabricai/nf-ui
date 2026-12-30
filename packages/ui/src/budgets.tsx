"use client";

import { useRef, useState, type FormEvent } from "react";
import * as english from "./catalog.js";
import { keepFocus } from "./focus.js";
import { Field, Select, TextInput } from "./forms.js";
import { formatDate } from "./format-message.js";
import { Notice, Panel } from "./layout.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Metric } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { formatValue } from "./value-format.js";

export type BudgetRule = {
  thresholdPercent: number;
  recipients: string[];
  delivery: "immediate" | "daily";
};
export type BudgetManagerProps = RootProps & {
  currency: string;
  limit: number;
  actual: number;
  projected: number;
  /** Start and end of the forecast period, in UTC epoch milliseconds. */
  period: { start: number; end: number };
  defaultValue?: BudgetRule;
  /** The host validates recipients, authorizes the save and schedules alerts. */
  onSave: (rule: BudgetRule) => Promise<void>;
  messages?: MessageOverrides<"BudgetManager">;
};

export function BudgetManager({
  currency, limit, actual, projected, period, defaultValue, onSave, messages,
  ...host
}: BudgetManagerProps) {
  const { t, locale } = useCopy("BudgetManager", english.BudgetManager, messages);
  const { timeZone } = useLocale();
  const [threshold, setThreshold] = useState(String(defaultValue?.thresholdPercent ?? 80));
  const [recipients, setRecipients] = useState(defaultValue?.recipients.join(", ") ?? "");
  const [delivery, setDelivery] = useState<BudgetRule["delivery"]>(defaultValue?.delivery ?? "immediate");
  const [feedback, setFeedback] = useState<"validation" | "pending" | "failed" | "saved">();
  const saving = useRef(false);
  const percent = Number(threshold);
  const validThreshold = !!threshold.trim() && Number.isInteger(percent) && percent >= 1 && percent <= 100;
  const addresses = recipients.split(",").map((email) => email.trim());
  const validRecipients = addresses.every((email) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email));
  const value = limit * percent / 100;
  const money = (amount: number) =>
    formatValue(amount, { type: "currency", currency }, locale ?? "en-US");
  const date = (epoch: number) =>
    formatDate(epoch, locale ?? "en-US", { timeZone: timeZone ?? "UTC", dateStyle: "medium" });

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const form = event.currentTarget;
    const focused = document.activeElement;
    if (!validThreshold || !validRecipients) {
      setFeedback("validation");
      requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    saving.current = true;
    setFeedback("pending");
    await keepFocus(
      form,
      async () => {
        try {
          await onSave({
            thresholdPercent: percent,
            recipients: Array.from(new Set(addresses)),
            delivery,
          });
          setFeedback("saved");
        } catch {
          setFeedback("failed");
        } finally {
          saving.current = false;
        }
      },
      () => focused as HTMLElement | null,
    );
  }

  const periodLabel = t("period", { start: date(period.start), end: date(period.end) });
  const timing = actual >= value ? t("met") : projected >= value
    ? t("forecast")
    : t("below");
  return (
    <Panel
      {...rootAttributes(host, "panel")}
      title={t("title")}
      description={periodLabel}
    >
      <div className="nf-stack">
        <div className="nf-cost-totals">
          <Metric label={t("actual")} value={money(actual)} />
          <Metric label={t("projected")} value={money(projected)} />
          <Metric label={t("limit")} value={money(limit)} />
        </div>
        <form className="nf-stack" noValidate onSubmit={save}>
          <Field label={t("threshold")} error={feedback === "validation" && !validThreshold ? t("invalidThreshold") : undefined}>
            <TextInput
              type="number" min={1} max={100} step={1} value={threshold} required
              disabled={feedback === "pending"}
              onChange={(event) => { setThreshold(event.target.value); setFeedback(undefined); }}
            />
          </Field>
          <Field
            label={t("recipients")}
            hint={t("recipientHint")}
            error={feedback === "validation" && !validRecipients ? t("invalidRecipients") : undefined}
          >
            <TextInput
              type="email" multiple value={recipients} required disabled={feedback === "pending"}
              onChange={(event) => { setRecipients(event.target.value); setFeedback(undefined); }}
            />
          </Field>
          <Field label={t("delivery")}>
            <Select
              value={delivery}
              disabled={feedback === "pending"}
              onChange={(event) => {
                setDelivery(event.target.value === "daily" ? "daily" : "immediate");
                setFeedback(undefined);
              }}
            >
              <option value="immediate">{t("immediate")}</option>
              <option value="daily">{t("daily")}</option>
            </Select>
          </Field>
          {validThreshold && <Notice title={t("preview", { value: money(value) })}>
            {timing}{" "}{delivery === "daily" ? t("dailyPreview") : t("immediatePreview")}
          </Notice>}
          {feedback === "failed" && <Notice tone="danger" role="alert">{t("failed")}</Notice>}
          {feedback === "saved" && <Notice tone="success" role="status">{t("saved")}</Notice>}
          <div className="nf-panel-foot">
            <Button type="submit" tone="primary" isLoading={feedback === "pending"}>{t("save")}</Button>
          </div>
        </form>
      </div>
    </Panel>
  );
}
