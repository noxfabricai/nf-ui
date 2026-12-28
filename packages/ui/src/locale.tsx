"use client";
import {
  createContext,
  useContext,
  useMemo,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import {
  formatDate,
  formatMessage,
  formatNumber,
  type Message,
  type MessageArgs,
  type MessageGroup,
  type MessageParams,
} from "./format-message.js";
import type { LocalizedComponent, Messages } from "./messages.js";
import type { LocalizableError, Translate } from "./model-messages.js";

type LocaleState = { locale?: string; timeZone?: string; messages: Messages };
const LocaleContext = createContext<LocaleState>({ messages: {} });

export type LocaleProviderProps = {
  /** BCP 47 tag for numbers, dates and plural forms, such as "de-DE". */
  locale?: string;
  /**
   * IANA zone for timestamps, such as "Europe/Berlin". Without it, components
   * show UTC or the text they were given.
   */
  timeZone?: string;
  /** Translated text by component. Missing keys fall back to English. */
  messages?: Messages;
  children?: ReactNode;
};
/**
 * Sets the language of the components below it. A nested provider changes only
 * the props it sets. Nothing is read from the browser, so pass the same values
 * on the server and the client.
 */
export function LocaleProvider({
  locale,
  timeZone,
  messages,
  children,
}: LocaleProviderProps) {
  const outer = useContext(LocaleContext);
  const value = useMemo(() => {
    const merged: Record<string, MessageGroup> = { ...outer.messages } as never;
    for (const [name, group] of Object.entries(messages ?? {}))
      merged[name] = { ...merged[name], ...(group as MessageGroup) };
    return {
      locale: locale ?? outer.locale,
      timeZone: timeZone ?? outer.timeZone,
      messages: merged as Messages,
    };
  }, [outer, locale, timeZone, messages]);
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export const useLocale = () => useContext(LocaleContext);

type Overrides<G> = { [K in keyof G]?: Message };
/**
 * The text of one component: its messages prop, then the provider, then the
 * English group. Pass the group so that bundlers keep only the ones in use.
 */
export function useCopy<G extends MessageGroup>(
  name: LocalizedComponent,
  english: G,
  overrides?: Overrides<G>,
) {
  const { locale, messages } = useLocale();
  const provided = messages[name] as Overrides<G> | undefined;
  const t: Translate<G> = (key, ...[params]) => {
    const own = overrides?.[key] ?? provided?.[key];
    if (own !== undefined)
      return formatMessage(own, params as MessageParams, locale);
    // Hosts without types can send a state that has no text. Show it as it is.
    if (!Object.prototype.hasOwnProperty.call(english, key)) return key;
    // English text needs English plural rules in every locale.
    return formatMessage(english[key], params as MessageParams, locale, "en");
  };
  return {
    t,
    locale,
    /** Text of a model error, or the message of any other error. */
    describe: (error: unknown) => {
      const { message, messageKey, messageParams } = error as LocalizableError;
      return typeof messageKey === "string" &&
        Object.prototype.hasOwnProperty.call(english, messageKey)
        ? t(
            messageKey as keyof G & string,
            ...([messageParams] as MessageArgs<G[keyof G & string]>),
          )
        : message;
    },
    /** Follows the locale when one is set, and is the bare number otherwise. */
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      locale ? formatNumber(value, locale, options) : String(value),
  };
}

type CopyProps = {
  component: LocalizedComponent;
  id: string;
  english: Message;
  /** Text from the messages prop of the component. */
  own?: Message;
  params?: MessageParams;
};
function useOne({ component, id, english, own, params }: CopyProps) {
  const { t } = useCopy(
    component,
    { [id]: english },
    own === undefined ? undefined : { [id]: own },
  );
  return t(id, params as never);
}
/** One message, for components that also render on the server. */
export function CopyText(props: CopyProps) {
  return <>{useOne(props)}</>;
}
/** A landmark named by a message, for components that render on the server. */
export function CopyNav({
  copy,
  ...rest
}: ComponentPropsWithoutRef<"nav"> & { copy: CopyProps }) {
  return <nav aria-label={useOne(copy)} {...rest} />;
}

/** Date-only text names a day, so it never moves to another zone. */
const instantPattern = /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/i;
/** A timestamp from the host. It is shown as given until a time zone is set. */
export function Timestamp({ value }: { value: string }) {
  const { locale = "en-US", timeZone } = useLocale();
  const time = timeZone && instantPattern.test(value) ? Date.parse(value) : NaN;
  if (Number.isNaN(time)) return <>{value}</>;
  return (
    <time dateTime={value} title={value}>
      {formatDate(time, locale, {
        timeZone,
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZoneName: "short",
      })}
    </time>
  );
}
/** Time of day in UTC, or in the provided zone. The title has the exact time. */
export function Clock({
  time,
  milliseconds = false,
}: {
  time: number;
  milliseconds?: boolean;
}) {
  const { locale = "en-US", timeZone } = useLocale();
  const exact = new Date(time).toISOString();
  return (
    <time title={exact}>
      {!timeZone
        ? milliseconds
          ? exact.slice(11, 23) + "Z"
          : exact.slice(11, 19)
        : formatDate(time, locale, {
            timeZone,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23",
            ...(milliseconds && {
              fractionalSecondDigits: 3,
              timeZoneName: "short",
            }),
          } as Intl.DateTimeFormatOptions)}
    </time>
  );
}
