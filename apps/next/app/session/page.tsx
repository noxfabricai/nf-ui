import { LocaleProvider, Theme } from "@noxfabric/ui";
import { SessionDemo } from "../../SessionDemo";

export default function SessionPage() {
  return (
    <LocaleProvider timeZone="America/New_York">
      <Theme style={{ padding: 16, minHeight: "90vh" }}>
        <SessionDemo />
      </Theme>
    </LocaleProvider>
  );
}
