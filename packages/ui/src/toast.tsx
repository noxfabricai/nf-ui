"use client";
import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import type { StatusIndicatorProps } from "./primitives.js";

export type ToastProps = Omit<ComponentPropsWithoutRef<"div">, "children"> & {
  /** The announcement. Leave it empty while there is nothing to show. */
  message?: string;
  tone?: StatusIndicatorProps["status"];
  /** An optional control, such as an Undo button. */
  action?: ReactNode;
  /** Milliseconds before onDismiss. Use null to wait for the user. */
  duration?: number | null;
  onDismiss: () => void;
  messages?: MessageOverrides<"Toast">;
  testId?: string;
};
/** Keep it mounted, so screen readers know the live region before it changes. */
export function Toast({
  message,
  tone = "neutral",
  action,
  duration = 6000,
  onDismiss,
  messages,
  testId,
  className = "",
  ...rest
}: ToastProps) {
  const { t } = useCopy("Toast", english.Toast, messages);
  const [hovered, setHovered] = useState(false),
    [focused, setFocused] = useState(false);
  const dismiss = useRef(onDismiss),
    origin = useRef<HTMLElement | null>(null);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  const held = hovered || focused;
  useEffect(() => {
    if (!message) {
      setHovered(false);
      setFocused(false);
      return;
    }
    if (duration === null || held) return;
    const timer = setTimeout(() => dismiss.current(), duration);
    return () => clearTimeout(timer);
  }, [message, duration, held]);
  return (
    <div
      data-testid={testId}
      {...rest}
      data-nf-part="toast"
      className={`nf-toast ${className}`}
      data-tone={tone}
      data-open={!!message || undefined}
      onPointerEnter={(event) => {
        setHovered(true);
        rest.onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        setHovered(false);
        rest.onPointerLeave?.(event);
      }}
      onFocus={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          origin.current = event.relatedTarget as HTMLElement | null;
        setFocused(true);
        rest.onFocus?.(event);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
        rest.onBlur?.(event);
      }}
    >
      <LiveMessage>{message}</LiveMessage>
      {message && (
        <>
          {action}
          <button
            type="button"
            className="nf-toast-dismiss"
            aria-label={t("dismiss")}
            onClick={() => {
              origin.current?.focus();
              onDismiss();
            }}
          >
            ×
          </button>
        </>
      )}
    </div>
  );
}
