"use client";
import { useCallback, useRef } from "react";
import {
  Breadcrumbs,
  CopyButton,
  EmptyState,
  LinkButton,
  MessageInspector,
  PageHeader,
  Panel,
  Skeleton,
  type MessageTab,
} from "@noxfabric/ui";
import type { MessageAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import { Suppression } from "./Suppression";
import styles from "./Messages.module.css";

const tabs: readonly MessageTab[] = [
  "Overview",
  "Headers",
  "Payload",
  "Webhooks",
];

/** One message. The URL holds the tab and the event, so both can be shared. */
export function MessagePage({
  id,
  adapter,
}: {
  id: string;
  adapter: MessageAdapter;
}) {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const event = params.get("event") ?? "";
  const tab =
    tabs.find((name) => name === params.get("tab")) ??
    (event ? "Payload" : "Overview");
  const list = hrefWith(search, { message: "", tab: "", event: "" });

  const root = useRef<HTMLElement>(null);
  const suppression = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.getMessage(id, { signal }),
      [adapter, id],
    ),
  );
  const { data, error } = loaded;
  return (
    <>
      <PageHeader
        title={data?.message.subject ?? "Message"}
        description={<code>{id}</code>}
        breadcrumbs={
          <Breadcrumbs
            linkComponent={AppLink}
            items={[
              { id: "messages", label: "Messages", href: list },
              { id: "message", label: id },
            ]}
          />
        }
        actions={<CopyButton text={id} label="Copy message ID" />}
      />
      <Panel
        ref={root}
        tabIndex={-1}
        aria-label="Delivery"
        title="Delivery"
        description="Choose an event to see its payload. Times are in UTC."
      >
        {error !== undefined ? (
          <LoadError
            title="Could not load this message"
            loaded={loaded}
            focusRef={root}
          />
        ) : data === undefined ? (
          <Skeleton label="Loading the message" className={styles.block} />
        ) : data === null ? (
          <EmptyState
            title="Message not found"
            description="The ID is wrong, or the message is past its retention time."
            actions={
              <LinkButton linkComponent={AppLink} href={list}>
                View all messages
              </LinkButton>
            }
          />
        ) : (
          <MessageInspector
            {...data}
            tabs={tabs}
            tab={tab}
            selected={event}
            onNavigate={(next, eventId) =>
              navigate(
                hrefWith(search, {
                  tab: next === "Overview" ? "" : next,
                  event: next === "Payload" ? eventId : "",
                }),
              )
            }
            onReplay={adapter.replayWebhook}
            onSuppression={() => suppression.current?.focus()}
          />
        )}
      </Panel>
      {data && (
        <Suppression
          ref={suppression}
          recipient={data.message.to}
          isSuppressed={!!data.message.suppressed}
          adapter={adapter}
          onChange={loaded.reload}
        />
      )}
    </>
  );
}
