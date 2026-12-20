"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewJob, resolveReport } from "@/server/actions/jobs";
import { useRouter } from "@/i18n/navigation";

function useErr() {
  const e = useTranslations("errors");
  return (code: string) =>
    e.has(code as never) ? e(code as never) : e("unknown");
}

export function JobReviewActions({ jobId }: { jobId: string }) {
  const t = useTranslations("jobs.admin");
  const err = useErr();
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [pending, start] = useTransition();
  const run = (approve: boolean) =>
    start(async () => {
      const res = await reviewJob({ jobId, approve, notes });
      if (!res.ok) return void toast.error(err(res.error.code));
      toast.success(approve ? t("approved") : t("rejected"));
      router.refresh();
    });
  return (
    <div className="space-y-2">
      <Label htmlFor={`n-${jobId}`}>{t("notes")}</Label>
      <Textarea
        id={`n-${jobId}`}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={1000}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(true)}
        >
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {t("approve")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="min-h-11"
          disabled={pending}
          onClick={() => run(false)}
        >
          {t("reject")}
        </Button>
      </div>
    </div>
  );
}

export function ReportActions({
  reportId,
  canTakedown,
}: {
  reportId: string;
  canTakedown: boolean;
}) {
  const t = useTranslations("jobs.admin");
  const err = useErr();
  const router = useRouter();
  const [resolution, setResolution] = useState("");
  const [pending, start] = useTransition();
  const run = (dismiss: boolean, takedown: boolean) =>
    start(async () => {
      const res = await resolveReport({
        reportId,
        dismiss,
        resolution,
        takedown,
      });
      if (!res.ok) return void toast.error(err(res.error.code));
      toast.success(t("resolved"));
      router.refresh();
    });
  return (
    <div className="space-y-2">
      <Label htmlFor={`r-${reportId}`}>{t("resolution")}</Label>
      <Textarea
        id={`r-${reportId}`}
        value={resolution}
        onChange={(e) => setResolution(e.target.value)}
        maxLength={2000}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={pending || resolution.trim().length < 2}
          onClick={() => run(true, false)}
        >
          {t("dismiss")}
        </Button>
        <Button
          type="button"
          className="min-h-11"
          disabled={pending || resolution.trim().length < 2}
          onClick={() => run(false, false)}
        >
          {t("resolve")}
        </Button>
        {canTakedown ? (
          <Button
            type="button"
            variant="destructive"
            className="min-h-11"
            disabled={pending || resolution.trim().length < 2}
            onClick={() => run(false, true)}
          >
            {t("takedown")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
