import { CheckCircle2, Circle, Download } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import {
  AssignmentPlayer,
  CompleteButton,
  LiteModeToggle,
  MediaPlayer,
  QuizPlayer,
} from "@/features/academy/player";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { requireOnboardedUser } from "@/server/auth/guards";
import {
  getAssignmentForLearner,
  getCourseBySlug,
  getLesson,
  getMyEnrollment,
  getOutline,
  getProgress,
  getQuizForLearner,
  signedMediaUrl,
} from "@/server/queries/academy";
import { createClient } from "@/server/supabase/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/learn/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCourseBySlug(slug);
  return { title: c?.title ?? "Carreraa", robots: { index: false } };
}

export default async function PlayerPage({
  params,
  searchParams,
}: PageProps<"/[locale]/learn/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const { user } = await requireOnboardedUser(`/learn/${slug}`);
  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const enrollment = await getMyEnrollment(course.id, user.id);
  if (!enrollment) return redirect({ href: `/courses/${slug}`, locale });

  const [t, outline, progress, jar] = await Promise.all([
    getTranslations("academy.player"),
    getOutline(course.id),
    getProgress(enrollment.id),
    cookies(),
  ]);
  const lite = jar.get("carrera-lite")?.value === "1";
  const flat = outline.flatMap((m) => m.lessons);
  const wanted = typeof sp.lesson === "string" ? sp.lesson : null;
  const current =
    flat.find((l) => l.id === wanted) ??
    flat.find(
      (l) =>
        l.id === enrollment.last_lesson_id && !progress.get(l.id)?.completed_at,
    ) ??
    flat.find((l) => !progress.get(l.id)?.completed_at) ??
    flat[0];

  const lesson = current ? await getLesson(current.id) : null;
  const idx = current ? flat.findIndex((l) => l.id === current.id) : -1;
  const next = idx >= 0 ? flat[idx + 1] : undefined;
  const done = current
    ? Boolean(progress.get(current.id)?.completed_at)
    : false;

  let body: React.ReactNode = null;
  if (lesson) {
    const content = (lesson.content ?? {}) as {
      body?: string;
      audio_url?: string;
    };
    if (lesson.type === "video" || lesson.type === "audio") {
      const src = lesson.media_path
        ? await signedMediaUrl(lesson.media_path)
        : lesson.media_url;
      body = (
        <MediaPlayer
          lessonId={lesson.id}
          kind={lesson.type}
          src={src}
          audioSrc={content.audio_url ?? null}
          lite={lite}
          startSec={progress.get(lesson.id)?.position_sec ?? 0}
          sizeMb={Number(lesson.size_mb)}
          title={lesson.title}
        />
      );
    } else if (lesson.type === "text") {
      body = (
        <div className="prose-sm max-w-none leading-relaxed whitespace-pre-line">
          {content.body}
        </div>
      );
    } else if (lesson.type === "pdf") {
      const url = lesson.media_path
        ? await signedMediaUrl(lesson.media_path)
        : lesson.media_url;
      body = url ? (
        <a
          href={url}
          download
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants({ variant: "outline" }), "min-h-11")}
        >
          <Download aria-hidden="true" />
          {t("download")}
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">{t("noMedia")}</p>
      );
    } else if (lesson.type === "quiz") {
      const q = await getQuizForLearner(lesson.id, user.id);
      body = q ? (
        <QuizPlayer
          quizId={q.quiz.id}
          questions={q.questions.map((x) => ({
            id: x.id,
            kind: x.kind as "single",
            prompt: x.prompt,
            options: x.options,
          }))}
          attemptsUsed={q.attempts.length}
          maxAttempts={q.quiz.max_attempts}
          passMark={q.quiz.pass_mark}
          alreadyPassed={q.attempts.some((a) => a.passed)}
          shuffle={q.quiz.shuffle}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t("noMedia")}</p>
      );
    } else if (lesson.type === "assignment") {
      const a = await getAssignmentForLearner(lesson.id, user.id);
      body = a ? (
        <AssignmentPlayer
          assignmentId={a.assignment.id}
          instructions={a.assignment.instructions}
          maxPoints={a.assignment.max_points}
          submission={a.submission}
        />
      ) : null;
    }
  }

  let certCode: string | null = null;
  if (enrollment.completed_at) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("credentials")
      .select("verification_code")
      .eq("user_id", user.id)
      .eq("source_ref", course.id)
      .maybeSingle();
    certCode = data?.verification_code ?? null;
  }

  const selfCompletable =
    lesson && lesson.type !== "quiz" && lesson.type !== "assignment";
  return (
    <div className="mx-auto grid max-w-6xl gap-6 p-4 md:p-8 lg:grid-cols-[1fr_20rem]">
      <main className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={`/courses/${slug}`}
              className="text-sm text-muted-foreground hover:underline"
            >
              {course.title}
            </Link>
            <h1 className="text-2xl font-bold">
              {lesson?.title ?? t("noLessons")}
            </h1>
          </div>
          <LiteModeToggle lite={lite} />
        </div>
        {certCode ? (
          <div
            role="status"
            className="rounded-xl border border-brand bg-brand/10 p-4 text-sm"
          >
            <p className="font-semibold">{t("courseDone")}</p>
            <Link href={`/verify/${certCode}`} className="underline">
              {t("viewCertificate")}
            </Link>
          </div>
        ) : null}
        {body}
        {selfCompletable && lesson ? (
          <CompleteButton
            lessonId={lesson.id}
            done={done}
            nextHref={next ? `/learn/${slug}?lesson=${next.id}` : null}
          />
        ) : next && done ? (
          <Link
            href={`/learn/${slug}?lesson=${next.id}`}
            className={cn(buttonVariants(), "min-h-11")}
          >
            {t("next")}
          </Link>
        ) : null}
      </main>
      <aside aria-label={t("outline")} className="space-y-4">
        <div>
          <div
            role="progressbar"
            aria-label={t("progress")}
            aria-valuenow={Math.round(Number(enrollment.progress_pct))}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-brand"
              style={{ width: `${Number(enrollment.progress_pct)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("progressPct", {
              pct: Math.round(Number(enrollment.progress_pct)),
            })}
          </p>
        </div>
        {outline.map((m) => (
          <section key={m.id}>
            <h2 className="mb-1 text-sm font-semibold">{m.title}</h2>
            <ul className="space-y-1">
              {m.lessons.map((l) => {
                const d = Boolean(progress.get(l.id)?.completed_at);
                return (
                  <li key={l.id}>
                    <Link
                      href={`/learn/${slug}?lesson=${l.id}`}
                      aria-current={l.id === current?.id ? "true" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted",
                        l.id === current?.id && "bg-muted font-medium",
                      )}
                    >
                      {d ? (
                        <CheckCircle2
                          className="size-4 text-brand-text"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span className="sr-only">
                        {d ? t("lessonDone") : t("lessonTodo")}
                      </span>
                      {l.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </aside>
    </div>
  );
}
