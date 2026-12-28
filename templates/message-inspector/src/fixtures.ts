import { random } from "./shell/sample";
import {
  statuses,
  type MessageDetail,
  type MessageStatus,
  type MessageSummary,
  type SuppressionChange,
  type TimelineEvent,
  type WebhookAttempt,
} from "./types";

const second = 1_000;
const minute = 60 * second;
const day = 1_440 * minute;
const now = Date.now();
const iso = (time: number) => new Date(time).toISOString();

const recipients = [
  "olivia.martin@northwind.example",
  "james@contoso.example",
  "sofia.chen@fabrikam.example",
  "lucas@tailspin.example",
  "noah@contoso.example",
];
/** A bounce suppresses the address, so each of these has one message. */
const unreachable = ["emma.wilson", "liam", "harper", "mia", "ethan", "alex"];
const subjects = [
  "Your invoice INV-2048",
  "Reset your password",
  "Verify your email address",
  "Payment received",
  "New sign-in detected",
  "Your order has shipped",
];

/** The "synthetic" fixture. IDs stay the same, and times are relative to now. */
export function messages(count = 36): MessageSummary[] {
  const { next, pick } = random(83);
  let time = now;
  let bounces = 0;
  return Array.from({ length: count }, (_, index) => {
    time -= Math.round((3 + next() * 40) * minute);
    const roll = next();
    // The first rows show each status.
    const status: MessageStatus =
      (["bounced", "delivered", "deferred"] as const)[index] ??
      (roll < 0.7
        ? "delivered"
        : roll < 0.85 || bounces === unreachable.length
          ? "deferred"
          : "bounced");
    const recipient = pick(recipients);
    return {
      id: "msg_" + (7_036 - index),
      recipient:
        status === "bounced"
          ? unreachable[bounces++] + "@fabrikam.example"
          : recipient,
      subject: pick(subjects),
      status,
      sentAt: iso(time),
    };
  });
}

const reasons: Partial<Record<MessageStatus, string>> = {
  deferred: "451 4.7.1 Temporary rate limit. The next attempt is automatic.",
  bounced: "550 5.1.1 The recipient's mailbox does not exist.",
};

/** The webhook endpoint of deferred messages is off, so a replay fails. */
export const hasDisabledEndpoint = ({ status }: MessageSummary) =>
  status === "deferred";

export function webhookAttempt(
  { id, recipient, status }: MessageSummary,
  number: number,
  time: number,
  code: number,
): WebhookAttempt {
  const requestId = `req_${id.slice(4)}_${number}`;
  return {
    id: "wh_" + requestId,
    requestId,
    time,
    code,
    durationMs: code === 200 ? 84 : 312,
    response:
      code === 200 ? { received: true } : { error: "Temporarily unavailable" },
    payload: {
      type: "message." + status,
      message_id: id,
      recipient,
      request_id: requestId,
      timestamp: iso(time),
    },
  };
}

export function messageDetail(summary: MessageSummary): MessageDetail {
  const { id, recipient, subject, status, sentAt } = summary;
  const sent = Date.parse(sentAt);
  const event = (
    name: string,
    label: string,
    offset: number,
    tone: TimelineEvent["status"],
    data: Record<string, unknown>,
  ): TimelineEvent => ({
    id: name,
    correlationId: id,
    time: sent + offset,
    label,
    status: tone,
    payload: {
      type: "message." + name,
      message_id: id,
      timestamp: iso(sent + offset),
      data,
    },
  });
  const result = statuses[status];
  return {
    message: {
      id,
      subject,
      from: "hello@acme.example",
      to: recipient,
      status: result.label,
      tone: result.status,
      reason: reasons[status],
      requestId: "req_" + id.slice(4),
      headers: [
        "From: Acme <hello@acme.example>",
        "To: " + recipient,
        "Subject: " + subject,
        `Message-ID: <${id}@acme.example>`,
        "Date: " + new Date(sent).toUTCString(),
        "MIME-Version: 1.0",
        "Content-Type: text/html; charset=UTF-8",
        "Authentication-Results: mx.example; spf=pass; dkim=pass; dmarc=pass",
      ].join("\n"),
    },
    events: [
      event("accepted", "Accepted", 0, "info", {
        source: "api",
        tags: ["transactional"],
      }),
      event("processed", "Processed", 0.4 * second, "info", {
        template: "account-update",
        size_bytes: 18_432,
      }),
      event(status, result.label, 2.1 * second, result.status, {
        recipient,
        mail_server: "mx1." + recipient.split("@")[1],
        response: reasons[status] ?? "250 2.0.0 OK",
      }),
    ],
    attempts: [
      webhookAttempt(summary, 1, sent + 3 * second, 503),
      ...(hasDisabledEndpoint(summary)
        ? []
        : [webhookAttempt(summary, 2, sent + 33 * second, 200)]),
    ],
  };
}

/** A bounce suppresses the address. Older entries show how it got there. */
export function suppressionChanges(
  received: MessageSummary[],
): SuppressionChange[] {
  const bounce = received.find((message) => message.status === "bounced");
  if (!bounce) return [];
  const time = Date.parse(bounce.sentAt);
  return [
    {
      id: "sup_3",
      time: iso(time + 5 * second),
      action: "suppressed",
      reason: "Hard bounce of " + bounce.id,
      actor: "Automatic",
    },
    {
      id: "sup_2",
      time: iso(time - 12 * day),
      action: "allowed",
      reason: "The recipient confirmed the address",
      actor: "James Okafor",
    },
    {
      id: "sup_1",
      time: iso(time - 14 * day),
      action: "suppressed",
      reason: "Spam complaint",
      actor: "Automatic",
    },
  ];
}
