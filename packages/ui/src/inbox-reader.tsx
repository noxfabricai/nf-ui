"use client";
import { useRef, useState, type ReactNode } from "react";
import type * as english from "./catalog.js";
import { keepFocus } from "./focus.js";
import { describeTime, formatNumber } from "./format-message.js";
import {
  hasRemoteImages,
  mailDocument,
  mailTime,
  nameOf,
  plainName,
  type InboxAddress,
  type InboxAttachment,
  type InboxThread,
  type InboxThreadMessage,
} from "./inbox-models.js";
import { MailIcon } from "./inbox-parts.js";
import { useLocale } from "./locale.js";
import type { Translate } from "./model-messages.js";
import { Button } from "./primitives.js";

type Download = (
  attachment: InboxAttachment,
  message: InboxThreadMessage,
) => void | Promise<void>;
type Shared = {
  t: Translate<typeof english.Inbox>;
  onDownload?: Download;
  remoteImages: "block" | "ask";
};
export type ThreadViewProps = Shared & {
  thread: InboxThread;
  onReply?: (message: InboxThreadMessage) => void;
  onReplyAll?: (message: InboxThreadMessage) => void;
  onForward?: (message: InboxThreadMessage) => void;
  onEditDraft?: (message: InboxThreadMessage) => void;
  /** Takes the place of the reply buttons. */
  editor?: ReactNode;
};

/** Render it with the ID of the thread as its key. */
export function ThreadView({
  thread,
  onReply,
  onReplyAll,
  onForward,
  onEditDraft,
  editor,
  ...shared
}: ThreadViewProps) {
  const { t } = shared;
  const { messages } = thread;
  const last = messages[messages.length - 1];
  // Marking a message as read, or a reply that arrives, does not close it.
  const [opened] = useState(
    () =>
      new Set(messages.filter((m) => !m.read || m === last).map((m) => m.id)),
  );
  const [toggled, toggle] = useState<Record<string, boolean>>({});
  const isOpen = (m: InboxThreadMessage) =>
    messages.length === 1 ||
    (toggled[m.id] ?? (m === last || opened.has(m.id)));
  const allOpen = messages.every(isOpen);
  const others = last ? last.to.length + (last.cc?.length ?? 0) : 0;
  const action = (
    name: "reply" | "replyAll" | "forward",
    run?: (message: InboxThreadMessage) => void,
  ) =>
    run && (
      <Button icon={<MailIcon name={name} />} onClick={() => run(last)}>
        {t(name)}
      </Button>
    );
  return (
    <>
      {messages.length > 1 && (
        <div className="nf-mail-thread-head">
          <span>{t("threadCount", { count: messages.length })}</span>
          <Button
            size="small"
            onClick={() =>
              toggle(Object.fromEntries(messages.map((m) => [m.id, !allOpen])))
            }
          >
            {t(allOpen ? "collapseAll" : "expandAll")}
          </Button>
        </div>
      )}
      <ol className="nf-mail-thread">
        {messages.map((message) => (
          <MessageView
            key={message.id}
            {...shared}
            message={message}
            open={isOpen(message)}
            onToggle={
              messages.length > 1
                ? () => toggle({ ...toggled, [message.id]: !isOpen(message) })
                : undefined
            }
          />
        ))}
      </ol>
      {editor != null ? (
        <div className="nf-mail-editor" data-mail-editor>
          {editor}
        </div>
      ) : last?.draft ? (
        onEditDraft && (
          <div className="nf-mail-reply">
            <Button
              tone="primary"
              icon={<MailIcon name="drafts" />}
              onClick={() => onEditDraft(last)}
            >
              {t("editDraft")}
            </Button>
          </div>
        )
      ) : (
        last &&
        (onReply || onReplyAll || onForward) && (
          <div className="nf-mail-reply">
            {action("reply", onReply)}
            {others > 1 && action("replyAll", onReplyAll)}
            {action("forward", onForward)}
          </div>
        )
      )}
    </>
  );
}

function MessageView({
  t,
  message,
  open,
  onToggle,
  onDownload,
  remoteImages,
}: Shared & {
  message: InboxThreadMessage;
  open: boolean;
  onToggle?: () => void;
}) {
  const { locale = "en-US", timeZone = "UTC" } = useLocale();
  const time = describeTime(mailTime(message.sentAt), locale, timeZone);
  const { from, to, cc = [], attachments = [] } = message;
  const head = (
    <>
      <span className="nf-mail-from">{nameOf(from)}</span>
      {!message.read && !message.draft && (
        <span className="nf-badge">{t("isUnread")}</span>
      )}
      {message.draft && <span className="nf-badge">{t("draft")}</span>}
      {!open && <span className="nf-mail-snippet">{message.text}</span>}
      <span className="nf-mail-time">
        {time ? (
          <time dateTime={time.exact} title={time.exact}>
            {time.date}
          </time>
        ) : (
          t("unknownTime")
        )}
      </span>
    </>
  );
  const people = (label: "from" | "to" | "cc", list: readonly InboxAddress[]) =>
    list.length > 0 && (
      <div>
        <dt>{t(label)}</dt>
        <dd>
          {list.map(({ name, address }, i) => (
            <span key={i}>
              <bdi>{plainName(name ? `${name} <${address}>` : address)}</bdi>
              {i < list.length - 1 && ", "}
            </span>
          ))}
        </dd>
      </div>
    );
  return (
    <li data-unread={!message.read || undefined}>
      {onToggle ? (
        <button
          type="button"
          className="nf-mail-head"
          aria-expanded={open}
          onClick={onToggle}
        >
          {head}
        </button>
      ) : (
        <div className="nf-mail-head">{head}</div>
      )}
      {open && (
        <div className="nf-mail-content">
          <dl className="nf-mail-people">
            {people("from", [from])}
            {people("to", to)}
            {people("cc", cc)}
          </dl>
          <MailBody t={t} message={message} remoteImages={remoteImages} />
          {attachments.length > 0 && (
            <Attachments
              t={t}
              message={message}
              attachments={attachments}
              onDownload={onDownload}
            />
          )}
        </div>
      )}
    </li>
  );
}

function MailBody({
  t,
  message: { from, text, sanitizedHtml: html },
  remoteImages,
}: Pick<Shared, "t" | "remoteImages"> & { message: InboxThreadMessage }) {
  const [formatted, setFormatted] = useState(!text);
  const [images, setImages] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  if (!html)
    return text ? (
      <div className="nf-mail-text" dir="auto">
        {text}
      </div>
    ) : (
      <div className="nf-muted">{t("noBody")}</div>
    );
  return (
    <>
      {formatted ? (
        <>
          {!images && hasRemoteImages(html) && (
            <div className="nf-mail-images">
              <span>{t("imagesBlocked")}</span>
              {remoteImages === "ask" && (
                <Button
                  size="small"
                  onClick={(e) =>
                    void keepFocus(
                      e.currentTarget.parentElement,
                      async () => setImages(true),
                      () => frame.current,
                    )
                  }
                >
                  {t("showImages")}
                </Button>
              )}
            </div>
          )}
          <iframe
            // Another document in the same frame would add to the history.
            key={String(images)}
            ref={frame}
            className="nf-mail-frame"
            title={t("bodyOf", { sender: nameOf(from) })}
            // Without scripts and without the origin of the page. Links open in
            // a new tab when people press them.
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer"
            srcDoc={mailDocument(html, images)}
          />
        </>
      ) : (
        <div className="nf-mail-text" dir="auto">
          {text}
        </div>
      )}
      {text && (
        <div>
          <Button size="small" onClick={() => setFormatted(!formatted)}>
            {t(formatted ? "showText" : "showFormatted")}
          </Button>
        </div>
      )}
    </>
  );
}

function fileSize(bytes: number, locale: string) {
  const step = Math.min(3, Math.floor(Math.log10(Math.max(1, bytes)) / 3));
  return formatNumber(bytes / 1000 ** step, locale, {
    style: "unit",
    unit: ["byte", "kilobyte", "megabyte", "gigabyte"][step],
    maximumFractionDigits: step > 1 ? 1 : 0,
  });
}
function Attachments({
  t,
  message,
  attachments,
  onDownload,
}: {
  t: Translate<typeof english.Inbox>;
  message: InboxThreadMessage;
  attachments: readonly InboxAttachment[];
  onDownload?: Download;
}) {
  const { locale = "en-US" } = useLocale();
  const root = useRef<HTMLUListElement>(null);
  const [states, setStates] = useState<Record<string, "busy" | "failed" | "">>(
    {},
  );
  async function download(file: InboxAttachment) {
    const set = (state: "busy" | "failed" | "") =>
      setStates((all) => ({ ...all, [file.id]: state }));
    set("busy");
    try {
      await onDownload!(file, message);
      set("");
    } catch {
      set("failed");
    }
  }
  return (
    <ul
      ref={root}
      className="nf-mail-files"
      aria-label={t("attachments", { count: attachments.length })}
    >
      {attachments.map((file) => (
        <li key={file.id}>
          <MailIcon name="attachment" />
          <bdi className="nf-mail-file">{plainName(file.name)}</bdi>
          {file.bytes !== undefined && (
            <span className="nf-muted">{fileSize(file.bytes, locale)}</span>
          )}
          {onDownload && (
            <Button
              size="small"
              isLoading={states[file.id] === "busy"}
              aria-label={t("downloadOf", { name: plainName(file.name) })}
              onClick={(e) => {
                const button = e.currentTarget;
                void keepFocus(
                  root.current,
                  () => download(file),
                  () => button,
                );
              }}
            >
              {t("download")}
            </Button>
          )}
          {states[file.id] === "failed" && (
            <div role="alert">{t("downloadFailed", { name: plainName(file.name) })}</div>
          )}
        </li>
      ))}
    </ul>
  );
}
