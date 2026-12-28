"use client";
import { useCallback, useRef, useState } from "react";
import {
  Button,
  DataTable,
  EmptyState,
  Field,
  LinkButton,
  PageHeader,
  Panel,
  Skeleton,
  TextInput,
  type FieldColumn,
} from "@noxfabric/ui";
import type { MessageAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import { statuses, type MessageSummary } from "./types";
import styles from "./Messages.module.css";

const limit = 10;

const columns: FieldColumn<MessageSummary & { href: string }>[] = [
  { field: "subject", label: "Subject", width: 220, hrefField: "href" },
  { field: "recipient", label: "Recipient", width: 260 },
  {
    field: "status",
    label: "Status",
    width: 130,
    format: { type: "status", values: statuses },
  },
  { field: "sentAt", label: "Sent", width: 190, format: { type: "dateTime" } },
  { field: "id", label: "Message ID", width: 130, format: { type: "code" } },
];

/** Finds the message to inspect. */
export function MessageSearch({ adapter }: { adapter: MessageAdapter }) {
  const search = useSearch();
  const text = new URLSearchParams(search).get("search") ?? "";
  const [shown, setShown] = useState(text);
  const [draft, setDraft] = useState(text);
  // Follow the URL after Clear search and Back.
  if (shown !== text) {
    setShown(text);
    setDraft(text);
  }
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.findMessages({ search: text, limit }, { signal }),
      [adapter, text],
    ),
  );
  const { data, error, isLoading } = loaded;
  const cleared = hrefWith(search, { search: "" });
  return (
    <>
      <PageHeader
        title="Messages"
        description="Open a message to see how it was delivered."
      />
      <Panel
        ref={panel}
        tabIndex={-1}
        aria-label="Latest messages"
        title="Latest messages"
        description={`Up to ${limit} messages, newest first. Times are in UTC.`}
      >
        <div className={styles.stack}>
          <form
            role="search"
            aria-label="Find messages"
            className={styles.search}
            onSubmit={(event) => {
              event.preventDefault();
              navigate(hrefWith(search, { search: draft.trim() }));
            }}
          >
            <Field label="Message ID, recipient or subject">
              <TextInput
                type="search"
                autoComplete="off"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
            </Field>
            <Button type="submit">Find</Button>
            {text && (
              <LinkButton linkComponent={AppLink} href={cleared}>
                Clear search
              </LinkButton>
            )}
          </form>
          {error !== undefined ? (
            <LoadError
              title="Could not load messages"
              loaded={loaded}
              focusRef={panel}
            />
          ) : (
            <DataTable
              label="Messages"
              mode="unpaged"
              columns={columns}
              rows={(data ?? []).map((message) => ({
                ...message,
                href: hrefWith(search, { message: message.id }),
              }))}
              rowKey="id"
              linkComponent={AppLink}
              // Rows stay in view while the next ones load.
              loading={!data}
              aria-busy={isLoading}
              loadingContent={
                <Skeleton label="Loading messages" className={styles.line} />
              }
              empty={
                text ? (
                  <EmptyState
                    title="No messages match this search"
                    description="Check the ID or address, or clear the search."
                  />
                ) : (
                  <EmptyState
                    title="No messages yet"
                    description="Messages appear here after you send the first one."
                  />
                )
              }
            />
          )}
        </div>
      </Panel>
    </>
  );
}
