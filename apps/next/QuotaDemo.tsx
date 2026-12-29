"use client";

import { QuotaManager, Theme, type QuotaManagerProps } from "@noxfabric/ui";

const scopes: QuotaManagerProps["scopes"] = [
  { id: "east", label: "US East", used: 7, limit: 10, unit: "instances", adjustable: true, maximum: 100 },
  { id: "west", label: "US West", used: 8, limit: 20, unit: "instances", adjustable: false },
];
const requests: QuotaManagerProps["requests"] = [
  { id: "q1", scopeId: "east", desiredLimit: 15, status: "pending" },
  { id: "q2", scopeId: "east", desiredLimit: 30, status: "rejected" },
  { id: "q3", scopeId: "west", desiredLimit: 20, status: "approved" },
];
const onRequest: NonNullable<QuotaManagerProps["onRequest"]> = async (request) => {
  await new Promise((resolve) => setTimeout(resolve, 200));
  if (request.desiredLimit === 99) throw Error("Unavailable");
};

export function QuotaDemo() {
  return (
    <div className="nf-stack wide">
      <Theme theme="light" density="comfortable">
        <QuotaManager scopes={scopes} requests={requests} onRequest={onRequest} />
      </Theme>
      <Theme theme="dark" density="compact">
        <QuotaManager scopes={scopes} requests={requests} onRequest={onRequest} />
      </Theme>
    </div>
  );
}
