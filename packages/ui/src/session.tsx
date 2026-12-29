"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { Dialog } from "./dialog.js";
import { formatDate } from "./format-message.js";
import { Notice } from "./layout.js";
import { LinkButton } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy, useLocale } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { safeHref } from "./collection-models.js";
import { Button } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
import {
  sessionPhase,
  type SessionPhase,
  type SessionState,
} from "./session-models.js";
export type { SessionPhase, SessionState } from "./session-models.js";

export type SessionGuardProps = RootProps & {
  session: SessionState;
  /** How long before expiresAt the warning shows, in milliseconds. */
  warnBefore?: number;
  /** Extends the session. Pass the new expiresAt back in session. */
  onRenew?: () => void | Promise<void>;
  /**
   * Called when expiresAt passes, so you can check the session on the server.
   * A session with a later expiresAt closes the prompt.
   */
  onExpire?: () => void;
  onSignOut?: () => void | Promise<void>;
  /** Drops the action that asked for reauthentication. */
  onCancelReauthentication?: () => void;
  /** Says that unsaved changes are still on the page. Nothing is stored. */
  dirty?: boolean;
  /** Who should sign in again, such as an email address. Shown in dialogs. */
  account?: string;
  /** Names the region. */
  label?: string;
  messages?: MessageOverrides<"SessionGuard">;
} & (
  | {
      /** Opens your sign-in without leaving the page. Reject when it fails. */
      onSignIn: () => void | Promise<void>;
      signInHref?: undefined;
    }
  | {
      /** Your sign-in page. It opens in a new tab, so this page is kept. */
      signInHref: string;
      onSignIn?: undefined;
    }
);
type Action = "renew" | "signIn" | "signOut";
const titles = {
  expiring: "expiringTitle",
  expired: "expiredTitle",
  "signed-out": "signedOutTitle",
  reauthentication: "reauthenticationTitle",
} as const;
const failures = {
  renew: "renewFailed",
  signIn: "signInFailed",
  signOut: "signOutFailed",
} as const;

/** Mount it once inside Theme, above the content, and keep it mounted. */
export function SessionGuard({
  session,
  warnBefore = 300000,
  onRenew,
  onExpire,
  onSignIn,
  signInHref,
  onSignOut,
  onCancelReauthentication,
  dirty = false,
  account,
  label,
  messages,
  ...host
}: SessionGuardProps) {
  const { t } = useCopy("SessionGuard", english.SessionGuard, messages);
  const { locale = "en-US", timeZone = "UTC" } = useLocale();
  const id = useId();
  const root = useRef<HTMLDivElement>(null),
    work = useRef<HTMLElement | null>(null),
    pressed = useRef<HTMLButtonElement | null>(null),
    run = useRef(0);
  // The clock is read after mount, so the server and the client agree.
  const [tick, setTick] = useState(0),
    [closed, setClosed] = useState<SessionPhase | null>(null),
    [overModal, setOverModal] = useState(false),
    [pending, setPending] = useState<Action | null>(null),
    [failed, setFailed] = useState<Action | null>(null),
    [news, setNews] = useState("");
  const { phase, millisecondsLeft } = sessionPhase(
    session,
    tick ? Date.now() : -Infinity,
    warnBefore,
  );

  useEffect(() => {
    const check = () => setTick((n) => n + 1);
    check();
    // Timers stop while a device sleeps.
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  useEffect(() => {
    if (!tick || !millisecondsLeft) return;
    const wait =
      phase === "expiring"
        ? millisecondsLeft % 1000 || 1000
        : Math.min(millisecondsLeft - warnBefore, 60000);
    const timer = setTimeout(() => setTick((n) => n + 1), wait);
    return () => clearTimeout(timer);
  });

  const seconds = Math.ceil((millisecondsLeft ?? 0) / 1000);
  const left =
    seconds > 60
      ? t("minutesLeft", { count: Math.ceil(seconds / 60) })
      : t("secondsLeft", { count: seconds });
  const region = label ?? t("label");
  const seen = useRef<SessionPhase>("active");
  // Changes of the phase are announced once. The countdown never is.
  useEffect(() => {
    const before = seen.current;
    seen.current = phase;
    if (before === phase) return;
    // Results of actions from the last phase no longer matter.
    run.current++;
    setPending(null);
    setFailed(null);
    if (phase === "active") setClosed(null);
    // A banner below an open modal can be neither read nor reached.
    const modal =
      phase === "expiring" &&
      !!document.querySelector('dialog[open], [aria-modal="true"]');
    setOverModal(modal);
    setNews(
      phase === "expiring" && !modal
        ? t("warning", { title: t("expiringTitle"), left, region })
        : phase !== "active"
          ? ""
          : before === "expiring"
            ? t("renewed")
            : before === "reauthentication"
              ? ""
              : t("restored"),
    );
    if (phase === "expired" && session.status === "active") onExpire?.();
    // The banner is gone. Give the focus back if it was inside.
    const active = document.activeElement;
    if (
      phase === "active" &&
      (active === document.body || root.current?.contains(active))
    )
      work.current?.focus({ preventScroll: true });
    if (phase === "active") work.current = null;
  }, [phase]);
  // A busy button cannot hold the focus. Keep it near, then give it back.
  useEffect(() => {
    const button = pressed.current;
    if (!button?.isConnected) return;
    const holder = button.closest<HTMLElement>("dialog, .nf-session")!;
    const active = document.activeElement;
    if (pending) {
      if (active === document.body || active === button)
        holder.focus({ preventScroll: true });
    } else {
      if (active === document.body || active === holder) button.focus();
      pressed.current = null;
    }
  }, [pending]);

  async function perform(
    action: Action,
    call: () => void | Promise<void>,
    event: MouseEvent<HTMLButtonElement>,
  ) {
    if (pending) return;
    const current = ++run.current;
    pressed.current = event.currentTarget;
    setPending(action);
    setFailed(null);
    try {
      await call();
    } catch {
      if (run.current === current) setFailed(action);
    }
    if (run.current === current) setPending(null);
  }
  function rememberWork({ relatedTarget }: FocusEvent) {
    if (
      relatedTarget instanceof HTMLElement &&
      !root.current?.contains(relatedTarget)
    )
      work.current = relatedTarget;
  }

  let prompt: ReactNode = null;
  if (phase !== "active") {
    const expiring = phase === "expiring";
    const inDialog = closed !== phase && (!expiring || overModal);
    const size = inDialog ? "medium" : "small";
    const tone = inDialog ? "primary" : "secondary";
    const title = t(titles[phase]);
    const description =
      phase === "expiring"
        ? t(onRenew ? "expiring" : "expiringFinal")
        : phase === "expired"
          ? t("expired")
          : phase === "signed-out"
            ? t("signedOut")
            : ((session.status === "reauthentication" && session.reason) ||
              t("reauthentication"));
    const href = safeHref(signInHref);
    const signInLabel = t(
      phase === "reauthentication" ? "verify" : "signIn",
    );
    const dismiss = () =>
      phase === "reauthentication" && onCancelReauthentication
        ? onCancelReauthentication()
        : setClosed(phase);
    const button = (
      action: Action,
      call: () => void | Promise<void>,
      text: string,
      primary: boolean,
    ) => (
      <Button
        size={size}
        tone={primary ? tone : "secondary"}
        isLoading={pending === action}
        disabled={pending !== null}
        onClick={(event) => perform(action, call, event)}
      >
        {text}
      </Button>
    );
    // The safest action comes first, because a dialog focuses it.
    const actions = (
      <>
        {inDialog && (
          <Button onClick={dismiss}>
            {t(phase === "reauthentication" ? "cancel" : "notNow")}
          </Button>
        )}
        {expiring &&
          onSignOut &&
          button("signOut", onSignOut, t("signOut"), false)}
        {expiring && onRenew
          ? button("renew", onRenew, t("renew"), true)
          : onSignIn
            ? button("signIn", onSignIn, signInLabel, true)
            : href && (
                <LinkButton
                  size={size}
                  tone={tone}
                  href={href}
                  target="_blank"
                  rel="noopener"
                >
                  {signInLabel}
                  <span className="nf-visually-hidden"> {t("newTab")}</span>
                </LinkButton>
              )}
      </>
    );
    const facts = (
      <>
        <div>{description}</div>
        {inDialog && account && <div>{t("account", { account })}</div>}
        {dirty && <div>{t("dirty")}</div>}
        {href && !(expiring && onRenew) && <div>{t("newTabHint")}</div>}
      </>
    );
    // Kept out of the dialog description, so that nothing reads it on a change.
    const time = expiring && session.status === "active" && (
      <div>
        <time
          dateTime={new Date(session.expiresAt!).toISOString()}
          title={new Date(session.expiresAt!).toISOString()}
        >
          {t("endsAt", {
            time: formatDate(new Date(session.expiresAt!), locale, {
              timeZone,
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
              timeZoneName: "short",
            }),
          })}
        </time>{" "}
        · <span role="timer">{left}</span>
      </div>
    );
    const error = failed && (
      <div role="alert" className="nf-field-error">
        {t(failures[failed])}
      </div>
    );
    prompt = inDialog ? (
      <Dialog
        key={phase}
        title={title}
        description={<div className="nf-session-details">{facts}</div>}
        returnFocusRef={work}
        onClose={dismiss}
        footer={actions}
      >
        {time}
        {error}
      </Dialog>
    ) : (
      <Notice
        role="group"
        aria-labelledby={id}
        tone={phase === "expired" ? "danger" : "warning"}
        actions={actions}
      >
        <div className="nf-session-details">
          <div className="nf-session-line">
            <strong id={id}>{title}</strong>
            {time}
          </div>
          <div className="nf-session-line">{facts}</div>
          {error}
        </div>
      </Notice>
    );
  }
  return (
    <div
      ref={root}
      role="region"
      tabIndex={-1}
      aria-label={region}
      {...rootAttributes(host, "session-guard", "nf-session")}
      onFocus={rememberWork}
    >
      <LiveMessage className="nf-visually-hidden">{news}</LiveMessage>
      {prompt}
    </div>
  );
}
