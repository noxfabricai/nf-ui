"use client";

import { InvoiceExplorer, Theme, type InvoiceExplorerProps } from "@noxfabric/ui";

const periods = [
  { id: "nov", label: "November 2026" },
  { id: "dec", label: "December 2026" },
];
const invoices: InvoiceExplorerProps["invoices"] = [
  {
    id: "INV-213",
    period: "dec",
    currency: "USD",
    total: 126.5,
    documentAvailable: true,
    lines: [
      { id: "compute", label: "Compute", kind: "charge", amount: 130 },
      { id: "credit", label: "Committed use credit", kind: "credit", amount: -10 },
      { id: "tax", label: "Sales tax", kind: "tax", amount: 6.5 },
    ],
  },
  {
    id: "INV-212",
    period: "nov",
    currency: "EUR",
    total: 66,
    documentAvailable: false,
    lines: [{ id: "compute", label: "Compute", kind: "charge", amount: 66 }],
  },
];
const onDownload = async () => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  throw new Error("Statement service unavailable");
};

export function InvoiceDemo() {
  return (
    <div className="nf-stack wide">
      <Theme theme="light" density="comfortable">
        <InvoiceExplorer invoices={invoices} periods={periods} onDownload={onDownload} />
      </Theme>
      <Theme theme="dark" density="compact">
        <InvoiceExplorer invoices={invoices} periods={periods} onDownload={onDownload} />
      </Theme>
    </div>
  );
}
