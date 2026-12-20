"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SkillPicker } from "@/features/onboarding/wizard";
import {
  EDUCATION_LEVELS,
  EXPERIENCE_LEVELS,
  JOB_TYPES,
  SALARY_PERIODS,
  WORKPLACES,
  type ScreeningQuestion,
} from "@/features/jobs/schemas";
import { useRouter } from "@/i18n/navigation";
import {
  createJob,
  deleteJob,
  setJobSkills,
  setJobStatus,
  submitJob,
  updateJob,
} from "@/server/actions/jobs";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}
const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

type SkillLite = { id: string; slug: string; name: { en: string; fr: string } };
export type JobFormInitial = {
  id: string | null;
  title: string;
  description: string;
  responsibilities: string;
  requirements: string;
  type: string;
  workplace: string;
  region: string;
  city: string;
  salary_min_minor: string;
  salary_max_minor: string;
  salary_period: string;
  salary_visible: boolean;
  experience_level: string;
  education_level: string;
  openings: string;
  apply_method: "platform" | "external_url" | "email";
  apply_url: string;
  screening_questions: ScreeningQuestion[];
  expires_days: string;
  skills: { skill: SkillLite; required: boolean; minLevel: number }[];
};

export function JobForm({
  orgId,
  orgSlug,
  initial,
  locked,
}: {
  orgId: string;
  orgSlug: string;
  initial: JobFormInitial;
  locked: boolean;
}) {
  const t = useTranslations("jobs.form");
  const tj = useTranslations("jobs");
  const err = useErrMsg();
  const router = useRouter();
  const locale = (useLocale() === "en" ? "en" : "fr") as "en" | "fr";
  const [pending, start] = useTransition();
  const [v, setV] = useState(initial);
  const [skillErr, setSkillErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<SkillLite[]>(
    initial.skills.map((s) => s.skill),
  );
  const [meta, setMeta] = useState<
    Record<string, { required: boolean; minLevel: number }>
  >(
    Object.fromEntries(
      initial.skills.map((s) => [
        s.skill.id,
        { required: s.required, minLevel: s.minLevel },
      ]),
    ),
  );
  const set = <K extends keyof JobFormInitial>(k: K, val: JobFormInitial[K]) =>
    setV((s) => ({ ...s, [k]: val }));

  const save = () =>
    start(async () => {
      const payload = { ...v, expires_days: v.expires_days };
      const res = v.id
        ? await updateJob(v.id, payload)
        : await createJob(orgId, payload);
      if (!res.ok) return void toast.error(err(res.error.code));
      const jobId = v.id ?? (res as { data: { id: string } }).data.id;
      const sk = await setJobSkills(
        jobId,
        picked.map((s) => ({
          skillId: s.id,
          required: meta[s.id]?.required ?? true,
          minLevel: meta[s.id]?.minLevel ?? 1,
        })),
      );
      if (!sk.ok) return void toast.error(err(sk.error.code));
      toast.success(t("saved"));
      if (!v.id) router.push(`/org/${orgSlug}/jobs/${jobId}`);
      else router.refresh();
    });

  const addQuestion = () =>
    set("screening_questions", [
      ...v.screening_questions,
      {
        id: `q${v.screening_questions.length + 1}${Math.random().toString(36).slice(2, 5)}`,
        text: "",
        kind: "text",
        required: true,
      },
    ]);

  return (
    <form
      className="space-y-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        save();
      }}
    >
      <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="jf-title">{t("title")}</Label>
          <Input
            id="jf-title"
            className="min-h-11"
            value={v.title}
            onChange={(e) => set("title", e.target.value)}
            required
            minLength={3}
            maxLength={140}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="jf-desc">{t("description")}</Label>
          <Textarea
            id="jf-desc"
            rows={8}
            value={v.description}
            onChange={(e) => set("description", e.target.value)}
            maxLength={12000}
            aria-describedby="jf-fmt"
          />
          <p id="jf-fmt" className="text-xs text-muted-foreground">
            {t("formatHint")}
          </p>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="jf-resp">{t("responsibilities")}</Label>
          <Textarea
            id="jf-resp"
            rows={4}
            value={v.responsibilities}
            onChange={(e) => set("responsibilities", e.target.value)}
            maxLength={6000}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="jf-req">{t("requirements")}</Label>
          <Textarea
            id="jf-req"
            rows={4}
            value={v.requirements}
            onChange={(e) => set("requirements", e.target.value)}
            maxLength={6000}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-type">{t("type")}</Label>
          <select
            id="jf-type"
            className={selectCls}
            value={v.type}
            onChange={(e) => set("type", e.target.value)}
          >
            {JOB_TYPES.map((x) => (
              <option key={x} value={x}>
                {tj(`types.${x}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-wp">{t("workplace")}</Label>
          <select
            id="jf-wp"
            className={selectCls}
            value={v.workplace}
            onChange={(e) => set("workplace", e.target.value)}
          >
            {WORKPLACES.map((x) => (
              <option key={x} value={x}>
                {tj(`workplaces.${x}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-city">{t("city")}</Label>
          <Input
            id="jf-city"
            className="min-h-11"
            value={v.city}
            onChange={(e) => set("city", e.target.value)}
            maxLength={80}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-region">{t("region")}</Label>
          <Input
            id="jf-region"
            className="min-h-11"
            value={v.region}
            onChange={(e) => set("region", e.target.value)}
            maxLength={80}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-smin">{t("salaryMin")}</Label>
          <Input
            id="jf-smin"
            type="number"
            min={0}
            inputMode="numeric"
            className="min-h-11"
            value={v.salary_min_minor}
            onChange={(e) => set("salary_min_minor", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-smax">{t("salaryMax")}</Label>
          <Input
            id="jf-smax"
            type="number"
            min={0}
            inputMode="numeric"
            className="min-h-11"
            value={v.salary_max_minor}
            onChange={(e) => set("salary_max_minor", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-per">{t("salaryPeriod")}</Label>
          <select
            id="jf-per"
            className={selectCls}
            value={v.salary_period}
            onChange={(e) => set("salary_period", e.target.value)}
          >
            {SALARY_PERIODS.map((x) => (
              <option key={x} value={x}>
                {tj(`periods.${x}`)}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-11 items-center gap-3 self-end text-sm">
          <input
            type="checkbox"
            className="size-5"
            checked={v.salary_visible}
            onChange={(e) => set("salary_visible", e.target.checked)}
          />
          {t("salaryVisible")}
        </label>
        <div className="space-y-1">
          <Label htmlFor="jf-exp">{t("experience")}</Label>
          <select
            id="jf-exp"
            className={selectCls}
            value={v.experience_level}
            onChange={(e) => set("experience_level", e.target.value)}
          >
            <option value="">—</option>
            {EXPERIENCE_LEVELS.map((x) => (
              <option key={x} value={x}>
                {tj(`experience.${x}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-edu">{t("education")}</Label>
          <select
            id="jf-edu"
            className={selectCls}
            value={v.education_level}
            onChange={(e) => set("education_level", e.target.value)}
          >
            <option value="">—</option>
            {EDUCATION_LEVELS.map((x) => (
              <option key={x} value={x}>
                {tj(`education.${x}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-open">{t("openings")}</Label>
          <Input
            id="jf-open"
            type="number"
            min={1}
            className="min-h-11"
            value={v.openings}
            onChange={(e) => set("openings", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-days">{t("expiresDays")}</Label>
          <Input
            id="jf-days"
            type="number"
            min={1}
            max={90}
            className="min-h-11"
            value={v.expires_days}
            onChange={(e) => set("expires_days", e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="jf-method">{t("applyMethod")}</Label>
          <select
            id="jf-method"
            className={selectCls}
            value={v.apply_method}
            onChange={(e) =>
              set("apply_method", e.target.value as typeof v.apply_method)
            }
          >
            {(["platform", "external_url", "email"] as const).map((x) => (
              <option key={x} value={x}>
                {t(`methods.${x}`)}
              </option>
            ))}
          </select>
        </div>
        {v.apply_method !== "platform" ? (
          <div className="space-y-1">
            <Label htmlFor="jf-url">
              {v.apply_method === "email" ? t("applyEmail") : t("applyUrl")}
            </Label>
            <Input
              id="jf-url"
              className="min-h-11"
              value={v.apply_url}
              onChange={(e) => set("apply_url", e.target.value)}
              required
            />
          </div>
        ) : null}
        <p className="rounded-lg bg-muted p-3 text-sm sm:col-span-2">
          {t("noFeesPolicy")}
        </p>
      </fieldset>

      <fieldset disabled={locked} className="space-y-3">
        <legend className="text-lg font-semibold">{t("skills")}</legend>
        <SkillPicker
          skills={picked}
          setSkills={setPicked}
          onError={setSkillErr}
          showSelected={false}
        />
        {skillErr ? (
          <p role="alert" className="text-sm text-destructive">
            {err(skillErr)}
          </p>
        ) : null}
        <ul className="space-y-2">
          {picked.map((s) => {
            const m = meta[s.id] ?? { required: true, minLevel: 1 };
            return (
              <li
                key={s.id}
                className="flex flex-wrap items-center gap-3 rounded-lg border p-2"
              >
                <span className="min-w-32 flex-1 text-sm font-medium">
                  {s.name[locale]}
                </span>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={m.required}
                    onChange={(e) =>
                      setMeta({
                        ...meta,
                        [s.id]: { ...m, required: e.target.checked },
                      })
                    }
                  />
                  {t("required")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <span>{t("minLevel")}</span>
                  <select
                    aria-label={`${t("minLevel")} ${s.name[locale]}`}
                    className="h-11 rounded-md border border-input bg-background px-2"
                    value={m.minLevel}
                    onChange={(e) =>
                      setMeta({
                        ...meta,
                        [s.id]: { ...m, minLevel: Number(e.target.value) },
                      })
                    }
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={t("removeSkill", { name: s.name[locale] })}
                  onClick={() => setPicked(picked.filter((x) => x.id !== s.id))}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset disabled={locked} className="space-y-3">
        <legend className="text-lg font-semibold">{t("questions")}</legend>
        {v.screening_questions.map((q, i) => (
          <div
            key={q.id}
            className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_9rem_auto_auto]"
          >
            <div className="space-y-1">
              <Label htmlFor={`sq-${q.id}`}>
                {t("questionText", { n: i + 1 })}
              </Label>
              <Input
                id={`sq-${q.id}`}
                className="min-h-11"
                value={q.text}
                maxLength={300}
                onChange={(e) =>
                  set(
                    "screening_questions",
                    v.screening_questions.map((x) =>
                      x.id === q.id ? { ...x, text: e.target.value } : x,
                    ),
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`sk-${q.id}`}>{t("questionKind")}</Label>
              <select
                id={`sk-${q.id}`}
                className={selectCls}
                value={q.kind}
                onChange={(e) =>
                  set(
                    "screening_questions",
                    v.screening_questions.map((x) =>
                      x.id === q.id
                        ? { ...x, kind: e.target.value as "text" | "yesno" }
                        : x,
                    ),
                  )
                }
              >
                <option value="text">{t("kindText")}</option>
                <option value="yesno">{t("kindYesNo")}</option>
              </select>
            </div>
            <label className="flex min-h-11 items-center gap-2 self-end text-sm">
              <input
                type="checkbox"
                className="size-5"
                checked={q.required}
                onChange={(e) =>
                  set(
                    "screening_questions",
                    v.screening_questions.map((x) =>
                      x.id === q.id ? { ...x, required: e.target.checked } : x,
                    ),
                  )
                }
              />
              {t("required")}
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 self-end"
              aria-label={t("removeQuestion", { n: i + 1 })}
              onClick={() =>
                set(
                  "screening_questions",
                  v.screening_questions.filter((x) => x.id !== q.id),
                )
              }
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        ))}
        {v.screening_questions.length < 8 ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={addQuestion}
          >
            <Plus aria-hidden="true" />
            {t("addQuestion")}
          </Button>
        ) : null}
      </fieldset>

      {locked ? null : (
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {v.id ? t("save") : t("create")}
        </Button>
      )}
    </form>
  );
}

export function JobStatusActions({
  jobId,
  orgSlug,
  status,
}: {
  jobId: string;
  orgSlug: string;
  status: string;
}) {
  const t = useTranslations("jobs.form");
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
  return (
    <div className="flex flex-wrap gap-2">
      {status === "draft" || status === "rejected" ? (
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await submitJob(jobId);
              if (!res.ok) return void toast.error(err(res.error.code));
              toast.success(
                res.data.status === "published"
                  ? t("published")
                  : t("sentForReview"),
              );
              router.refresh();
            })
          }
        >
          {t("submit")}
        </Button>
      ) : null}
      {status === "published" ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(() => setJobStatus(jobId, "paused"), t("paused"))}
        >
          {t("pause")}
        </Button>
      ) : null}
      {status === "paused" ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() =>
            run(() => setJobStatus(jobId, "published"), t("resumed"))
          }
        >
          {t("resume")}
        </Button>
      ) : null}
      {["published", "paused", "pending_review"].includes(status) ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(() => setJobStatus(jobId, "closed"), t("closed"))}
        >
          {t("close")}
        </Button>
      ) : null}
      {status === "draft" || status === "rejected" ? (
        <Button
          type="button"
          variant="destructive"
          className="min-h-11"
          disabled={pending}
          onClick={() => {
            if (window.confirm(t("deleteConfirm")))
              run(
                () => deleteJob(jobId),
                t("deleted"),
                () => router.push(`/org/${orgSlug}/jobs`),
              );
          }}
        >
          {t("delete")}
        </Button>
      ) : null}
    </div>
  );
}
