import type { WizardStep } from "@noxfabric/ui";
import {
  kinds,
  type ProvisioningOptions,
  type ResourceValues,
} from "./types";

const isDatabase = ({ kind }: ResourceValues) => kind === kinds.database;

const between =
  (low: number, high: number) => (value: ResourceValues[string] | undefined) =>
    Number.isInteger(value) && Number(value) >= low && Number(value) <= high
      ? undefined
      : `Enter a whole number from ${low} to ${high}.`;

/**
 * The steps of the wizard. A step with `when` shows only for the answers that
 * need it, and its values are left out of the review and the request for the
 * others. Fields with `persist` are part of a saved draft.
 */
export const createSteps = (options: ProvisioningOptions): WizardStep[] => [
  {
    id: "basics",
    title: "Basics",
    fields: [
      {
        key: "name",
        label: "Name",
        required: true,
        persist: true,
        validate: (value) =>
          /^[a-z][a-z0-9-]{1,38}[a-z0-9]$/.test(String(value))
            ? undefined
            : "Use 3 to 40 lowercase letters, digits and hyphens. Start with a letter.",
      },
      {
        key: "kind",
        label: "Type",
        required: true,
        persist: true,
        choices: Object.values(kinds),
      },
      {
        key: "region",
        label: "Region",
        required: true,
        persist: true,
        choices: options.regions,
      },
    ],
  },
  {
    id: "compute",
    title: "Compute",
    when: (values) => !isDatabase(values),
    fields: [
      {
        key: "size",
        label: "Size",
        required: true,
        persist: true,
        choices: options.computeSizes,
      },
      {
        key: "instances",
        label: "Instances",
        type: "number",
        required: true,
        persist: true,
        validate: between(1, 20),
      },
    ],
  },
  {
    id: "network",
    title: "Network",
    when: ({ kind }) => kind === kinds.web,
    fields: [
      {
        key: "access",
        label: "Access",
        required: true,
        persist: true,
        choices: ["Public", "Private"],
      },
    ],
  },
  {
    id: "domain",
    title: "Domain",
    when: ({ kind, access }) => kind === kinds.web && access === "Public",
    fields: [
      {
        key: "domain",
        label: "Domain",
        required: true,
        persist: true,
        validate: (value) =>
          /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(String(value))
            ? undefined
            : "Enter a domain, such as app.acme.example.",
      },
    ],
  },
  {
    id: "database",
    title: "Database",
    when: isDatabase,
    fields: [
      {
        key: "version",
        label: "Version",
        required: true,
        persist: true,
        choices: options.databaseVersions,
      },
      {
        key: "size",
        label: "Size",
        required: true,
        persist: true,
        choices: options.databaseSizes,
      },
      {
        key: "availability",
        label: "Availability",
        required: true,
        persist: true,
        choices: ["Single zone", "Three zones"],
      },
      {
        // Never part of a draft, and masked in the review.
        key: "password",
        label: "Administrator password",
        type: "password",
        required: true,
        validate: (value) =>
          String(value).length >= 12 ? undefined : "Use 12 characters or more.",
      },
    ],
  },
  {
    id: "storage",
    title: "Storage and backups",
    when: isDatabase,
    fields: [
      {
        key: "storage",
        label: "Storage (GB)",
        type: "number",
        required: true,
        persist: true,
        validate: between(10, 4_000),
      },
      {
        key: "retention",
        label: "Backup retention (days)",
        type: "number",
        required: true,
        persist: true,
        validate: between(1, 35),
      },
    ],
  },
];
