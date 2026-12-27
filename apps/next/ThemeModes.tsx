import { Button, Metric, StatusIndicator, Theme } from "@noxfabric/ui";
import type { ThemeProps } from "@noxfabric/ui";

function Scope({ label, ...props }: ThemeProps & { label: string }) {
  return (
    <Theme {...props} aria-label={label} role="group" style={{ padding: 16 }}>
      <StatusIndicator status="success">{label}</StatusIndicator>
      <Metric label="Active endpoints" value="24" />
      <Button tone="primary">View endpoints</Button>
      {props.children}
    </Theme>
  );
}
/** Host element, nested overrides and nearest-ancestor inheritance. */
export function ThemeModes({ fontClass = "" }: { fontClass?: string }) {
  return (
    <main
      className={fontClass}
      style={
        {
          "--nf-brand-light-accent": "#2563eb",
          "--nf-brand-light-on-accent": "#ffffff",
          "--nf-brand-dark-accent": "#7aa2ff",
          "--nf-brand-dark-on-accent": "#0b1430",
        } as React.CSSProperties
      }
    >
      <Scope label="Default" />
      <Scope label="Device" theme="system" />
      <Scope label="Page" theme="inherit">
        <Scope label="Dark override" theme="dark">
          <Scope label="Inside dark" theme="inherit">
            <Scope label="Light override" theme="light">
              <Scope label="Inside light" theme="inherit" />
            </Scope>
          </Scope>
        </Scope>
      </Scope>
    </main>
  );
}
