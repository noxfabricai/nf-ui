import type { GetServerSideProps } from "next";
import { Console, type ConsoleProps } from "../../Console";
import {
  canExportAudit,
  isView,
  roleCookie,
  tableFor,
} from "../../console-data";

const base = "/tables-classic";
export const getServerSideProps: GetServerSideProps<ConsoleProps> = async ({
  params,
  query,
  req,
}) => {
  const view = params?.view;
  if (view === "mail") return { props: { base, view, canExport: false } };
  if (!isView(view)) return { notFound: true };
  return {
    props: {
      base,
      view,
      table: tableFor(view, query.page, base),
      record: typeof query.record === "string" ? query.record : null,
      canExport: canExportAudit(req.cookies[roleCookie]),
    },
  };
};
export default function TablesClassic(props: ConsoleProps) {
  return <Console {...props} theme="dark" density="compact" />;
}
