"use client";
import { useActionState, useEffect, useState } from "react";
import { Button, Notice, Panel, Toast } from "@noxfabric/ui";
import { EndpointFields } from "../../EndpointFields";
import { saveEndpoint, type EndpointState } from "./actions";

const initial: EndpointState = { errors: {}, values: {} };
export function EndpointForm() {
  const [state, action, pending] = useActionState(saveEndpoint, initial);
  const [message, setMessage] = useState("");
  useEffect(() => setMessage(state.saved ? "Endpoint saved" : ""), [state]);
  return (
    <>
      {/* noValidate shows the server's messages instead of the browser's. */}
      <form action={action} noValidate>
        <Panel
          title="Endpoint"
          footer={
            <Button type="submit" tone="primary" isLoading={pending}>
              Save endpoint
            </Button>
          }
        >
          {state.saved && <Notice tone="success">{state.saved}</Notice>}
          <EndpointFields
            // React resets the form after an action, so mount the new defaults.
            key={JSON.stringify(state)}
            errors={state.errors}
            values={state.values}
          />
        </Panel>
      </form>
      <Toast
        message={message}
        tone="success"
        onDismiss={() => setMessage("")}
      />
    </>
  );
}
