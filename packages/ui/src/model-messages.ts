import {
  formatMessage,
  type MessageArgs,
  type MessageGroup,
  type MessageParams,
} from "./format-message.js";

export const filterErrors = {
  expectedValue: "Expected a value at character {position}",
  checkQuotes: "Check closing quotes and escapes at character {position}",
  tooManyGroups: "Too many groups at character {position}",
  expectedClose: "Expected ) at character {position}",
  expectedCondition: "Expected a condition at character {position}",
  unknownField: "Unknown field {field} at character {position}",
  needsNumberField:
    "Comparison requires a number field at character {position}",
  expectedNumber: "Expected a number at character {position}",
  expectedBoolean: "Expected true or false at character {position}",
  unexpectedToken: "Unexpected token at character {position}",
} as const;

export const timeErrors = {
  endAfterStart: "End must be later than start.",
  enterZone: "Enter a time zone.",
  enterLocalTime: "Enter a valid local date and time.",
  invalidDate: "Invalid date.",
  missingLocalTime:
    "This local time does not exist. Check the date and daylight saving transition.",
} as const;

export const networkErrors = {
  enterAddress: "Enter a valid address or CIDR.",
  prefixOutOfRange: "Prefix is out of range.",
  ipv4Octets: "Enter four IPv4 octets.",
  ipv4OctetRange: "IPv4 octets must be between 0 and 255.",
  enterIpv6: "Enter a valid IPv6 address.",
} as const;
export const networkIssues = {
  duplicateRange: "Duplicate range · {range}",
  overlappingRanges: "Overlapping ranges · {first} and {second}",
} as const;

export const fieldErrors = {
  required: "Required",
  invalidType: "Invalid value type",
  finiteNumber: "Enter a finite number",
  chooseAvailable: "Choose an available value",
} as const;

export const configErrors = {
  jsonSyntax: "JSON syntax error at line {line}, column {column}",
  yamlSyntax: "YAML {code} at line {line}, column {column}",
  objectRoot: "Use an object at the document root.",
  finiteNumbers: "Use finite numbers.",
} as const;

/** Looks up library text by key. Helpers default to the English text. */
export type Translate<G extends MessageGroup> = <K extends keyof G & string>(
  key: K,
  ...params: MessageArgs<G[K]>
) => string;

export const inEnglish =
  <G extends MessageGroup>(group: G): Translate<G> =>
  (key, ...[params]) =>
    formatMessage(group[key], params as MessageParams);

/** An error with English text and the key and values to translate it. */
export type LocalizableError = Error & {
  messageKey: string;
  messageParams: MessageParams;
};
export function modelError<G extends MessageGroup, K extends keyof G & string>(
  Type: new (message: string) => Error,
  group: G,
  key: K,
  ...[params]: MessageArgs<G[K]>
): LocalizableError {
  return Object.assign(new Type(formatMessage(group[key], params)), {
    messageKey: key,
    messageParams: params ?? {},
  });
}
