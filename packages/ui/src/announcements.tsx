"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  announcementStates,
  applyDismissals,
  isFinished,
  mergeAnnouncements,
  readTime,
  type AnnouncementDismissal,
  type ServiceAnnouncement,
} from "./announcement-models.js";
import * as english from "./catalog.js";
import { describeTime } from "./format-message.js";
import { Notice } from "./layout.js";
import { LinkButton, type LinkComponent } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { safeHref } from "./collection-models.js";
import { Button, StatusIndicator } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
export type {
  AnnouncementDismissal,
  AnnouncementSeverity,
  ServiceAnnouncement,
} from "./announcement-models.js";

export type ServiceAnnouncementsProps = RootProps & {
  /** From every feed. Copies of one event are joined by ID. */
  announcements: readonly ServiceAnnouncement[];
  /** What this user dismissed, from your storage. */
  dismissals?: readonly AnnouncementDismissal[];
  /** Adds dismiss buttons. Save the value and pass it back in dismissals. */
  onDismiss?: (dismissal: AnnouncementDismissal) => void | Promise<void>;
  /**
   * Called with dismissals whose announcement changed severity. Delete them, so
   * a return to the old severity does not hide the announcement again.
   */
  onExpire?: (dismissals: AnnouncementDismissal[]) => void;
  /** Shown with the last known announcements when a refresh fails. */
  error?: ReactNode;
  onRetry?: () => void;
  /** Renders the status links, for status pages inside your app. */
  linkComponent?: LinkComponent;
  /** Names the region. */
  label?: string;
  messages?: MessageOverrides<"ServiceAnnouncements">;
};
const tones = { minor: "info", major: "warning", critical: "danger" } as const;

/** Keep it mounted, so screen readers know the live region before it changes. */
export function ServiceAnnouncements({
  announcements,
  dismissals = [],
  onDismiss,
  onExpire,
  error,
  onRetry,
  linkComponent,
  label,
  messages,
  ...host
}: ServiceAnnouncementsProps) {
  const { t } = useCopy(
    "ServiceAnnouncements",
    english.ServiceAnnouncements,
    messages,
  );
  const { locale = "en-US", timeZone = "UTC" } = useLocale();
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    refocus = useRef<HTMLButtonElement | null>(null);
  const [pending, setPending] = useState<string[]>([]),
    [failed, setFailed] = useState<string[]>([]),
    [news, setNews] = useState("");
  const { visible, expired } = applyDismissals(
    mergeAnnouncements(announcements),
    dismissals,
  );

  // Banners on the first render are read in place. Later ones are announced.
  const levels = () =>
    new Map(visible.map((a) => [a.id, a.severity + " " + a.state]));
  const signature = JSON.stringify([...levels()]);
  const seen = useRef(levels());
  useEffect(() => {
    const now = levels();
    const changed = visible.filter(
      (a) => seen.current.get(a.id) !== now.get(a.id),
    );
    seen.current = now;
    if (changed.length > 0)
      setNews(
        changed
          .map((a) =>
            t("news", {
              title: a.title,
              severity: t(a.severity),
              state: t(a.state),
            }),
          )
          .join(" "),
      );
  }, [signature]);
  const expiry = JSON.stringify(expired);
  useEffect(() => {
    if (expired.length > 0) onExpire?.(expired);
  }, [expiry]);
  // A failed dismissal enables its button again, and gives the focus back.
  useEffect(() => {
    if (document.activeElement === document.body) refocus.current?.focus();
    refocus.current = null;
  }, [failed]);

  async function dismiss(
    { id, severity, title }: ServiceAnnouncement,
    button: HTMLButtonElement,
  ) {
    const without = (ids: string[]) => ids.filter((other) => other !== id);
    setPending((ids) => [...ids, id]);
    setFailed(without);
    try {
      await onDismiss!({ id, severity });
      setNews(t("dismissed", { title }));
      // The button goes away with the banner, so focus moves to the region.
      const active = document.activeElement;
      if (active === document.body || root.current?.contains(active))
        root.current?.focus({ preventScroll: true });
    } catch {
      refocus.current = button;
      setFailed((ids) => [...ids, id]);
    } finally {
      setPending(without);
    }
  }
  const time = (
    value: number | string | null | undefined,
    missing: "unconfirmed" | "unknown",
  ) => {
    const text = describeTime(readTime(value) ?? undefined, locale, timeZone);
    return text ? (
      <time dateTime={text.exact} title={text.exact}>
        {text.date}
      </time>
    ) : (
      t(missing)
    );
  };
  return (
    <div
      ref={root}
      role="region"
      tabIndex={-1}
      aria-label={label ?? t("label")}
      {...rootAttributes(host, "service-announcements", "nf-announcements")}
    >
      <LiveMessage className="nf-visually-hidden">{news}</LiveMessage>
      {visible.map((item, index) => {
        const { kind, state, severity } = item;
        const finished = isFinished(item);
        const planned = kind === "maintenance";
        const tone = finished ? "success" : (tones[severity] ?? "neutral");
        const titleId = id + index;
        const href = safeHref(item.href);
        const states: readonly string[] = announcementStates[kind] ?? [];
        const facts: [string, ReactNode][] = [
          [t("services"), item.services.join(", ")],
          [t("regions"), item.regions?.join(", ")],
          [
            t(state === "scheduled" ? "starts" : "started"),
            (planned || item.startsAt != null) &&
              time(item.startsAt, "unconfirmed"),
          ],
          [
            t(finished ? "ended" : "ends"),
            (planned || item.endsAt != null) &&
              time(item.endsAt, "unconfirmed"),
          ],
          [t("updated"), time(item.updatedAt, "unknown")],
        ];
        return (
          <Notice
            key={item.id}
            role="group"
            aria-labelledby={titleId}
            className="nf-announcement"
            tone={tone}
            actions={
              (href || onDismiss) && (
                <>
                  {href && (
                    <LinkButton
                      size="small"
                      href={href}
                      linkComponent={linkComponent}
                      aria-label={t("viewStatusOf", { title: item.title })}
                    >
                      {t("viewStatus")}
                    </LinkButton>
                  )}
                  {onDismiss && (
                    <Button
                      size="small"
                      isLoading={pending.includes(item.id)}
                      aria-label={t("dismissOf", { title: item.title })}
                      onClick={(e) => dismiss(item, e.currentTarget)}
                    >
                      {t("dismiss")}
                    </Button>
                  )}
                </>
              )
            }
          >
            <div className="nf-announcement-body">
              <div className="nf-announcement-head">
                <strong id={titleId}>{item.title}</strong>
                <StatusIndicator status={tone} size="small">
                  {t(state)}
                </StatusIndicator>
                <span className="nf-supporting">
                  {t(kind)} · {t(severity)}
                </span>
              </div>
              {item.message && <div>{item.message}</div>}
              <ol className="nf-announcement-states" aria-label={t("progress")}>
                {states.map((step, i) => (
                  <li
                    key={step}
                    aria-current={step === state ? "step" : undefined}
                    data-done={i < states.indexOf(state) || undefined}
                  >
                    {t(step as typeof state)}
                  </li>
                ))}
              </ol>
              <dl className="nf-announcement-facts">
                {facts.map(([term, value]) =>
                  value ? (
                    <div key={term}>
                      <dt>{term}</dt>
                      <dd>{value}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
              {failed.includes(item.id) && (
                <div role="alert" className="nf-field-error">
                  {t("dismissFailed")}
                </div>
              )}
            </div>
          </Notice>
        );
      })}
      {!!error && (
        <Notice
          tone="danger"
          role="alert"
          actions={
            onRetry && (
              <Button size="small" onClick={onRetry}>
                {t("retry")}
              </Button>
            )
          }
        >
          {error}
        </Notice>
      )}
    </div>
  );
}
