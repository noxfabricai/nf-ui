import { Identity } from "../Identity";
import { Lifecycle } from "../Lifecycle";
import { Collection } from "../Collection";
import { Theme, Metric, StatusIndicator, CopyButton } from "@noxfabric/ui";
export default function Page() {
  return (
    <Theme style={{ padding: 32, minHeight: "90vh" }}>
      <h1>Delivery activity</h1>
      <StatusIndicator status="success">Operational</StatusIndicator>
      <Metric label="Delivered" value="10,511" detail="90.8%" />
      <Metric label="Median latency" isLoading />
      <p>
        <code>msg_01JBDUF8ZJ</code>{" "}
        <CopyButton text="msg_01JBDUF8ZJ" label="Copy message ID" />{" "}
        <CopyButton
          text="msg_01JBDUF8ZJ"
          label="Copy ID"
          size="small"
          iconOnly
        />
      </p>
      <a href="/classic">View Pages Router example</a>
      <Collection />
      <Lifecycle />
      <Identity />
    </Theme>
  );
}
