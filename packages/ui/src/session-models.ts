import { readTime } from "./announcement-models.js";

/** What your app knows about the session. Plain data, without any token. */
export type SessionState =
  | {
      status: "active";
      /**
       * Epoch milliseconds, or an ISO time with a zone. Leave it out when the
       * end is not known. Then there is no warning.
       */
      expiresAt?: number | string | null;
    }
  /** The session is valid, but an action needs a recent sign-in. */
  | { status: "reauthentication"; reason?: string }
  | { status: "expired" }
  /** Ended on purpose, such as from another tab or by an administrator. */
  | { status: "signed-out" };
export type SessionPhase = SessionState["status"] | "expiring";

/**
 * The phase of a session at one moment. An active session is "expiring" during
 * the last warnBefore milliseconds, and "expired" from expiresAt on.
 */
export function sessionPhase(
  session: SessionState,
  now: number,
  warnBefore = 300000,
): { phase: SessionPhase; millisecondsLeft: number | null } {
  if (session.status !== "active")
    return { phase: session.status, millisecondsLeft: null };
  const end = readTime(session.expiresAt);
  if (end === null) return { phase: "active", millisecondsLeft: null };
  const millisecondsLeft = Math.max(0, new Date(end).getTime() - now);
  return {
    phase:
      millisecondsLeft === 0
        ? "expired"
        : millisecondsLeft <= warnBefore
          ? "expiring"
          : "active",
    millisecondsLeft,
  };
}
