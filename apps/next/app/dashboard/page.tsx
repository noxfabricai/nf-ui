import { Theme } from "@noxfabric/ui";
import { DashboardDemo } from "../../DashboardDemo";

export default function DashboardPage() {
  return (
    <Theme style={{ padding: 16, minHeight: "90vh" }}>
      <DashboardDemo />
    </Theme>
  );
}
