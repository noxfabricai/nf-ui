"use client";

import { BudgetManager, Theme, type BudgetManagerProps } from "@noxfabric/ui";

const onSave: BudgetManagerProps["onSave"] = async (rule) => {
  if (rule.recipients.includes("fail@example.com")) throw Error("Unavailable");
};

export function BudgetDemo() {
  return (
    <div className="nf-stack">
      <Theme theme="light" density="comfortable">
        <BudgetManager currency="USD" limit={1000} actual={510} projected={930} period={{ start: Date.UTC(2026, 11, 1), end: Date.UTC(2026, 11, 31) }} onSave={onSave} />
      </Theme>
      <Theme theme="dark" density="compact">
        <BudgetManager currency="USD" limit={1000} actual={510} projected={930} period={{ start: Date.UTC(2026, 11, 1), end: Date.UTC(2026, 11, 31) }} onSave={onSave} className="budget-card" style={{ borderRadius: 12 }} testId="dark-budget" aria-describedby="budget-note" data-team="platform" />
        <p id="budget-note">Budgets cover the whole team.</p>
      </Theme>
    </div>
  );
}
