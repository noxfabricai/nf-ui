"use client";
import { useCallback, useState, type FormEvent, type RefObject } from "react";
import {
  Button,
  DataTable,
  Dialog,
  EmptyState,
  Field,
  Notice,
  Panel,
  Skeleton,
  TextInput,
  Toast,
  type FieldColumn,
} from "@noxfabric/ui";
import type { MessageAdapter } from "./adapter";
import { LoadError, useLoad } from "./shell/load";
import type { SuppressionChange } from "./types";
import styles from "./Messages.module.css";

const columns: FieldColumn<SuppressionChange>[] = [
  { field: "time", label: "Time", width: 190, format: { type: "dateTime" } },
  {
    field: "action",
    label: "Change",
    width: 130,
    format: {
      type: "status",
      values: {
        suppressed: { label: "Suppressed", status: "warning" },
        allowed: { label: "Allowed", status: "success" },
      },
    },
  },
  { field: "reason", label: "Reason", width: 280 },
  { field: "actor", label: "Changed by", width: 150 },
];

/** Whether the address receives messages, and who changed that. */
export function Suppression({
  ref,
  recipient,
  isSuppressed,
  adapter,
  onChange,
}: {
  ref: RefObject<HTMLElement | null>;
  recipient: string;
  isSuppressed: boolean;
  adapter: MessageAdapter;
  onChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const loaded = useLoad(
    useCallback(
      (signal) => adapter.listSuppressionChanges(recipient, { signal }),
      [adapter, recipient],
    ),
  );
  const { data, error, isLoading } = loaded;
  return (
    <Panel
      ref={ref}
      tabIndex={-1}
      aria-label="Suppression history"
      title="Suppression history"
      description={
        isSuppressed
          ? recipient + " is suppressed and receives no messages."
          : recipient + " receives messages."
      }
      actions={
        <Button aria-haspopup="dialog" onClick={() => setOpen(true)}>
          Change suppression
        </Button>
      }
    >
      {error !== undefined ? (
        <LoadError
          title="Could not load the suppression history"
          loaded={loaded}
          focusRef={ref}
        />
      ) : (
        <DataTable
          label="Suppression history"
          mode="unpaged"
          columns={columns}
          rows={data ?? []}
          rowKey="id"
          loading={!data}
          aria-busy={isLoading}
          loadingContent={
            <Skeleton
              label="Loading the suppression history"
              className={styles.line}
            />
          }
          empty={
            <EmptyState
              title="Never suppressed"
              description="Bounces, complaints and changes by your team appear here."
            />
          }
        />
      )}
      {open && (
        <SuppressionDialog
          recipient={recipient}
          isSuppressed={isSuppressed}
          adapter={adapter}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            setMessage(
              isSuppressed
                ? recipient + " receives messages again."
                : recipient + " is suppressed.",
            );
            loaded.reload();
            onChange();
          }}
        />
      )}
      <Toast
        tone="success"
        message={message}
        onDismiss={() => setMessage("")}
      />
    </Panel>
  );
}

function SuppressionDialog({
  recipient,
  isSuppressed,
  adapter,
  onClose,
  onSaved,
}: {
  recipient: string;
  isSuppressed: boolean;
  adapter: MessageAdapter;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [isBusy, setIsBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const [failure, setFailure] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    setMissing(!reason.trim());
    if (!reason.trim()) return;
    setIsBusy(true);
    setFailure("");
    try {
      await adapter.setSuppressed({
        recipient,
        suppressed: !isSuppressed,
        reason: reason.trim(),
      });
      onSaved();
    } catch (error) {
      setFailure(
        error instanceof Error ? error.message : "The change was not saved.",
      );
      setIsBusy(false);
    }
  };
  return (
    <Dialog
      title={isSuppressed ? "Allow this address" : "Suppress this address"}
      description={
        isSuppressed
          ? `New messages to ${recipient} are sent again.`
          : `New messages to ${recipient} are not sent.`
      }
      isBusy={isBusy}
      onClose={onClose}
      footer={
        <>
          <Button disabled={isBusy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="suppression"
            tone={isSuppressed ? "primary" : "danger"}
            isLoading={isBusy}
          >
            {isSuppressed ? "Allow address" : "Suppress address"}
          </Button>
        </>
      }
    >
      <form
        id="suppression"
        className={styles.stack}
        noValidate
        onSubmit={submit}
      >
        {failure && (
          <Notice tone="danger" role="alert">
            {failure}
          </Notice>
        )}
        <Field
          label="Reason"
          hint="Shown in the history."
          required
          error={missing ? "Enter a reason." : undefined}
        >
          <TextInput
            value={reason}
            maxLength={120}
            autoComplete="off"
            onChange={(event) => {
              setReason(event.target.value);
              setMissing(false);
            }}
          />
        </Field>
      </form>
    </Dialog>
  );
}
