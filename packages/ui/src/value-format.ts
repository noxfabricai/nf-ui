import { formatNumber } from "./format-message.js";

/** How to show a number. Plain data, so a server component can pass it. */
export type ValueFormat =
  | {
      type: "number";
      minimumFractionDigits?: number;
      maximumFractionDigits?: number;
      /** An Intl unit, such as "millisecond" or "megabyte". */
      unit?: string;
    }
  | {
      type: "currency";
      /** ISO 4217 code. Values are in major units, such as dollars. */
      currency: string;
      /** Fixed number of decimals. Defaults to the ones of the currency. */
      fractionDigits?: number;
    }
  | {
      type: "percent";
      /**
       * "ratio" is a share of one, so 0.42 shows 42%. "points" is a share of a
       * hundred, so 42 shows 42%.
       */
      scale: "ratio" | "points";
      /** Defaults to 2. */
      maximumFractionDigits?: number;
    };
/** What a number measures. */
export type Measure = {
  format?: ValueFormat;
  /** Shown after the number unless the format has a unit of its own. */
  unit?: string;
};

function intlOptions(format?: ValueFormat): Intl.NumberFormatOptions {
  switch (format?.type) {
    case "number":
      return {
        minimumFractionDigits: format.minimumFractionDigits,
        maximumFractionDigits: format.maximumFractionDigits,
        ...(format.unit && { style: "unit", unit: format.unit }),
      };
    case "currency":
      return {
        style: "currency",
        currency: format.currency,
        minimumFractionDigits: format.fractionDigits,
        maximumFractionDigits: format.fractionDigits,
      };
    case "percent":
      return {
        style: "percent",
        maximumFractionDigits: format.maximumFractionDigits ?? 2,
      };
    default:
      return { maximumFractionDigits: 3 };
  }
}
const scaled = (value: number, format?: ValueFormat) =>
  // Adding zero drops the sign of negative zero.
  (format?.type === "percent" && format.scale === "points"
    ? value / 100
    : value) + 0;

export const formatValue = (
  value: number,
  format: ValueFormat | undefined,
  locale: string,
) => formatNumber(scaled(value, format), locale, intlOptions(format));

/** A short form for axes, such as $12.3K. */
export function formatAxis(value: number, format: ValueFormat, locale: string) {
  const { minimumFractionDigits, maximumFractionDigits, ...style } =
    intlOptions(format);
  return formatNumber(scaled(value, format), locale, {
    ...style,
    notation: "compact",
    maximumSignificantDigits: 3,
  });
}

/** The number with its unit, as people read it. */
export const formatMeasure = (
  value: number,
  { format, unit }: Measure,
  locale: string,
) =>
  formatValue(value, format, locale) +
  (unit && (!format || (format.type === "number" && !format.unit))
    ? " " + unit
    : "");
