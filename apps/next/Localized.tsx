import {
  AuditLogExplorer,
  Breadcrumbs,
  CopyButton,
  LocaleProvider,
  Metric,
  PageHeader,
  Theme,
} from "@noxfabric/ui";
import { LocalizedTable } from "./LocalizedTable";
import { languages, type Language } from "./messages";

/** The application translates its own text. */
const appText = {
  en: {
    title: "Invoices",
    home: "Acme console",
    issued: "Issued",
    amount: "Amount",
    paid: "Paid",
    open: "Open invoices",
    remind: "Send reminder",
  },
  de: {
    title: "Rechnungen",
    home: "Acme-Konsole",
    issued: "Ausgestellt",
    amount: "Betrag",
    paid: "Bezahlt",
    open: "Offene Rechnungen",
    remind: "Erinnerung senden",
  },
};
const issued = "2026-01-31T23:30:00.000Z";
const rows = Array.from({ length: 5 }, (_, i) => ({
  number: "INV-" + (2061 - i),
  issued,
  paid: i ? "2026-01-31" : null,
  amount: 1284.6 + i,
}));
/** Shared by both routers. It renders the same text on the server and client. */
export function Localized({ language }: { language: Language }) {
  const text = appText[language === "de" ? "de" : "en"];
  return (
    <LocaleProvider {...languages[language]}>
      <Theme theme="inherit" lang={language} style={{ minHeight: "100vh" }}>
        <main
          className="nf-stack"
          style={{ maxWidth: 1100, margin: "auto", padding: 16 }}
        >
          <PageHeader
            title={text.title}
            breadcrumbs={
              <Breadcrumbs
                items={[
                  { id: "home", label: text.home, href: "/" },
                  { id: "invoices", label: text.title },
                ]}
              />
            }
          />
          <Metric label={text.open} value={null} />
          <div>
            <CopyButton text="INV-2061" />
          </div>
          <LocalizedTable
            label={text.title}
            action={text.remind}
            page={2}
            pageSize={5}
            total={1204}
            pageHref={{ href: "" }}
            rows={rows}
            columns={[
              { field: "number", label: "ID", format: { type: "code" } },
              {
                field: "issued",
                label: text.issued,
                format: { type: "date-time" },
                width: 220,
              },
              { field: "paid", label: text.paid, format: { type: "date" } },
              {
                field: "amount",
                label: text.amount,
                format: { type: "currency", currency: "EUR" },
              },
            ]}
          />
          <AuditLogExplorer
            records={[
              {
                id: "aud_1",
                time: issued,
                actor: "avery@example.com",
                operation: "invoice.sent",
                resource: "INV-2061",
                requestId: "req_7H2KQ9",
                outcome: "succeeded",
              },
            ]}
          />
        </main>
      </Theme>
    </LocaleProvider>
  );
}
