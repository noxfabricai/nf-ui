import type { HelpTopic } from "@noxfabric/ui";

const docs = "https://docs.example.com";
export const docsHome = docs;
export const views = {
  connect: { label: "Connect", route: "/databases/orders-primary" },
  backups: { label: "Backups", route: "/databases/orders-primary/backups" },
  activity: { label: "Activity", route: "/activity" },
} as const;
export type View = keyof typeof views;

/** The host writes the help, or loads it from its documentation. */
export const topics: HelpTopic[] = [
  {
    id: "connect",
    title: "Connect to a database",
    summary: "Applies to PostgreSQL 15 and later.",
    routes: ["/databases/*"],
    content: (
      <p>
        Every database has a direct address and a pooled one. Use the pooled
        address for web apps and serverless functions.
      </p>
    ),
    sections: [
      {
        id: "address",
        title: "Find the address",
        content: (
          <ol>
            <li>Open the database and choose Connect.</li>
            <li>Copy the pooled address.</li>
            <li>
              Store it as <code>DATABASE_URL</code> in your app.
            </li>
          </ol>
        ),
        examples: [
          {
            id: "psql",
            label: "Connect with psql",
            code: 'psql "postgres://app@orders-primary.pool.example.com:6432/orders?sslmode=verify-full"',
          },
        ],
        href: docs + "/databases/connect#address",
      },
      {
        id: "timeouts",
        title: "Set a statement timeout",
        content: (
          <p>
            A timeout stops slow statements before they use up the connections.
            Start with 30 seconds for web apps.
          </p>
        ),
        examples: [
          {
            id: "role",
            label: "Set the timeout for one role",
            code: "ALTER ROLE app\n  SET statement_timeout = '30s';",
          },
        ],
        href: docs + "/databases/connect#timeouts",
      },
    ],
    related: ["backups", "roles"],
    href: docs + "/databases/connect",
  },
  {
    id: "backups",
    title: "Back up and restore",
    summary: "Backups run every day and are kept for 14 days.",
    routes: ["/databases/*/backups"],
    sections: [
      {
        id: "restore",
        title: "Restore to a new database",
        content: (
          <p>
            A restore never changes the original database. Point your app to the
            new one after you have checked the data.
          </p>
        ),
        examples: [
          {
            id: "cli",
            label: "Restore from the command line",
            code: "acme db restore orders-primary \\\n  --at 2026-12-28T09:00:00Z \\\n  --name orders-restored",
          },
        ],
        href: docs + "/databases/backups#restore",
      },
    ],
    related: ["connect"],
    href: docs + "/databases/backups",
  },
  {
    id: "roles",
    title: "Database roles",
    content: (
      <p>
        Give each app its own role, so you can limit and revoke it without
        affecting the others.
      </p>
    ),
    related: ["connect"],
  },
];
