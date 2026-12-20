"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SkillPicker } from "@/features/onboarding/wizard";
import { useRouter } from "@/i18n/navigation";
import {
  archiveCourse,
  createCourse,
  deleteCourse,
  gradeSubmission,
  reviewCourse,
  setCourseSkills,
  submitCourseForReview,
  updateCourse,
} from "@/server/actions/studio";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

export function CreateCourseForm({
  orgs,
}: {
  orgs: { id: string; name: string }[];
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<"fr" | "en">("fr");
  const [orgId, setOrgId] = useState("");
  return (
    <form
      className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await createCourse({
            title,
            language,
            orgId: orgId || null,
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          router.push(`/studio/${res.data.id}`);
        });
      }}
    >
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor="cc-title">{t("newTitle")}</Label>
        <Input
          id="cc-title"
          className="min-h-11"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          maxLength={140}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="cc-lang">{t("language")}</Label>
        <select
          id="cc-lang"
          className={selectCls}
          value={language}
          onChange={(e) => setLanguage(e.target.value as "fr" | "en")}
        >
          <option value="fr">Français</option>
          <option value="en">English</option>
        </select>
      </div>
      {orgs.length ? (
        <div className="space-y-1">
          <Label htmlFor="cc-org">{t("owner")}</Label>
          <select
            id="cc-org"
            className={selectCls}
            value={orgId}
            onChange={(e) => setOrgId(e.target.value)}
          >
            <option value="">{t("ownerMe")}</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="sm:col-span-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("create")}
        </Button>
      </div>
    </form>
  );
}

export type CourseDetails = {
  id: string;
  title: string;
  subtitle: string | null;
  description: string;
  language: "fr" | "en";
  level: "beginner" | "intermediate" | "advanced";
  category_id: string | null;
  price_minor: number;
  est_minutes: number;
  est_data_mb: number;
  certificate_enabled: boolean;
};

export function CourseDetailsForm({
  course,
  categories,
  locked,
}: {
  course: CourseDetails;
  categories: { id: string; name: string }[];
  locked: boolean;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [v, setV] = useState({
    title: course.title,
    subtitle: course.subtitle ?? "",
    description: course.description,
    language: course.language,
    level: course.level,
    category_id: course.category_id ?? "",
    price_minor: String(course.price_minor),
    est_minutes: String(course.est_minutes),
    est_data_mb: String(course.est_data_mb),
    certificate_enabled: course.certificate_enabled,
  });
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) =>
    setV((s) => ({ ...s, [k]: val }));
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await updateCourse(course.id, v);
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("saved"));
          router.refresh();
        });
      }}
    >
      <fieldset disabled={locked} className="contents">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="cd-title">{t("fieldTitle")}</Label>
          <Input
            id="cd-title"
            className="min-h-11"
            value={v.title}
            onChange={(e) => set("title", e.target.value)}
            required
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="cd-sub">{t("subtitle")}</Label>
          <Input
            id="cd-sub"
            className="min-h-11"
            value={v.subtitle}
            onChange={(e) => set("subtitle", e.target.value)}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="cd-desc">{t("description")}</Label>
          <Textarea
            id="cd-desc"
            rows={6}
            value={v.description}
            onChange={(e) => set("description", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cd-lang">{t("language")}</Label>
          <select
            id="cd-lang"
            className={selectCls}
            value={v.language}
            onChange={(e) => set("language", e.target.value as "fr" | "en")}
          >
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cd-level">{t("level")}</Label>
          <select
            id="cd-level"
            className={selectCls}
            value={v.level}
            onChange={(e) => set("level", e.target.value as typeof v.level)}
          >
            {(["beginner", "intermediate", "advanced"] as const).map((l) => (
              <option key={l} value={l}>
                {t(`levels.${l}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cd-cat">{t("category")}</Label>
          <select
            id="cd-cat"
            className={selectCls}
            value={v.category_id}
            onChange={(e) => set("category_id", e.target.value)}
          >
            <option value="">—</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cd-price">{t("price")}</Label>
          <Input
            id="cd-price"
            type="number"
            min={0}
            inputMode="numeric"
            className="min-h-11"
            value={v.price_minor}
            onChange={(e) => set("price_minor", e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t("priceHint")}</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cd-min">{t("minutes")}</Label>
          <Input
            id="cd-min"
            type="number"
            min={0}
            inputMode="numeric"
            className="min-h-11"
            value={v.est_minutes}
            onChange={(e) => set("est_minutes", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cd-mb">{t("dataMb")}</Label>
          <Input
            id="cd-mb"
            type="number"
            min={0}
            inputMode="numeric"
            className="min-h-11"
            value={v.est_data_mb}
            onChange={(e) => set("est_data_mb", e.target.value)}
          />
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="size-5"
            checked={v.certificate_enabled}
            onChange={(e) => set("certificate_enabled", e.target.checked)}
          />
          {t("certificate")}
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" className="min-h-11" disabled={pending}>
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            {t("save")}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

export function CourseSkillsForm({
  courseId,
  initial,
  locked,
}: {
  courseId: string;
  initial: { id: string; slug: string; name: { en: string; fr: string } }[];
  locked: boolean;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const router = useRouter();
  const [skills, setSkills] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      {locked ? null : (
        <SkillPicker skills={skills} setSkills={setSkills} onError={setError} />
      )}
      {locked ? (
        <ul className="flex flex-wrap gap-2">
          {skills.map((s) => (
            <li key={s.id} className="rounded-full bg-muted px-3 py-1 text-sm">
              {s.name.en}
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {err(error)}
        </p>
      ) : null}
      {locked ? null : (
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await setCourseSkills(
                courseId,
                skills.map((s) => ({ skillId: s.id, level: 3 })),
              );
              if (!res.ok) return void toast.error(err(res.error.code));
              toast.success(t("saved"));
              router.refresh();
            })
          }
        >
          {t("saveSkills")}
        </Button>
      )}
    </div>
  );
}

export function CourseStatusActions({
  courseId,
  status,
}: {
  courseId: string;
  status: string;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (
    fn: () => Promise<{ ok: boolean; error?: { code: string } }>,
    msg: string,
    after?: () => void,
  ) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(err(res.error?.code ?? "unknown"));
      toast.success(msg);
      if (after) after();
      else router.refresh();
    });
  const editable = status === "draft" || status === "rejected";
  return (
    <div className="flex flex-wrap gap-2">
      {editable ? (
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() => submitCourseForReview(courseId), t("submitted"))
          }
        >
          {t("submitForReview")}
        </Button>
      ) : null}
      {status === "published" || status === "in_review" ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(() => archiveCourse(courseId), t("archived"))}
        >
          {t("archive")}
        </Button>
      ) : null}
      {status !== "published" ? (
        <Button
          type="button"
          variant="destructive"
          className="min-h-11"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t("deleteConfirm")))
              run(
                () => deleteCourse({ id: courseId }),
                t("deleted"),
                () => router.push("/studio"),
              );
          }}
        >
          {t("delete")}
        </Button>
      ) : null}
    </div>
  );
}

export function GradeForm({
  submissionId,
  max,
  initialGrade,
  initialFeedback,
}: {
  submissionId: string;
  max: number;
  initialGrade: number | null;
  initialFeedback: string | null;
}) {
  const t = useTranslations("academy.studio");
  const err = useErrMsg();
  const router = useRouter();
  const [grade, setGrade] = useState(String(initialGrade ?? ""));
  const [feedback, setFeedback] = useState(initialFeedback ?? "");
  const [pending, start] = useTransition();
  return (
    <form
      className="mt-2 grid gap-2 sm:grid-cols-[8rem_1fr_auto]"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await gradeSubmission({ submissionId, grade, feedback });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("graded"));
          router.refresh();
        });
      }}
    >
      <div>
        <Label htmlFor={`g-${submissionId}`} className="text-xs">
          {t("grade", { max })}
        </Label>
        <Input
          id={`g-${submissionId}`}
          type="number"
          min={0}
          max={max}
          required
          className="min-h-11"
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor={`f-${submissionId}`} className="text-xs">
          {t("feedback")}
        </Label>
        <Input
          id={`f-${submissionId}`}
          className="min-h-11"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          maxLength={4000}
        />
      </div>
      <Button type="submit" className="min-h-11 self-end" disabled={pending}>
        {t("saveGrade")}
      </Button>
    </form>
  );
}

export function CourseReviewActions({ courseId }: { courseId: string }) {
  const t = useTranslations("academy.admin");
  const err = useErrMsg();
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  const go = (approve: boolean) =>
    start(async () => {
      const res = await reviewCourse({ courseId, approve, notes });
      if (!res.ok) return void toast.error(err(res.error.code));
      toast.success(approve ? t("approved") : t("rejected"));
      router.refresh();
    });
  return (
    <div className="mt-3 space-y-2">
      <Label htmlFor={`n-${courseId}`}>{t("notes")}</Label>
      <Textarea
        id={`n-${courseId}`}
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={1000}
      />
      <div className="flex gap-2">
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() => go(true)}
        >
          {t("approve")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => go(false)}
        >
          {t("reject")}
        </Button>
      </div>
    </div>
  );
}
