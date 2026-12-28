import type { GetServerSideProps } from "next";
import { Localized } from "../../Localized";
import { isLanguage, type Language } from "../../messages";

type Props = { language: Language };
export const getServerSideProps: GetServerSideProps<Props> = async ({
  params,
}) =>
  isLanguage(params?.language)
    ? { props: { language: params.language } }
    : { notFound: true };
export default function LocaleClassic({ language }: Props) {
  return <Localized language={language} />;
}
