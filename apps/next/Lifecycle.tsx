"use client";

import { LifecyclePreview } from "./lifecycle-demos.jsx";

const examples = [
  "ResourceWizard",
  "ConfigurationEditor",
  "DiffViewer",
  "KeyValueEditor",
  "ChangePreview",
  "DependencyGraph",
  "RulesEditor",
  "DeploymentManager",
  "DeleteDialog",
  "UnsavedChangesGuard",
];

export function Lifecycle() {
  return (
    <section aria-label="Resource lifecycle examples">
      <h2>Resource lifecycle</h2>
      {examples.map((name) => (
        <section key={name} aria-label={name}>
          <h3>{name}</h3>
          <LifecyclePreview name={name} />
        </section>
      ))}
    </section>
  );
}
