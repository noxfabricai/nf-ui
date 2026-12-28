import { LocaleProvider, Theme } from "@noxfabric/ui";
import { AnnouncementsDemo } from "../../AnnouncementsDemo";

export default function AnnouncementsPage() {
  return (
    <LocaleProvider timeZone="America/New_York">
      <Theme style={{ padding: 16, minHeight: "90vh" }}>
        <AnnouncementsDemo />
      </Theme>
    </LocaleProvider>
  );
}
