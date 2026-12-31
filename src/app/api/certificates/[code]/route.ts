import { NextResponse, type NextRequest } from "next/server";
import QRCode from "qrcode";
import { publicSiteUrl } from "@/lib/site";
import { renderCertificatePdf } from "@/server/pdf/certificate";
import { checkCredential } from "@/server/queries/passport";

export const runtime = "nodejs";

/** Printable copy of a valid credential. Shows only what the public verification page already shows. */
export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ code: string }> },
) {
  const code = (await ctx.params).code.toUpperCase();
  if (!/^[A-Z0-9-]{6,40}$/.test(code))
    return new NextResponse("Not found", { status: 404 });
  const check = await checkCredential(code);
  if (check.state !== "valid" || !check.credential)
    return new NextResponse("Not found", { status: 404 });
  const c = check.credential;
  const locale = req.nextUrl.searchParams.get("lang") === "en" ? "en" : "fr";
  const date = (d: string) =>
    new Date(d).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB", {
      dateStyle: "long",
      timeZone: "Africa/Douala",
    });
  const verifyUrl = `${publicSiteUrl()}/${locale}/verify/${c.code}`;
  const pdf = await renderCertificatePdf({
    locale,
    type: c.type,
    title: c.title[locale],
    holder: c.holder_name ?? "—",
    issuer: c.issuer_name,
    issued: date(c.issued_at),
    expires: c.expires_at ? date(c.expires_at) : null,
    code: c.code,
    verifyUrl,
    qr: await QRCode.toDataURL(verifyUrl, { margin: 1, width: 288 }),
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${c.code}.pdf"`,
      // a revoked credential must stop downloading straight away
      "Cache-Control": "private, no-store",
    },
  });
}
