"use client";
import { useCallback, useRef, type MouseEvent } from "react";
import {
  EffectiveAccessInspector,
  EmptyState,
  Field,
  Panel,
  Select,
  Skeleton,
} from "@noxfabric/ui";
import type { IdentityAdapter } from "./adapter";
import { pageHref } from "./links";
import { LoadError, useLoad } from "./shell/load";
import { hrefWith, navigate, useSearch } from "./shell/url";
import type { AccessQuestion, Choice, Directory } from "./types";
import styles from "./Identity.module.css";

const parts = [
  { key: "principal", label: "Person or account", list: "principals" },
  { key: "action", label: "Action", list: "actions" },
  { key: "resource", label: "Resource", list: "resources" },
] as const;

/** Answers one question about access. The URL holds it, so it can be shared. */
export function AccessView({ adapter }: { adapter: IdentityAdapter }) {
  const panel = useRef<HTMLElement>(null);
  const loaded = useLoad(
    useCallback((signal) => adapter.getDirectory({ signal }), [adapter]),
  );
  const { data, error } = loaded;
  return (
    <Panel
      ref={panel}
      tabIndex={-1}
      aria-label="Effective access"
      title="Effective access"
      description="Choose who, what and where, and see the decision with the roles behind it."
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load the directory"
          loaded={loaded}
          focusRef={panel}
        />
      ) : !data ? (
        <Skeleton label="Loading the directory" className={styles.block} />
      ) : data.principals.length ? (
        <Question directory={data} adapter={adapter} />
      ) : (
        <EmptyState
          title="No people or accounts yet"
          description="Invite someone to see what they can do."
        />
      )}
    </Panel>
  );
}

function Question({
  directory,
  adapter,
}: {
  directory: Directory;
  adapter: IdentityAdapter;
}) {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const root = useRef<HTMLDivElement>(null);
  const read = (key: string, choices: Choice[]) =>
    choices.find(({ id }) => id === params.get(key)) ?? choices[0];
  const chosen = {
    principal: read("principal", directory.principals),
    action: read("action", directory.actions),
    resource: read("resource", directory.resources),
  };
  const principal = chosen.principal.id;
  const action = chosen.action.id;
  const resource = chosen.resource.id;
  const loaded = useLoad(
    useCallback(
      async (signal) => {
        const question: AccessQuestion = { principal, action, resource };
        const answer = await adapter.checkAccess(question, { signal });
        return { ...answer, key: JSON.stringify(question) };
      },
      [adapter, principal, action, resource],
    ),
  );
  const { data, error } = loaded;
  // An old decision must not stand beside a new question.
  const isCurrent =
    data?.key === JSON.stringify({ principal, action, resource });

  /** The inspector has plain links. Plain clicks stay in this page. */
  function follow(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as Element).closest("a");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    navigate(link.href);
  }

  return (
    <div className={styles.stack}>
      <div className={styles.filters}>
        {parts.map(({ key, label, list }) => (
          <Field key={key} label={label}>
            <Select
              value={chosen[key].id}
              onChange={(event) =>
                navigate(hrefWith(search, { [key]: event.target.value }))
              }
            >
              {directory[list].map((choice) => (
                <option key={choice.id} value={choice.id}>
                  {choice.label}
                </option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <div
        ref={root}
        tabIndex={-1}
        role="group"
        aria-label="Decision"
        aria-live="polite"
        onClick={follow}
      >
        {error !== undefined ? (
          <LoadError
            title="Could not check this access"
            loaded={loaded}
            focusRef={root}
          />
        ) : !data || !isCurrent ? (
          <Skeleton label="Checking access" className={styles.block} />
        ) : (
          <EffectiveAccessInspector
            principal={chosen.principal.label}
            action={chosen.action.label}
            resource={chosen.resource.label}
            decision={data.decision}
            assignments={data.assignments.map(({ roleId, ...assignment }) => ({
              ...assignment,
              href: roleId && pageHref(search, { role: roleId }),
            }))}
          />
        )}
      </div>
    </div>
  );
}
