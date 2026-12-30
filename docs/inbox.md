# Build a mailbox with Inbox

Inbox shows mail or support messages in a console: folders, a list and a reading panel. It is a view. Your app loads the mail, decides what people may do, and sends every change to your backend.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/inbox-dark.png">
  <img src="assets/inbox-light.png" alt="An inbox with folders on the left, a list of messages in the middle, and an open conversation with two attachments on the right">
</picture>

Try it in the [component reference](https://noxfabricai.github.io/nf-ui/reference.html#Inbox) or in the [console demo](https://noxfabricai.github.io/nf-ui/console/?section=mail). Both use sample mail in memory.

## The data

`query` says what the list shows: the folder, search text, filters, order and page. Inbox calls `onQueryChange` with the next query. Load that page, then pass `query` and `mail` back together. The order of `mail` is the order on the screen.

| Prop | Holds |
| --- | --- |
| `folders` | Folders and labels with unread counts. `role` picks the icon and the rules: deleting in `trash` is final, and `sent` and `drafts` show the recipients. `kind: "label"` puts an entry under Labels |
| `mail` | One row per message or conversation, with a short `snippet`. Row IDs are what the callbacks receive |
| `total` or `hasNext` | How far the pages go. Use `hasNext` when counting is expensive |
| `thread` | The open conversation, oldest message first. Load it in `onOpenChange`. While it has another ID than the open message, it is not shown |

Times are ISO text with a zone, or milliseconds. They follow [LocaleProvider](../packages/ui/README.md#localization), and UTC without one. Pass `now` from your server to show the time alone for messages of the same day.

## Connect a backend

```tsx
"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Inbox,
  type InboxFolder,
  type InboxMessage,
  type InboxQuery,
  type InboxThread,
} from "@noxfabric/ui";

type Page = { folders: InboxFolder[]; mail: InboxMessage[]; total: number };
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api/mail" + path, init);
  if (!response.ok) throw new Error("The mail service did not answer");
  return response.json();
}

export function Mail() {
  const [query, setQuery] = useState<InboxQuery>({
    folder: "inbox",
    search: "",
    filters: [],
    sort: "newest",
    page: 1,
  });
  const [page, setPage] = useState<Page>({ folders: [], mail: [], total: 0 });
  const [state, setState] = useState<"loading" | "failed" | "">("loading");
  const [openId, setOpenId] = useState<string | null>(null);
  const [thread, setThread] = useState<InboxThread | null>(null);
  const [threadFailed, setThreadFailed] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setState("loading");
      try {
        const body = JSON.stringify(query);
        setPage(await request<Page>("/search", { method: "POST", body, signal }));
        setState("");
      } catch {
        if (!signal?.aborted) setState("failed");
      }
    },
    [query],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  useEffect(() => {
    setThreadFailed(false);
    if (!openId) return;
    const controller = new AbortController();
    request<InboxThread>("/threads/" + encodeURIComponent(openId), {
      signal: controller.signal,
    })
      .then(setThread)
      .catch(() => {
        if (!controller.signal.aborted) setThreadFailed(true);
      });
    return () => controller.abort();
  }, [openId]);

  // Rejects when the request fails. Inbox then offers a retry.
  const change = async (name: string, ids: readonly string[], value?: unknown) => {
    const result = await request<{ failed: string[] }>("/" + name, {
      method: "POST",
      body: JSON.stringify({ ids, value }),
    });
    await load();
    return result;
  };

  return (
    <Inbox
      {...page}
      query={query}
      onQueryChange={setQuery}
      isLoading={state === "loading"}
      error={state === "failed" && "The mail could not be loaded."}
      onRetry={() => load()}
      openId={openId}
      onOpenChange={setOpenId}
      thread={thread}
      isThreadLoading={thread?.id !== openId && !threadFailed}
      threadError={threadFailed && "The message could not be loaded."}
      onReadChange={(ids, read) => change("read", ids, read)}
      onArchive={(ids) => change("archive", ids)}
      onDelete={(ids, { permanent }) => change("delete", ids, permanent)}
    />
  );
}
```

The three outcomes of an action are:

- **It worked.** Pass the new data back, then resolve. The focus moves to the next message when the row is gone.
- **Part of it worked.** Resolve with `{ failed: ids }`. Those messages stay selected, and a notice offers a retry for them.
- **Nothing changed.** Reject. The list stays as it is, with the same notice. A failed delete is explained in its dialog.

Inbox shows no result before your backend confirms it. The affected rows are marked as busy until then.

Opening a message does not mark it as read. Call your own function in `onOpenChange` if you want that.

## Write and reply

`onCompose`, `onReply`, `onReplyAll`, `onForward` and `onEditDraft` tell your app what people want. Render your own form in `newMessage`, which covers the reading panel, or in `replyEditor`, which sits under the conversation. Set it back to `null` when it closes. Move the focus into your form when it opens. Inbox returns it afterwards.

Keep the text when sending fails, and ask before you discard a long draft, for example with [UnsavedChangesGuard](https://noxfabricai.github.io/nf-ui/reference.html#UnsavedChangesGuard).

## Security and privacy

Mail comes from strangers. Treat every field as untrusted.

- **Plain text first.** Pass `text` whenever there is a text part. It is shown as text, never as markup. Links in it are not clickable.
- **Sanitize HTML on your server** with a maintained sanitizer before you pass `sanitizedHtml`. Inbox does not sanitize it. As a second line of defense, it is shown in a sandboxed frame that has no scripts, forms, cookies or access to your page, and that has its own content security policy.
- **Images from other servers are blocked**, because they tell the sender when and where a message was opened. `remoteImages="ask"` adds a button that loads them for one message, without a referrer. Loading them through a proxy of your own protects people better.
- **Check attachments on your server.** `onDownload` only runs when people press Download. Serve files with `Content-Disposition: attachment` from another origin. Characters that reverse text are removed from names, so `exe` cannot look like `pdf`.
- **Do not pass secrets.** Leave out raw headers, tokens and internal IDs. Everything you pass reaches the browser.
- **Check permissions on your server** for each action. Hiding a control does not protect it.

If your site has a strict content security policy, see [what applies to the frame](content-security-policy.md).

## Layout

<img src="assets/inbox-phone.png" width="375" alt="The message list of the inbox at 375 pixels, with a menu for the mailbox in place of the folder column">

| Width of the inbox | Shows |
| --- | --- |
| From 960px | Folders, list and message |
| 640px to 959px | List and message, with a menu for the folder |
| Below 640px | The list, or the message with a button back to the list |

The width of the component counts, not that of the window. It is up to 720px high. Set another height with `style` or `className`. `layout="compact"` never shows the folder column. Rows are closer together in the compact density:

![The inbox in compact density with three selected messages and the bulk actions](assets/inbox-compact.png)

`urlKey="message"` keeps the open message in the address, so that Back closes it and a link opens it. With a router, use `messageHref` and `linkComponent` instead.

## Keyboard

Up, Down, Home and End move through the list, and Enter opens a message. These keys work while the focus is in the mailbox, and not while people type. Set `shortcuts={false}` if they collide with your own.

| Key | Does |
| --- | --- |
| X | Selects the message |
| Shift and click on a checkbox | Selects a range |
| / | Goes to the search |
| E, U, S, Delete | Archives, marks as read or unread, stars, or deletes the selected messages, or the one with the focus |
| R, C | Replies, or starts a new message |
| Escape | Closes the message, or clears the selection |

Changes, results of a search and opened messages are announced to screen readers. The [accessibility guide](accessibility.md) says what was tested.
