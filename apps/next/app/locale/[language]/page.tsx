import { notFound } from "next/navigation";
import { Localized } from "../../../Localized";
import { isLanguage } from "../../../messages";

export default async function LocalePage({
  params,
}: {
  params: Promise<{ language: string }>;
}) {
  const { language } = await params;
  if (!isLanguage(language)) notFound();
  return <Localized language={language} />;
}
