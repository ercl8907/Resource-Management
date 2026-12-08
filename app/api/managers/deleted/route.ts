import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return NextResponse.json(
      { error: "Server is not configured. Check Supabase env vars in .env.local." },
      { status: 500 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { data: managers, error } = await supabase
    .from("managers")
    .select("id, manager_name, parent_id, item_template_id, created_at")
    .eq("mad", true)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[managers/deleted]", error);
    return NextResponse.json(
      { error: error.message ?? "Could not load deleted managers. Please try again." },
      { status: 500 }
    );
  }

  const { data: templates, error: templatesError } = await supabase
    .from("item_template")
    .select("template_user_id, template_name")
    .eq("user_id", user.id);

  if (templatesError) {
    console.error("[managers/deleted] template names", templatesError);
  }

  const templateNames = new Map<string, string>();
  for (const template of templates ?? []) {
    if (!template.template_user_id) continue;
    templateNames.set(template.template_user_id, template.template_name);
  }

  // Resolve full parent-manager paths (root -> ... -> parent).
  const { data: allManagers, error: allManagersError } = await supabase
    .from("managers")
    .select("id, manager_name, parent_id")
    .eq("user_id", user.id);

  if (allManagersError) {
    console.error("[managers/deleted] parent names", allManagersError);
  }

  const managersById = new Map<
    string,
    { id: string; manager_name: string; parent_id: string | null }
  >();
  for (const manager of allManagers ?? []) {
    managersById.set(manager.id, {
      id: manager.id,
      manager_name: manager.manager_name,
      parent_id: manager.parent_id ?? null,
    });
  }

  function getManagerPath(managerId: string): string {
    const names: string[] = [];
    let currentId: string | null = managerId;
    const seen = new Set<string>();

    while (currentId && !seen.has(currentId)) {
      seen.add(currentId);
      const manager = managersById.get(currentId);
      if (!manager) break;
      names.unshift(manager.manager_name);
      currentId = manager.parent_id;
    }

    return names.length > 0 ? names.join(" / ") : "—";
  }

  // Count direct subcategories per manager.
  const { data: subcategories, error: subcategoriesError } = await supabase
    .from("managers")
    .select("parent_id")
    .not("parent_id", "is", null)
    .eq("user_id", user.id);

  if (subcategoriesError) {
    console.error("[managers/deleted] subcategory counts", subcategoriesError);
  }

  const subcategoryCounts = new Map<string, number>();
  for (const subcategory of subcategories ?? []) {
    if (!subcategory.parent_id) continue;
    subcategoryCounts.set(
      subcategory.parent_id,
      (subcategoryCounts.get(subcategory.parent_id) ?? 0) + 1
    );
  }

  // Count items per manager.
  const { data: items, error: itemsError } = await supabase
    .from("manager_item")
    .select("manager_id")
    .eq("user_id", user.id);

  if (itemsError) {
    console.error("[managers/deleted] item counts", itemsError);
  }

  const itemCounts = new Map<string, number>();
  for (const item of items ?? []) {
    if (!item.manager_id) continue;
    itemCounts.set(item.manager_id, (itemCounts.get(item.manager_id) ?? 0) + 1);
  }

  const deletedManagers = (managers ?? []).map((manager) => ({
    id: manager.id,
    manager_name: manager.manager_name,
    parent_manager_name: manager.parent_id ? getManagerPath(manager.parent_id) : "—",
    template_name: manager.item_template_id
      ? (templateNames.get(manager.item_template_id) ?? "—")
      : "—",
    subcategory_count: subcategoryCounts.get(manager.id) ?? 0,
    item_count: itemCounts.get(manager.id) ?? 0,
  }));

  return NextResponse.json({ managers: deletedManagers });
}
