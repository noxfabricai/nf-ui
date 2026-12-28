import { Theme } from "@noxfabric/ui";
import { SessionDemo } from "../SessionDemo";

export default function SessionPage() {
  return (
    <Theme
      theme="dark"
      density="compact"
      style={{ padding: 16, minHeight: "90vh" }}
    >
      <SessionDemo />
    </Theme>
  );
}
