"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, LinkButton, Select, TextInput } from "@noxfabric/ui";
import { resourcesHref, type ResourceQuery } from "../lib/query";
import { regions } from "../lib/types";
import { AppLink } from "./AppLink";

/** Writes the filters to the URL. The server reads them and renders the rows. */
export function ResourceFilters({ query }: { query: ResourceQuery }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const applied = `${query.search}\n${query.region}`;
  const [shown, setShown] = useState(applied);
  const [search, setSearch] = useState(query.search);
  const [region, setRegion] = useState(query.region);
  // Follow the URL after Clear filters, Back and other links.
  if (shown !== applied) {
    setShown(applied);
    setSearch(query.search);
    setRegion(query.region);
  }
  return (
    <form
      role="search"
      aria-label="Filter resources"
      className="filters"
      action="/"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(() =>
          router.push(
            resourcesHref({
              search: search.trim(),
              region,
              source: query.source,
            }),
            { scroll: false },
          ),
        );
      }}
    >
      {query.source !== "synthetic" && (
        <input type="hidden" name="source" value={query.source} />
      )}
      <Field label="Search">
        <TextInput
          type="search"
          name="search"
          maxLength={100}
          value={search}
          placeholder="Name, ID or owner"
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
      <Field label="Region">
        <Select
          name="region"
          value={region}
          onChange={(event) => setRegion(event.target.value)}
        >
          <option value="">All regions</option>
          {regions.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
      </Field>
      <div className="actions">
        <Button type="submit" isLoading={isPending}>
          Apply filters
        </Button>
        {(query.search || query.region) && (
          <LinkButton
            linkComponent={AppLink}
            href={resourcesHref({ source: query.source })}
          >
            Clear filters
          </LinkButton>
        )}
      </div>
    </form>
  );
}
