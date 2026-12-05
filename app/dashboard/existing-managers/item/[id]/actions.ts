"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export type SaveItemDataState = {
  status: "idle" | "success" | "error";
  message: string;
};

type ItemVariable = {
  id: string;
  variable_name: string;
  variable_length: number;
};

export async function saveItemData(
  _previousState: SaveItemDataState,
  formData: FormData
): Promise<SaveItemDataState> {
  const managerItemId = (formData.get("managerItemId") as string | null)?.trim();

  if (!managerItemId) {
    return { status: "error", message: "Item not found." };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return {
      status: "error",
      message: "Server is not configured. Check Supabase env vars in .env.local.",
    };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/");
  }

  // Verify the item belongs to the signed-in user before writing.
  const { data: item, error: itemError } = await supabase
    .from("manager_item")
    .select("id, manager_id")
    .eq("id", managerItemId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (itemError) {
    console.error("[existing-managers/item/[id]] item lookup", itemError);
    return {
      status: "error",
      message: "Could not verify the item. Please try again.",
    };
  }

  if (!item) {
    return { status: "error", message: "Item not found." };
  }

  // Follow the item -> manager -> template chain so only the template's
  // variables are read from the form and lengths can be validated.
  const { data: manager, error: managerError } = await supabase
    .from("managers")
    .select("item_template_id")
    .eq("id", item.manager_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (managerError) {
    console.error("[existing-managers/item/[id]] manager lookup", managerError);
    return {
      status: "error",
      message: "Could not verify the item. Please try again.",
    };
  }

  let variables: ItemVariable[] = [];

  if (manager?.item_template_id) {
    const { data: template, error: templateError } = await supabase
      .from("item_template")
      .select("id")
      .eq("template_user_id", manager.item_template_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (templateError) {
      console.error(
        "[existing-managers/item/[id]] template lookup",
        templateError
      );
      return {
        status: "error",
        message: "Could not verify the item. Please try again.",
      };
    }

    if (template) {
      let admin;
      try {
        admin = createAdminClient();
      } catch {
        return {
          status: "error",
          message:
            "Server is not configured. Check Supabase env vars in .env.local.",
        };
      }

      // The deployed variables table has no SELECT policy, so read it with
      // the service-role client after the ownership checks above.
      const { data: templateVariables, error: variablesError } = await admin
        .from("item_template_variables")
        .select("id, variable_name, variable_length")
        .eq("user_id", user.id)
        .eq("item_template_id", template.id)
        .order("item_order", { ascending: true, nullsFirst: false });

      if (variablesError) {
        console.error(
          "[existing-managers/item/[id]] variables lookup",
          variablesError
        );
        return {
          status: "error",
          message: "Could not load item fields. Please try again.",
        };
      }

      variables = (templateVariables ?? []) as ItemVariable[];
    }
  }

  // Build the JSON payload keyed by the template variable ids so only known
  // fields are stored, regardless of what the browser sends.
  const jsonData: Record<string, string> = {};

  for (const variable of variables) {
    const value = formData.get(`item-variable-${variable.id}`);
    const text = typeof value === "string" ? value : "";

    if (text.length > variable.variable_length) {
      return {
        status: "error",
        message: `${variable.variable_name} must be ${variable.variable_length} characters or fewer.`,
      };
    }

    jsonData[String(variable.id)] = text;
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return {
      status: "error",
      message: "Server is not configured. Check Supabase env vars in .env.local.",
    };
  }

  const savedItemId = item.id;

  // Every submit creates a new record rather than overwriting the last save.
  const { error: insertError } = await admin.from("item_data").insert({
    user_id: user.id,
    manager_item_id: savedItemId,
    json_data: jsonData,
  });

  if (insertError) {
    console.error("[existing-managers/item/[id]] item data insert", insertError);
    return {
      status: "error",
      message: insertError.message ?? "Could not save the item. Please try again.",
    };
  }

  return { status: "success", message: "Item saved." };
}
