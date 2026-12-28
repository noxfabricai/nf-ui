/** Text for each Intl plural category. Only "other" is required. */
export type PluralMessage = { other: string } & Partial<
  Record<"zero" | "one" | "two" | "few" | "many", string>
>;
/**
 * Text with {name} placeholders. A plural message picks its text from the
 * "count" placeholder. Both are plain data and can be stored as JSON.
 */
export type Message = string | PluralMessage;
export type MessageParams = Record<string, string | number>;
export type MessageGroup = Record<string, Message>;

type Slots<S> = S extends `${string}{${infer Name}}${infer Rest}`
  ? Name | Slots<Rest>
  : never;
type SlotsOf<M> = M extends string ? Slots<M> : Slots<M[keyof M]>;
/** Requires a value for every placeholder in the English text. */
export type MessageArgs<M> = [SlotsOf<M>] extends [never]
  ? [params?: MessageParams]
  : [params: { [K in SlotsOf<M>]: string | number } & MessageParams];

const cache = new Map<string, unknown>();
/** Creating Intl objects is slow, so rows and labels share them. */
export function cached<T>(kind: string, key: unknown, create: () => T): T {
  const id = kind + JSON.stringify(key);
  if (!cache.has(id)) {
    if (cache.size >= 200) cache.clear();
    cache.set(id, create());
  }
  return cache.get(id) as T;
}

/**
 * Fills the placeholders of a message. Numbers use the format of the locale,
 * and are written as they are without one. Unknown placeholders stay visible.
 */
export function formatMessage(
  message: Message,
  params: MessageParams = {},
  locale?: string,
  pluralLocale = locale ?? "en",
): string {
  const text =
    typeof message === "string"
      ? message
      : (message[
          cached(
            "plural",
            pluralLocale,
            () => new Intl.PluralRules(pluralLocale),
          ).select(Number(params.count))
        ] ?? message.other);
  return text.replace(/\{(\w+)\}/g, (slot, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(params, name)) return slot;
    const value = params[name];
    return typeof value === "number" && locale
      ? cached("number", locale, () => new Intl.NumberFormat(locale)).format(
          value,
        )
      : String(value);
  });
}

export const formatNumber = (
  value: number,
  locale: string,
  options: Intl.NumberFormatOptions = {},
) =>
  cached(
    "number-options",
    [locale, options],
    () => new Intl.NumberFormat(locale, options),
  ).format(value);

export const formatDate = (
  value: number | Date,
  locale: string,
  options: Intl.DateTimeFormatOptions,
) =>
  cached(
    "date",
    [locale, options],
    () => new Intl.DateTimeFormat(locale, options),
  ).format(value);

/** A date without a time names a day, so it stays the same in every zone. */
export const isDay = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value);
/** An ISO time with a zone. Without one, it would depend on the machine. */
export const isInstant = (value: string) =>
  /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/i.test(value);

/** A time as people read it, and the exact value to show on hover. */
export function describeTime(
  value: number | string | undefined,
  locale: string,
  timeZone: string,
) {
  const time = value === undefined ? NaN : new Date(value).getTime();
  if (Number.isNaN(time)) return null;
  const day = isDay(value);
  return {
    exact: day ? String(value) : new Date(time).toISOString(),
    date: formatDate(time, locale, {
      timeZone: day ? "UTC" : timeZone,
      year: "numeric",
      month: "short",
      day: "numeric",
      ...(!day && {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZoneName: "short",
      }),
    }),
  };
}
