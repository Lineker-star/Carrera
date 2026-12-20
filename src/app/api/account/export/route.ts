import { NextResponse } from "next/server";
import { createClient } from "@/server/supabase/server";

export const dynamic = "force-dynamic";

/** Downloads everything the signed-in user owns as JSON (max 3 per day, enforced in SQL). */
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) {
    const limited = error.message.includes("rate_limited");
    return NextResponse.json(
      { error: limited ? "rate_limited" : "unknown" },
      { status: limited ? 429 : 500 },
    );
  }
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="carrera-export-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
