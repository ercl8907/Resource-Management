import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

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

  const { data: manager, error: lookupError } = await supabase
    .from("managers")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (lookupError) {
    console.error("[managers/[id]/restore] lookup", lookupError);
    return NextResponse.json(
      { error: "Could not restore manager. Please try again." },
      { status: 500 }
    );
  }

  if (!manager) {
    return NextResponse.json({ error: "Manager not found." }, { status: 404 });
  }

  const { error: updateError } = await supabase
    .from("managers")
    .update({ mad: false })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) {
    console.error("[managers/[id]/restore] update", updateError);
    return NextResponse.json(
      { error: "Could not restore manager. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true });
}
