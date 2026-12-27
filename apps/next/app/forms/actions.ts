"use server";

export type EndpointState = {
  saved?: string;
  errors: Partial<Record<"name" | "url" | "plan" | "terms", string>>;
  values: Record<string, string>;
};
/** The server validates again, whatever the browser allowed. */
export async function saveEndpoint(
  _previous: EndpointState,
  data: FormData,
): Promise<EndpointState> {
  const values = Object.fromEntries(
    [...data].flatMap(([key, value]) =>
      typeof value === "string" && !key.startsWith("$") ? [[key, value]] : [],
    ),
  );
  const errors: EndpointState["errors"] = {};
  if (!values.name?.trim()) errors.name = "Enter a name";
  if (!values.url?.startsWith("https://"))
    errors.url = "Use an address that starts with https://";
  if (!values.plan) errors.plan = "Choose a plan";
  if (!values.terms) errors.terms = "Accept the terms to continue";
  return Object.keys(errors).length
    ? { errors, values }
    : {
        errors,
        values,
        saved: [
          values.name,
          values.region,
          values.plan,
          values.retries ? "retries on" : "retries off",
        ].join(" · "),
      };
}
