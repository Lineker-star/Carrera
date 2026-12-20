import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  Curriculum,
  type StudioAssignment,
  type StudioQuiz,
} from "@/features/academy/curriculum";
import {
  CourseDetailsForm,
  CourseSkillsForm,
  CourseStatusActions,
  type CourseDetails,
} from "@/features/academy/studio-forms";
import { Link } from "@/i18n/navigation";
import { requireOnboardedUser } from "@/server/auth/guards";
import {
  getAssignmentForStudio,
  getCourseForStudio,
  getQuizForStudio,
  listCategories,
} from "@/server/queries/academy";

export const metadata: Metadata = { robots: { index: false } };

export default async function StudioCoursePage({
  params,
}: PageProps<"/[locale]/studio/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requireOnboardedUser(`/studio/${id}`);
  const data = await getCourseForStudio(id);
  if (!data) notFound();
  const { course, modules, lessons } = data;
  const l = locale === "en" ? "en" : "fr";
  const [t, cats] = await Promise.all([
    getTranslations("academy.studio"),
    listCategories(),
  ]);

  const quizzes: StudioQuiz[] = [];
  const assignments: StudioAssignment[] = [];
  for (const les of lessons) {
    if (les.type === "quiz") {
      const q = await getQuizForStudio(les.id);
      if (q)
        quizzes.push({
          lessonId: les.id,
          quizId: q.quiz.id,
          pass_mark: q.quiz.pass_mark,
          max_attempts: q.quiz.max_attempts,
          questions: q.questions,
        });
    } else if (les.type === "assignment") {
      const a = await getAssignmentForStudio(les.id);
      if (a)
        assignments.push({
          lessonId: les.id,
          instructions: a.instructions,
          max_points: a.max_points,
          pass_percent: a.pass_percent,
        });
    }
  }
  const studioModules = modules.map((m) => ({
    id: m.id,
    title: m.title,
    lessons: lessons
      .filter((x) => x.module_id === m.id)
      .map((x) => {
        const c = (x.content ?? {}) as {
          body?: string;
          audio_url?: string | null;
        };
        return {
          id: x.id,
          module_id: x.module_id,
          type: x.type,
          title: x.title,
          body: c.body ?? "",
          media_url: x.media_url,
          audio_url: c.audio_url ?? null,
          media_path: x.media_path,
          duration_min: Math.round(x.duration_sec / 60),
          size_mb: Number(x.size_mb),
          is_preview: x.is_preview,
        };
      }),
  }));
  const locked = course.status === "in_review" || course.status === "published";
  const details: CourseDetails = {
    id: course.id,
    title: course.title,
    subtitle: course.subtitle,
    description: course.description,
    language: course.language === "en" ? "en" : "fr",
    level: course.level as CourseDetails["level"],
    category_id: course.category_id,
    price_minor: Number(course.price_minor),
    est_minutes: course.est_minutes,
    est_data_mb: course.est_data_mb,
    certificate_enabled: course.certificate_enabled,
  };
  const skills = (course.course_skills ?? [])
    .filter((s) => s.skills)
    .map((s) => ({
      id: s.skills!.id,
      slug: s.skills!.slug,
      name: s.skills!.name as unknown as { en: string; fr: string },
    }));

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-4 md:p-8">
      <header className="space-y-2">
        <Link
          href="/studio"
          className="text-sm text-muted-foreground hover:underline"
        >
          {t("back")}
        </Link>
        <h1 className="text-2xl font-bold">{course.title}</h1>
        <p className="text-sm">
          <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
            {t(`status.${course.status}`)}
          </span>
          {course.review_notes ? (
            <span className="ms-2 text-muted-foreground">
              {t("notes", { notes: course.review_notes })}
            </span>
          ) : null}
        </p>
        {locked ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("locked")}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <CourseStatusActions courseId={course.id} status={course.status} />
          <Link
            href={`/studio/${course.id}/learners`}
            className="text-sm underline"
          >
            {t("analytics")}
          </Link>
          {course.status === "published" ? (
            <Link
              href={`/courses/${course.slug}`}
              className="text-sm underline"
            >
              {t("viewPublic")}
            </Link>
          ) : null}
        </div>
      </header>
      <section aria-labelledby="s-details" className="space-y-3">
        <h2 id="s-details" className="text-lg font-semibold">
          {t("details")}
        </h2>
        <CourseDetailsForm
          course={details}
          categories={cats.map((c) => ({
            id: c.id,
            name: (c.name as unknown as Record<string, string>)[l],
          }))}
          locked={locked}
        />
      </section>
      <section aria-labelledby="s-skills" className="space-y-3">
        <h2 id="s-skills" className="text-lg font-semibold">
          {t("skills")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("skillsHint")}</p>
        <CourseSkillsForm
          courseId={course.id}
          initial={skills}
          locked={locked}
        />
      </section>
      <section aria-labelledby="s-curr" className="space-y-3">
        <h2 id="s-curr" className="text-lg font-semibold">
          {t("curriculum")}
        </h2>
        <Curriculum
          courseId={course.id}
          modules={studioModules}
          quizzes={quizzes}
          assignments={assignments}
          locked={locked}
        />
      </section>
    </div>
  );
}
