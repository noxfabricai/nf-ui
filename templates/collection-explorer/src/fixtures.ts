import { random } from "./shell/sample";
import type { EmailLog } from "./types";

const minute = 60_000;
const now = Date.now();

const people = ["olivia.martin", "james", "sofia.chen", "lucas", "emma.wilson", "noah", "mia", "ethan", "harper", "liam"];
const domains = ["northwind.example", "contoso.example", "fabrikam.example", "tailspin.example"];
const subjects = [
  "Your invoice INV-2048",
  "Reset your password",
  "Verify your email address",
  "Your weekly digest",
  "Payment received",
  "New sign-in detected",
  "Your order has shipped",
  "Team invitation",
];
const reasons: Partial<Record<EmailLog["status"], string>> = {
  bounced: "550 5.1.1 Recipient mailbox unavailable",
  deferred: "451 4.7.1 Temporary rate limit, retry later",
  failed: "554 5.7.1 Rejected by recipient policy",
};

/** The "synthetic" fixture. IDs stay the same, and times are relative to now. */
export function emailLogs(count = 148): EmailLog[] {
  const { next, pick } = random(41);
  let time = now;
  return Array.from({ length: count }, (_, index) => {
    time -= Math.round((1 + next() * 24) * minute);
    const roll = next();
    const status =
      roll < 0.78
        ? "delivered"
        : roll < 0.88
          ? "bounced"
          : roll < 0.95
            ? "deferred"
            : "failed";
    const id = "msg_" + (90_148 - index);
    const domain = pick(domains);
    const recipient = pick(people) + "@" + domain;
    const subject = pick(subjects);
    const attempts = status === "deferred" ? 2 + Math.floor(next() * 3) : 1;
    const sentAt = new Date(time).toISOString();
    return {
      id,
      recipient,
      domain,
      subject,
      status,
      attempts,
      sentAt,
      reason: reasons[status],
      payload: {
        event: "message." + status,
        message: { id, to: recipient, subject },
        attempts,
        timestamp: sentAt,
      },
    };
  });
}
