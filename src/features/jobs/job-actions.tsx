"use client";

import { Bookmark, BookmarkCheck, Flag, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  REPORT_REASONS,
  type ScreeningQuestion,
} from "@/features/jobs/schemas";
import { useRouter } from "@/i18n/navigation";
import { uploadFile } from "@/lib/upload-client";
import { draftCoverLetterAction } from "@/server/actions/ai";
import {
  applyToJob,
  createJobAlert,
  deleteJobAlert,
  reportTarget,
  toggleSavedJob,
  updateJobAlert,
  uploadApplicationCv,
  withdrawApplication,
} from "@/server/actions/applications";

function useErrMsg() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}
const selectCls =
  "h-11 w-full rounded-md border border-input bg-background px-2 text-sm";

export function SaveJobButton({
  jobId,
  saved,
  signedIn,
}: {
  jobId: string;
  saved: boolean;
  signedIn: boolean;
}) {
  const t = useTranslations("jobs.actions");
  const err = useErrMsg();
  const router = useRouter();
  const [on, setOn] = useState(saved);
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-11"
      aria-pressed={on}
      disabled={pending}
      onClick={() => {
        if (!signedIn)
          return router.push(
            `/sign-in?next=${encodeURIComponent(`/j/${jobId}`)}`,
          );
        start(async () => {
          const res = await toggleSavedJob(jobId, !on);
          if (!res.ok) return void toast.error(err(res.error.code));
          setOn(!on);
          toast.success(!on ? t("saved") : t("unsaved"));
        });
      }}
    >
      {on ? (
        <BookmarkCheck aria-hidden="true" />
      ) : (
        <Bookmark aria-hidden="true" />
      )}
      {on ? t("saved") : t("save")}
    </Button>
  );
}

export function ApplyPanel({
  jobId,
  questions,
  documents,
  aiEnabled = false,
}: {
  jobId: string;
  questions: ScreeningQuestion[];
  documents: { id: string; name: string }[];
  aiEnabled?: boolean;
}) {
  const t = useTranslations("jobs.apply");
  const locale = useLocale() === "en" ? "en" : "fr";
  const [drafting, startDraft] = useTransition();
  const err = useErrMsg();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [cover, setCover] = useState("");
  const [docId, setDocId] = useState(documents[0]?.id ?? "");
  const [docs, setDocs] = useState(documents);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  if (!open)
    return (
      <Button
        type="button"
        size="lg"
        className="min-h-12 w-full sm:w-auto"
        onClick={() => setOpen(true)}
      >
        {t("start")}
      </Button>
    );
  return (
    <form
      className="space-y-4 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await applyToJob({
            jobId,
            cover,
            documentId: docId || null,
            answers: questions.map((q) => ({
              id: q.id,
              answer: answers[q.id] ?? "",
            })),
          });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("sent"));
          router.push(`/applications/${res.data.id}`);
        });
      }}
    >
      <p className="rounded-lg bg-muted p-3 text-sm">{t("passportNote")}</p>
      <div className="space-y-1">
        <Label htmlFor="ap-cover">{t("cover")}</Label>
        {aiEnabled ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ms-3 min-h-11"
            disabled={drafting}
            onClick={() =>
              startDraft(async () => {
                const res = await draftCoverLetterAction({
                  jobId,
                  language: locale,
                });
                if (!res.ok) return void toast.error(err(res.error.code));
                setCover(res.data.text);
                toast.success(t("drafted"));
              })
            }
          >
            {drafting ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : null}
            {t("draftWithAi")}
          </Button>
        ) : null}
        <Textarea
          id="ap-cover"
          rows={5}
          maxLength={4000}
          value={cover}
          onChange={(e) => setCover(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="ap-cv">{t("cv")}</Label>
        <select
          id="ap-cv"
          className={selectCls}
          value={docId}
          onChange={(e) => setDocId(e.target.value)}
        >
          <option value="">{t("noCv")}</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <Label htmlFor="ap-cv-up" className="mt-2 block text-xs">
          {t("uploadCv")}
        </Label>
        <Input
          id="ap-cv-up"
          type="file"
          accept="application/pdf,.docx"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            start(async () => {
              const up = await uploadFile("cv", file);
              if (!up.ok) return void toast.error(err(up.error.code));
              const res = await uploadApplicationCv({ path: up.data.path });
              if (!res.ok) return void toast.error(err(res.error.code));
              setDocs((d) => [{ id: res.data.id, name: res.data.name }, ...d]);
              setDocId(res.data.id);
              toast.success(t("cvUploaded"));
            });
          }}
        />
      </div>
      {questions.map((q) => (
        <div key={q.id} className="space-y-1">
          <Label htmlFor={`q-${q.id}`}>
            {q.text}
            {q.required ? <span className="text-destructive"> *</span> : null}
          </Label>
          {q.kind === "yesno" ? (
            <select
              id={`q-${q.id}`}
              className={selectCls}
              required={q.required}
              value={answers[q.id] ?? ""}
              onChange={(e) =>
                setAnswers({ ...answers, [q.id]: e.target.value })
              }
            >
              <option value="">—</option>
              <option value="yes">{t("yes")}</option>
              <option value="no">{t("no")}</option>
            </select>
          ) : (
            <Textarea
              id={`q-${q.id}`}
              rows={3}
              maxLength={1000}
              required={q.required}
              value={answers[q.id] ?? ""}
              onChange={(e) =>
                setAnswers({ ...answers, [q.id]: e.target.value })
              }
            />
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("submit")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

export function ReportButton({
  type,
  id,
  signedIn,
}: {
  type: "job" | "course" | "org" | "user";
  id: string;
  signedIn: boolean;
}) {
  const t = useTranslations("jobs.report");
  const err = useErrMsg();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number]>("scam");
  const [details, setDetails] = useState("");
  const [pending, start] = useTransition();
  if (!open)
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="min-h-11 text-muted-foreground"
        onClick={() => (signedIn ? setOpen(true) : router.push("/sign-in"))}
      >
        <Flag aria-hidden="true" />
        {t("open")}
      </Button>
    );
  return (
    <form
      className="space-y-3 rounded-xl border bg-card p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await reportTarget({ type, id, reason, details });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("thanks"));
          setOpen(false);
        });
      }}
    >
      <p className="text-sm text-muted-foreground">{t("policy")}</p>
      <div className="space-y-1">
        <Label htmlFor="rp-reason">{t("reason")}</Label>
        <select
          id="rp-reason"
          className={selectCls}
          value={reason}
          onChange={(e) => setReason(e.target.value as typeof reason)}
        >
          {REPORT_REASONS.map((r) => (
            <option key={r} value={r}>
              {t(`reasons.${r}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="rp-details">{t("details")}</Label>
        <Textarea
          id="rp-details"
          rows={3}
          maxLength={2000}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {t("submit")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

export function WithdrawButton({ applicationId }: { applicationId: string }) {
  const t = useTranslations("jobs.applications");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(t("withdrawConfirm"))) return;
        start(async () => {
          const res = await withdrawApplication(applicationId);
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("withdrawn"));
          router.refresh();
        });
      }}
    >
      {t("withdraw")}
    </Button>
  );
}

export function CreateAlertForm({
  query,
  filters,
}: {
  query: string;
  filters: Record<string, unknown>;
}) {
  const t = useTranslations("jobs.alerts");
  const err = useErrMsg();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(query || "");
  const [frequency, setFrequency] = useState<"instant" | "daily" | "weekly">(
    "daily",
  );
  const [pending, start] = useTransition();
  if (!open)
    return (
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
        {t("create")}
      </Button>
    );
  return (
    <form
      className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_12rem_auto]"
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const res = await createJobAlert({ name, query, filters, frequency });
          if (!res.ok) return void toast.error(err(res.error.code));
          toast.success(t("created"));
          setOpen(false);
          router.refresh();
        });
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="al-name">{t("name")}</Label>
        <Input
          id="al-name"
          className="min-h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={80}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="al-freq">{t("frequency")}</Label>
        <select
          id="al-freq"
          className={selectCls}
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as typeof frequency)}
        >
          {(["instant", "daily", "weekly"] as const).map((f) => (
            <option key={f} value={f}>
              {t(`freq.${f}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit" className="min-h-11" disabled={pending}>
          {t("save")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}

export function AlertControls({
  id,
  active,
  frequency,
}: {
  id: string;
  active: boolean;
  frequency: "instant" | "daily" | "weekly";
}) {
  const t = useTranslations("jobs.alerts");
  const err = useErrMsg();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label={t("frequency")}
        className="h-11 rounded-md border border-input bg-background px-2 text-sm"
        defaultValue={frequency}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            const res = await updateJobAlert(id, {
              frequency: e.target.value as typeof frequency,
            });
            if (!res.ok) toast.error(err(res.error.code));
            else router.refresh();
          })
        }
      >
        {(["instant", "daily", "weekly"] as const).map((f) => (
          <option key={f} value={f}>
            {t(`freq.${f}`)}
          </option>
        ))}
      </select>
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        aria-pressed={active}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await updateJobAlert(id, { active: !active });
            if (!res.ok) toast.error(err(res.error.code));
            else router.refresh();
          })
        }
      >
        {active ? t("pause") : t("resume")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await deleteJobAlert(id);
            if (!res.ok) toast.error(err(res.error.code));
            else router.refresh();
          })
        }
      >
        {t("delete")}
      </Button>
    </div>
  );
}
