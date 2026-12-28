import type { GetStaticPaths, GetStaticProps } from "next";
import { Template } from "../../templates";
import { templateNames } from "../../template-names";

export const getStaticPaths: GetStaticPaths = () => ({
  paths: templateNames.map((template) => ({ params: { template } })),
  fallback: false,
});
export const getStaticProps: GetStaticProps = ({ params }) => ({
  props: { name: params?.template },
});
export default Template;
