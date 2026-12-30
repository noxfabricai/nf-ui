"use client";

import {
  PricingCalculator,
  Theme,
  type PricingCalculatorProps,
} from "@noxfabric/ui";

const configurations: PricingCalculatorProps["configurations"] = [
  { id: "small", label: "Small", assumptions: [{ label: "Usage", value: "730 instance hours per month" }] },
  { id: "large", label: "Large" },
  { id: "archive", label: "Archive region" },
  { id: "offline", label: "Unavailable price source" },
];

const loadQuote: PricingCalculatorProps["loadQuote"] = async (id) => {
  if (id === "archive") return { status: "unsupported" };
  if (id === "offline") throw new Error("Price source unavailable");
  if (id === "large") await new Promise((resolve) => setTimeout(resolve, 250));
  const rate = id === "large" ? 0.08 : 0.04;
  return {
    status: "estimated",
    currency: "USD",
    recurring: rate * 730,
    oneTime: 5,
    interval: "Monthly",
    pricedAt: Date.UTC(2026, 11, 20),
    validUntil: Date.UTC(2026, 11, 31),
    rates: [{ id: "compute", label: "Compute", amount: rate, unit: "instance hour" }],
  };
};

export function PricingDemo() {
  return (
    <div className="nf-stack wide">
      <Theme theme="light" density="comfortable">
        <PricingCalculator configurations={configurations} loadQuote={loadQuote} />
      </Theme>
      <Theme theme="dark" density="compact">
        <PricingCalculator configurations={configurations} loadQuote={loadQuote} />
      </Theme>
    </div>
  );
}
