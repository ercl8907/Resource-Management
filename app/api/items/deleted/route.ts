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

  const { data: items, error } = await supabase
    .from("manager_item")
    .select("id, item_name, manager_id")
    .eq("mad", true)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[items/deleted]", error);
    return NextResponse.json(
      { error: error.message ?? "Could not load deleted items. Please try again." },
      { status: 500 }
    );
  }

  const { data: managers, error: managersError } = await supabase
    .from("managers")
    .select("id, manager_name, parent_id")
    .eq("user_id", user.id);

  if (managersError) {
    console.error("[items/deleted] manager names", managersError);
  }

  const managersById = new Map<
    string,
    { id: string; manager_name: string; parent_id: string | null }
  >();
  for (const manager of managers ?? []) {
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

  const deletedItems = (items ?? []).map((item) => ({
    id: item.id,
    item_name: item.item_name,
    parent_manager_name: item.manager_id ? getManagerPath(item.manager_id) : "—",
  }));

  return NextResponse.json({ items: deletedItems });
}
