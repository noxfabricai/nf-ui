"use server";
import { getAdapter, ResourceServiceError } from "../lib/adapter";
import { sources } from "../lib/query";
import { kinds } from "../lib/types";

export type CreateResult = {
  created?: { name: string; region: string };
  errors?: { name?: string; form?: string };
};

/**
 * Anyone who can reach the server can call an action with any values. Check
 * the session and permissions here first, then validate every field.
 *
 * The dialog refreshes the list, which is never cached. If you cache reads on
 * the server, call revalidatePath or updateTag here after the write.
 */
export async function createResource(data: FormData): Promise<CreateResult> {
  const name = String(data.get("name") ?? "").trim();
  const kind = kinds.find((value) => value === data.get("kind"));
  const source = sources.find((value) => value === data.get("source"));
  if (!name) return { errors: { name: "Enter a name for the resource." } };
  if (name.length > 60)
    return { errors: { name: "Use 60 characters or fewer." } };
  if (!kind) return { errors: { form: "Choose a kind from the list." } };
  try {
    const created = await getAdapter(source).createResource({ name, kind });
    return { created: { name: created.name, region: created.region } };
  } catch (error) {
    if (!(error instanceof ResourceServiceError)) throw error;
    return { errors: { form: error.message } };
  }
}
