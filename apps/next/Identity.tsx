"use client";

import { IdentityPreview } from "./identity-demos.jsx";

export function Identity() {
  return (
    <section aria-label="Identity and governance examples">
      <h2>Identity and governance</h2>
      {[
        "RoleEditor",
        "PolicyEditor",
        "NetworkAllowlistEditor",
        "AuditLogExplorer",
        "ApiKeyManager",
        "ApprovalPanel",
        "SecretManager",
      ].map((name) => (
        <section key={name} aria-label={name}>
          <h3>{name}</h3>
          <IdentityPreview name={name} />
        </section>
      ))}
    </section>
  );
}
