"use client";

import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import {
  answerInterview,
  deleteInterview,
  finishInterview,
  startInterview,
} from "@/server/actions/ai";
import type { AnswerFeedback, InterviewSummary } from "@/server/ai/schemas";

const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function StartInterviewForm({
  disabled,
  jobs,
}: {
  disabled: boolean;
  jobs: { id: string; title: string }[];
}) {
  const t = useTranslations("assistant.coach");
  const err = useErr();
  const router = useRouter();
  const locale = useLocale() === "en" ? "en" : "fr";
  const [pending, start] = useTransition();
  const [role, setRole] = useState("");
  const [jobId, setJobId] = useState("");
  const [count, setCount] = useState("6");
  const [language, setLanguage] = useState<"en" | "fr">(locale);
  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await startInterview({
            role: jobId ? undefined : role,
            jobId: jobId || undefined,
            language,
            count: Number(count),
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          router.push(`/assistant/coach/${res.data.id}`);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="co-role">{t("role")}</Label>
          <Input
            id="co-role"
            className="min-h-11"
            value={role}
            maxLength={140}
            disabled={Boolean(jobId)}
            onChange={(e) => setRole(e.target.value)}
            placeholder={t("rolePlaceholder")}
          />
        </div>
        {jobs.length ? (
          <div className="space-y-1">
            <Label htmlFor="co-job">{t("orJob")}</Label>
            <select
              id="co-job"
              className={selectCls}
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
            >
              <option value="">—</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="space-y-1">
          <Label htmlFor="co-lang">{t("language")}</Label>
          <select
            id="co-lang"
            className={selectCls}
            value={language}
            onChange={(e) => setLanguage(e.target.value as "en" | "fr")}
          >
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="co-count">{t("count")}</Label>
          <select
            id="co-count"
            className={selectCls}
            value={count}
            onChange={(e) => setCount(e.target.value)}
          >
            {[5, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Button
        type="submit"
        className="min-h-11"
        disabled={disabled || pending || (!jobId && role.trim().length < 2)}
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : null}
        {t("start")}
      </Button>
    </form>
  );
}

type Answer = { index: number; answer: string; feedback: AnswerFeedback };

function FeedbackCard({ f }: { f: AnswerFeedback }) {
  const t = useTranslations("assistant.coach");
  return (
    <div
      className="space-y-2 rounded-lg bg-muted p-3 text-sm"
      role="region"
      aria-label={t("feedback")}
    >
      <p className="font-medium">
        {t("scores", {
          structure: f.scores.structure,
          clarity: f.scores.clarity,
          content: f.scores.content,
        })}
      </p>
      <div>
        <p className="font-medium">{t("strengths")}</p>
        <ul className="list-disc ps-5">
          {f.strengths.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="font-medium">{t("improvements")}</p>
        <ul className="list-disc ps-5">
          {f.improvements.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </div>
      <p className="text-muted-foreground">
        <span className="font-medium text-foreground">{t("example")}:</span>{" "}
        {f.example}
      </p>
    </div>
  );
}

export function SummaryCard({ s }: { s: InterviewSummary }) {
  const t = useTranslations("assistant.coach");
  return (
    <section
      className="space-y-3 rounded-xl border bg-card p-4"
      aria-label={t("summary")}
    >
      <h2 className="text-lg font-semibold">{t("summary")}</h2>
      <p className="text-3xl font-bold">
        {s.overall}
        <span className="text-base font-normal text-muted-foreground">
          /100
        </span>
      </p>
      <div>
        <p className="font-medium">{t("strengths")}</p>
        <ul className="list-disc ps-5 text-sm">
          {s.strengths.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="font-medium">{t("improvements")}</p>
        <ul className="list-disc ps-5 text-sm">
          {s.improvements.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </div>
      <div>
        <p className="font-medium">{t("nextSteps")}</p>
        <ul className="list-disc ps-5 text-sm">
          {s.nextSteps.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function InterviewSession({
  id,
  questions,
  answers,
  done,
  disabled,
}: {
  id: string;
  questions: { text: string; kind: "behavioural" | "technical" }[];
  answers: Answer[];
  done: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("assistant.coach");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const byIndex = new Map(answers.map((a) => [a.index, a]));
  const next = questions.findIndex((_, i) => !byIndex.has(i));
  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {questions.map((q, i) => {
          const a = byIndex.get(i);
          const active = i === next && !done;
          return (
            <li key={i} className="space-y-2 rounded-xl border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground uppercase">
                {t(`kind.${q.kind}`)} ·{" "}
                {t("questionN", { n: i + 1, total: questions.length })}
              </p>
              <p className="font-medium">{q.text}</p>
              {a ? (
                <>
                  <p className="rounded-lg border p-3 text-sm whitespace-pre-line">
                    {a.answer}
                  </p>
                  <FeedbackCard f={a.feedback} />
                </>
              ) : active ? (
                <form
                  className="space-y-2"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    start(async () => {
                      const res = await answerInterview({
                        id,
                        index: i,
                        answer: drafts[i] ?? "",
                      });
                      if (!res.ok) return void toast.error(err(res.error.code));
                      router.refresh();
                    });
                  }}
                >
                  <Label htmlFor={`ans-${i}`}>{t("yourAnswer")}</Label>
                  <Textarea
                    id={`ans-${i}`}
                    rows={5}
                    maxLength={3000}
                    value={drafts[i] ?? ""}
                    onChange={(e) =>
                      setDrafts({ ...drafts, [i]: e.target.value })
                    }
                  />
                  <Button
                    type="submit"
                    className="min-h-11"
                    disabled={
                      disabled ||
                      pending ||
                      (drafts[i] ?? "").trim().length < 10
                    }
                  >
                    {pending ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : null}
                    {t("submitAnswer")}
                  </Button>
                </form>
              ) : null}
            </li>
          );
        })}
      </ol>
      {!done ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={disabled || pending || answers.length === 0}
          onClick={() =>
            start(async () => {
              const res = await finishInterview(id);
              if (!res.ok) return void toast.error(err(res.error.code));
              router.refresh();
            })
          }
        >
          {t("finish")}
        </Button>
      ) : null}
    </div>
  );
}

export function DeleteInterviewButton({ id }: { id: string }) {
  const t = useTranslations("assistant.coach");
  const err = useErr();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      className="min-h-11"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(t("deleteConfirm"))) return;
        start(async () => {
          const res = await deleteInterview(id);
          if (!res.ok) return void toast.error(err(res.error.code));
          router.push("/assistant/coach");
        });
      }}
    >
      {t("delete")}
    </Button>
  );
}
