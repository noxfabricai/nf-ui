/** One locale and time zone for every number and time on the page. */
export const locale = "en-US";
export const timeZone = "UTC";

export const formatNumber = (
  value: number,
  options?: Intl.NumberFormatOptions,
) => new Intl.NumberFormat(locale, options).format(value);

/** The same form as the dateTime columns of DataTable. */
export const formatDateTime = (time: number) =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "short",
  }).format(time);
