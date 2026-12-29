"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { readTime, timeOf } from "./announcement-models.js";
import * as english from "./catalog.js";
import { describeTime } from "./format-message.js";
import { Checkbox, Select } from "./forms.js";
import { EmptyState, Notice, Panel } from "./layout.js";
import type { LinkComponent } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { safeHref } from "./collection-models.js";
import {
  groupNotifications,
  mergeNotifications,
  type NotificationGrouping,
  type NotificationItem,
} from "./notification-models.js";
import { Button, Skeleton, StatusIndicator } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
export type {
  NotificationGrouping,
  NotificationItem,
  NotificationResource,
  NotificationSeverity,
} from "./notification-models.js";

export type NotificationCenterProps = RootProps & {
  /** From every feed. Copies of one event are joined by ID. */
  notifications: readonly NotificationItem[];
  /**
   * Adds the read controls. Save the state and pass it back in read before the
   * promise resolves. Reject to keep the old state and show an error.
   */
  onReadChange?: (
    notifications: readonly NotificationItem[],
    read: boolean,
  ) => void | Promise<void>;
  /** Defaults to "severity". */
  defaultGroupBy?: NotificationGrouping;
  /** For storing the choice of the user. */
  onGroupByChange?: (groupBy: NotificationGrouping) => void;
  /** Shows placeholders until there is something to show. */
  isLoading?: boolean;
  /** Shown with the last known notifications when a refresh fails. */
  error?: ReactNode;
  onRetry?: () => void;
  /** Actions below the list, such as a button that loads older ones. */
  footer?: ReactNode;
  /** Renders the resource links with the link of your router. */
  linkComponent?: LinkComponent;
  title?: string;
  headingLevel?: 1 | 2 | 3 | 4 | 5;
  messages?: MessageOverrides<"NotificationCenter">;
};
const tones = { critical: "danger", warning: "warning", info: "info" } as const;
const groupings = ["severity", "source", "time"] as const;

/** Keep it mounted, so screen readers know the live region before it changes. */
export function NotificationCenter({
  notifications,
  onReadChange,
  defaultGroupBy = "severity",
  onGroupByChange,
  isLoading = false,
  error,
  onRetry,
  footer,
  linkComponent: Link,
  title,
  headingLevel = 2,
  messages,
  ...host
}: NotificationCenterProps) {
  const { t } = useCopy(
    "NotificationCenter",
    english.NotificationCenter,
    messages,
  );
  const { locale = "en-US", timeZone = "UTC" } = useLocale();
  const id = useId();
  const root = useRef<HTMLElement>(null),
    markAll = useRef<HTMLButtonElement>(null);
  const [groupBy, setGroupBy] = useState(defaultGroupBy),
    [unreadOnly, setUnreadOnly] = useState(false),
    // The state that each notification is changing to.
    [pending, setPending] = useState<ReadonlyMap<string, boolean>>(new Map()),
    [failed, setFailed] = useState<readonly string[]>([]),
    [markingAll, setMarkingAll] = useState(false),
    [allFailed, setAllFailed] = useState(false),
    [news, setNews] = useState("");
  const name = title ?? t("title");
  const items = mergeNotifications(notifications);
  const unread = items.filter((item) => !item.read);
  const groups = groupNotifications(
    unreadOnly ? unread : items,
    groupBy,
    timeZone,
    locale,
  );

  // What is there at first is read in place. Later arrivals are announced,
  // apart from history that was loaded below the earliest one.
  const seen = useRef<Map<string, number> | null>(null);
  const settled = !isLoading && (!error || items.length > 0);
  const signature = JSON.stringify(items.map((i) => [i.id, i.occurredAt]));
  useEffect(() => {
    if (!settled) return;
    const known = seen.current;
    const now = new Map(items.map((i) => [i.id, timeOf(i.occurredAt)]));
    seen.current = new Map([...(known ?? []), ...now]);
    if (!known) return;
    const earliest = Math.min(...known.values());
    const arrived = unread.filter((item) => {
      const time = now.get(item.id)!;
      const before = known.get(item.id);
      return before === undefined
        ? known.size === 0 || time >= earliest
        : time > before;
    });
    if (arrived.length === 1) {
      const [{ title, severity, source }] = arrived;
      setNews(t("arrived", { title, severity: t(severity), source }));
    } else if (arrived.length > 1)
      setNews(t("arrivedMany", { count: arrived.length }));
  }, [settled, signature]);

  // A changed notification can leave the list with the focus in it. The next
  // one takes its place.
  const position = useRef<number | null>(null);
  useEffect(() => {
    const at = position.current;
    position.current = null;
    if (at === null || document.activeElement !== document.body) return;
    const boxes = root.current!.querySelectorAll<HTMLElement>(
      ".nf-notification .nf-checkbox",
    );
    (boxes[Math.min(at, boxes.length - 1)] ?? root.current)?.focus();
  }, [pending]);
  const wasMarkingAll = useRef(false);
  useEffect(() => {
    if (
      wasMarkingAll.current &&
      !markingAll &&
      document.activeElement === document.body
    )
      markAll.current?.focus();
    wasMarkingAll.current = markingAll;
  }, [markingAll]);

  async function change(
    item: NotificationItem,
    read: boolean,
    box?: HTMLInputElement,
  ) {
    if (pending.has(item.id)) return;
    const boxes = root.current!.querySelectorAll(
      ".nf-notification .nf-checkbox",
    );
    const at = box ? [...boxes].indexOf(box) : null;
    setPending((changes) => new Map(changes).set(item.id, read));
    setFailed((ids) => ids.filter((other) => other !== item.id));
    try {
      await onReadChange!([item], read);
      setNews(t(read ? "markedRead" : "markedUnread", { title: item.title }));
    } catch {
      setFailed((ids) => [...ids, item.id]);
    } finally {
      position.current = at;
      setPending((changes) => {
        const rest = new Map(changes);
        rest.delete(item.id);
        return rest;
      });
    }
  }
  async function changeAll() {
    if (markingAll || unread.length === 0) return;
    setMarkingAll(true);
    setAllFailed(false);
    try {
      await onReadChange!(unread, true);
      setFailed([]);
      setNews(t("markedAll", { count: unread.length }));
    } catch {
      setAllFailed(true);
    } finally {
      setMarkingAll(false);
    }
  }

  const heading = (key: string) => {
    if (groupBy === "severity") return t(key as NotificationItem["severity"]);
    if (groupBy === "source") return key;
    const day = describeTime(key || undefined, locale, timeZone);
    return day ? <time dateTime={key}>{day.date}</time> : t("unknownTime");
  };
  const GroupHeading = `h${(headingLevel + 1) as 2 | 3 | 4 | 5 | 6}` as const;
  const Tag = Link ?? "a";
  const row = (item: NotificationItem, titleId: string) => {
    const time = describeTime(
      readTime(item.occurredAt) ?? undefined,
      locale,
      timeZone,
    );
    const resources = item.resources ?? [];
    const target = pending.get(item.id);
    return (
      <li
        key={item.id}
        className="nf-notification"
        aria-labelledby={titleId}
        data-unread={!item.read || undefined}
      >
        <div className="nf-notification-body">
          <div className="nf-notification-head">
            {!item.read && (
              <span className="nf-visually-hidden">{t("isUnread")}</span>
            )}
            <span id={titleId} className="nf-notification-title">
              {item.title}
            </span>
            <StatusIndicator
              status={tones[item.severity] ?? "neutral"}
              size="small"
            >
              {t(item.severity)}
            </StatusIndicator>
          </div>
          {item.message && <div>{item.message}</div>}
          {resources.length > 0 && (
            <div className="nf-notification-resources">
              <span className="nf-supporting">{t("affected")}</span>
              {resources.map(({ id, label, href }) => {
                const url = safeHref(href);
                return url ? (
                  <Tag
                    key={id}
                    href={url}
                    onClick={
                      onReadChange && !item.read
                        ? () => void change(item, true)
                        : undefined
                    }
                  >
                    {label}
                  </Tag>
                ) : (
                  <span key={id}>{label}</span>
                );
              })}
            </div>
          )}
          <div className="nf-supporting">
            {item.source} ·{" "}
            {time ? (
              <time dateTime={time.exact} title={time.exact}>
                {time.date}
              </time>
            ) : (
              t("unknownTime")
            )}
          </div>
          {failed.includes(item.id) && (
            <div role="alert" className="nf-field-error">
              {t("failed")}
            </div>
          )}
        </div>
        {onReadChange && (
          <Checkbox
            label={t("read")}
            aria-label={t("readOf", { title: item.title })}
            // Stays enabled while it saves, so it keeps the focus.
            aria-busy={target !== undefined || undefined}
            checked={target ?? !!item.read}
            onChange={(e) => change(item, e.target.checked, e.target)}
          />
        )}
      </li>
    );
  };
  return (
    <Panel
      ref={root}
      tabIndex={-1}
      aria-label={name}
      {...rootAttributes(host, "panel", "nf-notifications")}
      aria-busy={isLoading || host["aria-busy"]}
      title={name}
      headingLevel={headingLevel}
      description={
        settled || items.length > 0
          ? unread.length > 0
            ? t("unread", { count: unread.length })
            : t("noUnread")
          : undefined
      }
      actions={
        onReadChange && (
          <Button
            ref={markAll}
            size="small"
            isLoading={markingAll}
            // Stays focusable when the last one is read.
            aria-disabled={unread.length === 0 || undefined}
            onClick={changeAll}
          >
            {t("markAll")}
          </Button>
        )
      }
      footer={footer}
    >
      <LiveMessage className="nf-visually-hidden">{news}</LiveMessage>
      <div className="nf-notification-tools">
        <label htmlFor={id + "-group"}>{t("groupBy")}</label>
        <Select
          id={id + "-group"}
          value={groupBy}
          onChange={(e) => {
            const next = e.target.value as NotificationGrouping;
            setGroupBy(next);
            onGroupByChange?.(next);
          }}
        >
          {groupings.map((by) => (
            <option key={by} value={by}>
              {t(by)}
            </option>
          ))}
        </Select>
        <Checkbox
          label={t("unreadOnly")}
          checked={unreadOnly}
          onChange={(e) => setUnreadOnly(e.target.checked)}
        />
      </div>
      {allFailed && (
        <Notice tone="danger" role="alert">
          {t("allFailed")}
        </Notice>
      )}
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
      {groups.map(({ key, items }, index) => {
        const headingId = `${id}-${index}`;
        const count = items.filter((item) => !item.read).length;
        return (
          <div key={groupBy + key} className="nf-notification-group">
            <div className="nf-notification-group-head">
              <GroupHeading id={headingId}>{heading(key)}</GroupHeading>
              {count > 0 && (
                <span className="nf-badge">{t("unread", { count })}</span>
              )}
            </div>
            <ul aria-labelledby={headingId}>
              {items.map((item, i) => row(item, `${headingId}-${i}`))}
            </ul>
          </div>
        );
      })}
      {groups.length === 0 &&
        (isLoading ? (
          <div className="nf-notification-loading">
            <Skeleton label={t("loading")} />
            <Skeleton />
            <Skeleton />
          </div>
        ) : items.length > 0 ? (
          <EmptyState title={t("caughtUp")} description={t("caughtUpHint")} />
        ) : (
          !error && (
            <EmptyState title={t("empty")} description={t("emptyHint")} />
          )
        ))}
    </Panel>
  );
}
