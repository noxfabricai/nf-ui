import React, { useState } from "react";
import { Button, Panel, UsageMeter } from "@noxfabric/ui";
import { PricingDemo } from "../../next/PricingDemo";
import { InvoiceDemo } from "../../next/InvoiceDemo";
import { QuotaDemo } from "../../next/QuotaDemo";
import { BudgetDemo } from "../../next/BudgetDemo";
import { Demo } from "../../next/Demo";
import { Alerts, Costs } from "../../next/Costs.tsx";
import { costsFor, quotas } from "../../next/billing-data.ts";

const december = costsFor("december");
function Meters() {
  const [state, setState] = useState("ready");
  return (
    <Demo
      controls={
        <>
          {["ready", "loading", "failed"].map((name) => (
            <Button
              key={name}
              size="small"
              aria-pressed={state === name}
              onClick={() => setState(name)}
            >
              {{ ready: "Ready", loading: "Loading", failed: "Failed" }[name]}
            </Button>
          ))}
        </>
      }
    >
      <Panel title="Usage this month" headingLevel={3}>
        {quotas.map(({ id, ...quota }, i) => (
          <UsageMeter
            key={id}
            {...quota}
            isLoading={state === "loading"}
            error={
              state === "failed" && i === 0
                ? "Usage could not be refreshed. The last known values are shown."
                : undefined
            }
            onRetry={() => setState("ready")}
          />
        ))}
      </Panel>
    </Demo>
  );
}
export function BillingPreview({ name }) {
  if (name === "PricingCalculator") return <PricingDemo />;
  if (name === "InvoiceExplorer") return <InvoiceDemo />;
  if (name === "QuotaManager") return <QuotaDemo />;
  if (name === "BudgetManager") return <BudgetDemo />;
  if (name === "UsageMeter") return <Meters />;
  return (
    <div className="wide">
      {name === "QuotaAlerts" ? <Alerts /> : <Costs initial={december} />}
    </div>
  );
}
