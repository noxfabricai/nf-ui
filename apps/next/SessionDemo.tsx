"use client";
import { useRef, useState } from "react";
import {
  Button,
  Checkbox,
  Dialog,
  Field,
  Panel,
  SessionGuard,
  TextArea,
  type SessionState,
} from "@noxfabric/ui";
import { Demo } from "./Demo";

const minute = 60000;
const saved = "Sends receipts and password resets.";

/** The host owns the session. A real one would come from your server. */
export function SessionDemo() {
  const [session, setSession] = useState<SessionState>({ status: "active" }),
    [draft, setDraft] = useState(saved),
    [note, setNote] = useState<string>(),
    [result, setResult] = useState(""),
    [fail, setFail] = useState(false);
  const failing = useRef(fail);
  failing.current = fail;
  const start = (lifetime: number) =>
    setSession({ status: "active", expiresAt: Date.now() + lifetime });
  /** Stands in for a request to your server or identity provider. */
  async function request() {
    await new Promise((resolve) => setTimeout(resolve, 600));
    if (failing.current) throw Error("Request failed");
  }
  return (
    <Demo
      controls={
        <>
          <Button size="small" onClick={() => start(5 * minute)}>
            Expire in 5 minutes
          </Button>
          <Button size="small" onClick={() => setSession({ status: "expired" })}>
            Expire now
          </Button>
          <Button
            size="small"
            onClick={() => setSession({ status: "signed-out" })}
          >
            Sign out in another tab
          </Button>
          <Checkbox
            label="Simulate request failure"
            checked={fail}
            onChange={(e) => setFail(e.target.checked)}
          />
        </>
      }
    >
      <SessionGuard
        session={session}
        account="maya@acme.example"
        dirty={draft !== saved || !!note}
        onRenew={async () => {
          await request();
          start(60 * minute);
        }}
        onSignIn={async () => {
          await request();
          if (session.status === "reauthentication")
            setResult("The signing key was rotated.");
          start(60 * minute);
        }}
        onSignOut={async () => {
          await request();
          setSession({ status: "signed-out" });
        }}
        onCancelReauthentication={() => start(60 * minute)}
      />
      <Panel
        title="Mail service"
        description="Production · US East"
        actions={
          <>
            <Button size="small" onClick={() => setNote("")}>
              Add note
            </Button>
            <Button
              size="small"
              onClick={() => {
                setResult("");
                setSession({
                  status: "reauthentication",
                  reason: "Rotating the signing key needs a recent sign-in.",
                });
              }}
            >
              Rotate signing key
            </Button>
          </>
        }
      >
        <Field label="Description">
          <TextArea value={draft} onChange={(e) => setDraft(e.target.value)} />
        </Field>
        <div role="status" className="nf-supporting">
          {result}
        </div>
      </Panel>
      {note !== undefined && (
        <Dialog
          title="Add note"
          onClose={() => setNote(undefined)}
          footer={
            <Button onClick={() => setNote(undefined)}>Discard note</Button>
          }
        >
          <Field label="Note">
            <TextArea value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </Dialog>
      )}
    </Demo>
  );
}
