import { formatDate, isDay, isInstant } from "./format-message.js";

export type InboxAddress = { address: string; name?: string };
/** Metadata only. The host serves the file. */
export type InboxAttachment = {
  id: string;
  name: string;
  /** Media type, such as "application/pdf". */
  type?: string;
  bytes?: number;
};
export type InboxFolderRole =
  "inbox" | "sent" | "drafts" | "starred" | "archive" | "spam" | "trash";
export type InboxFolder = {
  id: string;
  label: string;
  /** Labels are listed apart from the folders. Defaults to "folder". */
  kind?: "folder" | "label";
  /**
   * Picks the icon. "sent" and "drafts" list recipients in place of senders, and
   * onDelete outside "trash" moves messages there.
   */
  role?: InboxFolderRole;
  /** Counted by the host. */
  unread?: number;
  /**
   * Whether people can move messages here. Defaults to true, except for labels
   * and for the sent, drafts, starred and trash folders.
   */
  canMoveTo?: boolean;
};
/** One row of the list, which can stand for a conversation. */
export type InboxMessage = {
  id: string;
  from: InboxAddress;
  to?: readonly InboxAddress[];
  subject: string;
  /** Short plain text from the start of the message. */
  snippet?: string;
  /** ISO time with a zone, or milliseconds. */
  sentAt: string | number;
  read?: boolean;
  starred?: boolean;
  /** IDs of the labels in folders. */
  labels?: readonly string[];
  attachmentCount?: number;
  /** Conversation of the message, for the host. */
  threadId?: string;
  /** Number of messages in the conversation. Shown from two. */
  threadCount?: number;
};
/** A message with its content, inside the open conversation. */
export type InboxThreadMessage = {
  id: string;
  from: InboxAddress;
  to: readonly InboxAddress[];
  cc?: readonly InboxAddress[];
  sentAt: string | number;
  read?: boolean;
  draft?: boolean;
  /** Plain text. Shown first when there is also HTML. */
  text?: string;
  /**
   * HTML that your server has sanitized. It is shown in a sandboxed frame
   * without scripts, forms or remote content.
   */
  sanitizedHtml?: string;
  attachments?: readonly InboxAttachment[];
};
/** What the reading panel shows. A single message is a list of one. */
export type InboxThread = {
  /** ID of the row that it belongs to. */
  id: string;
  subject: string;
  read?: boolean;
  starred?: boolean;
  labels?: readonly string[];
  /** Oldest first. */
  messages: readonly InboxThreadMessage[];
};
export type InboxFilter = "unread" | "starred" | "attachments";
/** Plain data for a request, a URL or a saved view. */
export type InboxQuery = {
  /** ID of a folder or a label. */
  folder: string;
  search: string;
  filters: readonly InboxFilter[];
  sort: "newest" | "oldest";
  /** Starts at 1. */
  page: number;
};
/** Resolve with the IDs that did not change when only some of them failed. */
export type InboxOutcome = { failed: readonly string[] };

/** Undefined for text that would depend on the time zone of the machine. */
export function mailTime(value: string | number) {
  if (typeof value === "string" && !isInstant(value) && !isDay(value))
    return undefined;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? undefined : time;
}
/** The time for a row: as short as the current time of the host allows. */
export function rowTime(
  time: number,
  now: number | undefined,
  locale: string,
  timeZone: string,
) {
  const date = { month: "short", day: "numeric" } as const;
  const clock = {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  } as const;
  const show = (value: number, options: Intl.DateTimeFormatOptions) =>
    formatDate(value, locale, { timeZone, ...options });
  if (now === undefined) return show(time, { ...date, ...clock });
  const year = { year: "numeric" } as const;
  const shared = (options: Intl.DateTimeFormatOptions) =>
    show(time, options) === show(now, options);
  if (shared({ ...year, ...date })) return show(time, clock);
  return show(time, shared(year) ? date : { ...year, ...date });
}

/** Without the characters that reverse text, which can disguise a file type. */
export const plainName = (text: string) =>
  text.replace(/[\u202a-\u202e\u2066-\u2069]/g, "");
export const nameOf = ({ name, address }: InboxAddress) =>
  plainName(name || address);

/** Attributes and styles that make a browser load something from a server. */
export const hasRemoteImages = (html: string) =>
  /(?:src|srcset|poster|background)\s*=\s*["']?\s*(?:https?:)?\/\/|url\(\s*["']?\s*(?:https?:)?\/\//i.test(
    html,
  );
/**
 * The document of the sandboxed frame. The policy comes first, so the message
 * cannot loosen it. The host has sanitized the HTML, and this is the second line
 * of defense.
 */
export const mailDocument = (html: string, remoteImages: boolean) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:${remoteImages ? " https:" : ""}; base-uri 'none'; form-action 'none'"><meta name="referrer" content="no-referrer"><meta http-equiv="x-dns-prefetch-control" content="off"><base target="_blank"><style>body{margin:12px;font:14px/1.5 system-ui,sans-serif;color:#171717;background:#fff;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style></head><body>${html}</body></html>`;
