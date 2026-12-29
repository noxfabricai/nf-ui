"use client";
import { useState } from "react";
import {
  Button,
  Checkbox,
  DescriptionList,
  Field,
  HelpPanel,
  Panel,
  Tabs,
  TextInput,
  type HelpTarget,
} from "@noxfabric/ui";
import { docsHome, topics, views, type View } from "./help-data";
import { Demo } from "./Demo";

function Broken(): never {
  throw Error("The help could not be rendered");
}
const brokenTopics = topics.map((topic) => ({ ...topic, content: <Broken /> }));

/** The host owns the topics, the route and whether the help is open. */
export function HelpDemo({
  link = null,
  headerOffset,
}: {
  /** From the URL of the page. */
  link?: HelpTarget | null;
  headerOffset?: number;
}) {
  const [open, setOpen] = useState(link !== null),
    [target, setTarget] = useState(link),
    [view, setView] = useState<View>("connect"),
    [mode, setMode] = useState<"ready" | "loading" | "error" | "broken">(
      "ready",
    );
  const show = (next: HelpTarget | null) => {
    setTarget(next);
    setOpen(true);
  };
  const simulate = (label: string, value: typeof mode) => (
    <Checkbox
      label={label}
      checked={mode === value}
      onChange={(e) => setMode(e.target.checked ? value : "ready")}
    />
  );
  const empty = mode === "loading" || mode === "error";
  return (
    <Demo
      controls={
        <>
          {simulate("Simulate loading", "loading")}
          {simulate("Simulate a failed request", "error")}
          {simulate("Simulate broken content", "broken")}
          <Button size="small" onClick={() => show({ topic: "replicas" })}>
            Open a removed topic
          </Button>
        </>
      }
    >
      <HelpPanel
        open={open}
        onClose={() => {
          setOpen(false);
          setTarget(null);
        }}
        route={views[view].route}
        topics={empty ? [] : mode === "broken" ? brokenTopics : topics}
        target={target}
        onTargetChange={setTarget}
        fallbackHref={docsHome}
        isLoading={mode === "loading"}
        error={mode === "error" && "The help could not be loaded."}
        onRetry={() => setMode("ready")}
        headerOffset={headerOffset}
      >
        <Panel
          title="orders-primary"
          description="PostgreSQL 17 · US East"
          actions={
            <Button
              size="small"
              aria-expanded={open}
              onClick={() => (open ? setOpen(false) : show(null))}
            >
              Help
            </Button>
          }
        >
          <Field
            label="Statement timeout"
            hint="Statements that take longer are stopped."
          >
            <TextInput defaultValue="60s" />
          </Field>
          <div>
            <Button
              size="small"
              onClick={() => show({ topic: "connect", section: "timeouts" })}
            >
              How timeouts work
            </Button>
          </div>
          <Tabs
            label="Database"
            value={view}
            onChange={(next) => {
              // Like a navigation, this drops the deep link.
              setView(next as View);
              setTarget(null);
            }}
            items={[
              {
                id: "connect",
                label: views.connect.label,
                content: (
                  <DescriptionList
                    items={[
                      {
                        term: "Pooled address",
                        description: "orders-primary.pool.example.com",
                      },
                      { term: "Port", description: "6432" },
                      { term: "Connections", description: "38 of 200" },
                    ]}
                  />
                ),
              },
              {
                id: "backups",
                label: views.backups.label,
                content: (
                  <DescriptionList
                    items={[
                      { term: "Last backup", description: "Dec 28, 2026, 03:00 UTC" },
                      { term: "Kept for", description: "14 days" },
                    ]}
                  />
                ),
              },
              {
                id: "activity",
                label: views.activity.label,
                content: "No changes in the last 24 hours.",
              },
            ]}
          />
        </Panel>
      </HelpPanel>
    </Demo>
  );
}
