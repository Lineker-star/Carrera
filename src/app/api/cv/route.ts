import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/server/auth/guards";
import { CvDocument, type CvData } from "@/server/pdf/cv-document";
import { getPassport } from "@/server/queries/passport";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const lang = req.nextUrl.searchParams.get("lang") === "en" ? "en" : "fr";
  const p = await getPassport(user.id);
  const name = p.profile.full_name?.trim() || p.profile.handle || "CV";
  const place = [p.profile.city, p.profile.region].filter(Boolean).join(", ");
  const data: CvData = {
    locale: lang,
    name,
    headline: p.profile.headline,
    contact: [
      user.email,
      user.phone ? `+${user.phone.replace(/^\+/, "")}` : null,
      place || null,
    ].filter((x): x is string => Boolean(x)),
    bio: p.profile.bio,
    skills: p.skills.map((s) => ({ name: s.name[lang], level: s.level })),
    experience: p.experiences.map((e) => ({
      title: e.title,
      company: e.company,
      location: e.location,
      start: e.start_date.slice(0, 7),
      end: e.end_date ? e.end_date.slice(0, 7) : null,
      description: e.description,
    })),
    education: p.educations.map((e) => ({
      degree: e.degree,
      field: e.field,
      institution: e.institution,
      start: e.start_year,
      end: e.end_year,
    })),
    credentials: p.credentials
      .filter((c) => c.status === "active")
      .map((c) => ({
        title: c.title[lang],
        issuer: c.issuer_name,
        year: new Date(c.issued_at).getUTCFullYear(),
        code: c.verification_code,
      })),
  };
  const buf = await renderToBuffer(
    createElement(CvDocument, { data }) as never,
  );
  const file = `${name.replace(/[^a-zA-Z0-9]+/g, "_")}_CV_${lang}.pdf`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${file}"`,
      "cache-control": "private, no-store",
    },
  });
}
