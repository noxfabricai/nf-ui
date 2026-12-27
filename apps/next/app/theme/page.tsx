import localFont from "next/font/local";
import { ThemeModes } from "../../ThemeModes";

const ui = localFont({
  src: "../../../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  variable: "--nf-brand-font-ui",
});
export default function ThemePage() {
  return <ThemeModes fontClass={ui.variable} />;
}
