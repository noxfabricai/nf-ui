import type { Metadata } from "next";
import { LinkButton, PageHeader } from "@noxfabric/ui";
import { AppLink } from "../components/AppLink";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <PageHeader
      title="Page not found"
      description="The address is wrong, or the resource no longer exists."
      actions={
        <LinkButton linkComponent={AppLink} href="/">
          View all resources
        </LinkButton>
      }
    />
  );
}
