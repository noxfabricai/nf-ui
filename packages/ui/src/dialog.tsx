"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type RefObject,
} from "react";
import * as english from "./catalog.js";
import { useCopy } from "./locale.js";
import type { MessageOverrides } from "./messages.js";
import { Button } from "./primitives.js";

export type DialogProps = Omit<
  ComponentPropsWithoutRef<"dialog">,
  "title" | "open" | "onClose" | "onCancel"
> & {
  title: ReactNode;
  /** Read out with the title when the dialog opens. */
  description?: ReactNode;
  /** Actions, right-aligned under a divider. Put the safest action first. */
  footer?: ReactNode;
  /** Keeps the dialog open: Escape is ignored until this is false. */
  isBusy?: boolean;
  /** Called when Escape or a dialog form asks to close. Stop rendering the dialog. */
  onClose: () => void;
  /** Receives focus on close. Defaults to the element focused before opening. */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /** Receives focus on opening. Defaults to the first control. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  testId?: string;
};
/** A modal that is open for as long as it is rendered. */
export function Dialog({
  title,
  description,
  footer,
  isBusy = false,
  onClose,
  returnFocusRef,
  initialFocusRef,
  testId,
  className = "",
  children,
  ...rest
}: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null),
    used = useRef<HTMLElement>(null);
  const id = useId();
  useEffect(() => {
    const node = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    node.addEventListener("focusin", (event) => {
      used.current = event.target as HTMLElement;
    });
    // showModal reads the attribute, so the focus moves only once.
    initialFocusRef?.current?.setAttribute("autofocus", "");
    node.showModal();
    return () => {
      node.close();
      (returnFocusRef?.current ?? opener)?.focus();
    };
  }, []);
  useEffect(() => {
    if (!isBusy) return;
    // The pressed button is now disabled. Hold focus here until it returns.
    const node = dialog.current!;
    const active = document.activeElement;
    // Older browsers have already dropped the focus of the button.
    if (active !== document.body && !node.contains(active)) return;
    const last = used.current;
    node.focus();
    return () => last?.focus();
  }, [isBusy]);
  return (
    <dialog
      data-testid={testId}
      tabIndex={-1}
      aria-labelledby={id + "-title"}
      aria-describedby={description != null ? id + "-description" : undefined}
      {...rest}
      aria-busy={isBusy || rest["aria-busy"]}
      ref={dialog}
      data-nf-part="dialog"
      className={`nf-box nf-dialog nf-life ${className}`}
      onCancel={(event) => {
        // A file input inside the dialog also fires cancel.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (!isBusy) onClose();
      }}
      onClose={(event) => {
        // Browsers may close on a repeated Escape without a cancel event.
        const node = event.currentTarget;
        if (event.target !== node || node.open) return;
        if (isBusy) node.showModal();
        else onClose();
      }}
    >
      <div className="nf-stack">
        <h2 className="nf-dialog-title" id={id + "-title"}>
          {title}
        </h2>
        {description != null && (
          <div className="nf-dialog-description" id={id + "-description"}>
            {description}
          </div>
        )}
        {children}
        {footer != null && <div className="nf-dialog-footer">{footer}</div>}
      </div>
    </dialog>
  );
}

export type ConfirmDialogProps = Omit<
  DialogProps,
  "footer" | "isBusy" | "onClose"
> & {
  /** Names the action, such as "Revoke key". */
  confirmLabel: ReactNode;
  cancelLabel?: ReactNode;
  tone?: "primary" | "danger";
  /** Blocks confirmation, for example until a name is typed. */
  confirmDisabled?: boolean;
  /**
   * Puts the children in a form, so that Enter in a field confirms. Leave it out
   * when the children contain a form of their own.
   */
  submitOnEnter?: boolean;
  /**
   * Shown when onConfirm rejects. The dialog stays open for a retry. A function
   * receives what onConfirm rejected with.
   */
  errorMessage?: ReactNode | ((error: unknown) => ReactNode);
  /** Stop rendering the dialog once this resolves. It stays busy until then. */
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  messages?: MessageOverrides<"ConfirmDialog">;
};
export function ConfirmDialog({
  confirmLabel,
  cancelLabel,
  tone = "primary",
  confirmDisabled = false,
  submitOnEnter = false,
  errorMessage,
  onConfirm,
  onCancel,
  messages,
  children,
  ...rest
}: ConfirmDialogProps) {
  const { t } = useCopy("ConfirmDialog", english.ConfirmDialog, messages);
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState<{ error: unknown }>();
  const formId = useId();
  const running = useRef(false);
  async function confirm() {
    if (confirmDisabled || running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      await onConfirm();
    } catch (error) {
      running.current = false;
      setBusy(false);
      setFailure({ error });
    }
  }
  return (
    <Dialog
      {...rest}
      isBusy={busy}
      onClose={onCancel}
      footer={
        <>
          <Button disabled={busy} onClick={onCancel}>
            {cancelLabel === undefined ? t("cancel") : cancelLabel}
          </Button>
          <Button
            tone={tone}
            isLoading={busy}
            disabled={confirmDisabled}
            {...(submitOnEnter
              ? { type: "submit", form: formId }
              : { onClick: confirm })}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {submitOnEnter ? (
        <form
          id={formId}
          noValidate
          className="nf-stack"
          onSubmit={(event) => {
            event.preventDefault();
            // A portal in a form of the page would submit that one as well.
            event.stopPropagation();
            confirm();
          }}
        >
          {children}
        </form>
      ) : (
        children
      )}
      {failure && (
        <div role="alert">
          {errorMessage === undefined
            ? t("error")
            : typeof errorMessage === "function"
              ? errorMessage(failure.error)
              : errorMessage}
        </div>
      )}
    </Dialog>
  );
}
