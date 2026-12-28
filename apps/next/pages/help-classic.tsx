import { Theme } from "@noxfabric/ui";
import { HelpDemo } from "../HelpDemo";

export default function HelpPage() {
  return (
    <Theme
      theme="dark"
      density="compact"
      style={{ padding: 16, minHeight: "90vh" }}
    >
      <HelpDemo />
    </Theme>
  );
}
