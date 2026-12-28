"use client";
import { useRef, useState } from "react";
import {
  Button,
  Field,
  LinkButton,
  Select,
  TextInput,
} from "@noxfabric/ui";
import { AppLink, hrefWith, navigate, useSearch } from "./shell/url";
import type { Service } from "./types";
import styles from "./Workspace.module.css";

export function Filters({
  services,
  service,
  correlationId,
}: {
  services: Service[];
  service?: string;
  correlationId: string;
}) {
  const search = useSearch();
  const field = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(correlationId);
  const [draft, setDraft] = useState(correlationId);
  // Follow the URL after a link, Clear and Back.
  if (shown !== correlationId) {
    setShown(correlationId);
    setDraft(correlationId);
  }
  return (
    <form
      role="search"
      aria-label="Find a request"
      className={styles.filters}
      onSubmit={(event) => {
        event.preventDefault();
        navigate(hrefWith(search, { correlation: draft.trim() }));
      }}
    >
      <Field label="Service">
        <Select
          value={service ?? ""}
          onChange={(event) =>
            navigate(hrefWith(search, { service: event.target.value }))
          }
        >
          <option value="">All services</option>
          {services.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Correlation ID" className={styles.grow}>
        <TextInput
          ref={field}
          type="search"
          autoComplete="off"
          spellCheck={false}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
      <Button type="submit">Find request</Button>
      {correlationId && (
        <LinkButton
          linkComponent={AppLink}
          href={hrefWith(search, { correlation: "" })}
          // The link goes away with the ID.
          onClick={() => field.current?.focus()}
        >
          Clear request
        </LinkButton>
      )}
    </form>
  );
}
