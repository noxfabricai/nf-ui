"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { ConfirmDialog, Dialog } from "./dialog.js";
import { keepFocus } from "./focus.js";
import { Select, TextInput } from "./forms.js";
import { formatNumber } from "./format-message.js";
import {
  mailTime,
  nameOf,
  rowTime,
  type InboxAttachment,
  type InboxFilter,
  type InboxFolder,
  type InboxMessage,
  type InboxOutcome,
  type InboxQuery,
  type InboxThread,
  type InboxThreadMessage,
} from "./inbox-models.js";
import { folderIcon, MailButton, MailIcon, MoveMenu } from "./inbox-parts.js";
import { ThreadView } from "./inbox-reader.js";
import { EmptyState, Notice, Pagination } from "./layout.js";
import { intercept, type LinkComponent } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, Skeleton } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import { useUrlSelection } from "./url-selection.js";
export type {
  InboxAddress,
  InboxAttachment,
  InboxFilter,
  InboxFolder,
  InboxFolderRole,
  InboxMessage,
  InboxOutcome,
  InboxQuery,
  InboxThread,
  InboxThreadMessage,
} from "./inbox-models.js";

/** What an action resolves with: nothing, or the IDs that failed. */
export type InboxActionResult = void | InboxOutcome | Promise<void | InboxOutcome>;
export type InboxProps = RootProps & {
  /** Folders and labels in the order to show, with the unread counts. */
  folders: readonly InboxFolder[];
  /** One page of messages, already searched, filtered and sorted by the host. */
  mail: readonly InboxMessage[];
  query: InboxQuery;
  /** Load the mail for the new query and pass both back. */
  onQueryChange: (query: InboxQuery) => void;
  /** Defaults to 25. */
  pageSize?: number;
  /** All messages that match. Omit it when unknown, and set hasNext. */
  total?: number;
  hasNext?: boolean;
  /** Filters that the host supports. Defaults to all of them. */
  filters?: readonly InboxFilter[];

  /** ID of the open message, or null. Omit it to let the component keep it. */
  selected?: string | null;
  /** Load the conversation and pass it back in thread. */
  onSelect?: (id: string | null) => void;
  /** Search parameter that keeps the open message in the URL. */
  urlKey?: string;
  /** Makes the rows links, so that they open in a new tab as well. */
  messageHref?: (id: string) => string;
  linkComponent?: LinkComponent;
  /** Content of the open message. One with another ID is not shown. */
  thread?: InboxThread | null;
  isThreadLoading?: boolean;
  threadError?: ReactNode;
  onRetryThread?: () => void;

  isLoading?: boolean;
  /** Shown above the last known messages. */
  error?: ReactNode;
  onRetry?: () => void;

  /** IDs of the selected messages, on every page of the query. */
  selection?: readonly string[];
  onSelectionChange?: (ids: string[]) => void;
  /*
   * Changes. Each one adds its controls. Save first and pass the new data back
   * before the promise resolves. Reject when nothing changed, or resolve with
   * the IDs that failed.
   */
  onReadChange?: (ids: readonly string[], read: boolean) => InboxActionResult;
  onStarChange?: (ids: readonly string[], starred: boolean) => InboxActionResult;
  onArchive?: (ids: readonly string[]) => InboxActionResult;
  onMove?: (ids: readonly string[], folderId: string) => InboxActionResult;
  /**
   * People confirm it first. It is permanent inside a folder with the role
   * "trash" and when there is no such folder. Move the messages there otherwise.
   */
  onDelete?: (
    ids: readonly string[],
    details: { permanent: boolean },
  ) => InboxActionResult;

  onCompose?: () => void;
  /** These receive the last message of the conversation. */
  onReply?: (message: InboxThreadMessage) => void;
  onReplyAll?: (message: InboxThreadMessage) => void;
  onForward?: (message: InboxThreadMessage) => void;
  onEditDraft?: (message: InboxThreadMessage) => void;
  /** Your editor for a new message. It covers the reading panel. */
  newMessage?: ReactNode;
  /** Your editor for a reply, under the open conversation. */
  replyEditor?: ReactNode;
  onDownload?: (
    attachment: InboxAttachment,
    message: InboxThreadMessage,
  ) => void | Promise<void>;
  /** "ask" adds a button that loads the images of one message. */
  remoteImages?: "block" | "ask";

  /** Current time of the host, for shorter times in the list. */
  now?: string | number;
  /** "compact" has no folder column at any width. */
  layout?: "auto" | "compact";
  /** Single-key shortcuts while the focus is inside. Defaults to true. */
  shortcuts?: boolean;
  headingLevel?: 1 | 2 | 3 | 4 | 5;
  messages?: MessageOverrides<"Inbox">;
};
type Change = {
  kind: "read" | "unread" | "star" | "unstar" | "archive" | "move" | "delete";
  folder?: InboxFolder;
};
type Failure = Change & { ids: string[] };
/** As in the names of the messages, such as doneRead. */
const capital = (kind: Change["kind"]) =>
  (kind[0].toUpperCase() + kind.slice(1)) as Capitalize<Change["kind"]>;
const allFilters = ["unread", "starred", "attachments"] as const;
const filterNames = {
  starred: "starredOnly",
  attachments: "attachmentsOnly",
} as const;
const visible = (element?: HTMLElement | null) =>
  !!element && element.getClientRects().length > 0;

export function Inbox({
  folders,
  mail,
  query,
  onQueryChange,
  pageSize = 25,
  total,
  hasNext,
  filters = allFilters,
  selected: givenOpen,
  onSelect,
  urlKey,
  messageHref,
  linkComponent,
  thread,
  isThreadLoading = false,
  threadError,
  onRetryThread,
  isLoading = false,
  error,
  onRetry,
  selection,
  onSelectionChange,
  onReadChange,
  onStarChange,
  onArchive,
  onMove,
  onDelete,
  onCompose,
  onReply,
  onReplyAll,
  onForward,
  onEditDraft,
  newMessage,
  replyEditor,
  onDownload,
  remoteImages = "block",
  now,
  layout = "auto",
  shortcuts = true,
  headingLevel = 2,
  messages,
  ...host
}: InboxProps) {
  const { t, number } = useCopy("Inbox", english.Inbox, messages);
  const { locale = "en-US", timeZone = "UTC" } = useLocale();
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    list = useRef<HTMLUListElement>(null),
    reader = useRef<HTMLDivElement>(null),
    scroller = useRef<HTMLDivElement>(null),
    search = useRef<HTMLInputElement>(null),
    composeButton = useRef<HTMLButtonElement>(null);
  const [openId, choose] = useUrlSelection(
    urlKey,
    givenOpen === null ? "" : givenOpen,
    (restored) => onSelect?.(restored || null),
  );
  const [ownSelection, setOwnSelection] = useState<readonly string[]>([]),
    [cursor, setCursor] = useState(""),
    [pending, setPending] = useState<ReadonlySet<string>>(new Set()),
    [failure, setFailure] = useState<Failure>(),
    [deleting, setDeleting] = useState<string[]>(),
    [showKeys, setShowKeys] = useState(false),
    [news, setNews] = useState("");
  const selected = selection ?? ownSelection;
  const folder = folders.find((f) => f.id === query.folder);
  const folderName = folder?.label ?? query.folder;
  const trash = folders.find((f) => f.role === "trash");
  const permanent = !trash || trash === folder;
  const toRecipients = folder?.role === "sent" || folder?.role === "drafts";
  const Heading = `h${headingLevel}` as "h2",
    Subject = `h${headingLevel + 1}` as "h3";
  const Link = linkComponent ?? "a";

  // Changes finish later, when these can have other values.
  const latest = useRef({ selected, openId, query });
  useEffect(() => {
    latest.current = { selected, openId, query };
  });
  function select(ids: readonly string[]) {
    setOwnSelection(ids);
    onSelectionChange?.([...ids]);
  }

  /* Search and filters */
  const [draft, setDraft] = useState(query.search);
  const sent = useRef(query.search),
    timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    // Not the answer to an earlier search while people type the next one.
    if (query.search === sent.current) return;
    sent.current = query.search;
    setDraft(query.search);
  }, [query.search]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function change(patch: Partial<InboxQuery>, text = draft) {
    clearTimeout(timer.current);
    sent.current = text;
    onQueryChange({ ...latest.current.query, search: text, page: 1, ...patch });
  }
  function type(text: string) {
    setDraft(text);
    clearTimeout(timer.current);
    if (text) timer.current = setTimeout(() => change({}, text), 300);
    else change({}, "");
  }
  const isFiltered = !!query.search || query.filters.length > 0;
  function openFolder(next: string) {
    if (next === query.folder) return;
    change({ folder: next });
    if (openId) open(null);
  }
  // Another collection never keeps messages selected that people cannot see.
  const collection = JSON.stringify([
    query.folder,
    query.search,
    [...query.filters].sort(),
  ]);
  const shown = useRef(collection),
    countNews = useRef(false);
  useEffect(() => {
    if (shown.current === collection) return;
    shown.current = collection;
    setFailure(undefined);
    if (latest.current.selected.length) select([]);
    countNews.current = true;
  }, [collection]);
  // Reads out how many messages match, once the host has loaded them.
  useEffect(() => {
    if (!countNews.current || isLoading) return;
    countNews.current = false;
    if (total !== undefined) setNews(t("total", { count: total }));
  }, [collection, isLoading]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [collection, query.sort, query.page]);

  /* Focus */
  const place = useRef(0),
    scrolled = useRef(0),
    byPerson = useRef(false);
  const rows = () => [
    ...(root.current?.querySelectorAll<HTMLElement>(".nf-mail-open") ?? []),
  ];
  /** The row of a message, or the one that took its place. */
  function rowFor(wanted?: string) {
    const all = rows();
    return (
      all.find((row) => row.dataset.message === wanted) ??
      all[Math.min(place.current, all.length - 1)] ??
      list.current
    );
  }
  function open(next: string | null) {
    if ((next ?? "") === openId) return;
    byPerson.current = true;
    if (next) place.current = mail.findIndex((m) => m.id === next);
    choose(next ?? "");
    onSelect?.(next);
  }
  const isReading = !!openId || newMessage != null;
  const wasOpen = useRef("");
  useEffect(() => {
    const before = wasOpen.current;
    if (before === openId) return;
    wasOpen.current = openId;
    const moved = byPerson.current;
    byPerson.current = false;
    if (scroller.current) scroller.current.scrollTop = 0;
    // A narrow inbox shows the list or the message, not both.
    const active = document.activeElement;
    if (openId) {
      if (moved && !visible(list.current))
        reader.current?.focus({ preventScroll: true });
    } else if (active === document.body || reader.current?.contains(active)) {
      if (list.current) list.current.scrollTop = scrolled.current;
      if (moved) rowFor(before)?.focus();
    }
  }, [openId]);
  const wasEditing = useRef<"new" | "reply" | "">("");
  const editing =
    newMessage != null ? "new" : replyEditor != null ? "reply" : "";
  useEffect(() => {
    const before = wasEditing.current;
    wasEditing.current = editing;
    if (editing === "reply")
      reader.current
        ?.querySelector("[data-mail-editor]")
        ?.scrollIntoView({ block: "nearest" });
    if (!before || editing || document.activeElement !== document.body) return;
    if (before === "new") composeButton.current?.focus();
    else
      (
        reader.current?.querySelector<HTMLElement>(".nf-mail-reply button") ??
        reader.current
      )?.focus({ preventScroll: true });
  }, [editing]);

  // The name of the open message is read out once its content is there.
  const current = thread && thread.id === openId ? thread : null;
  const row = mail.find((m) => m.id === openId);
  const subjectOf = (text?: string) => text || t("noSubject");
  const subject = subjectOf(current?.subject ?? row?.subject);
  useEffect(() => {
    if (current) setNews(t("opened", { subject }));
  }, [current?.id]);

  /* Changes */
  const running = useRef(new Set<string>());
  function mark(ids: readonly string[], isBusy: boolean) {
    for (const each of ids)
      isBusy ? running.current.add(each) : running.current.delete(each);
    setPending(new Set(running.current));
  }
  const send = ({ kind, folder }: Change, ids: string[]): InboxActionResult => {
    switch (kind) {
      case "read":
      case "unread":
        return onReadChange?.(ids, kind === "read");
      case "star":
      case "unstar":
        return onStarChange?.(ids, kind === "star");
      case "archive":
        return onArchive?.(ids);
      case "move":
        return onMove?.(ids, folder!.id);
      case "delete":
        return onDelete?.(ids, { permanent });
    }
  };
  /** Rejects when nothing was deleted, because the dialog shows that. */
  async function run(changeOf: Change, wanted: readonly string[]) {
    const ids = wanted.filter((each) => !running.current.has(each));
    if (!ids.length) return;
    place.current = Math.max(
      0,
      mail.findIndex((m) => ids.includes(m.id)),
    );
    setFailure(undefined);
    mark(ids, true);
    let failed: string[];
    try {
      const outcome = await send(changeOf, ids);
      failed = outcome ? ids.filter((i) => outcome.failed.includes(i)) : [];
    } catch {
      failed = ids;
    }
    mark(ids, false);
    const done = ids.filter((each) => !failed.includes(each));
    const { kind, folder } = changeOf;
    if (done.length) {
      setNews(
        t(`done${capital(kind)}`, {
          count: done.length,
          folder: folder?.label ?? "",
        }),
      );
      if (/archive|move|delete/.test(kind)) {
        const { selected, openId } = latest.current;
        if (selected.some((each) => done.includes(each)))
          select(selected.filter((each) => !done.includes(each)));
        if (done.includes(openId)) open(null);
      }
    }
    if (!failed.length) return;
    if (kind === "delete" && !done.length) throw Error();
    setFailure({ ...changeOf, ids: failed });
  }
  /** Keeps the focus near the messages when their controls disappear. */
  const act = (
    changeOf: Change,
    ids: readonly string[],
    button?: HTMLElement | null,
  ) =>
    void keepFocus(
      root.current,
      () => run(changeOf, ids),
      () =>
        visible(button)
          ? button
          : visible(list.current)
            ? rowFor()
            : reader.current,
    );
  const known = (ids: readonly string[], key: "read" | "starred") =>
    ids.every((each) =>
      each === openId && !mail.some((m) => m.id === each)
        ? current?.[key]
        : mail.find((m) => m.id === each)?.[key],
    );
  const targets = folders.filter(
    (f) =>
      f.id !== query.folder &&
      (f.canMoveTo ??
        (f.kind !== "label" &&
          !/^(sent|drafts|starred|trash)$/.test(f.role ?? ""))),
  );
  const canArchive = onArchive && folder?.role !== "archive";
  /** The same buttons for the selection and for the open message. */
  const actions = (ids: readonly string[]) => {
    const read = known(ids, "read"),
      starred = known(ids, "starred");
    const busy = ids.some((each) => pending.has(each)) || undefined;
    return (
      <>
        {canArchive && (
          <MailButton
            icon="archive"
            tip={t("archive")}
            aria-busy={busy}
            onClick={(e) => act({ kind: "archive" }, ids, e.currentTarget)}
          />
        )}
        {onMove && targets.length > 0 && (
          <MoveMenu
            t={t}
            targets={targets}
            busy={!!busy}
            onMove={(target, button) =>
              act({ kind: "move", folder: target }, ids, button)
            }
          />
        )}
        {onReadChange && (
          <MailButton
            icon={read ? "unread" : "read"}
            tip={t(read ? "markUnread" : "markRead")}
            aria-busy={busy}
            onClick={(e) =>
              act({ kind: read ? "unread" : "read" }, ids, e.currentTarget)
            }
          />
        )}
        {onStarChange && (
          <MailButton
            icon="starred"
            tip={t(starred ? "unstar" : "star")}
            className={starred ? "nf-mail-starred" : ""}
            aria-busy={busy}
            onClick={(e) =>
              act({ kind: starred ? "unstar" : "star" }, ids, e.currentTarget)
            }
          />
        )}
        {onDelete && (
          <MailButton
            icon="trash"
            tip={t("delete")}
            data-destructive
            aria-busy={busy}
            onClick={() => setDeleting([...ids])}
          />
        )}
      </>
    );
  };

  /* Selection */
  const pageIds = mail.map((m) => m.id);
  const onPage = pageIds.filter((each) => selected.includes(each));
  const allOnPage = pageIds.length > 0 && onPage.length === pageIds.length;
  const canSelect = !!(
    canArchive ||
    onMove ||
    onReadChange ||
    onStarChange ||
    onDelete ||
    onSelectionChange
  );
  const anchor = useRef("");
  function toggleRow(each: string, range: boolean) {
    const adds = !selected.includes(each);
    const from = pageIds.indexOf(anchor.current),
      to = pageIds.indexOf(each);
    anchor.current = each;
    const ids =
      range && from >= 0
        ? pageIds.slice(Math.min(from, to), Math.max(from, to) + 1)
        : [each];
    const rest = selected.filter((other) => !ids.includes(other));
    select(adds ? [...rest, ...ids] : rest);
  }

  /* Keyboard */
  const tabbable = pageIds.includes(cursor)
    ? cursor
    : pageIds.includes(openId)
      ? openId
      : pageIds[0];
  function moveInList(e: KeyboardEvent<HTMLUListElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const control = (e.target as HTMLElement).closest<HTMLElement>(
      "[data-nav]",
    );
    const item = control?.closest("li");
    if (!control || !item) return;
    const items = [...e.currentTarget.children];
    const at = items.indexOf(item);
    const next = {
      ArrowUp: at - 1,
      ArrowDown: at + 1,
      Home: 0,
      End: items.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items[next]
      ?.querySelector<HTMLElement>(`[data-nav="${control.dataset.nav}"]`)
      ?.focus();
  }
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const at = e.target as HTMLElement;
    if (
      e.defaultPrevented ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.nativeEvent.isComposing ||
      at.closest("dialog, [data-mail-editor], [contenteditable]") ||
      at.matches("textarea, select, input:not([type=checkbox])")
    )
      return;
    const inReader = !!reader.current?.contains(at);
    if (e.key === "Escape") {
      if (openId && (inReader || !selected.length)) open(null);
      else if (selected.length) select([]);
      else return;
      e.stopPropagation();
      return;
    }
    if (!shortcuts || e.repeat) return;
    const own = at.closest<HTMLElement>("[data-id]")?.dataset.id;
    const ids =
      inReader && openId
        ? [openId]
        : selected.length
          ? selected
          : own
            ? [own]
            : [];
    const last = current?.messages[current.messages.length - 1];
    const key = e.key.toLowerCase();
    let action: (() => void) | undefined | false | "" | null;
    if (key === "/")
      action = () =>
        visible(search.current) ? search.current!.focus() : undefined;
    else if (key === "c") action = onCompose;
    else if (key === "r")
      action = last && !last.draft && onReply && (() => onReply(last));
    else if (key === "x")
      action = own && canSelect && (() => toggleRow(own, false));
    else if (ids.length) {
      if (key === "e")
        action = canArchive && (() => act({ kind: "archive" }, ids));
      else if (key === "u")
        action =
          onReadChange &&
          (() =>
            act({ kind: known(ids, "read") ? "unread" : "read" }, ids, at));
      else if (key === "s")
        action =
          onStarChange &&
          (() =>
            act({ kind: known(ids, "starred") ? "unstar" : "star" }, ids, at));
      else if (key === "delete")
        action = onDelete && (() => setDeleting([...ids]));
    }
    if (!action) return;
    e.preventDefault();
    action();
  }
  const keys: [string, string | undefined | false][] = [
    ["↑ ↓", t("shortcutRows")],
    ["X", canSelect && t("shortcutSelect")],
    ["/", t("shortcutSearch")],
    ["E", !!onArchive && t("archive")],
    ["U", !!onReadChange && t("shortcutRead")],
    ["S", !!onStarChange && t("shortcutStar")],
    [t("deleteKey"), !!onDelete && t("delete")],
    ["R", !!onReply && t("reply")],
    ["C", !!onCompose && t("compose")],
    [t("escapeKey"), t("shortcutClose")],
  ];

  /* Parts */
  const time = now === undefined ? undefined : mailTime(now);
  const labelNames = (ids: readonly string[] = []) =>
    ids.map((each) => folders.find((f) => f.id === each)?.label ?? each);
  const isEmpty = mail.length === 0;
  const start = (query.page - 1) * pageSize + 1;
  const end = start + mail.length - 1;
  const count = (n: number) => formatNumber(n, locale);
  const more = hasNext ?? (total !== undefined && end < total);
  const groups = [
    { label: undefined, items: folders.filter((f) => f.kind !== "label") },
    { label: t("labels"), items: folders.filter((f) => f.kind === "label") },
  ];

  const renderRow = (m: InboxMessage) => {
    const isOpen = m.id === openId;
    const names = labelNames(m.labels);
    const sentAt = mailTime(m.sentAt);
    const title = subjectOf(m.subject);
    const tab = m.id === tabbable ? 0 : -1;
    const content = (
      <>
        <span className="nf-mail-line">
          <span className="nf-mail-from">
            {!m.read && (
              <span className="nf-visually-hidden">{t("isUnread")} </span>
            )}
            {toRecipients && m.to?.length
              ? t("recipients", { names: m.to.map(nameOf).join(", ") })
              : nameOf(m.from)}
          </span>
          {(m.threadCount ?? 0) > 1 && (
            <span className="nf-mail-count">
              <span aria-hidden="true">{number(m.threadCount!)}</span>
              <span className="nf-visually-hidden">
                {t("threadCount", { count: m.threadCount! })}
              </span>
            </span>
          )}
          <span className="nf-mail-time">
            {sentAt === undefined ? (
              t("unknownTime")
            ) : (
              <time
                dateTime={new Date(sentAt).toISOString()}
                title={new Date(sentAt).toISOString()}
              >
                {rowTime(sentAt, time, locale, timeZone)}
              </time>
            )}
          </span>
        </span>
        <span className="nf-mail-line">
          <span className="nf-mail-subject">{title}</span>
          {!!m.attachmentCount && (
            <span className="nf-mail-clip">
              <MailIcon name="attachment" />
              <span className="nf-visually-hidden">
                {t("attachments", { count: m.attachmentCount })}
              </span>
            </span>
          )}
        </span>
        {m.snippet && <span className="nf-mail-snippet">{m.snippet}</span>}
        {names.length > 0 && (
          <span className="nf-mail-labels">
            {names.map((name) => (
              <span key={name} className="nf-badge">
                {name}
              </span>
            ))}
          </span>
        )}
      </>
    );
    const shared = {
      className: "nf-mail-open",
      "data-message": m.id,
      "data-nav": "open",
      "aria-current": isOpen || undefined,
      tabIndex: tab,
    };
    return (
      <li
        key={m.id}
        data-id={m.id}
        data-unread={!m.read || undefined}
        data-open={isOpen || undefined}
        data-selected={selected.includes(m.id) || undefined}
        aria-busy={pending.has(m.id) || undefined}
        onFocus={() => setCursor(m.id)}
      >
        {canSelect && (
          <label className="nf-mail-check">
            <input
              type="checkbox"
              className="nf-checkbox"
              data-nav="select"
              tabIndex={tab}
              aria-label={t("select", { subject: title })}
              checked={selected.includes(m.id)}
              onChange={(e) =>
                toggleRow(m.id, (e.nativeEvent as MouseEvent).shiftKey)
              }
            />
          </label>
        )}
        {messageHref ? (
          <Link
            {...shared}
            href={messageHref(m.id)}
            onClick={intercept(() => open(m.id))}
          >
            {content}
          </Link>
        ) : (
          <button type="button" {...shared} onClick={() => open(m.id)}>
            {content}
          </button>
        )}
        {onStarChange ? (
          <MailButton
            icon="starred"
            tip={t(m.starred ? "unstar" : "star")}
            aria-label={t("starOf", { subject: title })}
            aria-pressed={!!m.starred}
            aria-busy={pending.has(m.id) || undefined}
            className={"nf-mail-star" + (m.starred ? " nf-mail-starred" : "")}
            data-nav="star"
            tabIndex={tab}
            onClick={(e) =>
              act(
                { kind: m.starred ? "unstar" : "star" },
                [m.id],
                e.currentTarget,
              )
            }
          />
        ) : (
          m.starred && (
            <span
              className="nf-mail-star nf-mail-starred"
              title={t("isStarred")}
            >
              <MailIcon name="starred" />
              <span className="nf-visually-hidden">{t("isStarred")}</span>
            </span>
          )
        )}
      </li>
    );
  };

  const listPane = (
    <div className="nf-mail-list">
      <div className="nf-mail-bar">
        <Heading className="nf-mail-title">{folderName}</Heading>
        <Select
          className="nf-mail-folder"
          aria-label={t("folder")}
          value={query.folder}
          onChange={(e) => openFolder(e.target.value)}
        >
          {!folder && <option value={query.folder}>{query.folder}</option>}
          {groups.map(({ label, items }) => {
            const options = items.map((f) => (
              <option key={f.id} value={f.id}>
                {f.unread
                  ? t("folderUnread", { folder: f.label, count: f.unread })
                  : f.label}
              </option>
            ));
            return label
              ? options.length > 0 && (
                  <optgroup key={label} label={label}>
                    {options}
                  </optgroup>
                )
              : options;
          })}
        </Select>
        <span className="nf-mail-total">
          {total !== undefined && t("total", { count: total })}
        </span>
        {shortcuts && (
          <MailButton
            icon="keyboard"
            tip={t("shortcuts")}
            className="nf-mail-keys"
            onClick={() => setShowKeys(true)}
          />
        )}
        {onCompose && (
          <Button
            ref={composeButton}
            size="small"
            tone="primary"
            icon={<MailIcon name="drafts" />}
            onClick={onCompose}
          >
            {t("compose")}
          </Button>
        )}
      </div>
      <TextInput
        ref={search}
        type="search"
        aria-label={t("search")}
        placeholder={t("search")}
        value={draft}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) change({});
        }}
      />
      <div className="nf-mail-bar">
        {canSelect && (
          <label className="nf-mail-check">
            <input
              type="checkbox"
              className="nf-checkbox"
              aria-label={t("selectPage")}
              checked={allOnPage}
              // Stays focusable, and does nothing without messages.
              aria-disabled={isEmpty || undefined}
              ref={(box) => {
                if (box) box.indeterminate = !allOnPage && onPage.length > 0;
              }}
              onChange={() => {
                const rest = selected.filter((each) => !pageIds.includes(each));
                select(allOnPage ? rest : [...rest, ...pageIds]);
              }}
            />
          </label>
        )}
        {/* With keys, a button never turns into another one with the focus. */}
        {selected.length > 0 ? (
          <div
            key="actions"
            role="group"
            aria-label={t("actions")}
            className="nf-mail-bar"
          >
            <strong>{t("selected", { count: selected.length })}</strong>
            {actions(selected)}
            <MailButton
              icon="clear"
              tip={t("clear")}
              onClick={() =>
                void keepFocus(
                  root.current,
                  async () => select([]),
                  () => rowFor(cursor),
                )
              }
            />
          </div>
        ) : (
          <div key="filters" className="nf-mail-bar">
            {filters.length > 0 && (
              <div
                role="group"
                aria-label={t("filters")}
                className="nf-mail-filters"
              >
                {filters.map((filter) => {
                  const isOn = query.filters.includes(filter);
                  const props = {
                    "aria-pressed": isOn,
                    onClick: () =>
                      change({
                        filters: isOn
                          ? query.filters.filter((f) => f !== filter)
                          : [...query.filters, filter],
                      }),
                  };
                  return filter === "unread" ? (
                    <Button key={filter} size="small" {...props}>
                      {t("unreadOnly")}
                    </Button>
                  ) : (
                    <MailButton
                      key={filter}
                      icon={filter === "starred" ? "starred" : "attachment"}
                      tip={t(filterNames[filter])}
                      {...props}
                    />
                  );
                })}
              </div>
            )}
            <Select
              className="nf-mail-sort"
              aria-label={t("sort")}
              value={query.sort}
              onChange={(e) =>
                change({ sort: e.target.value as InboxQuery["sort"] })
              }
            >
              <option value="newest">{t("newest")}</option>
              <option value="oldest">{t("oldest")}</option>
            </Select>
          </div>
        )}
      </div>
      <LiveMessage className="nf-mail-note">
        {selected.length > onPage.length
          ? t("elsewhere", { count: selected.length - onPage.length })
          : allOnPage && total !== undefined && total > selected.length
            ? t("pageSelected", { count: onPage.length, total })
            : null}
      </LiveMessage>
      {failure && (
        <Notice
          tone="danger"
          role="alert"
          actions={
            <>
              <Button size="small" onClick={() => act(failure, failure.ids)}>
                {t("retry")}
              </Button>
              <Button
                size="small"
                onClick={() =>
                  void keepFocus(
                    root.current,
                    async () => setFailure(undefined),
                    () => rowFor(cursor),
                  )
                }
              >
                {t("dismiss")}
              </Button>
            </>
          }
        >
          {t(`failed${capital(failure.kind)}`, {
            count: failure.ids.length,
            folder: failure.folder?.label ?? "",
          })}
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
      <ul
        ref={list}
        className="nf-mail-rows"
        aria-label={t("list", { folder: folderName })}
        aria-busy={isLoading || undefined}
        tabIndex={-1}
        onKeyDown={moveInList}
        onScroll={(e) => {
          if (visible(e.currentTarget))
            scrolled.current = e.currentTarget.scrollTop;
        }}
      >
        {mail.map(renderRow)}
        {isEmpty &&
          isLoading &&
          Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="nf-mail-skeleton">
              <Skeleton label={i ? undefined : t("loading")} />
              <Skeleton />
            </li>
          ))}
      </ul>
      {isEmpty && !isLoading && !error && (
        <EmptyState
          className="nf-mail-blank"
          title={t(isFiltered ? "noMatches" : "empty", { folder: folderName })}
          description={t(isFiltered ? "noMatchesHint" : "emptyHint")}
          actions={
            isFiltered && (
              <Button
                onClick={() => {
                  setDraft("");
                  change({ filters: [] }, "");
                  search.current?.focus();
                }}
              >
                {t("clearFilters")}
              </Button>
            )
          }
        />
      )}
      {(!isEmpty || query.page > 1) && (more || query.page > 1) && (
        <Pagination
          className="nf-foot"
          label={t("pages")}
          page={query.page}
          hasNext={more}
          onPageChange={(page) => change({ page })}
          summary={
            isEmpty
              ? undefined
              : total === undefined
                ? t("range", { start: count(start), end: count(end) })
                : t("rangeOf", {
                    start: count(start),
                    end: count(end),
                    total: count(total),
                  })
          }
        />
      )}
    </div>
  );

  const readingPane = (
    <div
      ref={reader}
      className="nf-mail-reader"
      role="region"
      tabIndex={-1}
      aria-label={openId && newMessage == null ? subject : t("reading")}
      aria-busy={isThreadLoading || undefined}
    >
      {newMessage != null ? (
        <div className="nf-mail-scroll" data-mail-editor>
          {newMessage}
        </div>
      ) : !openId ? (
        <EmptyState
          className="nf-mail-blank"
          title={t("nothingOpen")}
          description={t("nothingOpenHint")}
        />
      ) : (
        <>
          <div className="nf-mail-bar nf-mail-reader-bar">
            <MailButton
              icon="back"
              tip={t("back")}
              onClick={() => open(null)}
            />
            <div
              role="group"
              aria-label={t("messageActions")}
              className="nf-mail-bar"
            >
              {(row || current) && actions([openId])}
            </div>
          </div>
          <div ref={scroller} className="nf-mail-scroll">
            {(row || current) && (
              <div className="nf-mail-subject-line">
                <Subject className="nf-mail-title">{subject}</Subject>
                {labelNames(current?.labels ?? row?.labels).map((name) => (
                  <span key={name} className="nf-badge">
                    {name}
                  </span>
                ))}
              </div>
            )}
            {!!threadError && (
              <Notice
                tone="danger"
                role="alert"
                actions={
                  onRetryThread && (
                    <Button size="small" onClick={onRetryThread}>
                      {t("retry")}
                    </Button>
                  )
                }
              >
                {threadError}
              </Notice>
            )}
            {current ? (
              <ThreadView
                key={current.id}
                t={t}
                thread={current}
                onReply={onReply}
                onReplyAll={onReplyAll}
                onForward={onForward}
                onEditDraft={onEditDraft}
                editor={replyEditor}
                onDownload={onDownload}
                remoteImages={remoteImages}
              />
            ) : isThreadLoading ? (
              <div className="nf-mail-loading">
                <Skeleton label={t("loadingThread")} />
                <Skeleton />
                <Skeleton />
              </div>
            ) : (
              !threadError && (
                <EmptyState
                  title={t("notFound")}
                  description={t("notFoundHint")}
                />
              )
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <div
      role="region"
      aria-label={t("title")}
      {...rootAttributes(host, "inbox", "nf-box nf-inbox")}
      ref={root}
      data-layout={layout}
      data-reading={isReading || undefined}
      onKeyDown={onKeyDown}
    >
      <LiveMessage className="nf-visually-hidden">{news}</LiveMessage>
      <div className="nf-inbox-panes">
        {layout === "auto" && (
          <nav className="nf-mail-folders" aria-label={t("folders")}>
            {groups.map(
              ({ label, items }, i) =>
                items.length > 0 && (
                  <div key={i}>
                    {label && <div id={id + "-labels"}>{label}</div>}
                    <ul aria-labelledby={label && id + "-labels"}>
                      {items.map((f) => (
                        <li key={f.id}>
                          <button
                            type="button"
                            aria-current={f.id === query.folder || undefined}
                            onClick={() => openFolder(f.id)}
                          >
                            <MailIcon name={folderIcon(f)} />
                            <span>{f.label}</span>
                            {!!f.unread && (
                              <span className="nf-badge">
                                <span aria-hidden="true">
                                  {number(f.unread)}
                                </span>
                                <span className="nf-visually-hidden">
                                  {t("unread", { count: f.unread })}
                                </span>
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ),
            )}
          </nav>
        )}
        {listPane}
        {readingPane}
      </div>
      {deleting && (
        <ConfirmDialog
          title={t("deleteTitle", { count: deleting.length })}
          description={
            permanent
              ? t("deleteForGood")
              : t("deleteToTrash", { folder: trash.label })
          }
          confirmLabel={t("delete")}
          cancelLabel={t("cancel")}
          tone="danger"
          errorMessage={t("deleteFailed")}
          onCancel={() => setDeleting(undefined)}
          onConfirm={() =>
            keepFocus(
              root.current,
              async () => {
                await run({ kind: "delete" }, deleting);
                setDeleting(undefined);
              },
              () => (visible(list.current) ? rowFor() : reader.current),
            )
          }
        />
      )}
      {showKeys && (
        <Dialog
          title={t("shortcuts")}
          description={t("shortcutsHint")}
          onClose={() => setShowKeys(false)}
          footer={
            <Button onClick={() => setShowKeys(false)}>{t("close")}</Button>
          }
        >
          <dl className="nf-review">
            {keys.map(
              ([key, label]) =>
                label && (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>
                      <kbd className="nf-key">{key}</kbd>
                    </dd>
                  </div>
                ),
            )}
          </dl>
        </Dialog>
      )}
    </div>
  );
}
