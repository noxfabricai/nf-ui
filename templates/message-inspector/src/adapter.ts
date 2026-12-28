import * as fixtures from "./fixtures";
import { wait, type Source } from "./shell/sample";
import type {
  MessageDetail,
  MessageSummary,
  SuppressionChange,
  WebhookAttempt,
} from "./types";

type Options = { signal?: AbortSignal };

/**
 * The boundary between the inspector and your backend.
 *
 * - Check on the server that the session can read a message and change a
 *   recipient. Remove secrets from headers and payloads there too.
 * - Forward `signal` to fetch, so a new search cancels the one before it.
 * - Throw an Error to show its message with a Retry button.
 */
export type MessageAdapter = {
  /** The latest matches for an ID, a recipient or a subject. */
  findMessages(
    params: { search: string; limit: number },
    options?: Options,
  ): Promise<MessageSummary[]>;
  /** Null when the message does not exist. */
  getMessage(id: string, options?: Options): Promise<MessageDetail | null>;
  /**
   * Sends the webhook again and returns the new attempt, whatever its status
   * code. Reject when nothing was sent. Use an idempotency key, so that a
   * request that is repeated does not send it twice.
   */
  replayWebhook(messageId: string): Promise<WebhookAttempt>;
  /** Newest first. */
  listSuppressionChanges(
    recipient: string,
    options?: Options,
  ): Promise<SuppressionChange[]>;
  setSuppressed(change: {
    recipient: string;
    suppressed: boolean;
    reason: string;
  }): Promise<void>;
};

/** Sample data in the memory of the page. A reload brings it back. */
export function createInMemoryAdapter(
  source: Source = "synthetic",
): MessageAdapter {
  const messages = source === "empty" ? [] : fixtures.messages();
  const attempts = new Map<string, WebhookAttempt[]>();
  const changes = new Map<string, SuppressionChange[]>();
  const request = async (signal?: AbortSignal) => {
    await wait(signal);
    if (source === "error")
      throw new Error("The delivery service could not be reached.");
  };
  const changesOf = (recipient: string) =>
    changes.get(recipient) ??
    fixtures.suppressionChanges(
      messages.filter((message) => message.recipient === recipient),
    );
  return {
    async findMessages({ search, limit }, options) {
      await request(options?.signal);
      const text = search.toLowerCase();
      return messages
        .filter(({ id, recipient, subject }) =>
          [id, recipient, subject].some((value) =>
            value.toLowerCase().includes(text),
          ),
        )
        .slice(0, limit);
    },
    async getMessage(id, options) {
      await request(options?.signal);
      const summary = messages.find((message) => message.id === id);
      if (!summary) return null;
      const detail = fixtures.messageDetail(summary);
      return {
        ...detail,
        message: {
          ...detail.message,
          suppressed: changesOf(summary.recipient)[0]?.action === "suppressed",
        },
        attempts: [...detail.attempts, ...(attempts.get(id) ?? [])],
      };
    },
    async replayWebhook(id) {
      await request();
      const summary = messages.find((message) => message.id === id);
      if (!summary || fixtures.hasDisabledEndpoint(summary))
        throw new Error("The webhook endpoint is turned off.");
      const replays = attempts.get(id) ?? [];
      // The sample messages have up to two automatic attempts.
      const attempt = fixtures.webhookAttempt(
        summary,
        replays.length + 3,
        Date.now(),
        200,
      );
      attempts.set(id, [...replays, attempt]);
      return attempt;
    },
    async listSuppressionChanges(recipient, options) {
      await request(options?.signal);
      return changesOf(recipient);
    },
    async setSuppressed({ recipient, suppressed, reason }) {
      await request();
      const time = Date.now();
      changes.set(recipient, [
        {
          id: "sup_" + time,
          time: new Date(time).toISOString(),
          action: suppressed ? "suppressed" : "allowed",
          reason,
          actor: "Olivia Chen",
        },
        ...changesOf(recipient),
      ]);
    },
  };
}
