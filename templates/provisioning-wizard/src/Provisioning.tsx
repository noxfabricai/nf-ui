"use client";
import type { StorageAdapter } from "@noxfabric/ui/models";
import type { ProvisioningAdapter } from "./adapter";
import { CreatePage } from "./CreatePage";
import { ResourceList } from "./ResourceList";
import { ResourcePage } from "./ResourcePage";
import { useSearch } from "./shell/url";

/** What the URL opens: a resource, the wizard or the list. */
export function readPage(search: string) {
  const params = new URLSearchParams(search);
  const resource = params.get("resource") ?? "";
  if (resource) return { title: resource, view: resource, resource };
  return params.get("view") === "new"
    ? { title: "Create a resource", view: "new", resource }
    : { title: "Resources", view: "", resource };
}

export type ProvisioningProps = {
  adapter: ProvisioningAdapter;
  /** Keeps the draft of the wizard. Defaults to the storage of the browser. */
  drafts?: StorageAdapter;
};

/** The list, the wizard or one resource. */
export function Provisioning({ adapter, drafts }: ProvisioningProps) {
  const { view, resource } = readPage(useSearch());
  if (resource)
    return <ResourcePage key={resource} id={resource} adapter={adapter} />;
  return view === "new" ? (
    <CreatePage adapter={adapter} drafts={drafts} />
  ) : (
    <ResourceList adapter={adapter} />
  );
}
