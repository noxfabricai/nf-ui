"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { isDay } from "./cells.js";
import { formatDate } from "./format-message.js";
import { Notice } from "./layout.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Skeleton, StatusIndicator } from "./primitives.js";
import {
  defaultThresholds,
  summarizeUsage,
  type UsageQuota,
} from "./usage-models.js";
import { formatMeasure, formatValue } from "./value-format.js";
export type { UsageQuota, UsageThreshold } from "./usage-models.js";
export type { ValueFormat } from "./value-format.js";

/** Writes the numbers of a quota, the same way in the meter and the alerts. */
function useUsageText() {
  const { locale = "en-US", timeZone = "UTC" } = useLocale();
  return {
    number: (quota: UsageQuota, value: number) =>
      formatValue(value, quota.format, locale),
    amount: (quota: UsageQuota, value: number) =>
      formatMeasure(value, quota, locale),
    share: (ratio: number) =>
      formatValue(
        ratio,
        { type: "percent", scale: "ratio", maximumFractionDigits: 1 },
        locale,
      ),
    reset({ resetsAt }: UsageQuota) {
      const time = resetsAt === undefined ? NaN : new Date(resetsAt).getTime();
      if (Number.isNaN(time)) return null;
      const day = isDay(resetsAt);
      return {
        exact: day ? String(resetsAt) : new Date(time).toISOString(),
        date: formatDate(time, locale, {
          timeZone: day ? "UTC" : timeZone,
          year: "numeric",
          month: "short",
          day: "numeric",
          ...(!day && {
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
            timeZoneName: "short",
          }),
        }),
      };
    },
  };
}
const ResetTime = ({
  reset,
  children,
}: {
  reset: { exact: string };
  children: ReactNode;
}) => (
  <time dateTime={reset.exact} title={reset.exact}>
    {children}
  </time>
);

export type UsageMeterProps = Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> &
  UsageQuota & {
    /** What happens at the limit, such as the price of an overage. */
    note?: ReactNode;
    /** Links or buttons, such as a request for a higher limit. */
    actions?: ReactNode;
    isLoading?: boolean;
    /** Shown with the last known values when a refresh fails. */
    error?: ReactNode;
    onRetry?: () => void;
    messages?: MessageOverrides<"UsageMeter">;
    testId?: string;
  };
export function UsageMeter({
  label,
  used,
  limit,
  unit,
  format,
  thresholds = defaultThresholds,
  resetsAt,
  resetPeriod,
  note,
  actions,
  isLoading = false,
  error,
  onRetry,
  messages,
  testId,
  className = "",
  ...rest
}: UsageMeterProps) {
  const { t } = useCopy("UsageMeter", english.UsageMeter, messages);
  const quota = { label, used, limit, unit, format, thresholds, resetsAt };
  const text = useUsageText();
  const number = (value: number) => text.number(quota, value),
    amount = (value: number) => text.amount(quota, value),
    { share } = text,
    reset = text.reset(quota);
  const { state, status, ratio, remaining, overage } = summarizeUsage(quota);
  const id = useId();
  const hasUsed = typeof used === "number" && Number.isFinite(used);
  const hasLimit = typeof limit === "number" && remaining !== null;
  const figure = !hasUsed
    ? typeof limit === "number" && Number.isFinite(limit)
      ? t("unknownOfLimit", { limit: amount(limit) })
      : t("unknownUsed")
    : hasLimit
      ? t("usedOfLimit", { used: number(used), limit: amount(limit) })
      : t("used", { used: amount(used) });
  const details = [
    ratio !== null && t("share", { share: share(ratio) }),
    overage > 0
      ? t("overBy", { amount: amount(overage) })
      : remaining !== null && t("remaining", { amount: amount(remaining) }),
    state === "unlimited" && t("noLimit"),
    state === "unknown" && hasUsed && t("unknownLimit"),
  ].filter((part): part is string => !!part);
  // The scale grows with an overage, so the limit stays visible on the track.
  const scale = Math.max(1, ratio ?? 0);
  const ticks = [...thresholds]
    .filter((threshold) => threshold.at > 0)
    .sort((a, b) => a.at - b.at);
  return (
    <div
      data-testid={testId}
      role="group"
      aria-labelledby={id + "-label"}
      {...rest}
      aria-busy={isLoading || undefined}
      className={`nf-usage ${className}`}
      data-status={status}
    >
      <div className="nf-usage-row">
        <strong id={id + "-label"}>{label}</strong>
        {!isLoading && (
          <StatusIndicator status={status} size="small">
            {t(state)}
          </StatusIndicator>
        )}
      </div>
      {isLoading ? (
        <span>
          <Skeleton label={t("loading")} style={{ width: 160 }} />
        </span>
      ) : (
        <>
          <div className="nf-usage-figure">{figure}</div>
          {hasLimit && (
            <div
              className="nf-meter"
              role="meter"
              aria-labelledby={id + "-label"}
              aria-valuemin={0}
              aria-valuemax={Math.max(limit, used ?? 0) || 1}
              aria-valuenow={used ?? 0}
              aria-valuetext={[figure, ...details].join(". ")}
            >
              <span
                className="nf-meter-fill"
                style={{
                  width: (limit === 0 ? 100 : (ratio! * 100) / scale) + "%",
                }}
              />
              {[
                ...ticks.map(({ at }) => at).filter((at) => at < scale),
                ...(scale > 1 ? [1] : []),
              ].map((at) => (
                <span
                  key={at}
                  className="nf-meter-tick"
                  data-limit={at === 1 || undefined}
                  style={{ insetInlineStart: (at * 100) / scale + "%" }}
                />
              ))}
            </div>
          )}
          {(details.length > 0 || resetPeriod || reset) && (
            <div className="nf-usage-row nf-supporting">
              <span>{details.join(" · ")}</span>
              <span>
                {resetPeriod && t(resetPeriod)}
                {resetPeriod && reset && " · "}
                {reset && (
                  <ResetTime reset={reset}>
                    {t("resets", { date: reset.date })}
                  </ResetTime>
                )}
              </span>
            </div>
          )}
          {typeof limit === "number" && limit > 0 && ticks.length > 0 && (
            <div className="nf-supporting">
              {t("thresholds", {
                thresholds: ticks
                  .map(({ at }) =>
                    t("thresholdAt", {
                      share: share(at),
                      amount: amount(at * limit),
                    }),
                  )
                  .join(", "),
              })}
            </div>
          )}
        </>
      )}
      {note != null && <div className="nf-supporting">{note}</div>}
      {error != null && error !== "" && (
        <Notice
          tone="danger"
          role="alert"
          actions={
            onRetry && (
              <Button size="small" onClick={onRetry} disabled={isLoading}>
                {t("retry")}
              </Button>
            )
          }
        >
          {error}
        </Notice>
      )}
      {actions != null && <div className="nf-row">{actions}</div>}
    </div>
  );
}

export type QuotaAlert = UsageQuota & {
  id: string;
  note?: ReactNode;
  actions?: ReactNode;
};
export type QuotaAlertsProps = {
  /** Every quota to watch. Only the ones that need attention are shown. */
  quotas: readonly QuotaAlert[];
  /** Adds a dismiss button. Leave the quota out once your host has saved it. */
  onDismiss?: (id: string) => void | Promise<void>;
  /** Names the region. */
  label?: string;
  messages?: MessageOverrides<"QuotaAlerts">;
};
const severity = { danger: 0, warning: 1, info: 2, success: 3, neutral: 4 };
export function QuotaAlerts({
  quotas,
  onDismiss,
  label,
  messages,
}: QuotaAlertsProps) {
  const { t } = useCopy("QuotaAlerts", english.QuotaAlerts, messages);
  const text = useUsageText();
  const root = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<string[]>([]),
    [failed, setFailed] = useState<string[]>([]);
  const alerts = quotas
    .map((quota) => ({ quota, ...summarizeUsage(quota) }))
    .flatMap((alert) => {
      const { quota, state, reached } = alert;
      const { label } = quota;
      if (state === "threshold")
        return {
          ...alert,
          level: state + reached!.at,
          title: t(state, { label, share: text.share(reached!.at) }),
        };
      return state === "exhausted" || state === "over"
        ? { ...alert, level: state, title: t(state, { label }) }
        : [];
    })
    .sort(
      (a, b) =>
        severity[a.status] - severity[b.status] ||
        (b.ratio ?? 1) - (a.ratio ?? 1),
    );
  // Alerts on the first render are read in place. Later ones are announced.
  const levels = () => new Map(alerts.map((a) => [a.quota.id, a.level]));
  const signature = JSON.stringify([...levels()]);
  const seen = useRef(levels());
  const [news, setNews] = useState("");
  useEffect(() => {
    const changed = alerts.filter(
      (a) => seen.current.get(a.quota.id) !== a.level,
    );
    seen.current = levels();
    setNews(changed.map((a) => a.title).join(". "));
  }, [signature]);
  async function dismiss(id: string) {
    const without = (ids: string[]) => ids.filter((other) => other !== id);
    setPending((ids) => [...ids, id]);
    setFailed(without);
    try {
      await onDismiss!(id);
      // The button goes away with the alert, so focus moves to the region.
      root.current?.focus({ preventScroll: true });
    } catch {
      setFailed((ids) => [...ids, id]);
    } finally {
      setPending(without);
    }
  }
  return (
    <div
      ref={root}
      role="region"
      tabIndex={-1}
      className="nf-quota-alerts"
      aria-label={label ?? t("label")}
    >
      <div role="status" className="nf-visually-hidden">
        {news}
      </div>
      {alerts.map(({ quota, status, title, remaining, overage }) => {
        const reset = text.reset(quota);
        return (
          <Notice
            key={quota.id}
            tone={status}
            title={title}
            actions={
              (quota.actions != null || onDismiss) && (
                <>
                  {quota.actions}
                  {onDismiss && (
                    <Button
                      size="small"
                      isLoading={pending.includes(quota.id)}
                      aria-label={t("dismissAlert", { label: quota.label })}
                      onClick={() => dismiss(quota.id)}
                    >
                      {t("dismiss")}
                    </Button>
                  )}
                </>
              )
            }
          >
            {overage > 0
              ? t("overBy", { amount: text.amount(quota, overage) })
              : t("remaining", { amount: text.amount(quota, remaining!) })}
            {reset && (
              <>
                {" · "}
                <ResetTime reset={reset}>
                  {t("resets", { date: reset.date })}
                </ResetTime>
              </>
            )}
            {quota.note != null && <div>{quota.note}</div>}
            {failed.includes(quota.id) && (
              <div role="alert">{t("dismissFailed")}</div>
            )}
          </Notice>
        );
      })}
    </div>
  );
}
