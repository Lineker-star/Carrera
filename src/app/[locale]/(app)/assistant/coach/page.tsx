import { MessagesSquare } from "lucide-react";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { StartInterviewForm } from "@/features/assistant/coach-forms";
import { Link } from "@/i18n/navigation";
import { getAiStatus, listInterviews } from "@/server/queries/ai";
import { listMySavedJobs } from "@/server/queries/jobs";

export default async function CoachPage({
  params,
}: PageProps<"/[locale]/assistant/coach">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, format, status, rows, saved] = await Promise.all([
    getTranslations("assistant.coach"),
    getFormatter(),
    getAiStatus(),
    listInterviews(),
    listMySavedJobs(),
  ]);
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      <StartInterviewForm
        disabled={!status.configured || status.used >= status.limit}
        jobs={saved
          .filter((j) => j.status === "published")
          .slice(0, 20)
          .map((j) => ({ id: j.id, title: j.title }))}
      />
      <section aria-labelledby="sess" className="space-y-2">
        <h2 id="sess" className="text-lg font-semibold">
          {t("history")}
        </h2>
        {rows.length === 0 ? (
          <EmptyState
            icon={MessagesSquare}
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/assistant/coach/${r.id}`}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"
                >
                  <span className="font-medium">{r.target_role}</span>
                  <span className="text-xs text-muted-foreground">
                    {r.status === "done" && r.summary
                      ? `${r.summary.overall}/100 · `
                      : `${t("inProgress")} · `}
                    {format.dateTime(new Date(r.created_at), {
                      dateStyle: "medium",
                    })}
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
