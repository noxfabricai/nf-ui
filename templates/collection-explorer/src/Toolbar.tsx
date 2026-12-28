"use client";
import { useState } from "react";
import {
  Button,
  Checkbox,
  Dialog,
  Field,
  FilterBuilder,
  LinkButton,
  SavedViews,
  TextInput,
} from "@noxfabric/ui";
import type { CollectionView, StorageAdapter } from "@noxfabric/ui/models";
import { AppLink } from "./shell/url";
import type { Collection } from "./types";
import { filterProblem } from "./view";
import styles from "./CollectionExplorer.module.css";

type Panel = "filter" | "views" | "columns";

/** The filter, the saved views and the columns. */
export function Toolbar<T>({
  collection,
  view,
  problem,
  clearHref,
  storage,
  onChange,
}: {
  collection: Collection<T>;
  view: CollectionView;
  /** Why the filter in the URL cannot be read. */
  problem?: string;
  clearHref: string;
  storage: StorageAdapter;
  /** Gets the name when a saved view was applied. */
  onChange: (changes: Partial<CollectionView>, name?: string) => void;
}) {
  const [open, setOpen] = useState<Panel>();
  const [applied, setApplied] = useState(view.query);
  const [draft, setDraft] = useState(view.query);
  const [draftProblem, setDraftProblem] = useState<string>();
  // Follow the URL after Clear filter, Back and saved views.
  if (applied !== view.query) {
    setApplied(view.query);
    setDraft(view.query);
    setDraftProblem(undefined);
  }
  const close = () => setOpen(undefined);
  const names = collection.columns.map((column) => column.field);
  return (
    <>
      <form
        role="search"
        aria-label={"Filter " + collection.label.toLowerCase()}
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const query = draft.trim();
          const found = filterProblem(query, collection);
          setDraftProblem(found);
          if (found === undefined) onChange({ query, page: 1 });
        }}
      >
        <Field
          label="Filter"
          hint={collection.filterHint}
          error={draftProblem ?? (draft === view.query ? problem : undefined)}
        >
          <TextInput
            type="search"
            value={draft}
            autoComplete="off"
            onChange={(event) => {
              setDraft(event.target.value);
              setDraftProblem(undefined);
            }}
          />
        </Field>
        <div className={styles.buttons}>
          <Button type="submit">Apply</Button>
          <Button aria-haspopup="dialog" onClick={() => setOpen("filter")}>
            Build a filter
          </Button>
          <Button aria-haspopup="dialog" onClick={() => setOpen("views")}>
            Saved views
          </Button>
          <Button aria-haspopup="dialog" onClick={() => setOpen("columns")}>
            Columns
          </Button>
          {view.query && (
            <LinkButton linkComponent={AppLink} href={clearHref}>
              Clear filter
            </LinkButton>
          )}
        </div>
      </form>
      {open === "filter" && (
        <Dialog
          title="Build a filter"
          description="Combine conditions with AND and OR, visually or as text."
          onClose={close}
          footer={<Button onClick={close}>Close</Button>}
        >
          <FilterBuilder
            fields={collection.filterFields}
            query={view.query}
            onApply={(query) => {
              onChange({ query, page: 1 });
              close();
            }}
          />
        </Dialog>
      )}
      {open === "views" && (
        <Dialog
          title="Saved views"
          description="A view keeps the filter, the sort order and the columns."
          onClose={close}
          footer={<Button onClick={close}>Close</Button>}
        >
          <SavedViews
            storage={storage}
            storageKey={"views:" + collection.label}
            current={{ ...view, page: 1 }}
            available={names}
            onApply={(next, name) => {
              onChange(next, name);
              close();
            }}
          />
        </Dialog>
      )}
      {open === "columns" && (
        <Dialog
          title="Columns"
          description="Choose what the table shows."
          onClose={close}
          footer={
            <Button tone="primary" onClick={close}>
              Done
            </Button>
          }
        >
          <div className={styles.stack}>
            {collection.columns.map((column, index) => (
              <Checkbox
                key={column.field}
                label={column.label}
                // One column always stays, so rows keep a name.
                disabled={index === 0}
                checked={index === 0 || view.columns.includes(column.field)}
                onChange={(event) =>
                  onChange({
                    columns: names.filter((name) =>
                      name === column.field
                        ? event.target.checked
                        : view.columns.includes(name),
                    ),
                  })
                }
              />
            ))}
          </div>
        </Dialog>
      )}
    </>
  );
}
