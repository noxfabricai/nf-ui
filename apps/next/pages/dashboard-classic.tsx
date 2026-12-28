import { Theme } from "@noxfabric/ui";
import { DashboardDemo } from "../DashboardDemo";

export default function DashboardPage() {
  return (
    <Theme
      theme="dark"
      density="compact"
      style={{ padding: 16, minHeight: "90vh" }}
    >
      <DashboardDemo />
    </Theme>
  );
}
