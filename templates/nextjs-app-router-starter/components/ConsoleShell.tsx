"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Field, LocaleProvider, Select, Theme } from "@noxfabric/ui";
import { densities, themes, type Appearance } from "../lib/appearance";
import { locale, timeZone } from "../lib/display";

const labels = {
  system: "System",
  light: "Light",
  dark: "Dark",
  comfortable: "Comfortable",
  compact: "Compact",
};

/**
 * Holds the one Theme. The pages in `children` still render on the server. A
 * change applies at once and is saved in a cookie, which the layout reads for
 * the next response.
 */
export function ConsoleShell({
  initial,
  children,
}: {
  initial: Appearance;
  children: ReactNode;
}) {
  const [appearance, setAppearance] = useState(initial);
  const change = (name: keyof Appearance, value: string) => {
    setAppearance((current) => ({ ...current, [name]: value }));
    document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <Theme {...appearance} className="app">
      <LocaleProvider locale={locale} timeZone={timeZone}>
        <header className="bar">
          <Link className="brand" href="/">
            Acme console
          </Link>
          <div className="appearance">
            <Field label="Theme">
              <Select
                value={appearance.theme}
                onChange={(event) => change("theme", event.target.value)}
              >
                {themes.map((value) => (
                  <option key={value} value={value}>
                    {labels[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Density">
              <Select
                value={appearance.density}
                onChange={(event) => change("density", event.target.value)}
              >
                {densities.map((value) => (
                  <option key={value} value={value}>
                    {labels[value]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </header>
        <main className="page">{children}</main>
      </LocaleProvider>
    </Theme>
  );
}
