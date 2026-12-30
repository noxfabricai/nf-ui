import React, { useEffect, useRef, useState } from "react";
import {
  Breadcrumbs,
  Button,
  Checkbox,
  ConfirmDialog,
  DescriptionList,
  Dialog,
  EmptyState,
  Field,
  LinkButton,
  NavTabs,
  Notice,
  PageHeader,
  Pagination,
  Panel,
  RadioGroup,
  Select,
  Skeleton,
  StatusIndicator,
  Switch,
  Tabs,
  TextArea,
  TextInput,
  Toast,
} from "@noxfabric/ui";
import { Demo } from "../../next/Demo.tsx";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function InviteDialog() {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Invite member</Button>
      {open && (
        <Dialog
          title="Invite member"
          description="They get access to Production once they accept."
          isBusy={busy}
          onClose={() => setOpen(false)}
          footer={
            <>
              <Button disabled={busy} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                tone="primary"
                isLoading={busy}
                onClick={async () => {
                  setBusy(true);
                  await wait(800);
                  setBusy(false);
                  setOpen(false);
                }}
              >
                Send invite
              </Button>
            </>
          }
        >
          <Field label="Work email">
            <TextInput type="email" defaultValue="avery@example.com" />
          </Field>
        </Dialog>
      )}
    </>
  );
}
function RestartDialog() {
  const [open, setOpen] = useState(false),
    [attempts, setAttempts] = useState(0);
  return (
    <Demo
      controls={<span className="nf-supporting">The first attempt fails.</span>}
    >
      <div className="nf-row demo-center">
        <Button onClick={() => setOpen(true)}>Restart worker-2</Button>
      </div>
      {open && (
        <ConfirmDialog
          title="Restart worker-2?"
          description="Three running jobs are retried on another worker."
          confirmLabel="Restart worker"
          errorMessage="worker-2 did not respond. Try again."
          onCancel={() => setOpen(false)}
          onConfirm={async () => {
            await wait(600);
            setAttempts(attempts + 1);
            if (!attempts) throw Error();
            setOpen(false);
          }}
        />
      )}
    </Demo>
  );
}
function ToastDemo() {
  const [message, setMessage] = useState("");
  return (
    <>
      <Button onClick={() => setMessage("Endpoint paused")}>
        Pause endpoint
      </Button>
      <Toast
        message={message}
        tone="success"
        action={
          <Button size="small" onClick={() => setMessage("Endpoint resumed")}>
            Undo
          </Button>
        }
        onDismiss={() => setMessage("")}
      />
    </>
  );
}
function PagedRecords() {
  const [page, setPage] = useState(4);
  return (
    <div className="nf-box nf-stack wide">
      <Pagination
        label="Delivery pages"
        page={page}
        pageCount={12}
        onPageChange={setPage}
      />
      <Pagination
        label="Invoice pages"
        page={2}
        pageCount={3}
        summary="26–50 of 61 invoices"
        pageHref={(n) => "?invoices=" + n + "#Pagination"}
      />
    </div>
  );
}
const checkEndpoint = ({ name, url, events, test }) => ({
  name: name.trim() ? undefined : "Enter a name",
  url: /^https:\/\/\S+\.\S+$/.test(url)
    ? undefined
    : "Use an address that starts with https://",
  events: events ? undefined : "Choose which events to send",
  test: test ? undefined : "Confirm this to continue",
});
/** Shows every error at once and moves the focus to the first one. */
function EndpointForm() {
  const form = useRef(null);
  const [errors, setErrors] = useState({
      url: "Use an address that starts with https://",
    }),
    [failures, setFailures] = useState(0),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (!failures) return;
    const invalid = form.current.querySelector("[aria-invalid=true]");
    // A radio group is not focusable, its radios are.
    (invalid?.querySelector("input") ?? invalid)?.focus();
  }, [failures]);
  return (
    <form
      ref={form}
      noValidate
      className="nf-box nf-stack form-sample"
      onSubmit={(event) => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        const found = checkEndpoint(values);
        setErrors(found);
        if (Object.values(found).some(Boolean)) setFailures(failures + 1);
        else setMessage(`${values.name} saved`);
      }}
    >
      <Field label="Endpoint name" error={errors.name} required>
        <TextInput name="name" defaultValue="Order events" />
      </Field>
      <Field
        label="Endpoint URL"
        hint="Events are sent here as POST requests."
        error={errors.url}
        required
      >
        <TextInput
          name="url"
          type="url"
          defaultValue="http://hooks.example.com"
        />
      </Field>
      <Field label="Description" optional>
        <TextArea
          name="description"
          placeholder="What does this endpoint handle?"
        />
      </Field>
      <Field label="Signing key" hint="Managed by your organization." disabled>
        <TextInput defaultValue="whsec_••••4f2a" />
      </Field>
      <RadioGroup
        label="Events"
        name="events"
        error={errors.events}
        required
        options={[
          { value: "all", label: "All events" },
          { value: "failed", label: "Failed deliveries only" },
        ]}
      />
      <Switch label="Retry failed deliveries" name="retries" defaultChecked />
      <Checkbox
        label="This endpoint can receive a test event"
        name="test"
        error={errors.test}
        required
      />
      <Button type="submit" tone="primary">
        Save endpoint
      </Button>
      <Toast
        message={message}
        tone="success"
        onDismiss={() => setMessage("")}
      />
    </form>
  );
}
const demos = {
  Field: EndpointForm,
  TextInput: () => (
    <div className="nf-box nf-stack form-sample">
      <Field label="Project name">
        <TextInput defaultValue="payments-api" />
      </Field>
      <Field label="Monthly limit (USD)">
        <TextInput type="number" defaultValue={250} min={0} />
      </Field>
      <Field label="Project ID" hint="Set when the project was created.">
        <TextInput readOnly defaultValue="prj_01JBDUF8ZJ" />
      </Field>
    </div>
  ),
  TextArea: () => (
    <div className="nf-box nf-stack form-sample">
      <Field label="Incident summary">
        <TextArea defaultValue="Webhook deliveries to eu-west were delayed." />
      </Field>
      <Field label="Allowed ranges" hint="One range per line.">
        <TextArea code defaultValue={"192.0.2.0/24\n2001:db8::/48"} />
      </Field>
    </div>
  ),
  Select: () => (
    <div className="nf-box nf-stack form-sample">
      <Field label="Region" hint="You cannot change this later.">
        <Select defaultValue="eu-west">
          <optgroup label="Europe">
            <option value="eu-west">Europe West</option>
            <option value="eu-north">Europe North</option>
          </optgroup>
          <optgroup label="Americas">
            <option value="us-east">US East</option>
          </optgroup>
        </Select>
      </Field>
      <Field label="Instance size" disabled>
        <Select>
          <option>Included in your plan</option>
        </Select>
      </Field>
    </div>
  ),
  Checkbox: () => (
    <div className="nf-box nf-stack form-sample">
      <Checkbox
        label="Email me about failures"
        hint="One message per incident."
        defaultChecked
      />
      <Checkbox label="Include weekly summary" />
      <Checkbox
        label="I reviewed the retention policy"
        error="Review the policy to continue"
        required
      />
      <Checkbox
        label="Audit exports"
        hint="Needs the Business plan."
        disabled
      />
    </div>
  ),
  RadioGroup: () => (
    <div className="nf-box nf-stack form-sample">
      <RadioGroup
        label="Plan"
        name="docs-plan"
        defaultValue="team"
        hint="Changes apply from the next billing period."
        options={[
          { value: "team", label: "Team", hint: "Up to 10 members." },
          {
            value: "business",
            label: "Business",
            hint: "Adds audit logs and SSO.",
          },
          {
            value: "enterprise",
            label: "Enterprise",
            hint: "Contact your account manager.",
            disabled: true,
          },
        ]}
      />
    </div>
  ),
  Switch: () => (
    <div className="nf-box nf-stack form-sample">
      <Switch
        label="Autoscaling"
        hint="Adds replicas when CPU stays above 70%."
        defaultChecked
      />
      <Switch label="Maintenance mode" />
      <Switch label="Deletion protection" defaultChecked disabled />
    </div>
  ),
  Dialog: InviteDialog,
  ConfirmDialog: RestartDialog,
  Notice: () => (
    <div className="nf-stack wide">
      <Notice
        tone="warning"
        title="Payment due"
        actions={<Button size="small">Update card</Button>}
      >
        Update your card before 4 January to avoid interruption.
      </Notice>
      <Notice tone="danger" title="Delivery failed">
        hooks.example.com returned 503 for 12 events.
      </Notice>
      <Notice tone="success">Domain verified.</Notice>
      <Notice>Metrics are delayed by about 2 minutes.</Notice>
    </div>
  ),
  EmptyState: () => (
    <div className="nf-box wide">
      <EmptyState
        title="No invoices yet"
        description="Your first invoice appears here after the trial ends on 14 January."
        illustration={
          <svg
            width="40"
            height="40"
            viewBox="0 0 40 40"
            fill="none"
            stroke="currentColor"
          >
            <path d="M10 5h20v30l-5-3-5 3-5-3-5 3ZM15 13h10M15 19h10" />
          </svg>
        }
        actions={<Button>View usage</Button>}
      />
    </div>
  ),
  Tabs: () => (
    <div className="nf-box wide">
      <Tabs
        label="Endpoint details"
        items={[
          {
            id: "overview",
            label: "Overview",
            content: "24 deliveries today, all accepted.",
          },
          {
            id: "headers",
            label: "Headers",
            content: <code>x-signature: sha256</code>,
          },
          {
            id: "attempts",
            label: "Attempts",
            content: "The last attempt took 182 ms.",
          },
        ]}
      />
    </div>
  ),
  NavTabs: () => (
    <div className="nf-box wide">
      <NavTabs
        label="Billing"
        current="invoices"
        items={[
          { id: "usage", label: "Usage", href: "#Metric" },
          { id: "invoices", label: "Invoices", href: "#NavTabs" },
          { id: "plan", label: "Plan", href: "#RadioGroup" },
        ]}
      />
    </div>
  ),
  Skeleton: () => (
    <div className="nf-box nf-stack form-sample">
      <Skeleton label="Loading invoices" style={{ width: "60%" }} />
      <Skeleton style={{ width: "100%" }} />
      <Skeleton style={{ width: "85%" }} />
    </div>
  ),
  Toast: ToastDemo,
  Panel: () => (
    <div className="wide">
      <Panel
        title="Email usage"
        description="1 to 27 December"
        headingLevel={3}
        actions={<StatusIndicator status="success">On track</StatusIndicator>}
        footer={<Button>View details</Button>}
      >
        10,511 of 50,000 included emails.
      </Panel>
    </div>
  ),
  DescriptionList: () => (
    <div className="nf-box wide">
      <DescriptionList
        items={[
          { term: "Invoice", description: <code>INV-2048</code> },
          { term: "Issued", description: "1 December 2026" },
          { term: "Amount", description: "$1,284.60" },
        ]}
      />
    </div>
  ),
  PageHeader: () => (
    <div className="nf-box wide">
      <PageHeader
        title="Order events"
        description="Delivers to hooks.example.com"
        breadcrumbs={
          <Breadcrumbs
            items={[
              { id: "webhooks", label: "Webhooks", href: "#Panel" },
              { id: "orders", label: "Order events", href: "#PageHeader" },
            ]}
          />
        }
        meta={<StatusIndicator status="success">Active</StatusIndicator>}
        actions={
          <>
            <Button>Send test</Button>
            <Button tone="primary">Edit endpoint</Button>
          </>
        }
      />
    </div>
  ),
  Breadcrumbs: () => (
    <div className="nf-box wide">
      <Breadcrumbs
        items={[
          { id: "billing", label: "Billing", href: "#Panel" },
          { id: "2026", label: "2026" },
          { id: "december", label: "December invoices", href: "#Breadcrumbs" },
        ]}
      />
    </div>
  ),
  LinkButton: () => (
    <div className="nf-row">
      <LinkButton tone="primary" href="#DataTable">
        View invoices
      </LinkButton>
      <LinkButton href="components.json" download>
        Download catalog
      </LinkButton>
      <LinkButton size="small" href="#Navigation">
        Open navigation
      </LinkButton>
    </div>
  ),
  Pagination: PagedRecords,
};
export function PrimitivePreview({ name }) {
  const Sample = demos[name];
  return <Sample />;
}
