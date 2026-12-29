"use client";
import {
  Component,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import * as english from "./catalog.js";
import { CopyButton } from "./copy-button.js";
import {
  findHelpTopic,
  type HelpExample,
  type HelpTarget,
  type HelpTopic,
} from "./help-models.js";
import { EmptyState, Notice, Panel } from "./layout.js";
import { LinkButton, intercept } from "./links.js";
import { LiveMessage } from "./live-message.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { safeHref } from "./collection-models.js";
import { Button, Skeleton } from "./primitives.js";
import { rootAttributes, type RootProps } from "./root.js";
export type {
  HelpExample,
  HelpSection,
  HelpTarget,
  HelpTopic,
} from "./help-models.js";

export type HelpPanelProps = RootProps & {
  /** The page that the help is about. It stays mounted and usable. */
  children: ReactNode;
  open: boolean;
  onClose: () => void;
  /** Path of the current page. It picks the topic to show. */
  route: string;
  topics: readonly HelpTopic[];
  /**
   * A deep link, shown in place of the topic of the page. Null shows the topic
   * of the page. Omit it to let the panel keep track of related topics.
   */
  target?: HelpTarget | null;
  /** Called when people open a related topic, or return to the page's own. */
  onTargetChange?: (target: HelpTarget | null) => void;
  /** Start page of your documentation, linked when a topic is unavailable. */
  fallbackHref: string;
  /** Shows a placeholder until there is a topic to show. */
  isLoading?: boolean;
  /** Shown when the topics could not be loaded. */
  error?: ReactNode;
  onRetry?: () => void;
  /** Called with errors that the content of a topic throws. */
  onContentError?: (error: unknown, topicId: string) => void;
  /** Receives focus on close. Defaults to the element focused before opening. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** Height of a sticky header in your app, in pixels. */
  headerOffset?: number;
  title?: string;
  headingLevel?: 1 | 2 | 3 | 4;
  messages?: MessageOverrides<"HelpPanel">;
};

type BoundaryProps = {
  fallback: ReactNode;
  onError: (error: unknown) => void;
  children: ReactNode;
};
/** Keeps an error in the help away from the page beside it. */
class ContentBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
const newTab = { target: "_blank", rel: "noopener" };

/** Wrap the page in it, and keep it mounted while the help is closed. */
export function HelpPanel({
  children,
  open,
  onClose,
  route,
  topics,
  target: givenTarget,
  onTargetChange,
  fallbackHref,
  isLoading = false,
  error,
  onRetry,
  onContentError,
  returnFocusRef,
  headerOffset,
  title,
  headingLevel = 2,
  messages,
  ...host
}: HelpPanelProps) {
  const { t } = useCopy("HelpPanel", english.HelpPanel, messages);
  const id = useId();
  const page = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLElement>(null),
    opener = useRef<HTMLElement | null>(null),
    // Whether the panel had the focus last, even if that element is gone.
    held = useRef(false);
  const [local, setLocal] = useState<{ route: string; target: HelpTarget }>(),
    [news, setNews] = useState("");
  // A related topic belongs to the page it was opened on.
  const target =
    givenTarget !== undefined
      ? givenTarget
      : local?.route === route
        ? local.target
        : null;
  const pageTopic = findHelpTopic(topics, route);
  const topic = target
    ? topics.find((item) => item.id === target.topic)
    : pageTopic;
  const state = topic
    ? "topic"
    : isLoading
      ? "loading"
      : error
        ? "error"
        : target
          ? "missing"
          : "none";
  const sections = topic?.sections ?? [];
  const sectionAt = target?.section
    ? sections.findIndex((section) => section.id === target.section)
    : -1;
  const sectionMissing = !!topic && !!target?.section && sectionAt < 0;

  const shown = JSON.stringify([state, topic?.id]);
  const goal = target ? JSON.stringify([target.topic, target.section]) : "";
  const last = useRef<{ open: boolean; shown: string; goal: string } | null>(
    null,
  );
  useEffect(() => {
    const before = last.current;
    last.current = { open, shown, goal };
    const active = document.activeElement as HTMLElement | null;
    const adrift = held.current && active === document.body;
    if (!open) {
      if (!before?.open) return;
      setLocal(undefined);
      setNews("");
      held.current = false;
      const back = returnFocusRef?.current ?? opener.current;
      opener.current = null;
      if (!adrift) return;
      if (back?.isConnected) back.focus();
      if (document.activeElement !== document.body) return;
      // The opener is gone, for example after a change of the page.
      page.current!.tabIndex = -1;
      page.current!.focus({ preventScroll: true });
      return;
    }
    const root = panel.current!;
    const inside = root.contains(active);
    const opening = !!before && !before.open;
    const moved = !!goal && goal !== before?.goal;
    const changed = shown !== before?.shown;
    if (!opening && !moved && !changed) return;
    if ((opening || moved) && !inside && active !== document.body)
      opener.current = active;
    const heading = document.getElementById(
      sectionAt < 0 ? id + "-topic" : `${id}-${sectionAt}`,
    );
    // Only the panel scrolls. The page keeps its place.
    if (sectionAt < 0) root.scrollTop = 0;
    else if (heading)
      root.scrollTop +=
        heading.getBoundingClientRect().top -
        root.getBoundingClientRect().top -
        (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0);
    // Help that is open when the page loads is there to read, like the rest.
    if (!before) return;
    const takesFocus = opening || moved || inside || adrift;
    if (takesFocus) (heading ?? root).focus();
    setNews(
      state === "missing" || state === "none"
        ? t(state)
        : sectionMissing
          ? t("sectionMissing")
          : topic && !takesFocus
            ? t("changed", { title: topic.title })
            : "",
    );
  }, [open, shown, goal]);

  function show(next: HelpTarget | null) {
    setLocal(next ? { route, target: next } : undefined);
    onTargetChange?.(next);
  }

  const docsHref = safeHref(topic?.href) ?? safeHref(fallbackHref);
  const docs = docsHref && (
    <LinkButton size="small" href={docsHref} {...newTab}>
      {t("openDocs")}
      <span className="nf-visually-hidden"> {t("newTab")}</span>
    </LinkButton>
  );
  const ownTopic = target && pageTopic && pageTopic !== topic && (
    <Button size="small" onClick={() => show(null)}>
      {t("ownTopic")}
    </Button>
  );
  const TopicHeading = `h${(headingLevel + 1) as 2 | 3 | 4 | 5}` as const;
  const SectionHeading = `h${(headingLevel + 2) as 3 | 4 | 5 | 6}` as const;
  const examples = (list: readonly HelpExample[] = []) =>
    list.map((example) => (
      <figure key={example.id} className="nf-help-example">
        <figcaption>
          <span>{example.label}</span>
          <CopyButton
            size="small"
            iconOnly
            text={example.code}
            label={t("copy", { label: example.label })}
          />
        </figcaption>
        <pre>
          <code>{example.code}</code>
        </pre>
      </figure>
    ));
  const related = (topic?.related ?? []).flatMap(
    (other) => topics.find((item) => item.id === other) ?? [],
  );
  return (
    <div
      {...rootAttributes(host, "help-panel", "nf-help")}
      data-open={open || undefined}
    >
      <div className="nf-help-layout">
        <div ref={page} className="nf-help-page">
          {children}
        </div>
        <LiveMessage className="nf-visually-hidden">{news}</LiveMessage>
        {open && (
          <Panel
            ref={panel}
            role="complementary"
            tabIndex={-1}
            className="nf-help-panel"
            aria-label={title ?? t("title")}
            aria-busy={state === "loading" || undefined}
            style={
              headerOffset === undefined
                ? undefined
                : ({ "--nf-help-top": headerOffset + "px" } as CSSProperties)
            }
            title={title ?? t("title")}
            headingLevel={headingLevel}
            actions={
              <Button size="small" onClick={onClose}>
                {t("close")}
              </Button>
            }
            footer={topic && docs}
            onFocus={() => {
              held.current = true;
            }}
            onBlur={(event) => {
              held.current = event.currentTarget.contains(event.relatedTarget);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || event.defaultPrevented) return;
              event.stopPropagation();
              onClose();
            }}
          >
            {topic && ownTopic && <div>{ownTopic}</div>}
            {!!error && state !== "loading" && (
              <Notice
                tone="danger"
                role="alert"
                actions={
                  <>
                    {onRetry && (
                      <Button size="small" onClick={onRetry}>
                        {t("retry")}
                      </Button>
                    )}
                    {!topic && docs}
                  </>
                }
              >
                {error}
              </Notice>
            )}
            {state === "loading" && (
              <div className="nf-help-loading">
                <Skeleton label={t("loading")} />
                <Skeleton />
                <Skeleton />
              </div>
            )}
            {(state === "missing" || state === "none") && (
              <EmptyState
                title={t(state)}
                description={docs && t("noneHint")}
                actions={
                  <>
                    {ownTopic}
                    {docs}
                  </>
                }
              />
            )}
            {topic && (
              <div key={topic.id} className="nf-help-topic">
                <TopicHeading id={id + "-topic"} tabIndex={-1}>
                  {topic.title}
                </TopicHeading>
                {topic.summary != null && (
                  <div className="nf-supporting">{topic.summary}</div>
                )}
                {sectionMissing && (
                  <Notice tone="warning">{t("sectionMissing")}</Notice>
                )}
                <ContentBoundary
                  onError={(problem) => onContentError?.(problem, topic.id)}
                  fallback={
                    <Notice tone="danger" role="alert">
                      {t("failed")}
                    </Notice>
                  }
                >
                  <Suspense fallback={<Skeleton label={t("loading")} />}>
                    {topic.content != null && (
                      <div className="nf-help-content">{topic.content}</div>
                    )}
                    {examples(topic.examples)}
                    {sections.map((section, index) => {
                      const href = safeHref(section.href);
                      return (
                        <div key={section.id} className="nf-help-section">
                          <SectionHeading id={`${id}-${index}`} tabIndex={-1}>
                            {section.title}
                          </SectionHeading>
                          {section.content != null && (
                            <div className="nf-help-content">
                              {section.content}
                            </div>
                          )}
                          {examples(section.examples)}
                          {href && (
                            <a
                              href={href}
                              {...newTab}
                              aria-label={t("readMoreOf", {
                                title: section.title,
                              })}
                            >
                              {t("readMore")}
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </Suspense>
                </ContentBoundary>
                {related.length > 0 && (
                  <div className="nf-help-section">
                    <SectionHeading id={id + "-related"}>
                      {t("related")}
                    </SectionHeading>
                    <ul aria-labelledby={id + "-related"}>
                      {related.map((item) => {
                        const href = safeHref(item.href);
                        const open = () => show({ topic: item.id });
                        return (
                          <li key={item.id}>
                            {href ? (
                              <a href={href} onClick={intercept(open)}>
                                {item.title}
                              </a>
                            ) : (
                              <button
                                type="button"
                                className="nf-help-link"
                                onClick={open}
                              >
                                {item.title}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}
