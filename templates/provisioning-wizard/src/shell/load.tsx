"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Button, Notice } from "@noxfabric/ui";

export type Loaded<T> = {
  /** The last result. It stays while the next one loads. */
  data?: T;
  /** Text for people. It stays while a retry runs. */
  error?: string;
  isLoading: boolean;
  reload: () => void;
};

/**
 * Runs a read when `load` changes, and cancels the one before it. Wrap `load`
 * in useCallback.
 */
export function useLoad<T>(
  load: (signal: AbortSignal) => Promise<T>,
): Loaded<T> {
  const [state, setState] = useState<Omit<Loaded<T>, "reload">>({
    isLoading: true,
  });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setState((old) => ({ ...old, isLoading: true }));
    load(signal).then(
      (data) => {
        if (!signal.aborted) setState({ data, isLoading: false });
      },
      (cause: unknown) => {
        if (signal.aborted) return;
        const error =
          cause instanceof Error ? cause.message : "Something went wrong.";
        setState((old) => ({ data: old.data, error, isLoading: false }));
      },
    );
    return () => controller.abort();
  }, [load, version]);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { ...state, reload };
}

const hasNoFocus = () =>
  !document.activeElement || document.activeElement === document.body;

/** Shown in place of content that could not be loaded. */
export function LoadError({
  title,
  loaded,
  focusRef,
}: {
  title: string;
  loaded: Pick<Loaded<unknown>, "error" | "isLoading" | "reload">;
  /** Gets the focus when a retry works and the button goes away. */
  focusRef: RefObject<HTMLElement | null>;
}) {
  const { isLoading } = loaded;
  const button = useRef<HTMLButtonElement>(null);
  const retried = useRef(false);
  const target = useRef(focusRef);
  // The button is disabled while a retry runs, so it loses the focus. Give it
  // back when the retry fails, unless the focus has moved on.
  useEffect(() => {
    if (!isLoading && retried.current && hasNoFocus()) button.current?.focus();
  }, [isLoading]);
  useEffect(
    () => () => {
      if (retried.current && hasNoFocus()) target.current.current?.focus();
    },
    [],
  );
  return (
    <Notice
      tone="danger"
      role="alert"
      title={title}
      actions={
        <Button
          ref={button}
          isLoading={isLoading}
          onClick={() => {
            retried.current = true;
            loaded.reload();
          }}
        >
          Retry
        </Button>
      }
    >
      {loaded.error}
    </Notice>
  );
}
