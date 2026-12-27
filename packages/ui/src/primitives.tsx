import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Props<T extends "div" | "span" | "button"> =
  ComponentPropsWithoutRef<T> & { testId?: string };
export type ThemeProps = Props<"div"> & {
  theme?: "light" | "dark";
  density?: "comfortable" | "compact";
};
export function Theme({
  theme = "light",
  density = "comfortable",
  testId,
  className = "",
  ...rest
}: ThemeProps) {
  return (
    <div
      data-testid={testId}
      {...rest}
      className={`nf-root ${className}`}
      data-theme={theme}
      data-density={density}
    />
  );
}
export type StatusIndicatorProps = Omit<Props<"span">, "children"> & {
  status: "success" | "warning" | "danger" | "info" | "neutral";
  children: ReactNode;
};
export function StatusIndicator({
  status,
  testId,
  className = "",
  children,
  ...rest
}: StatusIndicatorProps) {
  return (
    <span
      data-testid={testId}
      {...rest}
      className={`nf-status ${className}`}
      data-status={status}
    >
      <span aria-hidden="true" className="nf-dot" />
      {children}
    </span>
  );
}
export type ButtonProps = Props<"button"> & {
  tone?: "primary" | "secondary" | "danger";
  isLoading?: boolean;
};
export function Button({
  tone = "secondary",
  isLoading = false,
  disabled,
  type = "button",
  testId,
  className = "",
  ...rest
}: ButtonProps) {
  return (
    <button
      data-testid={testId}
      aria-busy={isLoading || undefined}
      {...rest}
      className={`nf-button ${className}`}
      type={type}
      data-tone={tone}
      disabled={disabled || isLoading}
    />
  );
}
export type MetricProps = Omit<Props<"div">, "children"> & {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
};
export function Metric({
  label,
  value,
  detail,
  testId,
  className = "",
  ...rest
}: MetricProps) {
  return (
    <div data-testid={testId} {...rest} className={`nf-metric ${className}`}>
      <span className="nf-label">{label}</span>
      <strong>{value}</strong>
      {detail != null && <em>{detail}</em>}
    </div>
  );
}
