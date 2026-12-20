import { notFound } from "next/navigation";
import {
  getFormatter,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { GradeForm } from "@/features/academy/studio-forms";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import {
  getCourseAnalytics,
  getCourseForStudio,
  listSubmissions,
} from "@/server/queries/academy";

export default async function LearnersPage({
  params,
}: PageProps<"/[locale]/studio/[id]/learners">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser(`/studio/${id}/learners`);
  const data = await getCourseForStudio(id);
  if (!data) notFound();
  const [t, format, stats, subs] = await Promise.all([
    getTranslations("academy.studio"),
    getFormatter(),
    getCourseAnalytics(id),
    listSubmissions(id),
  ]);
  const lessons = [...(stats?.lessons ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  const base = Math.max(1, stats?.enrollments ?? 0);
  return (
    <div className="mx-auto max-w-4xl space-y-8 p-4 md:p-8">
      <header>
        <Link
          href={`/studio/${id}`}
          className="text-sm text-muted-foreground hover:underline"
        >
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold">
          {t("analyticsTitle", { title: data.course.title })}
        </h1>
      </header>
      <dl className="grid grid-cols-3 gap-3">
        {[
          [t("enrollments"), stats?.enrollments ?? 0],
          [t("completions"), stats?.completions ?? 0],
          [
            t("avgProgress"),
            `${Math.round(Number(stats?.avg_progress ?? 0))}%`,
          ],
        ].map(([k, v]) => (
          <div key={String(k)} className="rounded-xl border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="text-2xl font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="dropoff" className="space-y-2">
        <h2 id="dropoff" className="text-lg font-semibold">
          {t("dropoff")}
        </h2>
        {lessons.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noLessons")}</p>
        ) : (
          <ol className="space-y-2">
            {lessons.map((x) => (
              <li key={x.lesson_id} className="text-sm">
                <div className="flex justify-between gap-2">
                  <span>{x.title}</span>
                  <span className="tabular-nums">
                    {x.completed}/{stats?.enrollments ?? 0}
                  </span>
                </div>
                <div
                  className="mt-1 h-2 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <div
                    className="h-full bg-brand"
                    style={{
                      width: `${Math.min(100, (x.completed / base) * 100)}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section aria-labelledby="subs" className="space-y-3">
        <h2 id="subs" className="text-lg font-semibold">
          {t("submissions")}
        </h2>
        {subs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noSubmissions")}</p>
        ) : (
          <ul className="space-y-3">
            {subs.map((s) => (
              <li key={s.id} className="rounded-xl border bg-card p-4">
                <p className="text-sm font-medium">
                  {s.learner} · {s.assignments.lessons.title}
                  <span className="ms-2 text-xs text-muted-foreground">
                    {format.dateTime(new Date(s.submitted_at), {
                      dateStyle: "medium",
                    })}
                  </span>
                </p>
                {s.body ? (
                  <p className="mt-2 text-sm whitespace-pre-line">{s.body}</p>
                ) : null}
                {s.fileUrl ? (
                  <a
                    href={s.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-sm underline"
                  >
                    {t("openFile")}
                  </a>
                ) : null}
                <GradeForm
                  submissionId={s.id}
                  max={s.assignments.max_points}
                  initialGrade={s.grade}
                  initialFeedback={s.feedback}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
