"use client";
import { useEffect } from "react";
import { Button, Notice, PageHeader } from "@noxfabric/ui";

/** Catches errors that no component handled, inside the console's layout. */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // Send it to your error reporting service here.
    console.error(error);
  }, [error]);
  return (
    <>
      <PageHeader title="Something went wrong" />
      <Notice
        tone="danger"
        role="alert"
        title="This page could not be shown"
        actions={<Button onClick={() => retry()}>Try again</Button>}
      >
        Try again, or come back in a few minutes.
      </Notice>
    </>
  );
}
