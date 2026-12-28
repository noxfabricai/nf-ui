import { Theme } from "@noxfabric/ui";
import { AnnouncementsDemo } from "../AnnouncementsDemo";

export default function AnnouncementsPage() {
  return (
    <Theme
      theme="dark"
      density="compact"
      style={{ padding: 16, minHeight: "90vh" }}
    >
      <AnnouncementsDemo />
    </Theme>
  );
}
