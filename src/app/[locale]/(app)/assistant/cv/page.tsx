import { FileText } from "lucide-react";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { CvUploadForm } from "@/features/assistant/cv-forms";
import { Link } from "@/i18n/navigation";
import { getAiStatus, listCvAnalyses } from "@/server/queries/ai";

export default async function CvPage({
  params,
}: PageProps<"/[locale]/assistant/cv">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, format, status, rows] = await Promise.all([
    getTranslations("assistant.cv"),
    getFormatter(),
    getAiStatus(),
    listCvAnalyses(),
  ]);
  const disabled = !status.configured || status.used >= status.limit;
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      <CvUploadForm disabled={disabled} />
      <section aria-labelledby="past" className="space-y-2">
        <h2 id="past" className="text-lg font-semibold">
          {t("history")}
        </h2>
        {rows.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/assistant/cv/${r.id}`}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"
                >
                  <span className="font-medium">{r.file_name}</span>
                  <span className="text-xs text-muted-foreground">
                    {t("overall", {
                      score: Math.round(
                        (r.scores.clarity +
                          r.scores.impact +
                          r.scores.ats +
                          r.scores.skills) /
                          4,
                      ),
                    })}{" "}
                    ·{" "}
                    {format.dateTime(new Date(r.created_at), {
                      dateStyle: "medium",
                    })}
                    {r.applied_at ? ` · ${t("appliedBadge")}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
