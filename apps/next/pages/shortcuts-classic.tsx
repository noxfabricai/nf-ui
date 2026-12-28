import { Theme } from "@noxfabric/ui";
import { ShortcutsDemo } from "../ShortcutsDemo";

export default function ShortcutsPage() {
  return (
    <Theme
      theme="dark"
      density="compact"
      style={{ padding: 16, minHeight: "90vh" }}
    >
      <ShortcutsDemo />
    </Theme>
  );
}
