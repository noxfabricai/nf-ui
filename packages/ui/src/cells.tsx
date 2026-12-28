import type { ReactNode } from "react";
import { formatDate, formatNumber } from "./format-message.js";
import { StatusIndicator, type StatusIndicatorProps } from "./primitives.js";

export type CellValue = string | number | boolean | Date | null | undefined;
/** Names of the fields in T that hold a value a table can format. */
export type FieldKey<T> = T extends object
  ? {
      [K in keyof T]-?: T[K] extends CellValue ? K : never;
    }[keyof T] &
      string
  : never;
/** Plain data, so a server component can pass it to DataTable. */
export type CellFormat =
  | { type: "code" }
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
    }
  | {
      /** Accepts a Date, epoch milliseconds or an ISO string with a zone. */
      type: "date" | "dateTime";
      /** IANA zone. Defaults to the zone of LocaleProvider, or UTC. */
      timeZone?: string;
    }
  | { type: "boolean"; trueLabel?: string; falseLabel?: string }
  | {
      type: "status";
      /** Label and tone by value. Other values show as neutral text. */
      values: Record<
        string,
        { label?: string; status: StatusIndicatorProps["status"] }
      >;
    };

const isBlank = (value: CellValue) => value == null || value === "";
const isNumeric = (format?: CellFormat) =>
  format?.type === "number" || format?.type === "currency";
/** Numbers line up at the end unless the column says otherwise. */
export const cellAlign = (format?: CellFormat, align?: "start" | "end") =>
  align ?? (isNumeric(format) ? "end" : "start");

/** A date without a time names a day, so it stays the same in every zone. */
const isDay = (value: CellValue) =>
  typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value);
export type CellDefaults = {
  locale: string;
  /** Used by columns that do not set a zone. */
  timeZone?: string;
  yes: string;
  no: string;
};

/** Builds one function per column. It returns null for no value. */
export function cellFormatter(
  format: CellFormat | undefined,
  { locale, timeZone: defaultZone = "UTC", yes, no }: CellDefaults,
): (value: CellValue) => ReactNode {
  const date = (withTime: boolean, timeZone?: string) => {
    return (value: CellValue) => {
      const time = new Date(value as string | number | Date);
      if (Number.isNaN(time.getTime())) return String(value);
      const exact = time.toISOString();
      return (
        <time dateTime={exact} title={exact}>
          {formatDate(time, locale, {
            timeZone: timeZone ?? (isDay(value) ? "UTC" : defaultZone),
            year: "numeric",
            month: "short",
            day: "numeric",
            ...(withTime && {
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
              timeZoneName: "short",
            }),
          })}
        </time>
      );
    };
  };
  const number = (options: Intl.NumberFormatOptions) => (value: CellValue) =>
    Number.isFinite(Number(value))
      ? formatNumber(Number(value), locale, options)
      : String(value);
  const flag =
    (trueLabel = yes, falseLabel = no) =>
    (value: CellValue) =>
      typeof value === "boolean"
        ? value
          ? trueLabel
          : falseLabel
        : String(value);
  const build = (): ((value: CellValue) => ReactNode) => {
    switch (format?.type) {
      case "code":
        return (value) => <code>{String(value)}</code>;
      case "number":
        return number({
          minimumFractionDigits: format.minimumFractionDigits,
          maximumFractionDigits: format.maximumFractionDigits,
          ...(format.unit && { style: "unit", unit: format.unit }),
        });
      case "currency":
        return number({ style: "currency", currency: format.currency });
      case "date":
      case "dateTime":
        return date(format.type === "dateTime", format.timeZone);
      case "boolean":
        return flag(format.trueLabel, format.falseLabel);
      case "status":
        return (value) => {
          const key = String(value);
          const known = Object.prototype.hasOwnProperty.call(format.values, key)
            ? format.values[key]
            : undefined;
          return (
            <StatusIndicator status={known?.status ?? "neutral"}>
              {known?.label ?? key}
            </StatusIndicator>
          );
        };
      default: {
        const plain = flag();
        const moment = date(true);
        return (value) =>
          value instanceof Date ? moment(value) : plain(value);
      }
    }
  };
  const show = build();
  return (value) => (isBlank(value) ? null : show(value));
}
