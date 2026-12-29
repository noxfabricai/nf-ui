"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Button,
  Field,
  Inbox,
  TextArea,
  TextInput,
  type InboxProps,
  type InboxThreadMessage,
} from "@noxfabric/ui";
import {
  findMail,
  firstQuery,
  me,
  now,
  pageSize,
  storedMail,
  toThread,
  type StoredMail,
} from "./mail-data";

const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

type Draft = {
  kind: "new" | "reply" | "forward";
  to: string;
  subject: string;
  body: string;
  /** The conversation it answers, or the stored draft it continues. */
  mailId?: string;
};
/** A plain draft form. It only checks the fields and calls onSend. */
function Composer({
  draft,
  onSend,
  onDiscard,
}: {
  draft: Draft;
  onSend: (draft: Draft) => Promise<void>;
  onDiscard: () => void;
}) {
  const [value, setValue] = useState(draft),
    [errors, setErrors] = useState<{ to?: string; body?: string }>({}),
    [failed, setFailed] = useState(false),
    [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const set = (patch: Partial<Draft>) => setValue({ ...value, ...patch });
  useEffect(() => {
    // A reply has its recipient, so writing starts in the message.
    form.current
      ?.querySelector<HTMLElement>(draft.to ? "textarea" : "input")
      ?.focus();
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const problems = {
      ...(!/^\S+@\S+\.\S+(,\s*\S+@\S+\.\S+)*$/.test(value.to.trim()) && {
        to: "Enter an email address, such as name@example.com.",
      }),
      ...(!value.body.trim() && { body: "Write a message." }),
    };
    setErrors(problems);
    if (problems.to || problems.body) {
      form.current
        ?.querySelector<HTMLElement>(problems.to ? "input" : "textarea")
        ?.focus();
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await onSend(value);
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  const title = { new: "New message", reply: "Reply", forward: "Forward" };
  return (
    <form
      ref={form}
      className="nf-stack"
      aria-label={title[draft.kind]}
      noValidate
      onSubmit={submit}
    >
      <strong>{title[draft.kind]}</strong>
      <Field label="To" error={errors.to} required>
        <TextInput
          value={value.to}
          autoComplete="off"
          onChange={(e) => set({ to: e.target.value })}
        />
      </Field>
      {draft.kind !== "reply" && (
        <Field label="Subject">
          <TextInput
            value={value.subject}
            onChange={(e) => set({ subject: e.target.value })}
          />
        </Field>
      )}
      <Field label="Message" error={errors.body} required>
        <TextArea
          rows={draft.kind === "new" ? 10 : 5}
          value={value.body}
          onChange={(e) => set({ body: e.target.value })}
        />
      </Field>
      {failed && (
        <div role="alert">
          The message was not sent. Your text is still here.
        </div>
      )}
      <div className="nf-row" style={{ justifyContent: "flex-end" }}>
        <Button disabled={busy} onClick={onDiscard}>
          Discard
        </Button>
        <Button type="submit" tone="primary" isLoading={busy}>
          Send
        </Button>
      </div>
    </form>
  );
}

export type MailInboxProps = Pick<
  InboxProps,
  "layout" | "urlKey" | "className" | "style" | "headingLevel"
> & {
  /** Every change, load and send fails while it is on. */
  fail?: boolean;
  /** Shows the inbox before its first mail has arrived. */
  loading?: boolean;
  /** Starts with a mailbox that has no mail. */
  empty?: boolean;
};
/**
 * The host of the Inbox. It keeps the mail in memory and waits a moment, as a
 * mail API would. Nothing is sent, stored or downloaded.
 */
export function MailInbox({
  fail = false,
  loading = false,
  empty = false,
  ...props
}: MailInboxProps) {
  const [stored, setStored] = useState(storedMail),
    [query, setQuery] = useState(firstQuery),
    [openId, setOpenId] = useState<string | null>(null),
    [loadedId, setLoadedId] = useState<string | null>(null),
    [threadFailed, setThreadFailed] = useState(false),
    [draft, setDraft] = useState<Draft | null>(null),
    [note, setNote] = useState("");
  const failing = useRef(fail);
  failing.current = fail;
  const answer = async () => {
    await wait();
    if (failing.current) throw Error("The demo server refused the change");
  };

  // Loads the conversation, and drops the answer when another one was opened.
  const request = useRef(0);
  async function load(id: string | null) {
    const mine = ++request.current;
    setThreadFailed(false);
    setLoadedId(null);
    if (!id) return;
    try {
      await answer();
      if (mine === request.current) setLoadedId(id);
    } catch {
      if (mine === request.current) setThreadFailed(true);
    }
  }

  const mail = empty || loading ? [] : stored;
  const { rows, total, folders, page } = findMail(mail, query);
  const opened = mail.find((item) => item.id === loadedId);
  const patch = (
    ids: readonly string[],
    update: (item: StoredMail) => StoredMail,
  ) =>
    setStored((all) =>
      all.map((item) => (ids.includes(item.id) ? update(item) : item)),
    );
  const start =
    (kind: "reply" | "forward", all = false) =>
    (message: InboxThreadMessage) => {
      const others = [
        message.from,
        ...(all ? [...message.to, ...(message.cc ?? [])] : []),
      ]
        .map((person) => person.address)
        .filter((address) => address !== me.address);
      setDraft({
        kind,
        mailId: openId!,
        to: kind === "reply" ? [...new Set(others)].join(", ") : "",
        subject: (kind === "reply" ? "Re: " : "Fwd: ") + opened?.subject,
        body: kind === "reply" ? "" : "\n\n" + (message.text ?? ""),
      });
    };
  async function send(value: Draft) {
    await answer();
    const message: InboxThreadMessage = {
      id: "sent-" + stored.length + "-" + value.body.length,
      from: me,
      to: value.to.split(",").map((address) => ({ address: address.trim() })),
      sentAt: now,
      read: true,
      text: value.body,
    };
    if (value.kind === "reply")
      patch([value.mailId!], (item) => ({
        ...item,
        messages: [...item.messages, message],
      }));
    else
      setStored((all) => [
        ...all.filter(
          (item) => !(item.folder === "drafts" && item.id === value.mailId),
        ),
        {
          id: message.id,
          folder: "sent",
          subject: value.subject,
          messages: [message],
        },
      ]);
    setDraft(null);
    setNote("Simulated only: no mail was sent.");
  }
  const composer = draft && (
    <Composer
      key={draft.kind + draft.mailId}
      draft={draft}
      onSend={send}
      onDiscard={() => setDraft(null)}
    />
  );
  return (
    <>
      <Inbox
        {...props}
        folders={folders}
        mail={rows}
        query={{ ...query, page }}
        onQueryChange={setQuery}
        pageSize={pageSize}
        total={total}
        isLoading={loading}
        now={now}
        openId={props.urlKey ? undefined : openId}
        onOpenChange={(id) => {
          setOpenId(id);
          setDraft(null);
          void load(id);
        }}
        thread={opened && toThread(opened)}
        isThreadLoading={!!openId && !opened && !threadFailed}
        threadError={threadFailed && "The message could not be loaded."}
        onThreadRetry={() => load(openId)}
        onReadChange={async (ids, read) => {
          await answer();
          patch(ids, (item) => ({
            ...item,
            messages: item.messages.map((m) => ({ ...m, read })),
          }));
        }}
        onStarChange={async (ids, starred) => {
          await answer();
          patch(ids, (item) => ({ ...item, starred }));
        }}
        onArchive={async (ids) => {
          await answer();
          patch(ids, (item) => ({ ...item, folder: "archive" }));
        }}
        onMove={async (ids, folder) => {
          await answer();
          patch(ids, (item) => ({ ...item, folder }));
        }}
        onDelete={async (ids, { permanent }) => {
          await answer();
          if (permanent)
            setStored((all) => all.filter((item) => !ids.includes(item.id)));
          else patch(ids, (item) => ({ ...item, folder: "trash" }));
        }}
        onCompose={() =>
          setDraft({ kind: "new", to: "", subject: "", body: "" })
        }
        onReply={start("reply")}
        onReplyAll={start("reply", true)}
        onForward={start("forward")}
        onEditDraft={(message) =>
          setDraft({
            kind: "new",
            mailId: openId!,
            to: message.to.map((person) => person.address).join(", "),
            subject: opened?.subject ?? "",
            body: message.text ?? "",
          })
        }
        newMessage={draft?.kind === "new" ? composer : undefined}
        replyEditor={draft && draft.kind !== "new" ? composer : undefined}
        remoteImages="ask"
        onDownload={async (file) => {
          await answer();
          setNote(`Simulated only: ${file.name} was not downloaded.`);
        }}
      />
      <div role="status" className="nf-supporting">
        {note}
      </div>
    </>
  );
}
