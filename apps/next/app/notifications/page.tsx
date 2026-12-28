import { LocaleProvider, Theme } from "@noxfabric/ui";
import { NotificationsDemo } from "../../NotificationsDemo";

export default function NotificationsPage() {
  return (
    <LocaleProvider timeZone="America/New_York">
      <Theme style={{ padding: 16, minHeight: "90vh" }}>
        <NotificationsDemo />
      </Theme>
    </LocaleProvider>
  );
}
