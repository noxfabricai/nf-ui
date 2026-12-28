"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Dialog,
  Field,
  Notice,
  Select,
  TextInput,
  Toast,
} from "@noxfabric/ui";
import { createResource, type CreateResult } from "../app/actions";
import { kindLabels } from "../lib/display";
import type { Source } from "../lib/query";
import { kinds } from "../lib/types";

/** The write path: a dialog that calls a server action. */
export function CreateResource({ source }: { source: Source }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<CreateResult["errors"]>();
  const [message, setMessage] = useState("");

  const show = () => {
    setErrors(undefined);
    setMessage("");
    setOpen(true);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      let result: CreateResult;
      try {
        result = await createResource(data);
      } catch {
        // The request itself failed, for example while offline.
        result = {
          errors: { form: "The resource could not be created. Try again." },
        };
      }
      setErrors(result.errors);
      if (!result.created) return;
      setOpen(false);
      setMessage(`Created ${result.created.name} in ${result.created.region}.`);
      // Show the list that has the new resource on top.
      if (window.location.search) router.push("/", { scroll: false });
      router.refresh();
    });
  };
  return (
    <>
      <Button tone="primary" onClick={show}>
        Create resource
      </Button>
      {open && (
        <Dialog
          title="Create resource"
          description="The server chooses the ID, region and cost."
          isBusy={isPending}
          onClose={() => setOpen(false)}
          footer={
            <>
              <Button disabled={isPending} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                tone="primary"
                type="submit"
                form="create-resource"
                isLoading={isPending}
              >
                Create resource
              </Button>
            </>
          }
        >
          <form
            id="create-resource"
            className="stack"
            noValidate
            onSubmit={submit}
          >
            <input type="hidden" name="source" value={source} />
            {errors?.form && (
              <Notice tone="danger" role="alert">
                {errors.form}
              </Notice>
            )}
            <Field label="Name" required error={errors?.name}>
              <TextInput name="name" maxLength={60} autoComplete="off" />
            </Field>
            <Field label="Kind">
              <Select name="kind">
                {kinds.map((value) => (
                  <option key={value} value={value}>
                    {kindLabels[value]}
                  </option>
                ))}
              </Select>
            </Field>
          </form>
        </Dialog>
      )}
      <Toast
        tone="success"
        message={message}
        onDismiss={() => setMessage("")}
      />
    </>
  );
}
