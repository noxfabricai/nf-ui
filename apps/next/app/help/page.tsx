import { Theme } from "@noxfabric/ui";
import { HelpDemo } from "../../HelpDemo";

/** Deep links look like /help?topic=connect&section=timeouts. */
export default async function HelpPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; section?: string }>;
}) {
  const { topic, section } = await searchParams;
  return (
    <Theme style={{ padding: 16, minHeight: "90vh" }}>
      <HelpDemo link={topic ? { topic, section } : null} />
    </Theme>
  );
}
