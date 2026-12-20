"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inviteCandidate } from "@/server/actions/applications";

export function InviteCandidateButton({
  jobId,
  userId,
}: {
  jobId: string;
  userId: string;
}) {
  const t = useTranslations("jobs.talent");
  const e = useTranslations("errors");
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="min-h-11"
      disabled={pending || sent}
      onClick={() =>
        start(async () => {
          const res = await inviteCandidate(jobId, userId);
          if (!res.ok)
            return void toast.error(
              e.has(res.error.code as never)
                ? e(res.error.code as never)
                : e("unknown"),
            );
          setSent(true);
          toast.success(t("invited"));
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {sent ? t("sent") : t("invite")}
    </Button>
  );
}
