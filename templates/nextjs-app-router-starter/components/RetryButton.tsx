"use client";
import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@noxfabric/ui";

/** Asks the server to render the page again. Input on the page is kept. */
export function RetryButton({ resultsId }: { resultsId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const retrying = useRef(false);
  useEffect(() => {
    if (!isPending) retrying.current = false;
  }, [isPending]);
  useEffect(
    () => () => {
      // The retry worked and this button is gone, so focus what replaced it.
      if (retrying.current) document.getElementById(resultsId)?.focus();
    },
    [resultsId],
  );
  return (
    <Button
      isLoading={isPending}
      onClick={() => {
        retrying.current = true;
        startTransition(() => router.refresh());
      }}
    >
      Retry
    </Button>
  );
}
