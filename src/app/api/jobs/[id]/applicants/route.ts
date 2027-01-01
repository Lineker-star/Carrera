import { getTranslations } from "next-intl/server";
import { z } from "zod";
import {
  applicantsCsv,
  csvDate,
  csvFileName,
} from "@/features/jobs/applicants-csv";
import type { APPLICATION_STATUSES } from "@/features/jobs/schemas";
import { publicSiteUrl } from "@/lib/site";
import { getCurrentUser } from "@/server/auth/guards";
import { exportJobApplicants, getJobForEdit } from "@/server/queries/jobs";

export const dynamic = "force-dynamic";

/** A job's applicants as CSV, for its recruiters only. The database checks the role and logs the export. */
export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success)
    return new Response("Not found", { status: 404 });
  if (!(await getCurrentUser()))
    return new Response("Unauthorized", { status: 401 });
  const rows = await exportJobApplicants(id);
  const data = rows ? await getJobForEdit(id) : null;
  if (!rows || !data) return new Response("Not found", { status: 404 });
  const locale =
    new URL(req.url).searchParams.get("locale") === "en" ? "en" : "fr";
  const [t, ts] = await Promise.all([
    getTranslations({ locale, namespace: "jobs.ats.csv" }),
    getTranslations({ locale, namespace: "jobs.pipeline" }),
  ]);
  const csv = applicantsCsv(rows, {
    locale,
    labels: {
      name: t("name"),
      status: t("status"),
      applied: t("applied"),
      city: t("city"),
      headline: t("headline"),
      phone: t("phone"),
      match: t("match"),
      rating: t("rating"),
      interview: t("interview"),
      cv: t("cv"),
      yes: t("yes"),
      no: t("no"),
      profile: t("profile"),
      cover: t("cover"),
    },
    status: (s) => ts(s as (typeof APPLICATION_STATUSES)[number]),
    profileUrl: (h) => `${publicSiteUrl()}/${locale}/u/${h}`,
  });
  const name = csvFileName(
    data.job.title,
    t("file"),
    csvDate(new Date().toISOString())!,
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
