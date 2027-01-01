"use client";

import { CheckCircle2, Loader2, Wifi, WifiOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { uploadFile } from "@/lib/upload-client";
import {
  completeLesson,
  saveLessonPosition,
  submitAssignment,
  submitQuiz,
  type QuizResult,
} from "@/server/actions/academy";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

// ----------------------------------------------------------------- lite mode
export function LiteModeToggle({ lite }: { lite: boolean }) {
  const t = useTranslations("academy.player");
  const router = useRouter();
  const slow = useSyncExternalStore(
    () => () => {},
    () => {
      const conn = (
        navigator as Navigator & {
          connection?: { saveData?: boolean; effectiveType?: string };
        }
      ).connection;
      return Boolean(
        conn?.saveData ||
        conn?.effectiveType === "2g" ||
        conn?.effectiveType === "slow-2g",
      );
    },
    () => false,
  );
  const suggest = !lite && slow;
  const set = (on: boolean) => {
    document.cookie = `carrera-lite=${on ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant={lite ? "default" : "outline"}
        size="sm"
        className="min-h-11"
        aria-pressed={lite}
        onClick={() => set(!lite)}
      >
        {lite ? <WifiOff aria-hidden="true" /> : <Wifi aria-hidden="true" />}
        {t("lite")}
      </Button>
      {suggest ? (
        <span role="status" className="text-xs text-muted-foreground">
          {t("liteSuggest")}{" "}
          <button type="button" className="underline" onClick={() => set(true)}>
            {t("liteEnable")}
          </button>
        </span>
      ) : null}
    </div>
  );
}

// -------------------------------------------------------------------- media
function embedFor(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.endsWith("youtube.com") && u.searchParams.get("v"))
      return `https://www.youtube-nocookie.com/embed/${u.searchParams.get("v")}`;
    if (u.hostname === "youtu.be")
      return `https://www.youtube-nocookie.com/embed${u.pathname}`;
    if (u.hostname.endsWith("vimeo.com"))
      return `https://player.vimeo.com/video${u.pathname}`;
  } catch {
    /* not a URL */
  }
  return null;
}

export function MediaPlayer({
  lessonId,
  kind,
  src,
  audioSrc,
  lite,
  startSec,
  sizeMb,
  title,
}: {
  lessonId: string;
  kind: "video" | "audio";
  src: string | null;
  audioSrc: string | null;
  lite: boolean;
  startSec: number;
  sizeMb: number;
  title: string;
}) {
  const t = useTranslations("academy.player");
  const ref = useRef<HTMLMediaElement | null>(null);
  const last = useRef(0);
  const [loaded, setLoaded] = useState(!lite);
  const [rate, setRate] = useState(1);
  const useAudio = kind === "audio" || (lite && audioSrc);
  const url = useAudio ? (kind === "audio" ? src : audioSrc) : src;

  if (!url)
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        {t("noMedia")}
      </p>
    );

  const embed = !useAudio ? embedFor(url) : null;
  if (embed) {
    if (!loaded)
      return (
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setLoaded(true)}
        >
          {t("loadVideo")}
        </Button>
      );
    return (
      <iframe
        title={title}
        src={embed}
        className="aspect-video w-full rounded-xl border"
        allow="encrypted-media; picture-in-picture"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        loading="lazy"
      />
    );
  }

  if (!useAudio && !loaded) {
    return (
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => setLoaded(true)}
      >
        {sizeMb > 0 ? t("loadVideoSize", { mb: sizeMb }) : t("loadVideo")}
      </Button>
    );
  }

  const common = {
    controls: true,
    preload: "none" as const,
    onLoadedMetadata: () => {
      if (ref.current && startSec > 5) ref.current.currentTime = startSec;
    },
    onTimeUpdate: () => {
      const now = Math.floor(ref.current?.currentTime ?? 0);
      if (now - last.current >= 10) {
        last.current = now;
        void saveLessonPosition({ id: lessonId, sec: now });
      }
    },
    onPause: () =>
      void saveLessonPosition({
        id: lessonId,
        sec: Math.floor(ref.current?.currentTime ?? 0),
      }),
  };
  return (
    <div className="space-y-2">
      {useAudio ? (
        <audio
          ref={ref as React.RefObject<HTMLAudioElement>}
          src={url}
          className="w-full"
          {...common}
        >
          <track kind="captions" />
        </audio>
      ) : (
        <video
          ref={ref as React.RefObject<HTMLVideoElement>}
          src={url}
          playsInline
          className="aspect-video w-full rounded-xl bg-black"
          {...common}
        >
          <track kind="captions" />
        </video>
      )}
      <div className="flex items-center gap-2 text-sm">
        <Label htmlFor="rate">{t("speed")}</Label>
        <select
          id="rate"
          className="h-11 rounded-md border border-input bg-background px-2"
          value={rate}
          onChange={(e) => {
            const v = Number(e.target.value);
            setRate(v);
            if (ref.current) ref.current.playbackRate = v;
          }}
        >
          {[0.75, 1, 1.25, 1.5, 2].map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

// ------------------------------------------------------------- completion
export function CompleteButton({
  lessonId,
  done,
  nextHref,
}: {
  lessonId: string;
  done: boolean;
  nextHref: string | null;
}) {
  const t = useTranslations("academy.player");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  if (done)
    return (
      <p className="inline-flex items-center gap-2 text-sm font-medium text-brand-text">
        <CheckCircle2 className="size-5" aria-hidden="true" />
        {t("completed")}
      </p>
    );
  return (
    <Button
      type="button"
      className="min-h-11"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await completeLesson({ id: lessonId });
          if (!res.ok) return void toast.error(err(res.error.code));
          if (res.data.certificate) toast.success(t("certificateIssued"));
          if (nextHref) router.push(nextHref);
          else router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {nextHref ? t("completeNext") : t("complete")}
    </Button>
  );
}

// -------------------------------------------------------------------- quiz
export type QuizQuestion = {
  id: string;
  kind: "single" | "multi" | "true_false" | "short";
  prompt: string;
  options: { id: string; text: string }[];
};

function shuffled<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function QuizPlayer({
  quizId,
  questions,
  attemptsUsed,
  maxAttempts,
  passMark,
  alreadyPassed,
  shuffle,
}: {
  quizId: string;
  questions: QuizQuestion[];
  attemptsUsed: number;
  maxAttempts: number;
  passMark: number;
  alreadyPassed: boolean;
  shuffle: boolean;
}) {
  const t = useTranslations("academy.quiz");
  const err = useErrMsg();
  const router = useRouter();
  const [answers, setAnswers] = useState<
    Record<string, string | string[] | boolean>
  >({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [pending, start] = useTransition();
  const [seed] = useState(() => attemptsUsed * 7919 + 13);
  const ordered = shuffle
    ? shuffled(questions, seed).map((q) => ({
        ...q,
        options: shuffled(q.options, seed + 1),
      }))
    : questions;
  const left = maxAttempts - attemptsUsed;

  if (alreadyPassed && !result) {
    return (
      <p
        role="status"
        className="rounded-lg bg-brand/10 p-4 text-sm font-medium"
      >
        {t("alreadyPassed")}
      </p>
    );
  }
  if (left <= 0 && !result) {
    return (
      <p role="status" className="rounded-lg bg-destructive/10 p-4 text-sm">
        {t("noAttempts")}
      </p>
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await submitQuiz({ quizId, answers });
          if (!res.ok) return void toast.error(err(res.error.code));
          setResult(res.data);
          if (res.data.passed) {
            if (res.data.certificate) toast.success(t("certificateIssued"));
            router.refresh();
          }
        });
      }}
    >
      <p className="text-sm text-muted-foreground">
        {t("info", { mark: passMark, left })}
      </p>
      {ordered.map((q, i) => {
        const r = result?.results.find((x) => x.question_id === q.id);
        const set = (v: string | string[] | boolean) =>
          setAnswers((a) => ({ ...a, [q.id]: v }));
        return (
          <fieldset
            key={q.id}
            className="space-y-2 rounded-xl border bg-card p-4"
            disabled={Boolean(result)}
          >
            <legend className="px-1 font-medium">
              {i + 1}. {q.prompt}
            </legend>
            {q.kind === "single" || q.kind === "multi"
              ? q.options.map((o) => {
                  const cur = answers[q.id];
                  const checked =
                    q.kind === "single"
                      ? cur === o.id
                      : Array.isArray(cur) && cur.includes(o.id);
                  return (
                    <label
                      key={o.id}
                      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border p-2 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/10"
                    >
                      <input
                        type={q.kind === "single" ? "radio" : "checkbox"}
                        name={q.id}
                        className="size-5"
                        checked={checked}
                        onChange={(e) =>
                          q.kind === "single"
                            ? set(o.id)
                            : set(
                                e.target.checked
                                  ? [...((cur as string[]) ?? []), o.id]
                                  : ((cur as string[]) ?? []).filter(
                                      (x) => x !== o.id,
                                    ),
                              )
                        }
                      />
                      {o.text}
                    </label>
                  );
                })
              : null}
            {q.kind === "true_false" ? (
              <div className="flex gap-3">
                {[true, false].map((v) => (
                  <label
                    key={String(v)}
                    className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 rounded-lg border p-2 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand/10"
                  >
                    <input
                      type="radio"
                      name={q.id}
                      className="size-5"
                      checked={answers[q.id] === v}
                      onChange={() => set(v)}
                    />
                    {v ? t("true") : t("false")}
                  </label>
                ))}
              </div>
            ) : null}
            {q.kind === "short" ? (
              <Input
                aria-label={t("yourAnswer")}
                className="min-h-11"
                value={(answers[q.id] as string) ?? ""}
                onChange={(e) => set(e.target.value)}
                maxLength={300}
              />
            ) : null}
            {r ? (
              <p
                role="status"
                className={`text-sm ${r.correct ? "text-brand-text" : "text-destructive"}`}
              >
                {r.correct ? t("correct") : t("incorrect")}{" "}
                {r.explanation ?? ""}
              </p>
            ) : null}
          </fieldset>
        );
      })}
      {result ? (
        <div
          role="status"
          className={`rounded-lg p-4 text-sm font-medium ${result.passed ? "bg-brand/10" : "bg-destructive/10"}`}
        >
          {result.passed
            ? t("passed", { score: result.score })
            : t("failed", { score: result.score, mark: passMark })}
          {!result.passed && result.attemptsLeft > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="ms-3 min-h-11"
              onClick={() => {
                setResult(null);
                setAnswers({});
                router.refresh();
              }}
            >
              {t("retry", { left: result.attemptsLeft })}
            </Button>
          ) : null}
        </div>
      ) : (
        <Button type="submit" disabled={pending} className="min-h-11">
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("submit")}
        </Button>
      )}
    </form>
  );
}

// -------------------------------------------------------------- assignment
export function AssignmentPlayer({
  assignmentId,
  instructions,
  maxPoints,
  submission,
}: {
  assignmentId: string;
  instructions: string;
  maxPoints: number;
  submission: {
    body: string | null;
    status: string;
    grade: number | null;
    feedback: string | null;
    file_path: string | null;
  } | null;
}) {
  const t = useTranslations("academy.assignment");
  const err = useErrMsg();
  const router = useRouter();
  const locale = useLocale();
  void locale;
  const [body, setBody] = useState(submission?.body ?? "");
  const [pending, start] = useTransition();
  const graded = submission?.status === "graded";
  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <h3 className="font-medium">{t("instructions")}</h3>
        <p className="mt-1 text-sm whitespace-pre-line">
          {instructions || t("noInstructions")}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          {t("points", { points: maxPoints })}
        </p>
      </div>
      {graded ? (
        <div
          role="status"
          className="rounded-xl border border-brand bg-brand/10 p-4 text-sm"
        >
          <p className="font-medium">
            {t("graded", { grade: submission?.grade ?? 0, max: maxPoints })}
          </p>
          {submission?.feedback ? (
            <p className="mt-1">{submission.feedback}</p>
          ) : null}
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            const fd = new FormData(ev.currentTarget);
            const file = fd.get("file");
            start(async () => {
              let filePath: string | null = null;
              if (file instanceof File && file.size > 0) {
                const up = await uploadFile("submission", file);
                if (!up.ok) return void toast.error(err(up.error.code));
                filePath = up.data.path;
              }
              const res = await submitAssignment({
                assignmentId,
                body,
                filePath,
              });
              if (!res.ok) return void toast.error(err(res.error.code));
              toast.success(t("submitted"));
              router.refresh();
            });
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="as-body">{t("answer")}</Label>
            <Textarea
              id="as-body"
              rows={6}
              maxLength={8000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="as-file">{t("file")}</Label>
            <Input
              id="as-file"
              name="file"
              type="file"
              accept="application/pdf,.docx,image/jpeg,image/png"
            />
            <p className="text-xs text-muted-foreground">{t("fileHint")}</p>
          </div>
          {submission ? (
            <p className="text-sm text-muted-foreground">{t("awaiting")}</p>
          ) : null}
          <Button type="submit" disabled={pending} className="min-h-11">
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            {submission ? t("resubmit") : t("submit")}
          </Button>
        </form>
      )}
    </div>
  );
}
