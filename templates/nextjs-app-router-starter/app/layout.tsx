import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import "@noxfabric/ui/styles.css";
import "@fontsource-variable/instrument-sans/index.css";
import "@fontsource/commit-mono/400.css";
import "./styles.css";
import { ConsoleShell } from "../components/ConsoleShell";
import { readAppearance } from "../lib/appearance";

export const metadata: Metadata = {
  title: { default: "Resources · Acme console", template: "%s · Acme console" },
  description: "A server-rendered console built with @noxfabric/ui.",
};

export default async function Layout({ children }: { children: ReactNode }) {
  const saved = await cookies();
  const appearance = readAppearance(
    saved.get("theme")?.value,
    saved.get("density")?.value,
  );
  return (
    <html lang="en">
      <body>
        <ConsoleShell initial={appearance}>{children}</ConsoleShell>
      </body>
    </html>
  );
}
