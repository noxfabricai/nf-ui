import { cookies } from "next/headers";
import { auditRecords, canExportAudit, roleCookie } from "../../console-data";

/** Checks permission again, because hiding the link does not protect the data. */
export async function GET() {
  if (!canExportAudit((await cookies()).get(roleCookie)?.value))
    return new Response("Not allowed to export audit records", { status: 403 });
  const csv = [
    "id,time,actor,action",
    ...auditRecords.map((r) => [r.id, r.time, r.actor, r.action].join()),
  ].join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="audit-records.csv"',
    },
  });
}
