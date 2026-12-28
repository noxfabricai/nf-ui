import type {
  DeliveryMessage,
  TimelineEvent,
  WebhookAttempt,
} from "@noxfabric/ui";

export type { DeliveryMessage, TimelineEvent, WebhookAttempt };

export const statuses = {
  delivered: { label: "Delivered", status: "success" },
  deferred: { label: "Deferred", status: "info" },
  bounced: { label: "Bounced", status: "warning" },
} as const;
export type MessageStatus = keyof typeof statuses;

/** One row of the message list. */
export type MessageSummary = {
  id: string;
  recipient: string;
  subject: string;
  status: MessageStatus;
  /** ISO instant. Keep instants in UTC and format them for people. */
  sentAt: string;
};

export type MessageDetail = {
  message: DeliveryMessage;
  events: TimelineEvent[];
  attempts: WebhookAttempt[];
};

/** One change to whether an address receives messages. */
export type SuppressionChange = {
  id: string;
  /** ISO instant. */
  time: string;
  action: "suppressed" | "allowed";
  reason: string;
  actor: string;
};
