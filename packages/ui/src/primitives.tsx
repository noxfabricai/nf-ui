import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import { CopyText } from "./locale.js";
import type { MessageOverrides } from "./messages.js";

type Props<T extends "div" | "span" | "button"> =
  ComponentPropsWithoutRef<T> & { testId?: string };
export type ThemeProps = Props<"div"> & {
  /**
   * "system" follows the device. "inherit" follows the nearest ancestor with a
   * data-theme of light, dark or system, and is light without one.
   */
  theme?: "light" | "dark" | "system" | "inherit";
  density?: "comfortable" | "compact";
};
export const Theme = /* @__PURE__ */ forwardRef<HTMLDivElement, ThemeProps>(
  function Theme(
    {
      theme = "light",
      density = "comfortable",
      testId,
      className = "",
      ...rest
    },
    ref,
  ) {
    return (
      <div
        data-testid={testId}
        {...rest}
        ref={ref}
        data-nf-part="theme"
        className={`nf-root ${className}`}
        data-theme={theme}
        data-density={density}
      />
    );
  },
);
export type StatusIndicatorProps = Omit<Props<"span">, "children"> & {
  status: "success" | "warning" | "danger" | "info" | "neutral";
  /** Decorative marker before the label. Ignored when an icon is supplied. */
  marker?: "dot" | "none";
  /** Decorative icon shown in place of the dot. */
  icon?: ReactNode;
  size?: "small" | "medium";
  children: ReactNode;
};
export function StatusIndicator({
  status,
  marker = "dot",
  icon,
  size = "medium",
  testId,
  className = "",
  children,
  ...rest
}: StatusIndicatorProps) {
  return (
    <span
      data-testid={testId}
      {...rest}
      data-nf-part="status-indicator"
      className={`nf-status ${className}`}
      data-status={status}
      data-size={size}
    >
      {icon != null ? (
        <span aria-hidden="true" className="nf-icon">
          {icon}
        </span>
      ) : (
        marker === "dot" && <span aria-hidden="true" className="nf-dot" />
      )}
      {children}
    </span>
  );
}
export type ButtonProps = Props<"button"> & {
  tone?: "primary" | "secondary" | "danger";
  size?: "small" | "medium";
  /** Decorative icon before the label. Without children, add an aria-label. */
  icon?: ReactNode;
  /** Decorative icon after the label. */
  iconEnd?: ReactNode;
  isLoading?: boolean;
};
export const Button = /* @__PURE__ */ forwardRef<
  HTMLButtonElement,
  ButtonProps
>(function Button(
  {
    tone = "secondary",
    size = "medium",
    icon,
    iconEnd,
    isLoading = false,
    disabled,
    type = "button",
    testId,
    className = "",
    children,
    "aria-busy": ariaBusy,
    ...rest
  },
  ref,
) {
  const spinner = <span aria-hidden="true" className="nf-spinner" />;
  const hasIcon = icon != null;
  return (
    <button
      data-testid={testId}
      data-icon-only={(hasIcon && children == null) || undefined}
      {...rest}
      aria-busy={isLoading || ariaBusy}
      ref={ref}
      data-nf-part="button"
      className={`nf-button ${className}`}
      type={type}
      data-tone={tone}
      data-size={size}
      data-loading={isLoading ? (hasIcon ? "icon" : "label") : undefined}
      disabled={disabled || isLoading}
    >
      {hasIcon && (
        <span aria-hidden="true" className="nf-icon">
          {isLoading ? spinner : icon}
        </span>
      )}
      {children}
      {iconEnd != null && (
        <span aria-hidden="true" className="nf-icon">
          {iconEnd}
        </span>
      )}
      {isLoading && !hasIcon && spinner}
    </button>
  );
});
export type SkeletonProps = Omit<Props<"span">, "children"> & {
  /** Read out in place of the shape. Set it once per loading region. */
  label?: string;
};
/** Size it with className or style to match the content it stands in for. */
export function Skeleton({
  label,
  testId,
  className = "",
  ...rest
}: SkeletonProps) {
  return (
    <>
      <span
        data-testid={testId}
        {...rest}
        aria-hidden="true"
        data-nf-part="skeleton"
        className={`nf-skeleton ${className}`}
      />
      {label && <span className="nf-visually-hidden">{label}</span>}
    </>
  );
}
export type MetricProps = Omit<Props<"div">, "children"> & {
  label: ReactNode;
  /** A formatted value. Null, undefined and empty strings show emptyLabel. */
  value?: ReactNode;
  detail?: ReactNode;
  isLoading?: boolean;
  emptyLabel?: ReactNode;
  messages?: MessageOverrides<"Metric">;
};
export function Metric({
  label,
  value,
  detail,
  isLoading = false,
  emptyLabel,
  messages,
  testId,
  className = "",
  ...rest
}: MetricProps) {
  const isEmpty = value == null || value === "";
  const text = (id: "empty" | "loading") => (
    <CopyText
      component="Metric"
      id={id}
      english={english.Metric[id]}
      own={messages?.[id]}
    />
  );
  return (
    <div
      data-testid={testId}
      {...rest}
      aria-busy={isLoading || rest["aria-busy"]}
      data-nf-part="metric"
      className={`nf-metric ${className}`}
    >
      <span className="nf-label">{label}</span>
      {isLoading ? (
        <span className="nf-metric-placeholder">
          <Skeleton />
          <span className="nf-visually-hidden">{text("loading")}</span>
        </span>
      ) : isEmpty ? (
        <span className="nf-metric-placeholder">
          {emptyLabel === undefined ? text("empty") : emptyLabel}
        </span>
      ) : (
        <strong>{value}</strong>
      )}
      {!isLoading && detail != null && <em>{detail}</em>}
    </div>
  );
}
