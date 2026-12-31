import { NextResponse } from "next/server";
import { getMessageFileUrl } from "@/server/queries/messages";

/** Sends a participant to a short-lived link for the file of one message. Others get 404. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const url = /^[0-9a-f-]{36}$/i.test(id) ? await getMessageFileUrl(id) : null;
  if (!url) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.redirect(url, {
    status: 302,
    headers: { "cache-control": "private, no-store" },
  });
}
