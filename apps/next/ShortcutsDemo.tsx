"use client";
import { useState } from "react";
import {
  Checkbox,
  CommandPalette,
  Field,
  Panel,
  ShortcutKeys,
  ShortcutManager,
  Tabs,
  TextInput,
  type ShortcutPreferences,
} from "@noxfabric/ui";
import { scopes, shortcuts } from "./shortcut-data";
import { Demo } from "./Demo";

const labels = new Map(shortcuts.map(({ id, label }) => [id, label]));

/** The page that the shortcuts act on. */
function Workspace({
  preferences,
  listening,
}: {
  preferences?: ShortcutPreferences | null;
  listening: boolean;
}) {
  const [page, setPage] = useState("deployments"),
    [ran, setRan] = useState<string[]>([]);
  const content = (
    <Field label="Search">
      <TextInput placeholder="Type here, and the shortcuts wait" />
    </Field>
  );
  return (
    <Panel
      title="checkout-api"
      description="Production · US East"
      actions={
        <CommandPalette
          shortcut="e"
          search={async (query) =>
            [
              {
                id: "deploy",
                label: "Create a deployment",
                group: "Deployments",
                run: () => setRan((all) => [...all, "create"]),
              },
            ].filter(({ label }) =>
              label.toLowerCase().includes(query.toLowerCase()),
            )
          }
        />
      }
    >
      {listening && (
        <ShortcutKeys
          shortcuts={shortcuts}
          scopes={scopes}
          activeScope={page}
          preferences={preferences}
          onShortcut={(id) => setRan((all) => [...all, id])}
        />
      )}
      <Tabs
        label="checkout-api"
        value={page}
        onChange={setPage}
        items={[
          { id: "deployments", label: "Deployments", content },
          { id: "logs", label: "Logs", content },
        ]}
      />
      <div role="status">
        {ran.length > 0
          ? `Ran: ${labels.get(ran.at(-1)!)} (${ran.length})`
          : "No shortcut was used yet."}
      </div>
    </Panel>
  );
}

type DemoProps = {
  /** Off in the docs, where the keys belong to the rest of the page. */
  startListening?: boolean;
};
const listen = "Run the shortcuts on this page";
export function ShortcutListenerDemo({ startListening = true }: DemoProps) {
  const [listening, setListening] = useState(startListening);
  return (
    <Demo
      controls={
        <Checkbox
          label={listen}
          checked={listening}
          onChange={(e) => setListening(e.target.checked)}
        />
      }
    >
      <Workspace listening={listening} />
    </Demo>
  );
}

/** The host runs the actions and saves what each person changed. */
export function ShortcutsDemo({ startListening = true }: DemoProps) {
  const [listening, setListening] = useState(startListening),
    [saved, setSaved] = useState<ShortcutPreferences | null>(null),
    [failSave, setFailSave] = useState(false),
    [mode, setMode] = useState<"ready" | "loading" | "error" | "readonly">(
      "ready",
    );
  const simulate = (label: string, value: typeof mode) => (
    <Checkbox
      label={label}
      checked={mode === value}
      onChange={(e) => setMode(e.target.checked ? value : "ready")}
    />
  );
  return (
    <Demo
      controls={
        <>
          <Checkbox
            label={listen}
            checked={listening}
            onChange={(e) => setListening(e.target.checked)}
          />
          <Checkbox
            label="Simulate save failure"
            checked={failSave}
            onChange={(e) => setFailSave(e.target.checked)}
          />
          {simulate("Simulate loading", "loading")}
          {simulate("Simulate a failed request", "error")}
          {simulate("Read-only", "readonly")}
        </>
      }
    >
      <Workspace preferences={saved} listening={listening} />
      <ShortcutManager
        shortcuts={shortcuts}
        scopes={scopes}
        preferences={saved}
        onSave={
          mode === "readonly"
            ? undefined
            : async (next) => {
                await new Promise((resolve) => setTimeout(resolve, 200));
                if (failSave) throw Error("The shortcuts were not saved");
                setSaved(next);
              }
        }
        isLoading={mode === "loading"}
        error={
          mode === "error" &&
          "Your own shortcuts could not be loaded. The defaults are shown."
        }
        onRetry={() => setMode("ready")}
      />
    </Demo>
  );
}
