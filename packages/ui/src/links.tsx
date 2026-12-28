import type {
  ComponentPropsWithoutRef,
  ComponentType,
  MouseEvent,
  ReactNode,
} from "react";
import * as english from "./catalog.js";
import { CopyNav } from "./locale.js";
import type { MessageOverrides } from "./messages.js";

export type LinkComponentProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  href: string;
};
/**
 * A framework link that accepts href and native anchor props, such as the one
 * from next/link. It must render a native anchor and skip its own navigation
 * when onClick has called preventDefault.
 */
export type LinkComponent = ComponentType<LinkComponentProps>;

/** False for clicks that the browser handles, such as opening a new tab. */
export const isPlainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.defaultPrevented &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

/** Runs a callback in place of the navigation, on unmodified clicks only. */
export const intercept = (run?: () => void) =>
  run &&
  ((event: MouseEvent) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    run();
  });

export type LinkButtonProps = LinkComponentProps & {
  tone?: "primary" | "secondary" | "danger";
  size?: "small" | "medium";
  /** Decorative icon before the label. Without children, add an aria-label. */
  icon?: ReactNode;
  /** Decorative icon after the label. */
  iconEnd?: ReactNode;
  linkComponent?: LinkComponent;
  testId?: string;
};
/** A native link that looks like a Button. For actions, use Button. */
export function LinkButton({
  tone = "secondary",
  size = "medium",
  icon,
  iconEnd,
  linkComponent: Link,
  testId,
  className = "",
  children,
  ...rest
}: LinkButtonProps) {
  const Tag = Link ?? "a";
  const hasIcon = icon != null;
  return (
    <Tag
      data-testid={testId}
      data-icon-only={(hasIcon && children == null) || undefined}
      {...rest}
      data-nf-part="link-button"
      className={`nf-button ${className}`}
      data-tone={tone}
      data-size={size}
    >
      {hasIcon && (
        <span aria-hidden="true" className="nf-icon">
          {icon}
        </span>
      )}
      {children}
      {iconEnd != null && (
        <span aria-hidden="true" className="nf-icon">
          {iconEnd}
        </span>
      )}
    </Tag>
  );
}

export type Breadcrumb = {
  id: string;
  label: ReactNode;
  /** Omit it for a level without a page of its own. */
  href?: string;
};
export type BreadcrumbsProps = Omit<
  ComponentPropsWithoutRef<"nav">,
  "children"
> & {
  /** Names the navigation landmark. */
  label?: string;
  /** From the top level to the current page, which comes last. */
  items: Breadcrumb[];
  linkComponent?: LinkComponent;
  messages?: MessageOverrides<"Breadcrumbs">;
  testId?: string;
};
export function Breadcrumbs({
  label,
  items,
  linkComponent: Link,
  messages,
  testId,
  className = "",
  ...rest
}: BreadcrumbsProps) {
  const Tag = Link ?? "a";
  const shared = {
    ...rest,
    "data-nf-part": "breadcrumbs",
    className: `nf-breadcrumbs ${className}`,
  };
  const list = (
    <ol>
      {items.map((item, index) => {
        const current = index === items.length - 1 ? "page" : undefined;
        return (
          <li key={item.id}>
            {item.href === undefined ? (
              <span aria-current={current}>{item.label}</span>
            ) : (
              <Tag href={item.href} aria-current={current}>
                {item.label}
              </Tag>
            )}
          </li>
        );
      })}
    </ol>
  );
  return label === undefined ? (
    <CopyNav
      copy={{
        component: "Breadcrumbs",
        id: "label",
        english: english.Breadcrumbs.label,
        own: messages?.label,
      }}
      data-testid={testId}
      {...shared}
    >
      {list}
    </CopyNav>
  ) : (
    <nav data-testid={testId} aria-label={label} {...shared}>
      {list}
    </nav>
  );
}
