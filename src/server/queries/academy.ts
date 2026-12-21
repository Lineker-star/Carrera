import "server-only";
import { cache } from "react";
import { createAdminClient } from "../admin/client";
import { createClient } from "../supabase/server";

export type Localized = { en: string; fr: string };
export type CourseCard = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  language: string;
  level: string;
  price_minor: number;
  currency: string;
  est_minutes: number;
  est_data_mb: number;
  rating_avg: number;
  rating_count: number;
  enrollment_count: number;
  instructor_name: string | null;
};

export type CourseFilters = {
  q?: string;
  language?: string;
  level?: string;
  category?: string;
  price?: string;
  sort?: string;
  page?: number;
};
export const PAGE_SIZE = 12;

export async function searchCourses(f: CourseFilters) {
  const supabase = await createClient();
  const page = Math.max(f.page ?? 1, 1);
  const { data, error } = await supabase.rpc("search_courses", {
    p_query: f.q || undefined,
    p_language: f.language || undefined,
    p_level: f.level || undefined,
    p_category: f.category || undefined,
    p_price: f.price || undefined,
    p_sort: f.sort || "popular",
    p_limit: PAGE_SIZE + 1,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as CourseCard[];
  return {
    courses: rows.slice(0, PAGE_SIZE),
    hasMore: rows.length > PAGE_SIZE,
    page,
  };
}

export const listCategories = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("skill_categories")
    .select("id, slug, name")
    .order("slug");
  return (data ?? []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name as Localized,
  }));
});

export const getCourseBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select(
      "*, course_skills(level_gained, skills(id, slug, name)), skill_categories(slug, name)",
    )
    .eq("slug", slug)
    .maybeSingle();
  return data;
});

export type OutlineModule = {
  id: string;
  title: string;
  lessons: {
    id: string;
    title: string;
    type: string;
    duration_sec: number;
    size_mb: number;
    is_preview: boolean;
  }[];
};

export async function getOutline(courseId: string): Promise<OutlineModule[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("course_outline", { p_course: courseId });
  const mods: OutlineModule[] = [];
  for (const r of data ?? []) {
    let m = mods.find((x) => x.id === r.module_id);
    if (!m) {
      m = { id: r.module_id, title: r.module_title, lessons: [] };
      mods.push(m);
    }
    if (r.lesson_id)
      m.lessons.push({
        id: r.lesson_id,
        title: r.lesson_title,
        type: r.type,
        duration_sec: r.duration_sec,
        size_mb: Number(r.size_mb),
        is_preview: r.is_preview,
      });
  }
  return mods;
}

export async function getReviews(courseId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("course_reviews")
    .select("rating, comment, created_at, user_id")
    .eq("course_id", courseId)
    .order("created_at", { ascending: false })
    .limit(20);
  return data ?? [];
}

export async function getMyEnrollment(courseId: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollments")
    .select("id, progress_pct, last_lesson_id, completed_at, created_at")
    .eq("course_id", courseId)
    .eq("user_id", userId)
    .maybeSingle();
  return data;
}

export async function listMyEnrollments(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("enrollments")
    .select(
      "id, progress_pct, completed_at, last_lesson_id, courses(id, slug, title, language, est_minutes)",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  return (data ?? []).filter((e) => e.courses);
}

export async function getProgress(enrollmentId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lesson_progress")
    .select("lesson_id, completed_at, position_sec")
    .eq("enrollment_id", enrollmentId);
  return new Map((data ?? []).map((p) => [p.lesson_id, p]));
}

export async function getLesson(lessonId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lessons")
    .select("*")
    .eq("id", lessonId)
    .maybeSingle();
  return data;
}

/** Signed URL for private lesson media — only called after RLS allowed the caller to read the lesson row. */
export async function signedMediaUrl(path: string | null, seconds = 3600) {
  if (!path || path.includes("..")) return null;
  const { data } = await createAdminClient()
    .storage.from("course-media")
    .createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}

export async function getQuizForLearner(lessonId: string, userId: string) {
  const supabase = await createClient();
  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id, pass_mark, max_attempts, shuffle")
    .eq("lesson_id", lessonId)
    .maybeSingle();
  if (!quiz) return null;
  const [{ data: questions }, { data: attempts }] = await Promise.all([
    supabase
      .from("quiz_questions")
      .select("id, kind, prompt, options, points, position")
      .eq("quiz_id", quiz.id)
      .order("position"),
    supabase
      .from("quiz_attempts")
      .select("score, passed, submitted_at")
      .eq("quiz_id", quiz.id)
      .eq("user_id", userId)
      .order("submitted_at"),
  ]);
  return {
    quiz,
    questions: (questions ?? []).map((q) => ({
      ...q,
      options: (q.options ?? []) as { id: string; text: string }[],
    })),
    attempts: attempts ?? [],
  };
}

export async function getAssignmentForLearner(
  lessonId: string,
  userId: string,
) {
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("assignments")
    .select("*")
    .eq("lesson_id", lessonId)
    .maybeSingle();
  if (!a) return null;
  const { data: s } = await supabase
    .from("submissions")
    .select("id, body, file_path, status, grade, feedback, submitted_at")
    .eq("assignment_id", a.id)
    .eq("user_id", userId)
    .maybeSingle();
  return { assignment: a, submission: s };
}

// ---------------------------------------------------------------- studio
export async function listMyCourses(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select(
      "id, slug, title, status, enrollment_count, rating_avg, rating_count, price_minor, owner_org_id, updated_at",
    )
    .or(`instructor_id.eq.${userId}`)
    .order("updated_at", { ascending: false });
  return data ?? [];
}

export async function getCourseForStudio(courseId: string) {
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("*, course_skills(skill_id, level_gained, skills(id, slug, name))")
    .eq("id", courseId)
    .maybeSingle();
  if (!course) return null;
  const [{ data: modules }, { data: lessons }] = await Promise.all([
    supabase
      .from("course_modules")
      .select("id, title, position")
      .eq("course_id", courseId)
      .order("position"),
    supabase
      .from("lessons")
      .select("*")
      .eq("course_id", courseId)
      .order("position"),
  ]);
  return { course, modules: modules ?? [], lessons: lessons ?? [] };
}

export async function getQuizForStudio(lessonId: string) {
  const supabase = await createClient();
  const { data: quiz } = await supabase
    .from("quizzes")
    .select("*")
    .eq("lesson_id", lessonId)
    .maybeSingle();
  if (!quiz) return null;
  const { data: qs } = await supabase
    .from("quiz_questions")
    .select("*")
    .eq("quiz_id", quiz.id)
    .order("position");
  const ids = (qs ?? []).map((q) => q.id);
  const { data: keys } = ids.length
    ? await supabase
        .from("quiz_answer_keys")
        .select("question_id, answer")
        .in("question_id", ids)
    : { data: [] };
  const keyMap = new Map((keys ?? []).map((k) => [k.question_id, k.answer]));
  return {
    quiz,
    questions: (qs ?? []).map((q) => ({
      id: q.id,
      kind: q.kind as "single" | "multi" | "true_false" | "short",
      prompt: q.prompt,
      options: (q.options ?? []) as { id: string; text: string }[],
      explanation: q.explanation,
      points: q.points,
      answer: keyMap.get(q.id) as string | string[] | boolean,
    })),
  };
}

export async function getAssignmentForStudio(lessonId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("assignments")
    .select("*")
    .eq("lesson_id", lessonId)
    .maybeSingle();
  return data;
}

export async function listSubmissions(courseId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("submissions")
    .select(
      "id, body, file_path, status, grade, feedback, submitted_at, user_id, assignments!inner(id, max_points, lesson_id, lessons!inner(title, course_id))",
    )
    .eq("assignments.lessons.course_id", courseId)
    .order("submitted_at", { ascending: false });
  const rows = data ?? [];
  const ids = [...new Set(rows.map((r) => r.user_id))];
  const names = new Map<string, string>();
  if (ids.length) {
    const { data: profiles } = await createAdminClient()
      .from("profiles")
      .select("id, full_name, handle")
      .in("id", ids);
    for (const p of profiles ?? [])
      names.set(p.id, p.full_name ?? p.handle ?? "—");
  }
  const admin = createAdminClient();
  return Promise.all(
    rows.map(async (r) => ({
      ...r,
      learner: names.get(r.user_id) ?? "—",
      fileUrl:
        r.file_path && !r.file_path.includes("..")
          ? ((
              await admin.storage
                .from("submissions")
                .createSignedUrl(r.file_path, 600)
            ).data?.signedUrl ?? null)
          : null,
    })),
  );
}

export async function getCourseAnalytics(courseId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("course_analytics", {
    p_course: courseId,
  });
  return data as unknown as {
    enrollments: number;
    completions: number;
    avg_progress: number;
    lessons: {
      lesson_id: string;
      title: string;
      position: number;
      completed: number;
    }[];
  } | null;
}

export async function listCoursesInReview() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select(
      "id, slug, title, description, instructor_name, price_minor, language, level, created_at, owner_org_id",
    )
    .eq("status", "in_review")
    .order("updated_at");
  return data ?? [];
}

export async function listCohorts(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cohorts")
    .select("id, name, starts_on, ends_on, seat_limit, courses(title, slug)")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function getCohort(cohortId: string) {
  const supabase = await createClient();
  const { data: cohort } = await supabase
    .from("cohorts")
    .select(
      "id, org_id, name, starts_on, ends_on, seat_limit, courses(title, slug)",
    )
    .eq("id", cohortId)
    .maybeSingle();
  if (!cohort) return null;
  const [{ data: progress }, { data: invites }] = await Promise.all([
    supabase.rpc("cohort_progress", { p_cohort: cohortId }),
    supabase
      .from("cohort_invites")
      .select("id, email, phone, token, accepted_at")
      .eq("cohort_id", cohortId)
      .order("created_at", { ascending: false }),
  ]);
  return { cohort, progress: progress ?? [], invites: invites ?? [] };
}

export async function listPublishedCourses() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("id, title, slug")
    .eq("status", "published")
    .order("title")
    .limit(200);
  return data ?? [];
}
