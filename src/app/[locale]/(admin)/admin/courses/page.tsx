import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/brand/empty-state";
import { CourseReviewActions } from "@/features/academy/studio-forms";
import { requirePlatformRole } from "@/server/auth/guards";
import { getOutline, listCoursesInReview } from "@/server/queries/academy";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/admin/courses">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "academy.admin" });
  return { title: t("title") };
}

export default async function AdminCoursesPage({
  params,
}: PageProps<"/[locale]/admin/courses">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePlatformRole(["admin", "moderator"]);
  const [t, queue] = await Promise.all([
    getTranslations("academy.admin"),
    listCoursesInReview(),
  ]);
  const outlines = await Promise.all(queue.map((c) => getOutline(c.id)));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-muted-foreground">
          {t("subtitle", { count: queue.length })}
        </p>
      </div>
      {queue.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <ul className="space-y-4">
          {queue.map((c, i) => {
            const lessons = outlines[i].flatMap((m) => m.lessons);
            return (
              <li key={c.id} className="rounded-xl border bg-card p-4">
                <h2 className="text-lg font-semibold">{c.title}</h2>
                <p className="text-sm text-muted-foreground">
                  {c.instructor_name} · {c.language.toUpperCase()} ·{" "}
                  {t(`levels.${c.level}`)} ·{" "}
                  {c.price_minor > 0 ? t("paid") : t("free")}
                </p>
                <p className="mt-2 text-sm whitespace-pre-line">
                  {c.description.slice(0, 600)}
                </p>
                <p className="mt-2 text-sm">
                  {t("outline", {
                    modules: outlines[i].length,
                    lessons: lessons.length,
                  })}
                </p>
                <ul className="mt-1 list-disc ps-5 text-sm text-muted-foreground">
                  {lessons.slice(0, 8).map((l) => (
                    <li key={l.id}>{l.title}</li>
                  ))}
                </ul>
                <CourseReviewActions courseId={c.id} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
