import { Identity } from "../Identity";
import { Lifecycle } from "../Lifecycle";
import { Collection } from "../Collection";
import { Theme, Button, StatusIndicator } from "@noxfabric/ui";
import { useState } from "react";
export default function Classic() {
  const [active, setActive] = useState(true);
  return (
    <Theme
      theme="dark"
      density="compact"
      style={{ padding: 32, minHeight: "90vh" }}
    >
      <h1>Webhook delivery</h1>
      <StatusIndicator status={active ? "success" : "warning"}>
        {active ? "Active" : "Paused"}
      </StatusIndicator>
      <p>
        <Button tone="primary" onClick={() => setActive(!active)}>
          {active ? "Pause delivery" : "Resume delivery"}
        </Button>{" "}
        <Button
          size="small"
          icon={<span>↻</span>}
          aria-label="Refresh status"
        />
      </p>
      <Collection />
      <Lifecycle />
      <Identity />
    </Theme>
  );
}
