"use client";
import type { DeploymentAdapter } from "./adapter";
import { ServiceList } from "./ServiceList";
import { ServicePage } from "./ServicePage";
import { useSearch } from "./shell/url";

export const readService = (search: string) =>
  new URLSearchParams(search).get("service") ?? "";

/** The service in the URL, or the list of them. */
export function Deployments({ adapter }: { adapter: DeploymentAdapter }) {
  const service = readService(useSearch());
  return service ? (
    <ServicePage key={service} service={service} adapter={adapter} />
  ) : (
    <ServiceList adapter={adapter} />
  );
}
