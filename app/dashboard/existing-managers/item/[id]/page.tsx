import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ItemFieldsForm, type ItemField } from "./item-fields-form";

// The item lookup must run before anything is sent to the browser, so this
// route blocks instead of being prerendered with a static shell.
export const instant = false;

export default async function ItemDetailPage({
  params,
}: PageProps<"/dashboard/existing-managers/item/[id]">) {
  // Render at request time: auth.getUser() reads the current time while
  // validating the session, which isn't allowed during prerendering.
  await connection();

  const { id } = await params;

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        Could not load item. Please try again.
      </p>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  // Items are addressed by their user-facing id, but older rows (or rows
  // created before that column was populated) may not have one. Look up both
  // so links that fall back to the internal id still resolve.
  const [itemByUserItemId, itemByInternalId] = await Promise.all([
    supabase
      .from("manager_item")
      .select("id, item_name, manager_id")
      .eq("user_item_id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("manager_item")
      .select("id, item_name, manager_id")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const item = itemByUserItemId.data ?? itemByInternalId.data;
  const itemError = itemByUserItemId.error ?? itemByInternalId.error;

  if (itemError) {
    return (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {itemError.message ?? "Could not load item. Please try again."}
      </p>
    );
  }

  // Missing, or the item belongs to a different user.
  if (!item) {
    redirect("/dashboard");
  }

  // Follow the item -> manager -> template -> template-variable chain, with
  // every hop scoped to the signed-in user. manager_item.manager_id stores the
  // managers.id foreign key (user_manager_id is only the URL-facing id).
  const { data: manager, error: managerError } = await supabase
    .from("managers")
    .select("item_template_id")
    .eq("id", item.manager_id)
    .eq("user_id", user.id)
    .maybeSingle();

  let itemVariables: ItemField[] = [];
  let initialValues: Record<string, string> = {};
  let variablesError: string | null = managerError
    ? managerError.message ?? "Could not load item fields."
    : null;

  if (!variablesError && manager?.item_template_id) {
    const { data: template, error: templateError } = await supabase
      .from("item_template")
      .select("id")
      .eq("template_user_id", manager.item_template_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (templateError) {
      variablesError = templateError.message ?? "Could not load item fields.";
    } else if (template) {
      // The variables table has no SELECT policy in the deployed database, so
      // read it with the service-role client after the ownership checks above.
      let admin: ReturnType<typeof createAdminClient> | null = null;
      try {
        admin = createAdminClient();
      } catch {
        variablesError = "Could not load item fields. Please try again.";
      }

      if (admin) {
        const { data: variables, error: fetchVariablesError } = await admin
          .from("item_template_variables")
          .select("id, variable_name, variable_length, item_order")
          .eq("user_id", user.id)
          .eq("item_template_id", template.id)
          .order("item_order", { ascending: true, nullsFirst: false });

        if (fetchVariablesError) {
          variablesError =
            fetchVariablesError.message ?? "Could not load item fields.";
        } else {
          itemVariables = (variables ?? []) as ItemField[];

          // Load the most recent saved values for this item. The schema uses a
          // quoted "MAD" column in the deployed DB, so fall back to it if the
          // lowercase column isn't present (e.g. before the fix migration).
          let itemDataRow: { json_data: unknown } | null = null;
          const { data: lowerMadRow, error: lowerMadError } = await admin
            .from("item_data")
            .select("json_data")
            .eq("user_id", user.id)
            .eq("manager_item_id", item.id)
            .eq("mad", false)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (!lowerMadError) {
            itemDataRow = lowerMadRow as { json_data: unknown } | null;
          } else if (lowerMadError.code === "42703") {
            const { data: upperMadRow, error: upperMadError } = await admin
              .from("item_data")
              .select("json_data")
              .eq("user_id", user.id)
              .eq("manager_item_id", item.id)
              .eq("MAD", false)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            if (!upperMadError) {
              itemDataRow = upperMadRow as { json_data: unknown } | null;
            } else {
              console.error(
                "[existing-managers/item/[id]] item_data lookup",
                upperMadError
              );
            }
          } else {
            console.error(
              "[existing-managers/item/[id]] item_data lookup",
              lowerMadError
            );
          }

          if (
            itemDataRow?.json_data &&
            typeof itemDataRow.json_data === "object" &&
            !Array.isArray(itemDataRow.json_data)
          ) {
            const saved = itemDataRow.json_data as Record<string, unknown>;
            initialValues = Object.fromEntries(
              itemVariables.map((field) => {
                const value = saved[String(field.id)];
                return [String(field.id), typeof value === "string" ? value : ""];
              })
            );
          }
        }
      }
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          {item.item_name}
        </h1>
      </div>

      {variablesError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {variablesError}
        </p>
      )}

      {itemVariables.length > 0 && (
        <ItemFieldsForm
          fields={itemVariables}
          managerItemId={String(item.id)}
          initialValues={initialValues}
        />
      )}
    </div>
  );
}
