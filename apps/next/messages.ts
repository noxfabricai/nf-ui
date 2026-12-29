import { messages, type Message, type Messages } from "@noxfabric/ui/messages";

const german: Messages = {
  Metric: { empty: "Keine Daten", loading: "Wird geladen" },
  CopyButton: {
    copy: "Kopieren",
    copied: "Kopiert",
    failed: "Kopieren fehlgeschlagen",
  },
  Breadcrumbs: { label: "Brotkrumen" },
  Pagination: {
    page: "Seite {page}",
    pageOf: "Seite {page} von {count}",
    previous: "Vorherige Seite",
    next: "Nächste Seite",
  },
  DataTable: {
    empty: "Keine Einträge",
    noValue: "Kein Wert",
    selectVisible: "Sichtbare Zeilen auswählen",
    selectRow: "{row} auswählen",
    pages: "Seiten für {label}",
    rangeOf: "{range} von {total}",
  },
  BulkActionBar: {
    confirmTitle: {
      one: "{action} · {count} Rechnung?",
      other: "{action} · {count} Rechnungen?",
    },
    confirm: "Bestätigen",
    cancel: "Abbrechen",
    succeededCount: "{count} erfolgreich",
    failedCount: "{count} fehlgeschlagen",
    done: "Fertig",
    scope: "Umfang der Aktion",
    selected: "{count} ausgewählt",
    allMatching: "Alle {count} Treffer",
    selectMatching: "Alle {count} Treffer auswählen",
    selectOnly: "Nur die {count} ausgewählten",
    clear: "Auswahl aufheben",
  },
  FilterBuilder: {
    query: "Abfrage",
    visual: "Visuell",
    filterQuery: "Filterabfrage",
    syntax:
      "„:“ steht für „enthält“, „=“ für genaue Treffer, „<“ und „>“ für Zahlen. Bedingungen mit AND, OR und Klammern verbinden.",
    applied: "Angewendete Filter",
    removeFilter: "Filter {filter} entfernen",
    apply: "Filter anwenden",
    clear: "Filter löschen",
    unknownField: "Unbekanntes Feld {field} an Position {position}",
    expectedValue: "Wert erwartet an Position {position}",
  },
  AuditLogExplorer: {
    actor: "Benutzer",
    from: "Von (UTC)",
    to: "Bis (UTC)",
    operation: "Vorgang",
    resource: "Ressource",
    requestId: "Anfrage-ID",
    apply: "Filter anwenden",
    clear: "Filter löschen",
    matching: {
      one: "{count} passendes Ereignis",
      other: "{count} passende Ereignisse",
    },
    label: "Audit-Ereignisse",
    time: "Zeit",
    outcome: "Ergebnis",
    details: "Details",
    succeeded: "Erfolgreich",
    failed: "Fehlgeschlagen",
    denied: "Verweigert",
    inspect: "{request} ansehen",
    inspectAction: "Ansehen",
    eventDetails: "Details zum Audit-Ereignis",
    request: "Anfrage · {request}",
    source: "Quelle · {address}",
    sourceUnavailable: "Nicht verfügbar",
    closeDetails: "Details schließen",
    noChanges: "Es wurden keine geänderten Werte aufgezeichnet.",
    empty: "Keine passenden Ereignisse",
    emptyHint: "Ändern oder löschen Sie die Filter, um andere Ereignisse zu sehen.",
  },
};
/** Marks all library text, so untranslated text stands out on the page. */
const mark = (text: string) => `[${text}]`;
const marked = Object.fromEntries(
  Object.entries(messages).map(([component, group]) => [
    component,
    Object.fromEntries(
      Object.entries<Message>(group).map(([key, message]) => [
        key,
        typeof message === "string"
          ? mark(message)
          : Object.fromEntries(
              Object.entries(message).map(([form, text]) => [form, mark(text)]),
            ),
      ]),
    ),
  ]),
) as Messages;

export const languages = {
  en: { locale: "en-US", timeZone: undefined, messages: {} },
  de: { locale: "de-DE", timeZone: "Europe/Berlin", messages: german },
  "en-XA": { locale: "en-US", timeZone: "Asia/Kolkata", messages: marked },
};
export type Language = keyof typeof languages;
export const isLanguage = (value: unknown): value is Language =>
  typeof value === "string" && Object.hasOwn(languages, value);
