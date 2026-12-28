import type { ReactNode } from "react";
import { Theme } from "@/components/nf-ui/primitives";
import "./globals.css";
import "@/components/nf-ui/styles.css";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Theme theme="dark" density="compact">
          {children}
        </Theme>
      </body>
    </html>
  );
}
