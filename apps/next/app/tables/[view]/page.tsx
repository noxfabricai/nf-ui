import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Console } from "../../../Console";
import {
  canExportAudit,
  isView,
  roleCookie,
  tableFor,
} from "../../../console-data";

const base = "/tables";
export default async function Tables({
  params,
  searchParams,
}: {
  params: Promise<{ view: string }>;
  searchParams: Promise<{ page?: string; record?: string }>;
}) {
  const { view } = await params;
  const { page, record } = await searchParams;
  if (view === "mail")
    return <Console base={base} view={view} canExport={false} theme="system" />;
  if (!isView(view)) notFound();
  return (
    <Console
      base={base}
      view={view}
      table={tableFor(view, page, base)}
      record={record}
      canExport={canExportAudit((await cookies()).get(roleCookie)?.value)}
      theme="system"
    />
  );
}
