import type { Shortcut, ShortcutScope } from "@noxfabric/ui";

export const scopes: ShortcutScope[] = [
  { id: "console", label: "Everywhere" },
  {
    id: "deployments",
    label: "Deployments",
    description: "While the list of deployments is open.",
    exclusive: true,
  },
  {
    id: "logs",
    label: "Logs",
    description: "While the logs of a deployment are open.",
    exclusive: true,
  },
];

export const shortcuts: Shortcut[] = [
  // CommandPalette listens for this one itself.
  {
    id: "commands",
    label: "Search commands",
    scope: "console",
    keys: "mod+e",
    fixed: true,
  },
  {
    id: "save",
    label: "Save changes",
    description: "Also works while you type.",
    scope: "console",
    keys: "mod+s",
    allowInText: true,
  },
  {
    id: "create",
    label: "Create a deployment",
    scope: "console",
    keys: "c",
  },
  { id: "next", label: "Next deployment", scope: "deployments", keys: "j" },
  {
    id: "previous",
    label: "Previous deployment",
    scope: "deployments",
    keys: "k",
  },
  {
    id: "rollback",
    label: "Roll back",
    description: "Asks before anything changes.",
    scope: "deployments",
    keys: "shift+r",
  },
  { id: "follow", label: "Follow new lines", scope: "logs", keys: "f" },
  // The same key as in the list, which is never open at the same time.
  { id: "line", label: "Next error", scope: "logs", keys: "j" },
  { id: "clear", label: "Clear the view", scope: "logs", keys: "mod+shift+l" },
];
