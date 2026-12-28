"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Field,
  LocaleProvider,
  NavTabs,
  Select,
  Theme,
  type ThemeProps,
} from "@noxfabric/ui";
import { locale, timeZone } from "./format";
import { sources, type Source } from "./sample";
import { AppLink } from "./url";
import styles from "./Frame.module.css";

const sourceLabels: Record<Source, string> = {
  synthetic: "Synthetic data",
  empty: "Empty fixture",
  error: "Error fixture",
};

export type FrameProps = {
  /** Names the page in the browser tab. */
  title: string;
  /** The view in `children`. Focus moves to the content when it changes. */
  view: string;
  source: Source;
  children: ReactNode;
};

/**
 * The one Theme, the header and the sample data links. Leave it out when your
 * console has a layout of its own.
 */
export function Frame({ title, view, source, children }: FrameProps) {
  const [theme, setTheme] = useState<ThemeProps["theme"]>("system");
  const [density, setDensity] = useState<ThemeProps["density"]>("comfortable");
  const main = useRef<HTMLElement>(null);
  const shown = useRef(view);
  useEffect(() => {
    document.title = title + " · Acme console";
  }, [title]);
  useEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    window.scrollTo(0, 0);
    // The link that was used is gone with the old view.
    if (document.activeElement === document.body)
      main.current?.focus({ preventScroll: true });
  }, [view]);
  return (
    <Theme theme={theme} density={density} className={styles.app}>
      <LocaleProvider locale={locale} timeZone={timeZone}>
        <header className={styles.bar}>
          <AppLink className={styles.brand} href="?">
            Acme console
          </AppLink>
          <div className={styles.row}>
            <Field label="Theme">
              <Select
                value={theme}
                onChange={(event) =>
                  setTheme(event.target.value as ThemeProps["theme"])
                }
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </Select>
            </Field>
            <Field label="Density">
              <Select
                value={density}
                onChange={(event) =>
                  setDensity(event.target.value as ThemeProps["density"])
                }
              >
                <option value="comfortable">Comfortable</option>
                <option value="compact">Compact</option>
              </Select>
            </Field>
          </div>
        </header>
        <main ref={main} tabIndex={-1} className={styles.page}>
          {children}
        </main>
        <footer className={styles.sample}>
          <span>Sample data for this demo</span>
          <NavTabs
            label="Sample data"
            current={source}
            linkComponent={AppLink}
            items={sources.map((id) => ({
              id,
              label: sourceLabels[id],
              href: id === "synthetic" ? "?" : "?source=" + id,
            }))}
          />
        </footer>
      </LocaleProvider>
    </Theme>
  );
}
