import { Template } from "../../../templates";
import { templateNames } from "../../../template-names";

export const dynamicParams = false;
export const generateStaticParams = () =>
  templateNames.map((template) => ({ template }));

export default async function TemplatePage({
  params,
}: {
  params: Promise<{ template: string }>;
}) {
  return <Template name={(await params).template} />;
}
