import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import * as english from "./catalog.js";
import type { MessageParams } from "./format-message.js";
import { intercept, type LinkComponent } from "./links.js";
import { CopyNav, CopyText } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button, type StatusIndicatorProps } from "./primitives.js";

type Box<T extends "div" | "section" | "nav" | "dl"> = Omit<
  ComponentPropsWithoutRef<T>,
  "title" | "children"
> & { testId?: string };
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
type HeadingTag = `h${HeadingLevel}`;

export type NoticeProps = Box<"div"> & {
  tone?: StatusIndicatorProps["status"];
  title?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
};
/** Add role="status" or role="alert" when it appears in response to an action. */
export function Notice({
  tone = "info",
  title,
  children,
  actions,
  testId,
  className = "",
  ...rest
}: NoticeProps) {
  return (
    <div
      data-testid={testId}
      {...rest}
      data-nf-part="notice"
      className={`nf-notice ${className}`}
      data-tone={tone}
    >
      <div className="nf-notice-body">
        {title != null && <strong>{title}</strong>}
        {children != null && <div>{children}</div>}
      </div>
      {actions != null && <div className="nf-row">{actions}</div>}
    </div>
  );
}

export type EmptyStateProps = Box<"div"> & {
  title: ReactNode;
  description?: ReactNode;
  /** Decorative artwork from the host. Hidden from assistive technology. */
  illustration?: ReactNode;
  actions?: ReactNode;
};
export function EmptyState({
  title,
  description,
  illustration,
  actions,
  testId,
  className = "",
  ...rest
}: EmptyStateProps) {
  return (
    <div
      data-testid={testId}
      {...rest}
      data-nf-part="empty-state"
      className={`nf-empty ${className}`}
    >
      {illustration != null && <div aria-hidden="true">{illustration}</div>}
      <strong>{title}</strong>
      {description != null && (
        <div className="nf-supporting">{description}</div>
      )}
      {actions != null && <div className="nf-row">{actions}</div>}
    </div>
  );
}

export type PanelProps = Box<"section"> & {
  title: ReactNode;
  description?: ReactNode;
  /** Controls beside the title. */
  actions?: ReactNode;
  /** Right-aligned actions under a divider. */
  footer?: ReactNode;
  headingLevel?: HeadingLevel;
  children?: ReactNode;
};
export const Panel = /* @__PURE__ */ forwardRef<HTMLElement, PanelProps>(
  function Panel(
    {
      title,
      description,
      actions,
      footer,
      headingLevel = 2,
      children,
      testId,
      className = "",
      ...rest
    },
    ref,
  ) {
    const Heading = `h${headingLevel}` as HeadingTag;
    return (
      <section
        data-testid={testId}
        {...rest}
        ref={ref}
        data-nf-part="panel"
        className={`nf-box nf-panel ${className}`}
      >
        <div className="nf-panel-head" data-nf-part="panel-header">
          <div>
            <Heading className="nf-panel-title">{title}</Heading>
            {description != null && (
              <div className="nf-supporting">{description}</div>
            )}
          </div>
          {actions != null && <div className="nf-row">{actions}</div>}
        </div>
        {children}
        {footer != null && (
          <div className="nf-panel-foot" data-nf-part="panel-footer">
            {footer}
          </div>
        )}
      </section>
    );
  },
);

export type DescriptionItem = {
  /** Stable key. Defaults to the position. */
  id?: string;
  term: ReactNode;
  description: ReactNode;
};
export type DescriptionListProps = Box<"dl"> & { items: DescriptionItem[] };
export function DescriptionList({
  items,
  testId,
  className = "",
  ...rest
}: DescriptionListProps) {
  return (
    <dl
      data-testid={testId}
      {...rest}
      data-nf-part="description-list"
      className={`nf-review ${className}`}
    >
      {items.map((item, index) => (
        <div key={item.id ?? index}>
          <dt>{item.term}</dt>
          <dd>{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

export type PageHeaderProps = Box<"div"> & {
  title: ReactNode;
  description?: ReactNode;
  /** Location above the title, usually Breadcrumbs. */
  breadcrumbs?: ReactNode;
  /** Status or identifiers beside the title. */
  meta?: ReactNode;
  actions?: ReactNode;
};
export function PageHeader({
  title,
  description,
  breadcrumbs,
  meta,
  actions,
  testId,
  className = "",
  ...rest
}: PageHeaderProps) {
  return (
    <div
      data-testid={testId}
      {...rest}
      data-nf-part="page-header"
      className={`nf-page-header ${className}`}
    >
      <div>
        {breadcrumbs}
        <div className="nf-row">
          <h1 className="nf-page-title">{title}</h1>
          {meta}
        </div>
        {description != null && (
          <div className="nf-supporting">{description}</div>
        )}
      </div>
      {actions != null && <div className="nf-row">{actions}</div>}
    </div>
  );
}

export type NavTab = { id: string; label: ReactNode; href: string };
export type NavTabsProps = Box<"nav"> & {
  /** Names the navigation landmark. */
  label: string;
  items: NavTab[];
  /** ID of the tab for the current page. */
  current?: string;
  linkComponent?: LinkComponent;
};
/** Links between pages that share a header. For in-page views, use Tabs. */
export function NavTabs({
  label,
  items,
  current,
  linkComponent: Link,
  testId,
  className = "",
  ...rest
}: NavTabsProps) {
  const Tag = Link ?? "a";
  return (
    <nav
      data-testid={testId}
      aria-label={label}
      {...rest}
      data-nf-part="nav-tabs"
      className={`nf-nav-tabs ${className}`}
    >
      <ul className="nf-tab-list">
        {items.map((item) => (
          <li key={item.id}>
            <Tag
              className="nf-tab"
              href={item.href}
              aria-current={item.id === current ? "page" : undefined}
            >
              {item.label}
            </Tag>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export type PaginationProps = Box<"nav"> & {
  /** Names the navigation landmark. */
  label?: string;
  /** Current page, starting at 1. */
  page: number;
  /** Omit it when the total is unknown, and set hasNext. */
  pageCount?: number;
  hasNext?: boolean;
  /** Replaces "Page 2 of 8", for example with a record range. */
  summary?: ReactNode;
  /** Numbered pages. Needs pageCount. */
  showPages?: boolean;
  /** Renders the page links. Only used with pageHref. */
  linkComponent?: LinkComponent;
  messages?: MessageOverrides<"Pagination">;
} & (
    | {
        /** Renders real links, one URL for each page. */
        pageHref: (page: number) => string;
        /** Replaces the navigation for unmodified clicks. */
        onPageChange?: (page: number) => void;
      }
    | {
        /** Renders buttons for paging inside the page. */
        onPageChange: (page: number) => void;
        pageHref?: undefined;
      }
  );
/** First, last and nearby pages. A null stands for a gap of two or more. */
function pageWindow(page: number, count: number): (number | null)[] {
  const shown = [
    ...new Set(
      [1, page - 1, page, page + 1, count].filter((n) => n >= 1 && n <= count),
    ),
  ].sort((a, b) => a - b);
  return shown.flatMap((n, i) => {
    const skipped = n - (shown[i - 1] ?? 0) - 1;
    return skipped === 0 ? [n] : skipped === 1 ? [n - 1, n] : [null, n];
  });
}
export function Pagination({
  label,
  page,
  pageCount,
  hasNext = pageCount !== undefined && page < pageCount,
  summary,
  showPages = true,
  linkComponent: Link,
  pageHref,
  onPageChange,
  messages,
  testId,
  className = "",
  ...rest
}: PaginationProps) {
  const copy = (
    id: keyof typeof english.Pagination,
    params?: MessageParams,
  ) => ({
    component: "Pagination" as const,
    id,
    english: english.Pagination[id],
    own: messages?.[id],
    params,
  });
  const control = (
    target: number,
    name: ReactNode,
    symbol: ReactNode,
    enabled = true,
    rel?: string,
  ) => {
    // The name is text, so it can be translated below a server component.
    const content = (
      <>
        <span className="nf-visually-hidden">{name}</span>
        <span aria-hidden="true">{symbol}</span>
      </>
    );
    const current = target === page ? ("page" as const) : undefined;
    if (!pageHref)
      return (
        <Button
          aria-current={current}
          disabled={!enabled}
          onClick={() => onPageChange(target)}
        >
          {content}
        </Button>
      );
    const shared = {
      className: "nf-button",
      "data-tone": "secondary",
      rel,
    };
    if (!enabled)
      return (
        <a {...shared} role="link" aria-disabled="true">
          {content}
        </a>
      );
    const Tag = Link ?? "a";
    return (
      <Tag
        {...shared}
        aria-current={current}
        href={pageHref(target)}
        onClick={intercept(onPageChange && (() => onPageChange(target)))}
      >
        {content}
      </Tag>
    );
  };
  const shared = {
    ...rest,
    "data-nf-part": "pagination",
    className: `nf-pagination ${className}`,
  };
  const contents = (
    <>
      <span aria-live="polite">
        {summary ?? (
          <CopyText
            {...(pageCount === undefined
              ? copy("page", { page })
              : copy("pageOf", { page, count: pageCount }))}
          />
        )}
      </span>
      <div>
        {control(
          page - 1,
          <CopyText {...copy("previous")} />,
          "‹",
          page > 1,
          "prev",
        )}
        {showPages && pageCount !== undefined && (
          <ul>
            {pageWindow(page, pageCount).map((n, i) => (
              <li key={n ?? "gap-" + i}>
                {n === null ? (
                  <span aria-hidden="true">…</span>
                ) : (
                  control(n, <CopyText {...copy("page", { page: n })} />, n)
                )}
              </li>
            ))}
          </ul>
        )}
        {control(
          page + 1,
          <CopyText {...copy("next")} />,
          "›",
          hasNext,
          "next",
        )}
      </div>
    </>
  );
  return label === undefined ? (
    <CopyNav copy={copy("label")} data-testid={testId} {...shared}>
      {contents}
    </CopyNav>
  ) : (
    <nav data-testid={testId} aria-label={label} {...shared}>
      {contents}
    </nav>
  );
}
