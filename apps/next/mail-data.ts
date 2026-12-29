import type {
  InboxFolder,
  InboxMessage,
  InboxQuery,
  InboxThread,
  InboxThreadMessage,
} from "@noxfabric/ui";

/** Every name, address and message here is made up. */
export const me = { name: "Ada Martin", address: "ada@acme.example" };
/** The fixed time of the demo, so that the server and browser render alike. */
export const now = "2026-12-28T15:30:00Z";

const people = {
  priya: { name: "Priya Nair", address: "priya@acme.example" },
  tomas: { name: "Tomás Rivera", address: "tomas@northwind.example" },
  billing: { name: "Acme Billing", address: "billing@acme.example" },
  status: { name: "Status page", address: "status@relay.example" },
  mei: { name: "Mei Tanaka", address: "mei@globex.example" },
  security: { name: "Security team", address: "security@acme.example" },
  jonas: { name: "Jonas Weber", address: "jonas@initech.example" },
  long: {
    name: "Infrastructure Procurement and Vendor Relations",
    address: "infrastructure-procurement-and-vendor-relations@umbrella.example",
  },
};
/** A conversation as the demo server stores it. */
export type StoredMail = {
  id: string;
  folder: string;
  subject: string;
  starred?: boolean;
  labels?: string[];
  messages: InboxThreadMessage[];
};

const day = 86_400_000;
const base = Date.parse(now);
const ago = (days: number, minutes = 0) =>
  new Date(base - days * day - minutes * 60_000).toISOString();

const featured: StoredMail[] = [
  {
    id: "m-101",
    folder: "inbox",
    subject: "Migration window for the orders database",
    labels: ["customers"],
    messages: [
      {
        id: "m-101-1",
        from: people.tomas,
        to: [me],
        cc: [people.priya],
        sentAt: ago(1, 200),
        read: true,
        text: "Hi Ada,\n\nWe would like to move the orders database this week. Which window works for your team?\n\nTomás",
      },
      {
        id: "m-101-2",
        from: me,
        to: [people.tomas],
        cc: [people.priya],
        sentAt: ago(1, 45),
        read: true,
        text: "Hi Tomás,\n\nTuesday between 02:00 and 04:00 UTC is quiet for us. Please send the runbook first, so that Priya can review it.\n\nAda",
      },
      {
        id: "m-101-3",
        from: people.tomas,
        to: [me],
        cc: [people.priya],
        sentAt: ago(0, 18),
        text: "Tuesday at 02:00 UTC it is. The runbook and the rollback plan are attached.\n\nWrites pause for about 4 minutes. Reads keep working during the whole move.\n\nCould you confirm by the end of today?",
        attachments: [
          {
            id: "f-1",
            name: "orders-migration-runbook.pdf",
            type: "application/pdf",
            bytes: 482_300,
          },
          {
            id: "f-2",
            name: "rollback-plan.md",
            type: "text/markdown",
            bytes: 6_140,
          },
        ],
      },
    ],
  },
  {
    id: "m-102",
    folder: "inbox",
    subject: "Invoice INV-2061 is ready",
    labels: ["billing"],
    messages: [
      {
        id: "m-102-1",
        from: people.billing,
        to: [me],
        sentAt: ago(0, 74),
        text: "Your invoice INV-2061 for December is ready.\n\nAmount: $1,284.60\nDue: Jan 12, 2027\n\nWe charge the saved payment method on the due date.",
        sanitizedHtml:
          '<table style="width:100%;max-width:520px;border-collapse:collapse"><tr><td style="padding:16px 0;font-size:20px;font-weight:600">Invoice INV-2061</td></tr><tr><td><img src="https://mail.example.com/open.gif?m=102" width="120" height="32" alt="Acme"></td></tr><tr><td style="padding:12px 0;border-top:1px solid #ddd">December usage</td><td style="text-align:right;border-top:1px solid #ddd">$1,284.60</td></tr><tr><td style="padding:12px 0">Due</td><td style="text-align:right">Jan 12, 2027</td></tr></table><p><a href="https://console.example.com/invoices/INV-2061">View the invoice</a></p>',
        attachments: [
          {
            id: "f-3",
            name: "INV-2061.pdf",
            type: "application/pdf",
            bytes: 88_400,
          },
        ],
      },
    ],
  },
  {
    id: "m-103",
    folder: "inbox",
    subject: "Resolved: delayed webhooks in eu-central-1",
    starred: true,
    labels: ["alerts"],
    messages: [
      {
        id: "m-103-1",
        from: people.status,
        to: [me],
        sentAt: ago(0, 190),
        read: true,
        text: "Webhook deliveries in eu-central-1 are back to normal. Delayed events were delivered by 11:52 UTC, and none were lost.",
      },
    ],
  },
  {
    id: "m-104",
    folder: "inbox",
    subject:
      "Request for updated security questionnaire, data processing agreement and regional hosting details before the renewal of our enterprise contract",
    labels: ["customers"],
    messages: [
      {
        id: "m-104-1",
        from: people.long,
        to: [me, people.security, people.billing],
        sentAt: ago(1, 30),
        text: "Hello,\n\nOur contract renews on January 31. Please send the current versions of the documents below:\n\n1. Security questionnaire\n2. Data processing agreement\n3. List of regions and subprocessors\n\nReference: https://procurement.umbrella.example/requests/2026/renewals/infrastructure/acme/9f31c2d7-documents\n\nKind regards",
      },
    ],
  },
  {
    id: "m-105",
    folder: "inbox",
    subject: "New sign-in to your account",
    labels: ["alerts"],
    messages: [
      {
        id: "m-105-1",
        from: people.security,
        to: [me],
        sentAt: ago(2, 12),
        read: true,
        text: "Your account was used to sign in from a new device in Lisbon. If this was not you, end the session in your account settings.",
      },
    ],
  },
  {
    id: "m-106",
    folder: "inbox",
    subject: "Feedback on the new usage page",
    messages: [
      {
        id: "m-106-1",
        from: people.mei,
        to: [me],
        sentAt: ago(3, 40),
        text: "The new usage page is much faster. One wish: could the export also include the project name?",
      },
    ],
  },
  {
    id: "m-201",
    folder: "drafts",
    subject: "Post-incident review for December 21",
    messages: [
      {
        id: "m-201-1",
        from: me,
        to: [people.priya],
        sentAt: ago(0, 300),
        read: true,
        draft: true,
        text: "Hi Priya,\n\nhere is the first version of the review. Still missing: the timeline between 09:10 and 09:35.",
      },
    ],
  },
  {
    id: "m-301",
    folder: "sent",
    subject: "Access for the new team members",
    messages: [
      {
        id: "m-301-1",
        from: me,
        to: [people.priya, people.security],
        sentAt: ago(2, 90),
        read: true,
        text: "Please give Noor and Elias read access to staging from January 4.",
      },
    ],
  },
  {
    id: "m-401",
    folder: "trash",
    subject: "Webinar: ten trends for next year",
    messages: [
      {
        id: "m-401-1",
        from: { address: "events@newsletter.example" },
        to: [me],
        sentAt: ago(9),
        read: true,
        text: "Save your seat for our webinar.",
      },
    ],
  },
];
const topics = [
  ["Domain mail.acme.example is verified", "status", "alerts"],
  ["Question about rate limits", "jonas", "customers"],
  ["Payment received for INV-2054", "billing", "billing"],
  ["Weekly delivery report", "status", ""],
  ["Notes from the planning call", "priya", ""],
  ["API key expires in 14 days", "security", "alerts"],
] as const;
const older = Array.from({ length: 30 }, (_, i): StoredMail => {
  const [subject, from, label] = topics[i % topics.length];
  return {
    id: "m-" + (500 + i),
    folder: i % 5 === 4 ? "archive" : "inbox",
    subject,
    starred: i % 11 === 3,
    labels: label ? [label] : [],
    messages: [
      {
        id: "m-" + (500 + i) + "-1",
        from: people[from],
        to: [me],
        sentAt: ago(4 + i, i * 37),
        read: i % 7 !== 1,
        text: `${subject}.\n\nThis is message ${i + 1} of the older sample mail.`,
      },
    ],
  };
});
export const storedMail: StoredMail[] = [...featured, ...older];

const folders: InboxFolder[] = [
  { id: "inbox", label: "Inbox", role: "inbox" },
  { id: "starred", label: "Starred", role: "starred" },
  { id: "sent", label: "Sent", role: "sent" },
  { id: "drafts", label: "Drafts", role: "drafts" },
  { id: "follow-up", label: "Follow up" },
  { id: "archive", label: "Archive", role: "archive" },
  { id: "trash", label: "Trash", role: "trash" },
  { id: "customers", label: "Customers", kind: "label" },
  { id: "billing", label: "Billing", kind: "label" },
  { id: "alerts", label: "Alerts", kind: "label" },
];
export const firstQuery: InboxQuery = {
  folder: "inbox",
  search: "",
  filters: [],
  sort: "newest",
  page: 1,
};
export const pageSize = 10;

const last = (mail: StoredMail) => mail.messages[mail.messages.length - 1];
export const isRead = (mail: StoredMail) => mail.messages.every((m) => m.read);
const isIn = (mail: StoredMail, folder: string) =>
  folder === mail.folder ||
  (mail.folder !== "trash" &&
    (folder === "starred" ? !!mail.starred : !!mail.labels?.includes(folder)));

/** What a mail API would do: search, filter, sort and return one page. */
export function findMail(mail: StoredMail[], query: InboxQuery) {
  const words = query.search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = mail
    .filter((item) => {
      if (!isIn(item, query.folder)) return false;
      if (query.filters.includes("unread") && isRead(item)) return false;
      if (query.filters.includes("starred") && !item.starred) return false;
      if (
        query.filters.includes("attachments") &&
        !item.messages.some((m) => m.attachments?.length)
      )
        return false;
      const text = [
        item.subject,
        ...item.messages.flatMap((m) => [
          m.text,
          ...[m.from, ...m.to, ...(m.cc ?? [])].flatMap((p) => [
            p.name,
            p.address,
          ]),
        ]),
      ]
        .join(" ")
        .toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => {
      const order =
        Date.parse(String(last(a).sentAt)) - Date.parse(String(last(b).sentAt));
      return (
        (query.sort === "oldest" ? order : -order) || (a.id < b.id ? -1 : 1)
      );
    });
  const page = Math.min(
    query.page,
    Math.max(1, Math.ceil(found.length / pageSize)),
  );
  const rows = found
    .slice((page - 1) * pageSize, page * pageSize)
    .map((item): InboxMessage => {
      const { from, to, sentAt, text = "" } = last(item);
      return {
        id: item.id,
        from:
          from === me && item.folder === "inbox" ? item.messages[0].from : from,
        to,
        subject: item.subject,
        snippet: text.replace(/\s+/g, " ").slice(0, 140),
        sentAt,
        read: isRead(item),
        starred: item.starred,
        labels: item.labels,
        attachmentCount: item.messages.reduce(
          (n, m) => n + (m.attachments?.length ?? 0),
          0,
        ),
        threadId: item.id,
        threadCount: item.messages.length,
      };
    });
  return {
    page,
    rows,
    total: found.length,
    folders: folders.map((folder) => ({
      ...folder,
      unread:
        folder.role === "sent" || folder.role === "trash"
          ? undefined
          : mail.filter((item) => isIn(item, folder.id) && !isRead(item))
              .length,
    })),
  };
}
export const toThread = (mail: StoredMail): InboxThread => ({
  id: mail.id,
  subject: mail.subject,
  read: isRead(mail),
  starred: mail.starred,
  labels: mail.labels,
  messages: mail.messages,
});
