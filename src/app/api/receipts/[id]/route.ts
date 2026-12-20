import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/server/auth/guards";
import { loadReceipt, renderReceiptPdf } from "@/server/payments/receipt";
import { createClient } from "@/server/supabase/server";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id))
    return new NextResponse("Not found", { status: 404 });
  // RLS decides who may see the order (buyer, org billing admins, finance).
  const supabase = await createClient();
  const { data: visible } = await supabase
    .from("orders")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!visible) return new NextResponse("Not found", { status: 404 });
  const lang = req.nextUrl.searchParams.get("lang") === "en" ? "en" : "fr";
  const receipt = await loadReceipt(id, lang);
  if (!receipt) return new NextResponse("Not found", { status: 404 });
  const { userId: _u, ...data } = receipt;
  void _u;
  const pdf = await renderReceiptPdf(data);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${receipt.receiptNo}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
