import { useState } from "react";
import {
  Button,
  ConfirmDialog,
  PageHeader,
  Panel,
  Tabs,
  Theme,
  Toast,
} from "@noxfabric/ui";
import { EndpointFields } from "../EndpointFields";

export default function FormsClassic() {
  const [entries, setEntries] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <Theme
      theme="dark"
      density="compact"
      style={{ padding: 16, minHeight: "90vh" }}
    >
      <div className="nf-stack" style={{ maxWidth: 720, margin: "auto" }}>
        <PageHeader
          title="Webhooks"
          actions={
            <Button tone="danger" onClick={() => setConfirming(true)}>
              Pause all
            </Button>
          }
        />
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setEntries(new URLSearchParams(data as never).toString());
          }}
        >
          <Panel
            title="Endpoint"
            footer={
              <>
                <Button type="reset">Reset</Button>
                <Button type="submit" tone="primary">
                  Save endpoint
                </Button>
              </>
            }
          >
            <EndpointFields />
            <output>{entries}</output>
          </Panel>
        </form>
        <Tabs
          label="Endpoint details"
          items={[
            { id: "events", label: "Events", content: "24 events today" },
            { id: "errors", label: "Errors", content: "No errors today" },
          ]}
        />
        {confirming && (
          <ConfirmDialog
            title="Pause all endpoints?"
            description="Events are queued until you resume."
            tone="danger"
            confirmLabel="Pause endpoints"
            onCancel={() => setConfirming(false)}
            onConfirm={() => {
              setConfirming(false);
              setMessage("Endpoints paused");
            }}
          />
        )}
        <Toast message={message} onDismiss={() => setMessage("")} />
      </div>
    </Theme>
  );
}
