import { useEffect, useState } from "react";

const key = "nf-ui-theme";
const systemDark = "(prefers-color-scheme: dark)";

/**
 * Runs in the head of both pages, before anything is drawn. The html element
 * has the theme, and the pages inherit it. Without a choice it is "system".
 */
export const themeScript = `try {
  var theme = localStorage.getItem("${key}");
  if (theme === "light" || theme === "dark")
    document.documentElement.dataset.theme = theme;
} catch (error) {}`;

function savedTheme() {
  try {
    const theme = localStorage.getItem(key);
    return theme === "light" || theme === "dark" ? theme : null;
  } catch {
    return null;
  }
}

/** The theme that is chosen on the site, or null to follow the system. */
export function useSiteTheme() {
  const [choice, setChoice] = useState(null);
  const [isSystemDark, setIsSystemDark] = useState(false);
  useEffect(() => {
    const query = matchMedia(systemDark);
    const update = () => {
      const theme = savedTheme();
      document.documentElement.dataset.theme = theme ?? "system";
      setChoice(theme);
      setIsSystemDark(query.matches);
    };
    update();
    query.addEventListener("change", update);
    // Another tab, or the other page before going back to this one.
    window.addEventListener("storage", update);
    window.addEventListener("pageshow", update);
    return () => {
      query.removeEventListener("change", update);
      window.removeEventListener("storage", update);
      window.removeEventListener("pageshow", update);
    };
  }, []);
  function choose(theme) {
    document.documentElement.dataset.theme = theme ?? "system";
    setChoice(theme);
    try {
      if (theme) localStorage.setItem(key, theme);
      else localStorage.removeItem(key);
    } catch {
      // Storage is blocked, so the choice lasts until the page is closed.
    }
  }
  return { choice, isDark: choice ? choice === "dark" : isSystemDark, choose };
}
